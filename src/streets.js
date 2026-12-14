import * as T from 'three';
import {roads, paths, bridges, nearestRoad} from './navigation.js';

// Composite all kerbs first and all carriageways second. Junctions share a
// surface, so a branch can never draw a kerb across a through street.
export function streets(world) {
  const size = 184;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = matchMedia('(pointer: coarse)').matches ? 2048 : 4096;
  const pen = canvas.getContext('2d');
  pen.scale(canvas.width / size, canvas.height / size);
  pen.translate(size / 2, size / 2);
  pen.lineJoin = pen.lineCap = 'round';
  const deck = road => bridges.find(b => road.points.every(p => p[1] === b.z));
  const spans = roads.flatMap(r => {
    const b = deck(r);
    if (!b) return [r];
    return [-1,1].map(sign => ({...r, points:[[b.x+sign*14,b.z],[b.x+sign*12.5,b.z]], bridge:true}));
  });
  function stroke({points,bridge},width,color) {
    pen.lineCap = bridge ? 'butt' : 'round';
    pen.beginPath();
    for(const [x,z] of points) pen.lineTo(x,z);
    pen.strokeStyle=color;
    pen.lineWidth=width;
    pen.stroke();
  }
  function disk(x,z,r,c) {
    pen.beginPath();pen.arc(x,z,r,0,Math.PI*2);pen.fillStyle=c;pen.fill();
  }
  for(const [extra,c] of [[.35,'#b59b79'],[.22,'#fff1cd'],[0,'#dfbf96']])
    for(const r of paths) stroke(r,r.width+extra,c);
  for(const [extra,c] of [[1.32,'#ad9982'],[1.19,'#e8d5b8'],[.3,'#f6e5c3'],[.1,'#363f4a'],[-.24,'#48525c'],[-.55,'#f3deb5'],[-.73,'#47515a']]){
    for(const r of spans) stroke(r,r.width+extra,c);
    disk(0,-51,4.3+extra/2,c);
  }
  for(const r of roads) {
    if(deck(r) || r.width<5) continue;
    const rest=roads.filter(o=>o!==r);
    let distance=0;
    for(let i=1;i<r.points.length;i++){
      const [x,z]=r.points[i], [u,v]=r.points[i-1];
      distance+=Math.hypot(x-u,z-v);
      if(distance<3.7) continue;
      distance=0;
      if(nearestRoad(x,z,rest).clearance<1.8 || Math.hypot(x,z+51)<5) continue;
      pen.save();pen.translate(x,z);pen.rotate(Math.atan2(z-v,x-u));
      pen.fillStyle='#ffe1a1';pen.fillRect(-.88,-.066,1.76,.132);pen.restore();
    }
  }
  // Short zebra crossings, aligned with the local tangent at pedestrian entrances.
  for (const path of paths) {
    if(path.name.endsWith("plaza walk"))continue;
    const {road,point:[x,z],heading}=nearestRoad(...path.points.at(-1));
    if (road.width<4 || nearestRoad(x,z,roads.filter(r=>r!==road)).clearance<2 || Math.hypot(x,z+51)<5) continue;
    pen.save();pen.translate(x,z);pen.rotate(-heading);
    pen.fillStyle='#f5ebd8';
    for(let a=-road.width/2+.6;a<road.width/2-.5;a+=.62) pen.fillRect(a,-.93,.33,1.86);
    pen.restore();
  }
  disk(0,-51,1.45,'#ffe3a9');disk(0,-51,1.31,'#48525c');
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const plane=new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshStandardMaterial({map,alphaTest:.45,roughness:.93}));
  plane.rotation.x=-Math.PI/2;plane.position.y=.39;plane.receiveShadow=true;
  world.add(plane);
}

// A bounded search around obstacles. Check diagonals and every shortcut against
// the same collision query as walking, including railings on the two bridges.
export function route(start,end,blocked) {
  const clear=(a,b)=>{
    const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.32);
    for(let i=1;i<=n;i++) if(blocked(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false;
    return true;
  };
  if(clear(start,end))return [end];
  const heap=[],cost=new Map();
  const id=(x,z)=>(z+100)*200+x+100;
  function push(p){
    let i=heap.length;
    while(i>0 && heap[(i-1)>>1].rank>p.rank){heap[i]=heap[(i-1)>>1];i=(i-1)>>1;}
    heap[i]=p;
  }
  function pop(){
    const first=heap[0],last=heap.pop();
    if(heap.length){
      let i=0;
      while(2*i+1<heap.length){
        let c=2*i+1;
        if(c+1<heap.length && heap[c+1].rank<heap[c].rank)c++;
        if(heap[c].rank>=last.rank)break;
        heap[i]=heap[c];i=c;
      }
      heap[i]=last;
    }
    return first;
  }
  push({x:start.x,z:start.z,g:0,rank:0});
  while(heap.length && cost.size<24000){
    const p=pop();
    if(p.g>cost.get(id(p.x,p.z)))continue;
    if(Math.hypot(end.x-p.x,end.z-p.z)<2 && clear(p,end)){
      const list=[end];
      for(let q=p;q.prev;q=q.prev)if(!clear(q.prev,list[0]))list.unshift({x:q.x,z:q.z});
      return list;
    }
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
      const x=Math.round(p.x)+dx,z=Math.round(p.z)+dz;
      const g=p.g+Math.hypot(x-p.x,z-p.z),key=id(x,z);
      if(g>=(cost.get(key)??Infinity)||blocked(x,z)||!clear(p,{x,z}))continue;
      cost.set(key,g);push({x,z,g,prev:p,rank:g+1.12*Math.hypot(x-end.x,z-end.z)});
    }
  }
  return [];
}
