import * as T from 'three';
import {sampleCurve} from './navigation.js';
import {cityHeight,SEA} from './coast.js';

// Coordinates are shared with the geometry. Loops have continuous joins at
// intersections and a separate, pedestrian-only connection to each runway.
export function districtMap(kind,rng){
  const gulf=kind==='qatar',c=document.createElement('canvas');
  c.width=c.height=2048;
  const p=c.getContext('2d');
  p.fillStyle=gulf?'#e9c28d':'#75a45b';p.fillRect(0,0,2048,2048);
  for(let i=0;i<48000;i++){
    p.fillStyle=gulf?['#edcd9b','#fce3ba','#ba8a56'][i%3]:['#51864e','#427b51','#aec860'][i%3];
    p.globalAlpha=.12+.25*rng();
    p.fillRect(2048*rng(),2048*rng(),2+rng()*8,1+rng()*3);
  }
  p.globalAlpha=1;p.scale(2048/84,2048/84);p.translate(42,42);
  p.lineJoin=p.lineCap='round';
  const streets=(gulf?[
    [[0,-8],[-7,-8],[-12,-6],[-12,1],[-11,6],[-6,8],[0,5],[1,-2],[0,-8]],
    [[0,-8],[2,-14],[7,-15],[9,-13],[6,-7],[6,-2],[1,-2]]
  ]:[
    [[1,2],[1,-6],[1,-14],[-9,-14],[-18,-13],[-19,-5],[-16,1],[-9,3],[1,2]],
    [[1,2],[1,10],[6,12],[11,9],[11,1],[11,-8],[9,-13],[1,-14]]
  ]).map(path=>sampleCurve(path,.25));
  const walks=(gulf?[
    [[9,-13],[15,-13],[21,-12],[24,-9]],
    [[-19,-13],[-19,-4],[-19,5],[-16,8],[-11,6]],
    [[-19,-13],[-13,-13],[-12,-6]], [[-19,-6.5],[-12,-6.5]],
    [[-12,4],[-6,4.6],[.5,3]], [[-7,-8],[-7,-10.7]],
    [[-3,-8],[-4,-2],[1,-2]],[[6,-2],[9,2],[15,2],[21,0],[23,-2]],
    [[-6,8],[-3,11],[-5,14],[-8,14]],[[9,2],[7,8],[5,13]]
  ]:[
    [[-8,14],[-4,14],[1,10]], [[-9,3],[-10,-1]],
    [[-9,3],[-12,7],[-15.45,7]],[[1,8],[6,8.4],[11,8]], [[1,2],[3,3.7],[6,4],[9,3.7],[11,2]],
    [[1,-6],[6,-6],[11,-6]],[[1,2],[6,2],[11,2]],[[6,2],[6,-2],[6,-6]],
    [[6,12],[6,17],[10,19]],[[11,1],[17,1],[20,5]],
    [[-18,-13],[-22,-9],[-21,-3],[-16,1]]
  ]).map(path=>sampleCurve(path,.25));
  function line(path,w,color){
    p.beginPath();for(const point of path)p.lineTo(...point);
    p.lineWidth=w;p.strokeStyle=color;p.stroke();
  }
  for(const [w,col] of [[1.82,'#a38361'],[1.7,'#f4dcad'],[1.45,gulf?'#e3be8d':'#c89268']])
    for(const path of walks)line(path,w,col);
  for(const [w,col] of [[3.85,'#947e68'],[3.74,'#eed8b0'],[3.16,'#fff0cc'],[2.94,'#434955'],[2.58,'#515863']])
    for(const path of streets)line(path,w,col);
  p.setLineDash([.86,1.25]);
  for(const path of streets)line(path,.068,'#ffe6a9');
  p.setLineDash([]);
  for(const [x,z] of gulf?[[-6,4.6],[15,2],[-7,-10.7],[5,13]]:[[-15.45,7],[6,8.4],[6,-2],[10,19]]){
    for(const [rad,col] of [[1.78,'#b08058'],[1.67,'#f8e4c6'],[1.46,'#c59464'],[1.4,'#f3ce98']]){
      p.beginPath();p.arc(x,z,rad,0,Math.PI*2);p.fillStyle=col;p.fill();
    }
    for(let i=0;i<16;i++){
      p.save();p.translate(x,z);p.rotate(i*Math.PI/8);
      p.fillStyle=i%2?'#d08b5f':'#659e93';p.fillRect(-.08,.72,.16,.54);p.restore();
    }
  }
  p.fillStyle='#b19b80';p.fillRect(-16.32,12.75,6.53,5.7);
  p.fillStyle='#dfc9a7';p.fillRect(-16.2,12.92,6.4,5.38);
  p.fillStyle='#515361';p.fillRect(-9.85,10,3.7,15);
  for(const s of [-1,1]){
    p.fillStyle='#eee9cc';p.fillRect(-8+s*1.6,10.25,.07,14.5);
    for(let i=0;i<6;i++)p.fillRect(-9.27+i*.46,17.5+s*6-.48,.23,.96);
  }
  for(let j=12;j<=23;j+=2)p.fillRect(-8.06,j,.12,1);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return map;
}

