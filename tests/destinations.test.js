import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {journeys} from '../src/journeys.js';
import {addDestinationScenery} from '../src/destination-scenery.js';
import {route} from '../src/streets.js';

test('all photo stops and tea counters are reachable from the airstrip',t=>{
  // Only the 2D paint operations are stubbed. Build the actual terrain,
  // scenery and collision list used by the renderer.
  const context=new Proxy({},{get:()=>()=>{}});
  globalThis.document={createElement:()=>({getContext:()=>context})};
  t.after(()=>{delete globalThis.document;});
  for(const trip of Object.values(journeys)){
    const scene=new Group();
    const region=addDestinationScenery(scene,trip);
    region.night(true);
    region.tick(1);
    const start={x:-4,z:14};
    assert.ok(region.walkable(start.x,start.z));
    for(const {spot:[x,z],title,name} of [...trip.views,trip.tea]){
      assert.ok(region.walkable(x,z),title||name);
      const path=route(start,{x,z},(a,b)=>!region.walkable(a,b));
      assert.ok(path.length,title||name);
    }
    const [x,z]=trip.tea.counter;
    assert.equal(region.walkable(x,z),false);
    assert.ok(Math.hypot(x-trip.tea.spot[0],z-trip.tea.spot[1])<3.3);
    assert.equal(region.walkable(41,41),false);
    assert.ok(scene.getObjectByName('island-ground'));
  }
});
