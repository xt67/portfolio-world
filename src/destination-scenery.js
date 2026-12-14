import * as T from 'three';
import {addCityLandmarks} from './city-landmarks.js';
import {landscape} from './terrain.js';
import {districtMap,cityLife,canWalk} from './districts.js';

function generator(seed) {
  let n = seed;
  return () => ((n = Math.imul(1664525,n) + 1013904223 >>> 0) / 4294967296);
}
// Scenery shares a single vertex-colour material and a single draw call. This
// lets the facades have actual eaves, windows and beams even on mobile GPUs.
function drawingKit() {
  const positions=[], colors=[], normals=[];
  const shade=new T.Color(), matrix=new T.Matrix4(), rotation=new T.Quaternion();
  const pos=new T.Vector3(), scale=new T.Vector3(), vert=new T.Vector3(), normal=new T.Vector3();
  const normalMatrix=new T.Matrix3(), euler=new T.Euler();
  const meshes = {
    box:new T.BoxGeometry(1,1,1), dome:new T.SphereGeometry(1,12,7,0,Math.PI*2,0,Math.PI/2),
    leaf:new T.IcosahedronGeometry(1,1), rock:new T.IcosahedronGeometry(1,0),
    pole:new T.CylinderGeometry(1,1,1,10), taper:new T.CylinderGeometry(.73,1,1,12),
    cone:new T.ConeGeometry(1,1,10)
  };
  function shape(key,x,y,z,sx,sy,sz,color,rx=0,ry=0,rz=0) {
    const geo=meshes[key];
    rotation.setFromEuler(euler.set(rx,ry,rz));
    matrix.compose(pos.set(x,y,z),rotation,scale.set(sx,sy,sz));
    normalMatrix.getNormalMatrix(matrix);
    shade.set(color);
    const p=geo.attributes.position,n=geo.attributes.normal;
    const count=geo.index?.count ?? p.count;
    for(let i=0;i<count;i++){
      const j=geo.index?geo.index.getX(i):i;
      vert.fromBufferAttribute(p,j).applyMatrix4(matrix);
      normal.fromBufferAttribute(n,j).applyMatrix3(normalMatrix).normalize();
      positions.push(vert.x,vert.y,vert.z);normals.push(normal.x,normal.y,normal.z);
      colors.push(shade.r,shade.g,shade.b);
    }
  }
  function triangle(a,b,c,color) {
    const u=new T.Vector3().subVectors(b,a),v=new T.Vector3().subVectors(c,a);
    const n=u.cross(v).normalize();shade.set(color);
    for(const p of [a,b,c]){
      positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);colors.push(shade.r,shade.g,shade.b);
    }
  }
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  function quad(a,b,c,d,color){triangle(v(...a),v(...b),v(...c),color);triangle(v(...a),v(...c),v(...d),color);}
  function beam(a,b,width,color){
    const delta=v(...b).sub(v(...a)), length=delta.length();
    const q=new T.Quaternion().setFromUnitVectors(v(0,1,0),delta.normalize());
    const r=new T.Euler().setFromQuaternion(q);
    shape('pole',(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,width,length,width,color,r.x,r.y,r.z);
  }
  function finish(scene){
    const geometry=new T.BufferGeometry();
    for(const [key,array] of [['position',positions],['color',colors],['normal',normals]])geometry.setAttribute(key,new T.Float32BufferAttribute(array,3));
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,side:T.DoubleSide});
    const scenery=new T.Mesh(geometry,material);scenery.castShadow=scenery.receiveShadow=true;scene.add(scenery);Object.values(meshes).forEach(g=>g.dispose());
    return material;
  }
  return {shape,triangle,quad,beam,finish};
}

