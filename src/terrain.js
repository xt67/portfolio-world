import * as T from 'three';
import {SEA,ease,grain,townHeight,cityHeight} from './coast.js';
import {riverX,random} from './navigation.js';
import {paintTownGround} from './art-direction.js';

// Sample the same function used for footsteps. A second, sparse surface carries
// the depth of the seabed to the waves, including the inside of each inlet.
export function landscape(parent,kind,cityMap){
  const home=kind==='home',gulf=kind==='qatar';
  const height=home?townHeight:(x,z)=>cityHeight(kind,x,z);
  const extent=home?108:42,step=home?.75:.375,n=2*extent/step;
  const verts=[],colors=[],uv=[],indices=[],surf=[];
  const land=new T.Color(home?0xe1f4db:gulf?0xfff1db:0xf2ffed);
  const highland=new T.Color(gulf?0xffca87:0x819f91);
  const sand=new T.Color(gulf?0xffe0a2:kind==='jamshedpur'?0xc79460:0xffda98);
  const wet=new T.Color(gulf?0xb99664:0xa47455),tint=new T.Color();
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const x=i*step-extent,z=j*step-extent,y=height(x,z),k=j*(n+1)+i;
    verts.push(x,y,z);
    if(home)uv.push(x,-z);else uv.push(i/n,1-j/n);
    const coast=ease(home?.3:-.075,-.65,y);
    tint.copy(land).lerp(sand,coast).lerp(wet,ease(-.91,SEA,y));
    if(!home && y>.12){
      const ridge=ease(.12,gulf?2.5:5,y);
      tint.lerp(highland,ridge*.83);
    }
    tint.multiplyScalar(1+.039*grain(x,z)+.026*random(k));
    colors.push(tint.r,tint.g,tint.b);
    if(!i||!j)continue;
    const a=k-n-2,b=a+1,c=k-1;
    const min=Math.min(y,verts[3*a+1],verts[3*b+1],verts[3*c+1]);
    const max=Math.max(y,verts[3*a+1],verts[3*b+1],verts[3*c+1]);
    if(max>SEA-.1)indices.push(a,c,b,b,c,k);
    if(min<SEA+.12 && max>SEA-2.5)surf.push(a,c,b,b,c,k);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const ground=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
  if(home){paintTownGround(ground);ground.color.set(0xffffff);}
  else ground.map=cityMap;
  ground.onBeforeCompile=s=>{
    s.vertexShader='varying float groundY;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ngroundY=position.y;');
    s.fragmentShader='varying float groundY;\n'+s.fragmentShader.replace('#include <map_fragment>',
      `vec3 soil=texture2D(map,vMapUv).rgb;
       diffuseColor.rgb*=mix(vec3(1.),soil,smoothstep(-.62,${home?'0.30':'-0.075'},groundY));`);
  };
  ground.customProgramCacheKey=()=>kind;
  const floor=new T.Mesh(geo,ground);floor.name='island-ground';floor.receiveShadow=true;parent.add(floor);
  const sheet=new T.BufferGeometry();
  sheet.setAttribute('position',geo.attributes.position);sheet.setIndex(surf);
  const uniforms={time:{value:0},dark:{value:0}};
  const surfMat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`varying vec3 shore;
      void main(){shore=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,-1.395,position.z,1.);}`,
    fragmentShader:`varying vec3 shore;uniform float time,dark;
      void main(){
        vec2 p=shore.xz;
        float d=-1.42-shore.y;
        float ripples=.042*sin(3.3*p.x+time*1.7+sin(2.8*p.y))+.026*cos(4.6*p.y+time*1.8);
        float front=d+ripples+.09*sin(time*1.5+p.x*.45+p.y*.56);
        float flecks=sin(p.x*9.+time+2.*sin(3.*p.y))+sin(p.y*11.-time*.9+p.x);
        float wash=.5+.5*sin(10.*d+time*1.7+2.*ripples);
        float white=1.-smoothstep(.02,.115,abs(front-.105));
        white+=.42*(1.-smoothstep(.01,.055,abs(front-.34)))*(.5+.5*sin(p.x+p.y+time));
        white*=.63+.37*smoothstep(-1.5,.9,flecks);
        white+=.19*wash*smoothstep(.4,1.8,flecks);
        vec3 c=mix(vec3(.34,.86,.7),vec3(.035,.46,.53),smoothstep(0.,1.55,d));
        c=mix(c,vec3(.91,.99,.94),min(1.,white));
        gl_FragColor=vec4(c*mix(vec3(1.),vec3(.16,.28,.39),dark),
          (1.-smoothstep(.2,2.38,d))*(.59+.34*white));
        #include <colorspace_fragment>
      }`});
  const reef=new T.Mesh(sheet,surfMat);reef.renderOrder=1;parent.add(reef);
  // Cluster tide rocks along exposed stretches, leaving open beaches in between.
  const rocks=[],model=new T.Object3D();
  for(let k=0;k<(home?4750:2000);k++){
    const a=k*2.399963,r=(home?65:24)+random(2*k+7)*(home?38:13);
    const x=r*Math.cos(a),z=r*Math.sin(a),y=height(x,z);
    if(y>-.94||y<SEA-.65||grain(x*.37,z*.37)<.36||home&&Math.abs(x-riverX(z))<7)continue;
    if(gulf&&x<0&&Math.abs(z)<17||gulf&&x>0&&Math.abs(z+6)<6)continue;
    const s=.28+random(3*k+9)*.86;
    model.position.set(x,y-.11,z);model.rotation.set(.23,a,.18*Math.cos(k));
    model.scale.set(s,s*.67,s*.84);model.updateMatrix();rocks.push(model.matrix.clone());
  }
  if(rocks.length){
    const stones=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshStandardMaterial({roughness:1}),rocks.length);
    rocks.forEach((m,i)=>{stones.setMatrixAt(i,m);stones.setColorAt(i,new T.Color((gulf?[0xd0a679,0xae835c,0xebca96]:[0x62645e,0x857666,0x9b8d76])[i%3]));});
    stones.castShadow=stones.receiveShadow=true;parent.add(stones);
  }
  // Low, wind-swept clumps tie the grass to the sand. Use one instanced
  // mesh across each shoreline and leave clean stretches of beach.
  const tufts=[];
  for(let i=1;i<(home?5200:1550);i++){
    const a=i*2.399963,r=(home?65:23)+random(11*i)*(home?34:14);
    const x=r*Math.cos(a),z=r*Math.sin(a),y=height(x,z);
    if(y<-.62||y>(home?.23:-.14)||grain(.48*x,.48*z)<.32)continue;
    if(home?Math.abs(x-riverX(z))<7:gulf&&z<4&&z>-16)continue;
    const s=.17+.26*random(i+29);
    for(let j=0;j<6;j++){
      const angle=j*2.4+a,dx=x+Math.cos(angle)*s*.52,dz=z+Math.sin(angle)*s*.52;
      model.position.set(dx,height(dx,dz)+s*.23,dz);
      model.rotation.set(.36,angle,.38+random(i+j)*.55,'YXZ');
      model.scale.set(s*.18,s*(1+random(i*7+j)),s*.14);model.updateMatrix();
      tufts.push(model.matrix.clone());
    }
  }
  if(tufts.length){
    const grass=new T.InstancedMesh(new T.ConeGeometry(1,1,4),new T.MeshStandardMaterial(),tufts.length);
    tufts.forEach((matrix,i)=>{
      grass.setMatrixAt(i,matrix);
      grass.setColorAt(i,new T.Color((gulf?[0xb69751,0xd9bc67,0x95904b]:[0x78904a,0xacc063,0x56734a])[i%3]));
    });
    grass.receiveShadow=true;parent.add(grass);
  }
  return {floor,height,tick(seconds){uniforms.time.value=seconds;},night(on){uniforms.dark.value=Number(on);}};
}