export function canWalk(kind,blocks,x,z){
  return cityHeight(kind,x,z)>SEA+.23&&!blocks.some(([cx,cz,rx,rz])=>
    rz ? Math.abs(x-cx)<rx+.28&&Math.abs(z-cz)<rz+.28 : Math.hypot(x-cx,z-cz)<rx+.28);
}

export function cityLife(scene,gulf){
  const updates=[],lights=[];
  function lamp(color,intensity){
    const mat=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.18});
    lights.push([mat,intensity]);return mat;
  }
  const amber=lamp(0xffcb7b,2.3),turquoise=lamp(0x4feada,1.65);
  const add=(g,geo,mat,x,y,z)=>{
    const m=new T.Mesh(geo,mat);g.add(m);m.position.set(x,y,z);m.castShadow=true;return m;
  };
  const position=new T.Object3D();
  function instances(geo,mat,list){
    const mesh=new T.InstancedMesh(geo,mat,list.length);
    list.forEach(([x,y,z,w,h,d,angle=0],i)=>{
      position.position.set(x,y,z);position.scale.set(w,h,d);position.rotation.y=angle;
      position.updateMatrix();mesh.setMatrixAt(i,position.matrix);
    });
    scene.add(mesh);return mesh;
  }
  const windows=[],bulbs=[];
  if(gulf){
    const white=new T.MeshStandardMaterial({color:0xfff0cd,side:T.DoubleSide});
    const teak=new T.MeshStandardMaterial({color:0x693f2a});
    for(let i=0;i<7;i++){
      const g=new T.Group(),small=i>2;
      scene.add(g);
      g.position.set(small?12.6+(i-3)*1.51:-26-(i%2)*1.8,SEA,small?-6+(i%2)*1.4:-10+i*8);
      g.scale.setScalar(small?.47:.92);g.rotation.y=small?-.3:.45+.38*i;
      const hull=add(g,new T.SphereGeometry(1,18,10),small?white:teak,0,.15,0);
      hull.scale.set(.59,.42,2.04);
      add(g,new T.BoxGeometry(.87,.16,2.42),teak,0,.46,0);
      add(g,new T.CylinderGeometry(.037,.059,3.6,8),teak,0,2.17,-.58);
      const sail=new T.BufferGeometry();
      sail.setAttribute('position',new T.Float32BufferAttribute([0,3.94,-.6,.32,1.9,.72,0,.8,-.6,0,.8,-.6,.32,1.9,.72,0,1,1.8],3));sail.computeVertexNormals();
      add(g,sail,white,0,0,0);
      add(g,new T.SphereGeometry(.086,8,5),amber,0,4,-.58);
      updates.push(t=>{g.position.y=SEA+.058*Math.sin(1.65*t+i);g.rotation.z=.052*Math.sin(t*1.42+i);g.rotation.x=.027*Math.cos(t+i);});
    }
  }else{
    // Steam fades as it rises. The particles share a single buffer and shader.
    const points=new T.BufferGeometry(),v=[];
    for(const [x,z,h] of [[-11,-20,8],[-6,-20,10.4],[-1,-20,12.5],[4,-20,9.8]])
      for(let j=0;j<15;j++)v.push(x,h,z,j/15);
    points.setAttribute('position',new T.Float32BufferAttribute(v.flatMap((n,i)=>i%4===3?[]:[n]),3));
    points.setAttribute('phase',new T.Float32BufferAttribute(v.filter((n,i)=>i%4===3),1));
    const mist=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0}},
      vertexShader:`attribute float phase;uniform float time;varying float age;
        void main(){age=fract(phase+time*.143);vec3 p=position+vec3(age*age*6.+.23*sin(14.*age),age*6.,.35*sin(17.*age));
          vec4 eye=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*eye;
          gl_PointSize=clamp((.65+age*2.7)*1024./max(1.,-eye.z),1.,150.);}`,
      fragmentShader:`varying float age;
        void main(){float a=1.-smoothstep(.03,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(.96,.92,.84,a*(1.-age)*.34);}`});
    const steam=new T.Points(points,mist);steam.frustumCulled=false;scene.add(steam);
    updates.push(t=>mist.uniforms.time.value=t);
    const jets=[];
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      for(let j=0;j<8;j++)jets.push([a,j/8]);
    }
    const drops=new T.InstancedMesh(new T.SphereGeometry(.043,6,4),turquoise,jets.length);
    drops.frustumCulled=false;scene.add(drops);
    updates.push(t=>{
      jets.forEach(([a,phase],i)=>{
        const u=(t*1.2+phase)%1;
        drops.setMatrixAt(i,position.matrix.makeTranslation(6+Math.cos(a)*1.3*u,.55+3.6*u*(1-u),-2+Math.sin(a)*1.3*u));
      });
      drops.instanceMatrix.needsUpdate=true;
    });
  }
  return {windows,bulbs,finish(){
    if(windows.length)instances(new T.BoxGeometry(),amber,windows);
    if(bulbs.length)instances(new T.SphereGeometry(1,8,6),amber,bulbs);
  },tick(t){for(const update of updates)update(t);},night(on){for(const [mat,power] of lights)mat.emissiveIntensity=on?power:.12;}};
}