export function addDestinationScenery(scene,trip){
  const kind=trip.feature, gulf=kind==='qatar',kit=drawingKit();
  const rng=generator(gulf?287:673);
  const ground=landscape(scene,kind,districtMap(kind,rng));
  const life=cityLife(scene,gulf);
  const nightLevel={value:0};
  const blocks=addCityLandmarks(scene,trip,ground.height,nightLevel);
  // Landing area under the parked aircraft.
  blocks.push([-8,16,1,3.7],[-8,16,4.4,.61]);
  const {shape,quad,beam}=kit;
  const b=(x,y,z,w,h,d,c,ry=0)=>shape('box',x,y,z,w,h,d,c,0,ry);

  const pole=(x,y,z,r,h,c)=>shape('pole',x,y,z,r,h,r,c);
  const leaf=(x,y,z,w,h,d,c,angle=0)=>shape('leaf',x,y,z,w,h,d,c,0,angle);
  const height=ground.height;

  function tree(x,z,size,conifer=false) {
    const y=height(x,z),s=size;
    blocks.push([x,z,.23*s]);
    beam([x,y,z],[x+.12*s,y+2.2*s,z],.19*s,'#715e48');
    if(conifer){
      for(let i=0;i<3;i++)shape('cone',x,y+(1.65+i*.83)*s,z,(1.26-i*.21)*s,(2.5-i*.38)*s,(1.13-i*.19)*s,['#45675d','#557769','#6b8b74'][i]);
    } else {
      for(let i=0;i<5;i++){
        const a=i*2.4,d=i?.67:0;
        leaf(x+Math.cos(a)*d*s,y+(2.7-(i?.38:0))*s,z+Math.sin(a)*d*s,1.1*s,.88*s,1.07*s,(x>11&&z>1?['#e77936','#a93f27','#ed8335','#d44b2d','#e99844']:['#558642','#21664a','#71a23a','#468748','#90ab43'])[i],a);
      }
    }
  }
  function palm(x,z,s){
    blocks.push([x,z,.21*s]);
    const y=height(x,z),top=[x+.35*s,y+3.8*s,z+.12*s];
    beam([x,y,z],top,.16*s,'#977651');
    for(let i=0;i<15;i++){
      const a=i*.419+rng()*.3,dx=Math.cos(a)*s,dz=Math.sin(a)*s,c=i%2?'#638765':'#477661';
      const mid=[top[0]+dx*1.12,top[1]+(.48+.42*Math.sin(i*5))*s,top[2]+dz*1.12];
      const tip=[top[0]+dx*2.2,top[1]-.42*s,top[2]+dz*2.2];
      const flank=[mid[0]-.23*dz,mid[1]-.1*s,mid[2]+.23*dx];
      const side=[mid[0]+.23*dz,mid[1]-.1*s,mid[2]-.23*dx];
      quad(top,flank,tip,mid,c);quad(top,mid,tip,side,c);
    }
  }
  function roof(x,y,z,w,d,h,c){
    const l=x-w/2,r=x+w/2,f=z+d/2,k=z-d/2;
    quad([l,y,f],[x,y+h,f],[x,y+h,k],[l,y,k],c);
    quad([x,y+h,f],[r,y,f],[r,y,k],[x,y+h,k],c);
    kit.triangle(new T.Vector3(l,y,f),new T.Vector3(r,y,f),new T.Vector3(x,y+h,f),c);
    kit.triangle(new T.Vector3(r,y,k),new T.Vector3(l,y,k),new T.Vector3(x,y+h,k),c);
  }

  const cream='#ffe6bc',wood='#72432f',glass='#284955',steel='#486873';
  function building(x,z,w,d,floors,tint,market=false){
    const y=height(x,z),h=floors*1.68,face=z+d/2;
    blocks.push([x,z,w/2,d/2]);
    b(x,y+h*.5-.29,z,w,h+.58,d,tint);
    b(x,y+h,z,w+.28,.18,d+.26,cream);
    b(x,y+.16,z,w+.12,.35,d+.12,wood);
    for(let j=0;j<floors;j++){
      const v=y+j*1.68;
      for(const side of [-1,1]){
        for(const offset of [-.28,0,.28]){
          const entry=!j&&!offset;
          const cx=x+w*offset,cz=z+side*(d/2+.048);
          b(cx,v+.82,cz,.82,entry?1.64:1.02,.12,cream);
          b(cx,v+.82,cz+.07*side,.67,entry?1.6:.86,.06,entry?wood:glass);
          if(!entry&&rng()<.43)life.windows.push([cx,v+.82,cz+.112*side,.56,.74,.024]);
          b(cx,v+.82,cz+.14*side,.046,entry?1.62:.88,.05,wood);
          b(cx,v+1.37,cz+.12*side,.88,.09,.36,wood);
        }
        for(const shift of [-.24,.24]){
          b(x+side*(w/2+.04),v+.85,z+shift*d,.14,.98,.82,cream);
          b(x+side*(w/2+.12),v+.84,z+shift*d,.045,.81,.64,glass);
          b(x+side*(w/2+.18),v+1.37,z+shift*d,.48,.09,.89,wood);
        }
      }
      if(j>0){
        b(x,v+.02,face+.28,w+.1,.13,.71,cream);
        b(x,v+.52,face+.61,w,.075,.07,wood);
        for(let i=0;i<=12;i++)b(x-w*.5+w*i/12,v+.26,face+.61,.036,.51,.04,wood);
      }
    }
    if(market){
      for(let i=0;i<11;i++){
        const cx=x+(i-5)*w/11,col=i%2?cream:z<0?'#9a3548':'#128079';
        shape('box',cx,y+1.61,face+.55,w/11,.08,1.15,col,.21);
        b(cx,y+1.41,face+1.08,w/11,.18,.055,col);
        if(i%2===0)b(cx,y+h-.08,face+.18,.09,.1,.56,wood);
      }
      for(const dx of [-.34,.34]){
        b(x+w*dx,y+.32,face+.45,.94,.61,.7,wood);
        for(let j=0;j<8;j++)shape('rock',x+w*dx+(j%4-1.5)*.2,y+.675,face+.3+.26*Math.floor(j/4),.115,.15,.11,dx>0?'#db812e':'#87a444');
        blocks.push([x+w*dx,face+.45,.46,.35]);
      }
    }
    return y+h;
  }
  function lantern(x,z){
    const y=height(x,z);
    pole(x,y+1.17,z,.043,2.34,steel);
    pole(x,y+.18,z,.124,.41,steel);
    pole(x,y+2.38,z,.215,.09,wood);
    shape('cone',x,y+2.98,z,.36,.27,.36,steel);
    life.bulbs.push([x,y+2.62,z,.165,.254,.165]);
    blocks.push([x,z,.14]);
  }
  // Marker lights and a short taxiway at the airstrip.
  for(const x of [-10.06,-5.94])for(let z=11;z<=24;z+=2){
    pole(x,.025,z,.054,.19,steel);life.bulbs.push([x,.15,z,.069,.069,.069]);
  }
  if(gulf){
    // A timber corniche with moorings and three shaded souq courtyards.
    for(let i=0;i<86;i++)b(-20.38,-.06,-13+i*.24,1.84,.12,.23,'#bd8350');
    for(let i=0;i<=10;i++){
      const z=-13+i*2.04;
      pole(-21.19,-.43,z,.087,2.42,wood);
      if(i)beam([-21.19,.62,z-2.04],[-21.19,.62,z],.035,wood);
    }
    blocks.push([-21.19,-2.8,.09,10.3]);
    for(const z of [-10,-3,3]){
      const top=building(-15.78,z,3.73,3.24,z===-3?2:1,z<0?'#d7a367':'#eeb982',true);
      if(z!==3){
        const x=-15.88;
        b(x,top+.76,z,1.52,1.6,1.48,cream);
        for(const s of [-1,1])for(const a of [-.36,0,.36]){
          b(x+a,top+1.18,z+s*.75,.23,.61,.05,wood);
          b(x+s*.77,top+1.18,z+a,.05,.61,.23,wood);
        }
        b(x,top+1.62,z,1.78,.14,1.78,'#a46939');
        b(x,top+1.77,z,1.64,.21,1.64,cream);
      }
    }
    for(const [x,z] of [[-10,-2],[-9,4],[-9,0],[-19,-16],[-13,-17],[-4,-11],[4,-5],[4,-11],[8,.2],[13,4],[19,3],[22,-15],[-16,11],[1,10],[3,14],[1,20],[20,10],[-22,16]])
      palm(x,z,.72+rng()*.43);
    for(const [x,z] of [[-20,-12],[-20,-6],[-20,0],[-20,6],[-10,-5],[-5,-6],[4,-9],[9,4],[15,4],[20,2]])lantern(x,z);
    for(const x of [14,17])for(let j=0;j<10;j++)b(x,-1.14,-2.5-j*.26,.66,.095,.25,wood);
    for(const x of [14,17])for(const z of [-2.5,-4.8])pole(x,-1.12,z,.068,1.28,wood);
    // Sail shades, slatted seats and lanterns along the Corniche.
    for(const z of [-9,-3,3]){
      const corners=[[-21.1,3.4,z-1.8],[-18.5,2.7,z-1.8],[-18.5,3.4,z+1.8],[-21.1,2.7,z+1.8]];
      for(const [i,[x,y,cz]] of corners.entries()){
        beam([x,-.35,cz],[x,y+.14,cz],.048,steel);
        blocks.push([x,cz,.07]);
        const p=corners[(i+1)%4];
        kit.triangle(new T.Vector3(x,y,cz),new T.Vector3(...p),new T.Vector3(-19.8,2.72,z),i%2?'#f6e1af':'#fff2d3');
      }
      for(let j=0;j<4;j++)b(-20.89+.12*j,.43,z,.1,.09,1.9,wood);
      for(const dz of [-.7,.7])b(-20.7,.17,z+dz,.4,.46,.12,steel);
      blocks.push([-20.7,z,.25,.95]);
    }
    // A stepped, arcaded base connects the West Bay towers to the street.
    for(const [x,z,w] of [[-14,-18,7.6],[.4,-18.6,9.4],[10.6,-16.9,6.7]]){
      b(x,.62,z,w,1.56,1.65,'#4c7278');
      b(x,1.46,z+.22,w+.38,.18,2.28,cream);
      for(let j=0;j<=8;j++){
        const xx=x+w*(j/8-.5);
        b(xx,.64,z+1.12,.12,1.58,.16,cream);
        if(j<8)life.windows.push([xx+w/16,.78,z+.84,w/8-.16,.98,.04]);
      }
      blocks.push([x,z,w/2,1.17]);
    }
    // Low garden walls and clipped hedges mark the approach to Lusail.
    for(const x of [-10.45,-4.15]){
      b(x,.22,-10,1,.54,2.68,cream);
      for(let i=0;i<5;i++)leaf(x,.56,-11+i*.5,.51,.4,.43,i%2?'#478553':'#6c994b');
      blocks.push([x,-10,.53,1.34]);
    }
  }else{
    // Sheds, clerestories, pipe racks, stacks and a connecting gantry.
    for(const [x,z,w] of [[-10,-19,10.5],[2,-19,11.5],[13,-16,5.1]]){
      blocks.push([x,z,w/2,2.23]);
      b(x,1.34,z,w,4.1,4.4,'#a64e35');
      for(let j=0;j<3;j++)roof(x-w/3+j*w/3,3.38,z,w/3,4.7,.94,steel);
      for(let j=0;j<11;j++){
        const xx=x+w*(j-5)/11;
        b(xx,1.66,z+2.22,.11,3.53,.14,'#ebbd8d');
        for(let row=0;row<2;row++){
          b(xx+.19,1.2+row*1.36,z+2.29,.29,.79,.08,glass);
          if((j+row)%3===0)life.windows.push([xx+.19,1.2+row*1.36,z+2.34,.23,.71,.04]);
        }
      }
    }
    for(const [x,z,h] of [[-11,-20,8],[-6,-20,10.4],[-1,-20,12.5],[4,-20,9.8]]){
      shape('taper',x,h/2,z,.86,h,.86,'#9f4e39');
      for(let j=0;j<5;j++)pole(x,h-.38-j*.84,z,.66+j*.025,.44,j%2?'#af4226':'#e0d6b9');
      pole(x,h,z,.65,.1,steel);
      life.bulbs.push([x+.55,h+.06,z,.079,.088,.079]);
    }
    for(let i=0;i<=6;i++){
      const x=-14+i*3.6;
      pole(x,1.82,-16.45,.105,3.87,steel);
      if(i)beam([x-3.6,3.04,-16.45],[x,4.14,-16.45],.055,steel);
    }
    for(const y of [3,3.56,4.12])beam([-14,y,-16.45],[7.6,y,-16.45],.155,y===3?'#cc953d':'#80a3aa');
    blocks.push([-3.2,-16.45,11,.18]);
    for(const [x,z,n,col] of [[15,-9,3,'#ebaf83'],[15,-4,2,'#8ebeb5'],[15,5,2,'#f4be79'],[15,11,3,'#efa688'],[20,-7,3,'#e9c395'],[20,-2,2,'#cc7758'],[20,9,2,'#e5d79a'],[20,15,1,'#e2ad75']]){
      const top=building(x,z,3.51,3.51,n,col);
      roof(x,top+.08,z,3.96,3.97,1.04,'#ae4129');
      for(let j=-5;j<=5;j++)for(const side of [-1,1])
        beam([x,top+1.16,z+.36*j],[x+side*1.99,top+.106,z+.36*j],.041,'#dc7051');
    }
    for(const [x,z] of [[-13.4,5],[-17,11],[-11.9,11],[-3,6],[-3,10],[3,14],[4,17],[10,16],[13,15],[18,13],[18,4],[18,7],[13,-1],[8,-9],[4,-10],[3.6,-4.5],[8.4,-4.5],[3.5,.5],[8.5,.5],[-2,-7],[-2,-11],[-12,0],[-22,-2]])tree(x,z,(x>3&&x<9&&z> -5&&z<1?.44:.73)+rng()*.32);
    for(const [x,z] of [[-18,-1],[-12,5],[-6,1],[-1,5],[9,5],[9,-3],[3.6,-8],[9,-11],[3,7],[9,14]])lantern(x,z);
    for(let i=0;i<115;i++){
      const a=2.4*i,r=23.2+rng()*5.75,x=Math.cos(a)*r,z=Math.sin(a)*r;
      if(height(x,z)<.12||Math.abs(x+8)<6&&z>0||x>6&&x<13&&z>16)continue;
      tree(x,z,.59+rng()*.82,i%3!==0);
    }
    for(const [x,z] of [[-19,18],[-17,20],[-15,20.9],[-17,16],[-20,16],[-14,22],
      [-2,23],[1,22],[2,25],[.3,27],[4,26],[5.6,23],[8,24],[10,26],[9,22],
      [18,19],[20,18],[22,15],[24,11],[25,8],[26,5],[24,-4],[26,-2],[23,-9]]){
      if(height(x,z)>-.17)tree(x,z,.63+rng()*.5);
    }
    // A lakeside pavilion on a masonry plinth, with open arches facing
    // the inlet. The path passes through the centre of the pavilion.
    const px=-15.45,pz=7;
    pole(px,-.37,pz,2.02,.66,'#a25d43');
    for(let i=0;i<8;i++){
      const a=(i+.5)*Math.PI/4,x=px+1.73*Math.cos(a),z=pz+1.73*Math.sin(a);
      pole(x,1.12,z,.094,2.38,cream);
      pole(x,.17,z,.172,.44,'#b56143');
      pole(x,2.19,z,.19,.21,cream);
      blocks.push([x,z,.15]);
    }
    pole(px,2.39,pz,2.29,.17,cream);
    shape('cone',px,2.94,pz,2.36,1.12,2.36,'#a43d2b');
    pole(px,3.59,pz,.06,.52,'#dfab4b');
    // Red-clay flower borders and clipped greenery surround the garden.
    for(const s of [-1,1])for(const side of [-1,1]){
      for(let i=0;i<=10;i++){
        const a=.34+i*.089,x=6+s*3.6*Math.cos(a),z=-2+side*3.15*Math.sin(a);
        shape('rock',x,.17,z,.32,.33,.34,i%2?'#487434':'#659338');
        shape('rock',x,.46,z,.14,.13,.16,['#fc7447','#fdbf36','#fbe5ab'][i%3]);
        if(!(i%2))blocks.push([x,z,.27]);
      }
    }
    // Jubilee garden, fountain and flower beds.
    pole(6,.16,-2,1.73,.51,'#deac71');pole(6,.42,-2,1.55,.08,'#27b5b8');
    blocks.push([6,-2,1.73]);
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2+Math.PI/4,x=6+2.88*Math.cos(a),z=-2+2.88*Math.sin(a);
      pole(x,.09,z,.57,.33,'#ad6a42');
      for(let i=0;i<12;i++)shape('rock',x+.41*Math.cos(i*2.4),.33+.17*rng(),z+.4*Math.sin(i*2.4),.15,.18,.15,['#dc4f47','#f1a221','#f8de47'][i%3]);
      blocks.push([x,z,.54]);
    }
  }
  // A small arrivals shelter faces the runway with a paved apron.
  const ax=-14.3,az=15.6;
  b(ax,.88,az,3.3,2.04,4.62,gulf?'#d4a76a':'#ab5940');
  b(ax,1.95,az,4.86,.21,5.11,cream);
  b(ax+1.68,1.02,az,.08,1.44,4.36,glass);
  for(let i=-2;i<=2;i++){
    b(ax+1.76,1,az+i*.91,.12,1.94,.07,cream);
    life.windows.push([ax+1.73,1.18,az+i*.91,.04,.83,.77]);
  }
  for(const dz of [-2.19,2.19]){
    b(ax+2.32,.84,az+dz,.1,2.1,.1,steel);
    blocks.push([ax+2.32,az+dz,.1]);
  }
  blocks.push([ax,az,1.81,2.32]);
  kit.finish(scene);
  life.finish();
  return {height,blocks,walkable:(x,z)=>canWalk(kind,blocks,x,z),
    tick(t){life.tick(t);ground.tick(t);},night(on){nightLevel.value=Number(on);life.night(on);ground.night(on);}};
}
