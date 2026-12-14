import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {random} from './navigation.js';

// Reuse geometry and materials across the whole district. Batches are split by
// surface so a few thousand balcony, shutter and canopy details cost few draws.
export function neighbourhood(world,scenery,action) {
  const cube=new T.BoxGeometry(), crown=new T.IcosahedronGeometry(1,1);
  const shrub=new T.IcosahedronGeometry(1,0), trunk=new T.CylinderGeometry(.68,1,1,9);
  const wood=new T.MeshStandardMaterial({roughness:.94});
  const windows=new T.MeshStandardMaterial({roughness:.26,metalness:.14});
  const foliage=new T.MeshStandardMaterial({roughness:.95});
  const wind={value:0};
  foliage.onBeforeCompile=shader=>{
    shader.uniforms.wind=wind;
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 origin=instanceMatrix[3].xyz;
      transformed.x+=.034*sin(wind*1.4+origin.x*.63+origin.z*.27+position.y*.71);
      transformed.z+=.021*cos(wind+origin.z+position.x);
    `);
  };
  const batches=new Map(),temp=new T.Object3D();
  function add(geo,material,color,x,y,z,w,h,d,yaw=0,roll=0,pitch=0){
    const key=geo.uuid+material.uuid;
    if(!batches.has(key))batches.set(key,{geo,material,parts:[]});
    temp.position.set(x,y,z);temp.rotation.set(pitch,yaw,roll,'YXZ');temp.scale.set(w,h,d);temp.updateMatrix();
    batches.get(key).parts.push([temp.matrix.clone(),new T.Color(color)]);
  }
  const linen=0xffefd2,timber=0x774637;
  for(const house of scenery.houses){
    const {x,z,w,d,height:h,rotation:yaw,tint}=house;
    const plaster=[0xffc593,0xaccfc4,0xed9372,0x8db8ce,0xf9d580][tint];
    const trim=[0x357c78,0x37636b,0x6b4646,0x345275,0x436e58][tint];
    const roof=tint%2?0xaf5241:0xc06445;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const block=(u,y,v,width,height,depth,color,slope=0,m=wood)=>
      add(cube,m,color,x+c*u+s*v,.3+y,z-s*u+c*v,width,height,depth,yaw,0,slope);
    block(0,h/2,0,w,h,d,plaster);
    block(0,.18,0,w+.09,.36,d+.09,0xa88e78);
    block(0,h,0,w+.36,.19,d+.36,linen);
    for(const side of [-1,1]){
      for(const end of [-1,1])block(side*(w/2-.09),h/2,end*(d/2-.05),.24,h,.22,linen);
      for(let j=0;j<2;j++){
        const y=j===0?1.45:h-1.23;
        if(j && h<4.7) continue;
        for(const u of [-w*.315,w*.315]){
          const v=side*d/2;
          block(u,y,v,1.03,1.34,.115,linen);
          block(u,y,v+side*.065,.84,1.14,.075,0x31596b,0,windows);
          block(u,y,v+side*.115,.055,1.14,.04,timber);
          block(u,y+.14,v+side*.115,.87,.065,.04,timber);
          block(u,y-.696,v+side*.08,1.17,.11,.35,linen);
          for(const k of [-1,1])block(u+.59*k,y,v+side*.09,.22,1.27,.09,trim);
        }
        for(const v of [-d*.24,d*.24]){
          block(w*.5*side,y,v,.12,1.35,1.02,linen);
          block((w*.5+.065)*side,y,v,.085,1.1,.79,0x39566a,0,windows);
          block((w*.5+.12)*side,y,v,.035,1.11,.055,trim);
        }
      }
    }
    block(0,1.1,d/2,1.18,2.2,.19,linen);
    block(0,1.02,d/2+.09,.96,2.04,.16,timber);
    block(0,1.54,d/2+.19,.68,.68,.05,0x3b6063,0,windows);
    block(.32,.91,d/2+.22,.09,.09,.08,0xffc169);
    block(0,.09,d/2+.25,1.45,.18,.62,0xbba58a);
    for(let i=-4;i<=4;i++)block(i*.2,2.32,d/2+.33,.201,.115,.9,i%2?trim:linen,.26);
    if(h>4.7){
      block(0,h-2.29,0,w+.23,.13,d+.23,linen);
      block(0,h-2.28,d/2+.37,w*.85,.15,.84,linen);
      for(let i=-7;i<=7;i++)block(i*w*.029,h-1.87,d/2+.74,.047,.79,.054,trim);
      block(0,h-1.48,d/2+.74,w*.85,.08,.09,trim);
    }
    if(tint===1 || tint===4){
      for(const k of [-1,1]){
        block(k*w*.48,h+.31,0,.16,.58,d,plaster);
        block(0,h+.31,k*d*.48,w,.58,.16,plaster);
      }
      block(.21*w,h+.68,-.15*d,1.38,1.4,1.32,linen);
      block(.21*w,h+1.07,-.15*d+.67,1.05,.48,.04,trim);
      block(.21*w,h+1.43,-.15*d,1.67,.18,1.61,trim);
    }else{
      const rise=d*.2;
      for(const side of [-1,1]){
        const angle=side*Math.atan(.4);
        block(0,h+rise/2+.12,side*d/4,w+.6,.21,d*.54+.48,roof,angle);
        for(let row=1;row<=6;row++){
          const t=row/6;
          block(0,h+rise*(1-t)+.24,side*d*.5*t,w+.61,.055,.075,0xdc865d,angle);
        }
      }
      for(let j=0;j<12;j++) block(0,h+rise*(j+.5)/12,0,w,rise/12+.012,d*(1-j/12),plaster);
      block(0,h+rise+.23,0,w+.68,.18,.22,roof);
      block(-w*.28,h+rise*.82,-d*.18,.52,1.33,.58,linen);
      block(-w*.28,h+rise*.82+.68,-d*.18,.66,.16,.72,timber);
    }
  }
  // Curved palm leaves have a distinct ridge and downward taper in silhouette.
  const frond=new T.PlaneGeometry(2,1,2,9),a=frond.attributes.position;
  for(let i=0;i<a.count;i++){
    const t=.5-a.getY(i),u=a.getX(i);
    a.setXYZ(i,u*Math.sin(t*Math.PI)**.65,.58*Math.sin(t*3.6)-t*t*.57-.14*Math.abs(u),t);
  }
  frond.computeVertexNormals();foliage.side=T.DoubleSide;
  const shadeCanvas=document.createElement('canvas');shadeCanvas.width=shadeCanvas.height=96;
  const ctx=shadeCanvas.getContext('2d'),shade=ctx.createRadialGradient(48,48,0,48,48,48);
  shade.addColorStop(0,'rgba(19,47,46,.58)');shade.addColorStop(.56,'rgba(22,47,42,.23)');shade.addColorStop(1,'rgba(22,47,42,0)');
  ctx.fillStyle=shade;ctx.fillRect(0,0,96,96);
  const shadowMap=new T.CanvasTexture(shadeCanvas);
  const shadowMat=new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false});
  const base=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  for(const [i,{x,z,scale:k}] of scenery.trees.entries()){
    const palm=i%5===0,H=(palm?4.65:2.68)*k;
    add(base,shadowMat,0xffffff,x,.315,z,4*k,1,4*k);
    add(trunk,wood,0x83543b,x,.3+H/2,z,.17*k,H,.17*k);
    if(palm){
      for(let j=0;j<14;j++)add(frond,foliage,[0x308562,0x549851,0x83b458][j%3],x,H+.27,z,.35*k,k,(1.75-.27*(j%2))*k,j*2.4,0,-.47*(j%3));
    }else{
      const palette=i%13===0?[0xbf5c69,0xf49491,0xffb8a1]:i%3?[0x226b55,0x459558,0x82bb57]:[0x2f765b,0x65a64f,0xb1c65c];
      for(let j=0;j<9;j++){
        const angle=j*2.4+i,r=(j<6?.78:.37)*k;
        const u=x+r*Math.sin(angle),v=z+r*Math.cos(angle);
        if(j<3)add(trunk,wood,0x885439,x+.4*k*Math.sin(angle),.3+H-.55*k,z+.4*k*Math.cos(angle),.084*k,1.5*k,.084*k,angle,0,.68);
        const size=(.65+random(i*23+j)*.35)*k;
        add(crown,foliage,palette[Math.floor(j/3)],u,.3+H+(j*.175-.24)*k,v,size,size*1.07,size,angle,.35);
      }
    }
    for(let j=0;j<5;j++){
      const theta=i+j*2.4,px=x+.83*k*Math.sin(theta),pz=z+.83*k*Math.cos(theta);
      add(shrub,foliage,j%2?0x5c9949:0x91ac46,px,.43,pz,.35*k,.33*k,.41*k,theta);
      if(i%3===0)add(shrub,wood,j%2?0xffb04d:0xf78d79,px,.43+.3*k,pz,.115,.108,.116);
    }
  }
  for(const {geo,material,parts} of batches.values()){
    const mesh=new T.InstancedMesh(geo,material,parts.length);
    parts.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
    mesh.castShadow=mesh.receiveShadow=material!==shadowMat;
    world.add(mesh);
    if(material!==shadowMat)action(mesh,geo===cube?'look:House':'look:Tree');
    else mesh.raycast=()=>{};
  }
  return {shadowMap,tick(t){wind.value=t;},night(on){windows.emissive.set(on?0xffaf57:0x06161b);windows.emissiveIntensity=on?1.6:.35;}};
}

export function coupe() {
  const car=new T.Group();
  function part(geo,color,x,y,z,glow=0){
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.37,metalness:.18,emissive:glow}));
    m.position.set(x,y,z);m.castShadow=true;car.add(m);return m;
  }
  const panel=(w,h,d,r,...args)=>part(new RoundedBoxGeometry(w,h,d,2,r),...args);
  const paint=0xf09535,black=0x202c3b;
  panel(1.31,.52,2.54,.19,paint,0,.51,0);
  panel(1.34,.14,2.48,.06,black,0,.306,0);
  panel(1.12,.61,1.5,.23,0x263e50,0,.82,-.12);
  panel(1.08,.12,1.2,.06,paint,0,1.111,-.14);
  for(const side of [-1,1]){
    panel(.06,.41,.085,.02,paint,side*.55,.91,-.22);
    panel(.18,.11,.16,.04,paint,side*.64,.83,.35);
    panel(.32,.105,.07,.03,0xffefc4,side*.4,.61,1.243,0xffc577);
    panel(.42,.11,.055,.02,0xcf3024,side*.35,.59,-1.252,0xbf2012);
    for(const z of [-.79,.8]){
      const pivot=new T.Group();pivot.position.set(side*.621,.263,z);pivot.name='wheel';car.add(pivot);
      for(const [r,width,color] of [[.26,.18,0x1c222b],[.17,.192,0xb7cbd0],[.105,.20,black]]){
        const m=part(new T.CylinderGeometry(r,r,width,20),color,0,0,0);
        m.rotation.z=Math.PI/2;pivot.add(m);
      }
      for(let j=0;j<3;j++){
        const spoke=panel(.018,.255,.033,.008,0xd8d9d6,side*.106,0,0);spoke.rotation.x=j*Math.PI/3;pivot.add(spoke);
      }
    }
  }
  panel(.49,.145,.05,.023,black,0,.47,1.275);
  panel(.31,.102,.05,.013,0xf4e4b9,0,.42,-1.257);
  return car;
}
export function roll(car,speed,dt){
  for(const node of car.children)if(node.name==='wheel')node.rotation.x+=speed*dt/(.26*car.scale.x);
}
