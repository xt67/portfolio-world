import {neighbourhood} from './neighbourhood.js';
import {streets} from './streets.js';
import {makeRiverBoat} from './river-boat.js';
import {WATER_Y,upstreamHeading} from './sailing.js';
import {buildAircraft} from './aircraft.js';
import {createAvatar} from './avatar.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {paintTownGround} from './art-direction.js';
import {LAND,riverX,RIVER_HALF,BANK_HALF,bridges,bridgeDeckHeight,bridgePiers,roads,paths,locations,insideLand,terrainAllows,blockedByObjects,makeScenery,nearestRoad,canPlace} from './navigation.js';

// The approach rises from the paved surface to the structural deck.
function roadHeight(b,x){
  const beyond=Math.max(0,Math.abs(x-b.x)-b.length/2);
  return bridgeDeckHeight(b,x)-.117*Math.min(1,beyond/1.45);
}
export function buildTown({T,world,box,cyl,sphere,text,tree,obstacles,car,mat,interactables}) {
  const roadY=.39;
  function group(x,z,y=.3){const g=new T.Group();g.position.set(x,y,z);world.add(g);return g;}
  function action(object,id){object.userData.action=id;interactables.push(object);return object;}
  function ribbon(points,width,color,y){
    const vertices=[],edges=points.map((p,i)=>{
      const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1;
      return [[p[0]-dz/len*width/2,y,p[1]+dx/len*width/2],[p[0]+dz/len*width/2,y,p[1]-dx/len*width/2]];
    });
    for(let i=1;i<edges.length;i++){const [al,ar]=edges[i-1],[bl,br]=edges[i];vertices.push(...al,...ar,...bl,...bl,...ar,...br);}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.9}));m.receiveShadow=true;world.add(m);return m;
  }
  const coast=new T.Shape();LAND.forEach(([x,z],i)=>i?coast.lineTo(x,-z):coast.moveTo(x,-z));coast.closePath();
  const land=new T.Mesh(new T.ExtrudeGeometry(coast,{depth:3.2,bevelEnabled:false}),[mat(0x8fa57a),mat(0xa78e6a)]);paintTownGround(land.material[0]);land.rotation.x=-Math.PI/2;land.position.y=-2.9;land.receiveShadow=true;world.add(land);
  // Sand follows the actual jagged coast instead of a square bounding platform.
  ribbon([...LAND,LAND[0]],2.4,0xc5b58a,.315);
  const riverPoints=[];for(let z=-90;z<=85;z+=.5)if(insideLand(riverX(z),z))riverPoints.push([riverX(z),z]);
  ribbon(riverPoints,BANK_HALF*2,0xc9b98d,.32);
  const river=action(ribbon(riverPoints,RIVER_HALF*2,0x348c98,.335),'river');
  const streamTime={value:0};
  river.material.onBeforeCompile=shader=>{
    shader.uniforms.streamTime=streamTime;
    shader.vertexShader='varying vec3 riverPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nriverPoint=position;');
    shader.fragmentShader='varying vec3 riverPoint;uniform float streamTime;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      float x=riverPoint.x,z=riverPoint.z;
      float t=streamTime;
      float wave=sin(z*4.3+t*2.1+sin(x*1.8+t*.5))+sin(z*9.+x*2.7+t*2.4);
      float bank=abs(x-32.-sin(z*.055)*8.-sin(z*.11)*2.);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.52,.47),smoothstep(1.,4.,bank));
      diffuseColor.rgb+=vec3(.28,.38,.4)*smoothstep(1.69,2.,wave);
      `);
  };
  streets(world);
  const deckRails=new Set(),underDeck=new Set();
  for(const b of bridges){
    // Sample one welded cross-section down the whole span. The road, trim and
    // guardrails use the same height profile as the car wheels and footsteps.
    const left=b.x-b.length/2;
    function span(offset,width,low,high,color,start=0,end=b.length){
      const vertices=[],indices=[],steps=Math.ceil((end-start)*5);
      for(let i=0;i<=steps;i++){
        const x=left+start+(end-start)*i/steps,y=roadHeight(b,x);
        for(const [h,side] of [[high,-1],[high,1],[low,1],[low,-1]]){
          vertices.push(x,y+h,b.z+offset+side*width/2);
        }
        for(let j=0;i&&j<4;j++){
          const a=(i-1)*4+j,k=(i-1)*4+(j+1)%4;
          indices.push(a,k,a+4,k,k+4,a+4);
        }
      }
      const last=steps*4;
      indices.push(0,3,1,1,3,2,last,last+1,last+3,last+1,last+2,last+3);
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geo.setIndex(indices);
      const flat=geo.toNonIndexed();geo.dispose();flat.computeVertexNormals();
      const part=new T.Mesh(flat,mat(color));part.receiveShadow=true;part.castShadow=true;
      world.add(part);action(part,'look:Bridge');
    }
    span(0,b.width,-.27,-.055,0xa27d5b);
    span(0,6.25,-.06,.008,0x47515a,-1.45,b.length+1.45);
    for(let x=0;x<b.length-1;x+=3.8)span(0,.13,.009,.024,0xffdfa3,x,Math.min(x+1.6,b.length));
    for(const side of [-1,1]){
      span(2.80*side,.105,.01,.025,0xf3deb5,-1.45,b.length+1.45);
      span(3.395*side,.56,-.06,.085,0xe4d4b3);
      span(3.53*side,.155,.99,1.12,0xe7b674);
      span(3.53*side,.078,.45,.51,0x46736e);
      for(let i=0;i<=20;i++){
        const x=left+b.length*i/20;
        box(world,.14,1.04,.16,x,bridgeDeckHeight(b,x)+.56,b.z+3.53*side,0x31605d);
      }
    }
    for(const sign of [-1,1]){
      const rail={x:b.x,z:b.z+sign*(b.width/2-.15),w:b.length,d:.18};
      obstacles.push(rail);deckRails.add(rail);
    }
    for(const pier of bridgePiers(b)){
      const h=bridgeDeckHeight(b,pier.x)-.19;
      box(world,pier.w,h,pier.d,pier.x,h/2,pier.z,0x95856f);underDeck.add(pier);obstacles.push(pier);
    }
  }

  const scenery=makeScenery();

  const district=neighbourhood(world,scenery,action);
  for(const {x,z,r} of scenery.houses)obstacles.push({x,z,r});
  for(const t of scenery.trees)obstacles.push({x:t.x,z:t.z,r:.65*t.scale});
  const glass=new T.MeshStandardMaterial({color:0xf6d08b,emissive:0xffbe67,emissiveIntensity:0});
  const lens=new T.BoxGeometry(.45,.55,.45);
  const glow=new T.Group();
  world.add(glow);
  glow.visible=false;
  const gradient=document.createElement('canvas');
  gradient.width=gradient.height=64;
  const ctx=gradient.getContext('2d'),falloff=ctx.createRadialGradient(32,32,0,32,32,32);
  for(const [radius,alpha] of [[0,1],[.18,.75],[.46,.25],[.75,.06],[1,0]])
    falloff.addColorStop(radius,`rgba(255,255,255,${alpha})`);
  ctx.fillStyle=falloff;ctx.fillRect(0,0,64,64);
  const glowMap=new T.CanvasTexture(gradient);
  const soft={map:glowMap,color:0xffc27a,transparent:true,depthWrite:false,blending:T.AdditiveBlending};
  const haloMaterial=new T.SpriteMaterial({...soft,opacity:.68});
  const pools=new T.InstancedMesh(new T.PlaneGeometry(6.8,6.8),new T.MeshBasicMaterial({...soft,opacity:.32}),scenery.lamps.length);
  glow.add(pools);
  scenery.lamps.forEach(({x,z},i)=>{
    action(cyl(world,.07,2.4,x,1.5,z,0x50685c,.07,8),'look:Streetlight');
    const pane=new T.Mesh(lens,glass);
    pane.position.set(x,2.8,z);world.add(pane);action(pane,'look:Streetlight');
    action(box(world,.65,.12,.65,x,3.12,z,0x425b4e),'look:Streetlight');
    const halo=new T.Sprite(haloMaterial);
    halo.position.copy(pane.position);halo.scale.set(2.45,2.45,1);glow.add(halo);
    pools.setMatrixAt(i,new T.Matrix4().makeRotationX(-Math.PI/2).setPosition(x,roadY+.035,z));
    obstacles.push({x,z,r:.25});
  });

  function bench(x,z,rot=0){const g=group(x,z);g.rotation.y=rot;box(g,3,.22,.9,0,.7,0,0xa77b53);box(g,3,.75,.12,0,1.15,.4,0xa77b53);for(const a of [-1,1])box(g,.14,.65,.65,a,.33,0,0x44564a);g.children.forEach(m=>{m.userData.seat={x,z};action(m,'bench');});obstacles.push({x,z,r:1.5});return g;}
  // Named destinations have one source of coordinates and deliberately open frontages.
  const place=id=>locations.find(l=>l.id===id);
  const personal=group(place('personal').x,place('personal').z);
  box(personal,12,.16,7,0,.12,0,0xd7c8a5);box(personal,12,3.5,.25,0,1.85,-3,0xbfc8ad);text(personal,'THE HUMAN BEHIND THE CODE',0,2.9,-2.8,10);
  for(const [i,label]of ['RESUME','EXPERIENCE','ACHIEVEMENTS','NEXT CHAPTER'].entries()){const card=action(box(personal,2.25,1.5,.15,-4.2+i*2.8,1.6,-1,[0xf3cc8c,0xa9ccbf,0xc2b5dc,0xe5b29d][i]),'personal');card.rotation.z=.06*(i%2?1:-1);text(personal,label,-4.2+i*2.8,1.6,-.9,2);}
  const gallery=group(place('gallery').x,place('gallery').z);
  box(gallery,13,.15,7,0,.12,0,0xd7c8a5);text(gallery,'THE PROJECT ARCADE',0,3.8,-1,11);
  for(let i=0;i<4;i++){box(gallery,2.5,2.8,1.2,-4.5+i*3,1.4,-1,0x3d5c59);action(box(gallery,2.15,1.3,.05,-4.5+i*3,2,-.36,[0x83c9ba,0xedb66b,0xa99ad4,0xa5c77a][i]),'gallery');text(gallery,['VISION','ROBOTICS','DATA','AI'][i],-4.5+i*3,2,-.3,1.8);}

  for(const [g,w] of [[personal,12],[gallery,13]]){
    box(g,w+.5,.26,7.2,0,4.35,0,0x306365);
    box(g,w+.64,.12,7.34,0,4.55,0,0xc68d55);
    for(const x of [-w/2+.18,w/2-.18]){
      box(g,.32,4.3,.32,x,2.15,2.9,0xeee2c5);
      box(g,.56,.53,.56,x,.3,2.9,0xb76c49);
      obstacles.push({x:g.position.x+x,z:g.position.z+2.9,r:.28});
    }
  }
  const lab=group(place('lab').x,place('lab').z);
  box(lab,15,.18,11,0,.1,0,0xc8d6c6);box(lab,14,5,.3,0,2.5,-4,0xbed0ca);box(lab,14.5,.25,2,0,5,-3.5,0x568b86);
  for(const x of [-6.5,6.5])box(lab,.3,4.8,.3,x,2.4,3,0x568b86);
  text(lab,'xt67-LAB',0,4,-3.75,10);text(lab,'SCIENTIFIC RESEARCH GUILD',0,3,-3.75,10);
  const experiment=new T.Group();experiment.position.set(-3,1.8,0);lab.add(experiment);sphere(experiment,.5,0,0,0,0x85e5dd);
  for(let i=0;i<3;i++){const ring=new T.Mesh(new T.TorusGeometry(1.4,.045,6,40),mat(0x58b4b4));ring.rotation.set(i*.8,i*1.2,.4);experiment.add(ring);}
  cyl(lab,1.8,.7,-3,.4,0,0x648e89,1.8,20);action(box(lab,3,1.6,.16,2.8,2,0,0x234f59),'lab');text(lab,'ACTIVATE LAB',2.8,2,.11,2.6,'#bdf5e7');
  const dish=group(-51,-49,5.6);const bowl=new T.Mesh(new T.SphereGeometry(1.8,16,8,0,Math.PI*2,0,Math.PI/2),mat(0xe0e9dc));bowl.rotation.z=.5;dish.add(bowl);cyl(dish,.12,1.5,0,-1.1,0,0x5a7f7b,.12,8);
  obstacles.push({x:place('lab').x,z:place('lab').z-4,w:14,d:.3},{x:-49,z:-46,r:1.8});

  const crew=group(place('ccp').x,place('ccp').z);
  box(crew,13,.2,9,0,.1,0,0x776b63);box(crew,13,5,.3,0,2.5,-3.8,0x514a50);box(crew,13.5,.3,4,0,5,-2.2,0x393e47);
  for(const x of [-6.2,6.2])box(crew,.4,4.8,.4,x,2.4,2.2,0x514a50);
  const neon=new T.MeshStandardMaterial({color:0xeb9e87,emissive:0xff4f4f,emissiveIntensity:.5});const sign=new T.Mesh(new T.BoxGeometry(9,.12,.12),neon);sign.position.set(0,3.5,-3.5);crew.add(sign);
  text(crew,'C C P',0,4.2,-3.5,7,'#ffc3a6');text(crew,'THE CAT COLLECTIVE',0,2.9,-3.5,10,'#e8c5ac');
  bench(68,4);const cat=new T.Group();cat.position.set(3,.5,0);crew.add(cat);sphere(cat,.55,0,.55,0,0x34373c);sphere(cat,.4,0,1.15,0,0x34373c);
  for(const x of [-.27,.27]){const ear=cyl(cat,.2,.45,x,1.5,0,0x34373c,0,3);ear.rotation.z=x; sphere(cat,.06,x*.65,1.2,.37,0xf9d889);}
  action(box(crew,2.8,1.6,.15,-2.8,1.8,0,0x292f38),'ccp');text(crew,'MEET THE CREW',-2.8,1.8,.12,2.5,'#e8c5ac');obstacles.push({x:72,z:.2,w:13,d:.3});

  for(const id of ['chai','tea2','tea3']){const l=place(id),tea=group(l.x,l.z);
  box(tea,4,1.4,2,0,.7,0,0x9f7450);box(tea,5,.18,3.5,0,3,0,0xd49e53);for(const x of [-2,2])box(tea,.12,3,.12,x,1.5,0,0x5d6854);text(tea,l.name.toUpperCase(),0,2.4,1,5);
  text(tea,id==='tea2'?'كرك  •  KARAK':'चाय  •  कड़क',0,.75,1.03,2.8,'#ffe5b4');
  for(const side of [-1,1]){
    box(tea,5.4,.16,2,0,3.33,side*.86,0xb95239).rotation.x=side*.31;
    box(tea,.15,1.32,2.04,side*1.92,.73,0,0x723e31);
    for(let j=0;j<4;j++)box(tea,.75,.05,.04,side*1.5,.4+j*.23,1.03,0xe5a357);
  }
  box(tea,5.6,.16,.24,0,3.68,0,0x763c33);
  for(let i=0;i<13;i++){const stripe=box(tea,.37,.065,1.1,-2.22+i*.37,2.91,1.35,i%2?0xb7634f:0xf1d398);stripe.rotation.x=.13;}
  for(let i=0;i<3;i++)cyl(tea,.13,.24,-.7+i*.6,1.55,.4,0xf2dbb8,.16,8);
  action(box(tea,1.1,.8,.1,0,1.7,1.05,0xad7848),id);obstacles.push({x:l.x,z:l.z,w:4,d:2});}bench(-56,6,-.7);
  const riverPlace=place('river');for(let i=0;i<4;i++)box(world,5,.15,1.2,riverPlace.x+.4*i,.42-i*.03,riverPlace.z+i*.8,0xc6b38c);
  bench(riverPlace.x-2,riverPlace.z,Math.PI/2);

  const airport=place('airport');box(world,7,.12,28,18,.38,-60,0x566561);
  for(let z=-72;z<-46;z+=4)box(world,.25,.03,1.8,18,.46,z,0xf1dfb4);
  box(world,11,3,4,airport.x,1.8,airport.z,0xd7d8bd);box(world,11.5,.25,4.6,airport.x,3.4,airport.z,0x92b6a8);text(world,'NEXT CHAPTER AIRPORT',airport.x,4.3,airport.z+2.2,12);text(world,'SCENIC FLIGHTS',airport.x,2.2,airport.z+2.1,8);
  obstacles.push({x:airport.x,z:airport.z,w:11,d:4},{x:18,z:-60,w:8,d:29});
  const plane=buildAircraft();world.add(plane);plane.position.set(18,.46,-58);plane.rotation.y=Math.PI;

  function boat(base,color,offset){
    const g=makeRiverBoat(color);
    world.add(g);g.position.set(riverX(base)+offset,WATER_Y,base);
    g.rotation.y=upstreamHeading(base);return {g,base,offset};
  }
  const boats=[boat(-18,0xb56b51,2.45),boat(49,0x477e85,0)];
  const travelCar=car.clone();travelCar.scale.setScalar(1.08);travelCar.visible=false;world.add(travelCar);
  // Parked cars sit in reserved exhibit space, away from through roads.
  const displayCar=car.clone();displayCar.position.set(19.6,.32,-8);displayCar.rotation.y=-.4;world.add(displayCar);obstacles.push({x:19.6,z:-8,r:1.5});
  // Residents share a baked standing pose so each person needs one draw call.
  const actors=[];
  const residents=[
    {style:'shadow',skin:'#a67153',hair:'#332b26',accent:'#aa9b67'},
    {style:'ember',skin:'#c38d69',hair:'#492d31',accent:'#6caba5'}
  ].map(look=>{
    const source=createAvatar(look),parts=[];actors.push(source);
    let material;
    source.updateMatrixWorld(true);
    source.traverse(o=>{if(o.isMesh){parts.push(o.geometry.clone().applyMatrix4(o.matrixWorld));material=o.material;}});
    const resident=new T.Mesh(mergeGeometries(parts),material.clone());
    resident.castShadow=true;parts.forEach(p=>p.dispose());return resident;
  });
  const people=[];
  for(const [i,l]of locations.entries()){
    const spot=[-3,3,-4,4,-2,2].map(dx=>({x:l.x+dx,z:l.z+4.7})).find(p=>
      nearestRoad(p.x,p.z,[...roads,...paths]).clearance>.85 && terrainAllows(p.x,p.z,1)&&!blockedByObjects(p.x,p.z,obstacles,.65));
    if(!spot)continue;
    const g=group(spot.x,spot.z,.32),resident=residents[i%2].clone();g.add(resident);action(resident,l.id);
    obstacles.push({...spot,r:.46});people.push({g,l,i,resident});
  }
  // Only the nearest resident of each style needs a full articulated rig.
  // The remaining crowd stays in the inexpensive single-draw pose.
  function greet(visitor,time){
    actors.forEach((actor,index)=>{
      let nearest=null,range=13;
      for(const p of people){
        if(p.i%2!==index)continue;
        const d=Math.hypot(p.g.position.x-visitor.x,p.g.position.z-visitor.z);
        if(d<range){nearest=p;range=d;}
      }
      if(actor.parent!==nearest?.g){
        if(actor.parent)actor.parent.children[0].visible=true;
        actor.removeFromParent();
        if(nearest){
          nearest.g.add(actor);nearest.resident.visible=false;
          actor.traverse(o=>{if(o.isMesh)o.userData.action=nearest.l.id;});
        }
      }
      if(!nearest)return;
      const {g}=nearest;
      g.rotation.y=Math.atan2(visitor.x-g.position.x,visitor.z-g.position.z);
      actor.userData.animate(time+index,0,false,null,range<7);
    });
  }
  // Direction signs make the winding road network legible without tidying its shape.
  for(const [x,z,label]of [[-30,-25,'LAB / AIRPORT'],[49,-24,'CCP QUARTER'],[-24,36,'ARCADE / OLD TOWN'],[18,34,'RIVERSIDE']]){if(!canPlace(x,z,2,obstacles))continue;cyl(world,.08,2.4,x,1.5,z,0x5c6856,.08,7);box(world,4,.8,.15,x,2.7,z,0x315b54);text(world,label,x,2.7,z+.1,3.7,'#e6dfbd');}
  for(const vehicle of [travelCar,displayCar])vehicle.traverse(m=>{if(m.isMesh)action(m,'vehicle');});
  boats.forEach(({g},i)=>g.traverse(m=>{if(m.isMesh)action(m,'board:'+i);}));
  plane.traverse(m=>{if(m.isMesh&&!m.userData.action)action(m,'airport');});
  world.updateMatrixWorld(true);
  const registered=new Set(interactables);
  world.traverse(o=>{
    if(!o.isMesh||registered.has(o)||o.geometry.type==='BufferGeometry'||o.geometry.type==='ExtrudeGeometry')return;
    const pos=o.getWorldPosition(new T.Vector3());
    if(pos.y<.65)return;
    const closest=locations.reduce((a,b)=>Math.hypot(pos.x-a.x,pos.z-a.z)<Math.hypot(pos.x-b.x,pos.z-b.z)?a:b);
    const crossing=bridges.some(b=>Math.abs(pos.x-b.x)<=b.length/2&&Math.abs(pos.z-b.z)<=b.width/2);
    action(o,crossing?'look:Bridge':Math.hypot(pos.x-closest.x,pos.z-closest.z)<8?closest.id:'look:Streetlight');
  });
  let activeBoat=null;
  let flight=null,elapsed=0,labActive=false,crewActive=false;
  function fly(from,to,duration){
    const [x,z]=from,[ex,ez]=to,groundA=x===18?.46:-.02,groundB=ex===18?.46:-.02;
    const points=[[x,groundA,z],[x,groundA+.08,z-3.0],[x,groundA+1.35,z-7.5],
      [x+(ex-x)*.23,14,z+(ez-z)*.23-8],[(x+ex)/2,22,(z+ez)/2],
      [ex+(x-ex)*.19,12,ez+11],[ex,groundB+1.55,ez+5.4],[ex,groundB+.04,ez+2],[ex,groundB,ez]];
    flight={curve:new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),duration,start:performance.now()};
  }
  function activate(id){if(id==='lab')labActive=true;if(id==='ccp')crewActive=true;return id==='lab'?labActive:crewActive;}
  function tick(dt,reduced){
    elapsed+=dt;streamTime.value=reduced?0:elapsed;district.tick(reduced?0:elapsed);
    for(const b of boats){
      if(b===activeBoat)continue;
      b.g.position.y=WATER_Y+(reduced?0:.018*Math.sin(elapsed*1.5+b.base));
    }
    if(!reduced){experiment.rotation.y+=dt*(labActive?2:.15);dish.rotation.y+=dt*(labActive?.7:.03);cat.rotation.y=Math.sin(elapsed*.4)*.25;for(const p of people){
        const t=elapsed+p.i*1.86;
        p.g.rotation.y=Math.sin(t*.64)*.45;
        p.resident.scale.y=1+.006*Math.sin(t*2.3);
      }}
    neon.emissiveIntensity=crewActive?2:.4;
    if(flight){
      const t=Math.min(1,(performance.now()-flight.start)/(flight.duration*1000));
      plane.userData.propeller.rotation.z+=dt*(reduced?0:68);
      const f=t*t*(3-2*t),curve=flight.curve,dir=curve.getTangent(f);
      plane.position.copy(curve.getPoint(f));plane.rotation.y=Math.atan2(dir.x,dir.z);
      plane.rotation.x=-Math.asin(Math.max(-.23,Math.min(.23,dir.y)));
      plane.rotation.z=.105*Math.sin(2*Math.PI*t);
    }
    return flight;
  }
  const landObstacles=obstacles.filter(o=>!underDeck.has(o));
  const cells=new Map(),key=(x,z)=>Math.floor(x/6)+100*Math.floor(z/6);
  for(const o of landObstacles){
    const w=(o.w?o.w/2:o.r)+2,d=(o.d?o.d/2:o.r)+2;
    for(let x=o.x-w;x<o.x+w+6;x+=6)for(let z=o.z-d;z<o.z+d+6;z+=6){
      const k=key(x,z);
      if(!cells.has(k))cells.set(k,[]);
      cells.get(k).push(o);
    }
  }
  const riverObstacles=obstacles.filter(o=>!deckRails.has(o));
  function boardBoat(index=1){
    activeBoat=boats[index];
    const {g}=activeBoat;
    return {x:g.position.x,z:g.position.z,heading:g.rotation.y};
  }
  function dockBoat(){
    if(!activeBoat)return;
    const {g,base,offset}=activeBoat;
    g.position.set(riverX(base)+offset,WATER_Y,base);
    g.rotation.y=upstreamHeading(base);activeBoat=null;
  }
  const obstaclesForBoat=boats.map(boat=>[
    ...riverObstacles,...boats.filter(other=>other!==boat).map(({g})=>({x:g.position.x,z:g.position.z,w:1.55,d:3.45}))
  ]);
  function blocked(x,z,margin=.4){return !terrainAllows(x,z,margin)||blockedByObjects(x,z,margin>2?landObstacles:cells.get(key(x,z))||[],margin);}
  function night(on){district.night(on);glass.emissiveIntensity=on?3:0;glow.visible=on;}
  let lastStreetX=Infinity,lastStreetZ=Infinity,street='';
  function roadName(x,z){if(Math.hypot(x-lastStreetX,z-lastStreetZ)>1){street=nearestRoad(x,z).road.name;lastStreetX=x;lastStreetZ=z;}return street;}
  const walkNetwork=[...roads,...paths];
  function heightAt(x,z){
    const b=bridges.find(b=>Math.abs(x-b.x)<=b.length/2+1.45&&Math.abs(z-b.z)<=b.width/2);
    if(b)return roadHeight(b,x)+.015;
    if(Math.hypot(x,z)<7.5)return Math.hypot(x,z)<5.8?.495:.452;
    if(Math.abs(x-riverX(z))<BANK_HALF)return .335;
    if(Math.hypot(x,z+51)<4.9)return .395;
    return nearestRoad(x,z,walkNetwork).clearance<.65?.395:.31;
  }
  return {greet,shadowMap:district.shadowMap,boardBoat,dockBoat,get boat(){return activeBoat?.g;},get waterObstacles(){return obstaclesForBoat[boats.indexOf(activeBoat)];},endFlight:park=>{flight=null;if(park)plane.position.set(park[0],-.02,park[1]);else plane.position.set(18,.46,-58);plane.rotation.set(0,Math.PI,0);},travelCar,blocked,tick,fly,activate,night,river,plane,heightAt,scenery,roadName};
}
