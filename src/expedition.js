import * as T from 'three';
import {CHAI_SECONDS} from './avatar.js';
import {journeys} from './journeys.js';
import {addDestinationScenery} from './destination-scenery.js';
import {route} from './streets.js';

export function installDestinations(W){
  const regions=new Map();
  W.regions=regions;
  for(const [name,spec] of Object.entries(journeys)){
    const group=new T.Group();group.position.set(spec.center[0],0,spec.center[1]);W.world.add(group);
    regions.set(name,{group,...addDestinationScenery(group,spec)});
  }
  const light=W.night;
  W.night=on=>{
    light(on);
    for(const region of regions.values())region.night(on);
  };
}

export function exploreDestination(W,name,returnHome,setView){
  const spec=journeys[name],region=W.regions.get(name),{group,height,walkable}=region,avatar=W.avatar;
  group.add(avatar);avatar.visible=true;W.marker.visible=false;
  W.lightRegion(spec.center);
  const hidden=W.world.children.filter(o=>o.visible&&o!==group&&o!==W.town.plane);
  hidden.forEach(o=>o.visible=false);
  const ui=document.createElement('section');ui.className='destination-ui '+spec.feature;ui.setAttribute('aria-label',name);
  const tea=spec.tea.name.toLowerCase();
  ui.innerHTML=`<article class="island-card postcard">
    <small>${spec.chapter}</small><h1>${name}</h1>
    <div class="photo-controls"><button class="secondary previous" aria-label="Previous view">←</button>
    <div><span class="page-count"></span><strong></strong></div>
    <button class="secondary next" aria-label="Next view">→</button></div>
    <details><summary>Photo journal</summary><figure><img><figcaption></figcaption></figure><p>${spec.story}</p></details>
    <div class="tea-stop"><button class="secondary viewpoint">Walk here</button><button class="secondary tea-button">Visit the ${tea} stall</button><span role="status"></span></div>
    </article><nav class="island-actions"><button class="glass aerial" aria-pressed="false">Aerial view</button><button class="glass island-time"></button><button class="glass island-back">Fly home ↗</button></nav>
    <div class="island-guide">WASD or tap to walk · Drag to look around · Scroll to zoom</div>`;
  document.body.append(ui);
  const find=selector=>ui.querySelector(selector),status=find('[role=status]'),teaButton=find('.tea-button');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const time=find('.island-time'),theme=document.querySelector('#theme');
  function syncTime(){time.textContent=theme.getAttribute('aria-label').includes('night')?'☾ Night':'☀ Day';}
  time.onclick=()=>{theme.click();syncTime();};syncTime();
  let vista=null,steps=[],elapsed=0,cupTime=0,nearTea=false,photo=0,gait=0,first=true;
  const marker=new T.Mesh(new T.RingGeometry(.24,.34,32),new T.MeshBasicMaterial({color:0xfff0ad,side:T.DoubleSide}));
  marker.rotation.x=-Math.PI/2;marker.visible=false;group.add(marker);
  const aim=new T.Vector3(),focus=new T.Vector3(),eye=new T.Vector3(),direction=new T.Vector3();
  const {camera}=W;
  const previousClip=camera.near;
  camera.near=.11;camera.updateProjectionMatrix();
  W.scene.fog.near=35;W.scene.fog.far=132;
  function cancelWalk(){steps=[];marker.visible=false;}
  const aerial=find('.aerial');
  const overhead=[0,0,0];
  function setVista(target){
    vista=target;
    aerial.setAttribute('aria-pressed',String(vista===overhead));
    aerial.textContent=vista===overhead?'Back to street':'Aerial view';
  }
  aerial.onclick=()=>{
    cancelWalk();
    if(vista===overhead){setVista(null);setView(0,.32,7.8);}
    else {setVista(overhead);setView(-.32,1.03,128);}
  };
  function place([x,z],yaw,view=null){
    cancelWalk();cupTime=0;setVista(view?.aim||null);
    avatar.position.set(x,height(x,z)+.025,z);avatar.rotation.y=yaw+Math.PI;
    setView(yaw,view?.pitch??.32,view?.zoom??7.8);
    status.textContent='';
  }
  function showView(step){
    photo=(photo+step+spec.views.length)%spec.views.length;
    const view=spec.views[photo],img=find('img');
    img.src='/places/'+view.image+'.webp';img.alt=view.alt;
    find('figcaption').textContent=view.alt;
    find('.page-count').textContent='0'+(photo+1)+' / 0'+spec.views.length;
    find('.photo-controls strong').textContent=view.title;
    place(view.spot,view.yaw,view);
  }
  find('.previous').onclick=()=>showView(-1);find('.next').onclick=()=>showView(1);
  find('.viewpoint').onclick=()=>{
    const view=spec.views[photo];place(view.spot,view.yaw);find('details').open=false;
  };
  showView(0);
  function sip(){if(cupTime>0)return;cancelWalk();setVista(null);avatar.rotation.y=.3;cupTime=CHAI_SECONDS;status.textContent='Sipping '+tea+' at the stall.';}
  teaButton.onclick=()=>{if(nearTea){sip();return;}place(spec.tea.spot,0);find('details').open=false;};
  find('.island-back').onclick=returnHome;
  function tick(dt,keys,yaw,pitch,distance){
    elapsed+=dt;region.tick(reduced?0:elapsed);
    const axis=(a,b)=>Number(keys.has(a)||keys.has(b)),pos=avatar.position;
    let dx=axis('d','arrowright')-axis('a','arrowleft'),dz=axis('s','arrowdown')-axis('w','arrowup');
    if(dx||dz){cancelWalk();[dx,dz]=[dx*Math.cos(yaw)+dz*Math.sin(yaw),-dx*Math.sin(yaw)+dz*Math.cos(yaw)];}
    else if(steps.length){
      dx=steps[0].x-pos.x;dz=steps[0].z-pos.z;
      if(Math.hypot(dx,dz)<.08){steps.shift();dx=dz=0;if(!steps.length)marker.visible=false;}
    }
    const len=Math.hypot(dx,dz);
    let moving=false;
    if(len&&dt){
      if(vista){setVista(null);setView(yaw,.32,7.8);}
      const stride=Math.min(len,dt*5.1),x=pos.x+dx/len*stride,z=pos.z+dz/len*stride;
      if(walkable(x,z)){pos.x=x;pos.z=z;moving=true;}
      else if(dx&&walkable(x,pos.z)){pos.x=x;moving=true;}
      else if(dz&&walkable(pos.x,z)){pos.z=z;moving=true;}
      if(!moving)cancelWalk();
      pos.y=height(pos.x,pos.z)+.025;
      const angle=Math.atan2(dx,dz)-avatar.rotation.y;
      avatar.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*(reduced?1:1-Math.exp(-dt*18));
    }
    const near=Math.hypot(pos.x-spec.tea.counter[0],pos.z-spec.tea.counter[1])<3.3;
    if(near!==nearTea){nearTea=near;teaButton.textContent=near?'Drink '+tea:'Visit the '+tea+' stall';status.textContent='';}
    if(cupTime>0){cupTime=moving?0:Math.max(0,cupTime-dt);if(!cupTime)status.textContent='';}
    gait+=((moving?1:0)-gait)*(1-Math.exp(-dt*14));
    W.animateAvatar(reduced?0:elapsed,reduced?0:gait,false,cupTime?1-cupTime/CHAI_SECONDS:null);
    if(vista)focus.set(...vista);else focus.set(pos.x,pos.y+1.28,pos.z);
    direction.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    const mobile=innerWidth<=720;
    let d=Math.max(4,Math.min(distance,78));
    if(vista===overhead)d=Math.min(345,distance*Math.max(mobile?1.45:1,1/camera.aspect));
    else if(vista)d*=Math.min(2.8,Math.max(1,1.33/camera.aspect));
    else if(d<20){
      for(let t=.48;t<d;t+=.24){
        const x=pos.x+direction.x*t,z=pos.z+direction.z*t;
        if(!walkable(x,z)&&height(x,z)>-1.1&&focus.y+t*direction.y<height(x,z)+5){
          d=Math.max(1.4,t-.32);break;
        }
      }
    }
    W.scene.fog.near=Math.max(35,d-15);
    W.scene.fog.far=W.scene.fog.near+108;
    eye.copy(focus).addScaledVector(direction,d);
    if(cupTime)eye.copy(focus).add(new T.Vector3(1.32,.48,2.13));
    eye.y=Math.max(eye.y,height(eye.x,eye.z)+.7);
    eye.add(group.position);focus.add(group.position);
    // Keep the subject in the open part of the frame beside the journal.
    const offsetX=vista&&!mobile?-Math.min(157,Math.max(0,(innerWidth-innerHeight)*.33)):0;
    const offsetY=vista&&mobile?Math.min(106,innerHeight*.14):0;
    if(camera.view?.offsetX!==offsetX||camera.view?.offsetY!==offsetY||
       camera.view?.fullWidth!==innerWidth||camera.view?.fullHeight!==innerHeight)
      camera.setViewOffset(innerWidth,innerHeight,offsetX,offsetY,innerWidth,innerHeight);
    const blend=first||reduced?1:1-Math.exp(-dt*(vista?3.8:9));
    camera.position.lerp(eye,blend);aim.lerp(focus,blend);first=false;
    camera.lookAt(aim);W.updateLight();W.renderer.render(W.scene,camera);
  }
  function point(event){
    const ray=new T.Raycaster();ray.setFromCamera(new T.Vector2(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2),camera);
    const hit=ray.intersectObject(group.getObjectByName('island-ground'),false)[0];if(!hit)return;
    const p=group.worldToLocal(hit.point);
    if(!walkable(p.x,p.z))return;
    steps=route(avatar.position,p,(x,z)=>!walkable(x,z));
    marker.visible=steps.length>0;marker.position.set(p.x,p.y+.055,p.z);
  }
  function dispose(){
    ui.remove();W.animateAvatar(0,0,false);W.world.add(avatar);W.marker.visible=true;
    hidden.forEach(o=>o.visible=true);W.lightRegion();
    camera.clearViewOffset();camera.near=previousClip;camera.updateProjectionMatrix();
    group.remove(marker);marker.material.dispose();marker.geometry.dispose();
  }
  return {tick,point,perform(){if(nearTea)sip();},dispose};
}
