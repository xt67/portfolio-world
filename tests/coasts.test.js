import test from 'node:test';
import assert from 'node:assert/strict';
import {journeys} from '../src/journeys.js';
import {SEA,townHeight,riverHeight,cityHeight} from '../src/coast.js';
import {riverX,roads} from '../src/navigation.js';

test('both river mouths descend to sea level without a step',()=>{
  for(const dir of [-1,1]){
    let y=.335;
    for(let r=49;r<=95;r+=.1){
      const z=r*dir,h=riverHeight(riverX(z),z);
      assert.ok(Math.abs(y-h)<.14);y=h;
    }
    assert.ok(y<SEA);
  }
  for(const road of roads)for(const [x,z] of road.points)assert.equal(townHeight(x,z),.3);
});
test('beaches encircle the three islands and their outer skirts are submerged',()=>{
  for(const kind of ['home','qatar','jamshedpur']){
    const h=kind==='home'?townHeight:(x,z)=>cityHeight(kind,x,z);
    for(let i=0;i<180;i++){
      const a=i*Math.PI/90,r=kind==='home'?107:42;
      const sample=t=>h(t*Math.cos(a),t*Math.sin(a));
      assert.ok(sample(r)<SEA,kind+' seafloor');
      let shallows=false;
      for(let d=r;d>0;d-=.1){
        if(Math.abs(sample(d)-SEA)<.16){shallows=true;break;}
      }
      assert.ok(shallows,kind+' shallows');
    }
  }
});
test('the marina opens into the Gulf, and the landing strips, viewpoints and tea stalls are dry',()=>{
  for(let x=15;x<39;x+=.1)assert.ok(cityHeight('qatar',x,-6+.16*Math.max(0,x-19))<SEA);
  for(const {feature,views,tea} of Object.values(journeys)){
    for(const {spot} of [...views,tea])assert.ok(cityHeight(feature,...spot)>SEA+1);
    for(let z=10;z<=25;z+=.25)assert.ok(Math.abs(cityHeight(feature,-8,z)+.075)<.05);
  }
});

test('sand beyond both runways has a continuous cross slope',()=>{
  for(const kind of ['qatar','jamshedpur']){
    for(let z=26;z<38;z+=.25){
      for(let x=-19;x<5;x+=.1){
        assert.ok(Math.abs(cityHeight(kind,x+.1,z)-cityHeight(kind,x,z))<.12);
      }
    }
  }
});
