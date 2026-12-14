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

test('aerial mode can render, resize and return to street level',async t=>{
  const {PerspectiveCamera,Scene}=await import('three');
  const {exploreDestination}=await import('../src/expedition.js');
  const controls=new Map();
  const querySelector=key=>{
    if(!controls.has(key))controls.set(key,{setAttribute(){},getAttribute:()=>''});
    return controls.get(key);
  };
  const {center:[x,z]}=journeys.Qatar;
  const group=new Group(),world=new Group();
  group.position.set(x,0,z);
  world.add(group);
  const camera=new PerspectiveCamera(42,16/9,.1,1750);
  const W={world,camera,avatar:new Group(),marker:{},town:{},scene:new Scene(),
    regions:new Map([['Qatar',{group,height:()=>0,walkable:()=>true,tick(){}}]]),
    lightRegion(){},animateAvatar(){},updateLight(){},renderer:{render(){}}};
  W.scene.fog={};
  globalThis.document={createElement:()=>({querySelector,setAttribute(){},remove(){}}),body:{append(){}},querySelector};
  globalThis.matchMedia=()=>({matches:true});
  t.after(()=>{
    for(const key of ['innerWidth','innerHeight','document','matchMedia'])delete globalThis[key];
  });
  let view;
  const trip=exploreDestination(W,'Qatar',()=>{},(...args)=>{view=args;});
  for(const [width,height] of [[1920,1055],[390,844]]){
    globalThis.innerWidth=width;
    globalThis.innerHeight=height;
    camera.aspect=width/height;
    querySelector('.aerial').onclick();
    trip.tick(.016,new Set(),...view);
    assert.ok(camera.position.y>85);
    querySelector('.aerial').onclick();
    trip.tick(.016,new Set(),...view);
    assert.ok(camera.position.y<6);
  }
  trip.dispose();
  assert.equal(camera.view.enabled,false);
});

