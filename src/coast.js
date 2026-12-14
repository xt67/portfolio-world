import {LAND,insideLand,riverX} from './navigation.js';

export const SEA = -1.42;
export function ease(a,b,x) {
  const u=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return u*u*(3-2*u);
}
export const grain=(x,z)=>Math.sin(.51*x+.24*z)+.42*Math.sin(.77*z-.8*x)+.27*Math.cos(1.2*x+.54*z);
const edges=LAND.map(([x,z],i)=>{
  const [a,b]=LAND[(i+1)%LAND.length],dx=a-x,dz=b-z;
  return {x,z,dx,dz,k:1/(dx*dx+dz*dz)};
});

// Measure from the town boundary so the apron can extend without moving roads.
function townDistance(x,z){
  if(x*x+z*z<55*55)return -8;
  let best=Infinity;
  for(const edge of edges){
    const u=x-edge.x,v=z-edge.z;
    const t=Math.max(0,Math.min(1,(u*edge.dx+v*edge.dz)*edge.k));
    const d=(u-t*edge.dx)**2+(v-t*edge.dz)**2;
    if(d<best)best=d;
  }
  return Math.sqrt(best)*(insideLand(x,z)?-1:1);
}
export function townHeight(x,z){
  const d=townDistance(x,z);
  if(d<=0)return .3;
  // Alternate broad sand spits with narrow rocky points. Keep the mouths
  // of the river on a gentle grade all the way to the ocean.
  const exposed=ease(6,17,Math.abs(x-riverX(z)));
  const width=10.8+exposed*(3.4*Math.sin(.12*x+.105*z)+1.6*grain(.45*x,.45*z));
  const ridge=.34*exposed*ease(0,2,d)*(1-ease(2,5,d))*grain(x*.42,z*.42);
  return .3+ridge-2.55*ease(0,width,d)-.19*Math.max(0,d-width);
}
export function riverHeight(x,z){
  return townHeight(x,z)+.035;
}
export function cityHeight(kind,x,z){
  const gulf=kind==='qatar',a=Math.atan2(z,x),r=Math.hypot(x,z);
  // Doha has a long eastern spit and scalloped southern beaches. The
  // steel city has a broader northern ridge and an indented lakeshore.
  const limit=gulf
    ? 32.4+2.9*Math.cos(3*a-.38)+1.9*Math.sin(5*a)+1.15*Math.cos(8*a)
    : 32.8-2.6*Math.sin(3*a+1.6)+1.6*Math.sin(6*a-.3)+1.05*Math.cos(9*a);
  // Round the headland beyond the runway without cutting vertical strips
  // into the sand. Blend the two radii over a broad arc of the coast.
  const runway=ease(16,2,Math.abs(x+8))*ease(8,15,z);
  const headland=limit+Math.max(0,32.8-limit)*runway;
  const edge=r-headland+.46*grain(x*.81,z*.81);
  const beach=3.6+1.35*Math.sin(4*a+.5)+.56*Math.cos(9*a);
  const slope=2.69*ease(-beach,beach,edge)+.21*Math.max(0,edge-beach);
  const hill=(cx,cz,w,d,h)=>h*Math.exp(-(((x-cx)/w)**2+((z-cz+.23*(x-cx))/d)**2));
  let rise=0;
  if(gulf){
    // Open channel from the Pearl basin to the Gulf. Flat pads support the buildings.
    const bay=Math.hypot((x-15)/5.55,(z+6)/4.52);
    const mouth=ease(21,35,x);
    const channel=Math.abs(z+6-.16*Math.max(0,x-19)+mouth*.85*Math.sin(.55*x));
    const marina=Math.max(1-ease(.7,1.04,bay),ease(15,18,x)*(1-ease(1.65+mouth,2.65+3.8*mouth,channel)));
    const creek=ease(20.8,24,-x+.84*Math.sin(.24*z))*(1-ease(13,21,Math.abs(z)));
    rise=-3.4*Math.max(creek,marina);
    const dunes=hill(14,13,8,3,2.55)+hill(5,20,8,3,2.2)+hill(-20,19,5,3,1.55)+hill(7,5,5,3,.58);
    rise+=dunes*ease(1,4,z)*(1-ease(23,27,r))*(1-ease(-4,-6,x)*ease(-20,-16.5,x)*ease(6,10,z));
  }else{
    const hills=hill(-13,-26,8,4,5.7)+hill(5,-27,10,4,6.8)+hill(22,-17,6,6,4.8)
      +hill(-25,2,5,10,3.3)+hill(15,20,8,5,2.7);
    rise=hills*ease(21,26,r)*(1-ease(-4,.2,edge))*(1+.075*grain(x,z));
    // A sheltered lake cove on the west side of town.
    const cove=Math.hypot((x+23)/6,(z-7)/4.5);
    rise*=1-ease(3,6,z)*(1-ease(8,12,z))*ease(15,20,-x);
    rise-=3.7*Math.max(1-ease(.56,1.05,cove),ease(21,26,-x)*(1-ease(1.6,4.2+2.8*ease(26,33,-x),Math.abs(z-7-.78*Math.sin(.55*x)))));
  }
  return -.075+rise-slope;
}
export function beachWalk(x,z){
  return Math.abs(x-riverX(z))>4.32 && townHeight(x,z)>SEA+.22;
}
