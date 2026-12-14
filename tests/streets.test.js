import test from 'node:test';
import assert from 'node:assert/strict';
import {roads, paths, locations, makeScenery, nearestRoad, terrainAllows, blockedByObjects, bridges} from '../src/navigation.js';
import {route} from '../src/streets.js';

test('both ends of each street meet the connected network or the airport turnaround',()=>{
  const seen=new Set([roads[0]]);
  for(let i=0;i<roads.length;i++)for(const road of roads){
    const ends=[road.points[0],road.points.at(-1)];
    if(ends.some(point=>nearestRoad(...point,[...seen]).distance<.01))seen.add(road);
  }
  assert.equal(seen.size,roads.length);
  for(const road of roads)for(const point of [road.points[0],road.points.at(-1)]){
    if(road.name==='Airport approach' && point[0]===0 && point[1]===-51)continue;
    assert.ok(nearestRoad(...point,roads.filter(other=>other!==road)).distance<.01,road.name);
  }
  for(const walk of paths.slice(0,locations.length))
    assert.ok(nearestRoad(...walk.points.at(-1)).clearance<0,walk.name);
});

test('pedestrian routes to both banks avoid water, scenery, and the deck rails',()=>{
  const {houses,trees,lamps}=makeScenery();
  const objects=[...houses,...trees.map(t=>({...t,r:t.scale*.65})),...lamps.map(l=>({...l,r:.25})),
    ...bridges.flatMap(b=>[-1,1].map(side=>({x:b.x,z:b.z+side*(b.width/2-.15),w:b.length,d:.18})))];
  const blocked=(x,z)=>!terrainAllows(x,z,.4)||blockedByObjects(x,z,objects);
  for(const {x,z,id} of locations){
    let a={x:0,z:5};
    const end={x,z:z+4.6},steps=route(a,end,blocked);
    assert.deepEqual(steps.at(-1),end,id);
    for(const next of steps){
      const count=Math.ceil(Math.hypot(next.x-a.x,next.z-a.z)/.32);
      for(let j=1;j<=count;j++)assert.ok(!blocked(a.x+(next.x-a.x)*j/count,a.z+(next.z-a.z)*j/count),id);
      a=next;
    }
  }
});
test('unreachable targets stop cleanly instead of walking in place',()=>{
  assert.deepEqual(route({x:0,z:0},{x:3,z:0},(x,z)=>Math.abs(x)>1||Math.abs(z)>1),[]);
});
