import * as THREE from './vendor/three.module.min.js';

const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const metersPerStation = 2.6;
const wood = new THREE.MeshStandardMaterial({color:0x765037,roughness:.92});
const brass = new THREE.MeshStandardMaterial({color:0xc58a43,metalness:.3,roughness:.42});
const paper = new THREE.MeshStandardMaterial({color:0xf3d4a1,roughness:.84});
const green = new THREE.MeshStandardMaterial({color:0x81964b,roughness:.8});
const iron = new THREE.MeshStandardMaterial({color:0x395549,metalness:.48,roughness:.55});
const ink = new THREE.MeshStandardMaterial({color:0x604635,roughness:1});

function mesh(parent, geometry, material, x, y, z) {
  const object = new THREE.Mesh(geometry,material);
  object.position.set(x,y,z);
  parent.add(object);
  return object;
}

function box(parent, material, position, size) {
  return mesh(parent,new THREE.BoxGeometry(...size),material,...position);
}

function cylinder(parent, material, position, radius, length) {
  return mesh(parent,new THREE.CylinderGeometry(radius,radius,length,16),material,...position);
}

function artifact(parent,id) {
  if (id === 'machine') {
    box(parent,iron,[0,.08,0],[.65,.16,.37]);
    for (const x of [-.29,.29]) box(parent,iron,[x,.27,0],[.09,.42,.32]);
    for (const y of [.26,.43]) {
      cylinder(parent,brass,[0,y,0],.072,.60).rotation.z = Math.PI/2;
      for (const x of [-.20,-.10,0,.10,.20]) {
        cylinder(parent,iron,[x,y,0],.078,.024).rotation.z = Math.PI/2;
      }
    }
  } else if (['cart','queue','gate','window'].includes(id)) {
    box(parent,wood,[0,.16,0],[.55,.10,.30]);
    for (const x of [-.20,.20]) {
      for (const z of [-.175,.175]) cylinder(parent,brass,[x,.12,z],.095,.034).rotation.x = Math.PI/2;
    }
    for (let i=0;i<9;i++) {
      cylinder(parent,green,[(i%3-1)*.025,.24+Math.floor(i/3)*.035,(i%3-1)*.079],.024,.61).rotation.z = Math.PI/2;
    }
  } else if (['bag','driver','stool'].includes(id)) {
    box(parent,wood,[0,.15,0],[.48,.30,.36]);
    for (const y of [.045,.26]) box(parent,brass,[0,y,.184],[.47,.025,.015]);
    box(parent,paper,[0,.315,.015],[.25,.014,.17]).rotation.y=.12;
  } else {
    const tilted = new THREE.Group();
    tilted.position.set(0,.18,0);
    tilted.rotation.x = -.28;
    parent.add(tilted);
    box(tilted,wood,[0,0,0],[.51,.07,.36]);
    box(tilted,paper,[0,.042,0],[.45,.018,.31]);
    for (const z of [-.10,-.05,0,.05,.10]) {
      box(tilted,ink,[z*.35,.054,z],[.33-Math.abs(z),.003,.008]).rotation.y = id==='route' ? z*6 : 0;
    }
  }
}

function textSurface(width,height) {
  const canvas = document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  const context=canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({map:texture,transparent:true,side:THREE.DoubleSide});
  return {context,texture,material};
}

function label(parent,text,width=.91,height=.20) {
  const {context,texture,material}=textSurface(640,138);
  context.fillStyle='#2a2319';
  context.roundRect(4,4,632,130,22);
  context.fill();
  context.strokeStyle='#dfbb79';
  context.lineWidth=4;
  context.stroke();
  context.fillStyle='#fff0d2';
  context.font='bold 50px system-ui, sans-serif';
  context.textAlign='center';
  context.textBaseline='middle';
  context.fillText(text,320,70,587);
  texture.needsUpdate=true;
  return mesh(parent,new THREE.PlaneGeometry(width,height),material,0,0,0);
}

function paragraph(context,text,x,y,width,lineHeight) {
  let line='';
  for(const character of text) {
    if(context.measureText(line+character).width>width) {
      context.fillText(line,x,y);
      y+=lineHeight;
      line='';
    }
    line+=character;
  }
  if(line) context.fillText(line,x,y);
}

function makeSky(world,image) {
  const map = new THREE.Texture(image);
  map.colorSpace=THREE.SRGBColorSpace;
  map.needsUpdate=true;
  const material=new THREE.ShaderMaterial({
    uniforms:{photo:{value:map}},
    side:THREE.BackSide,
    depthWrite:false,
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D photo;
      varying vec3 direction;
      void main(){
        vec3 d=normalize(direction);
        vec2 uv=vec2(.5+atan(d.x,-d.z)/6.2831853,.5+asin(clamp(d.y,-1.,1.))/3.14159265);
        gl_FragColor=texture2D(photo,uv);
        #include <colorspace_fragment>
      }
    `,
  });
  const background=mesh(world,new THREE.SphereGeometry(55,48,32),material,0,0,0);
  background.renderOrder=-1;
}

function makeStation(world,item,index,floor) {
  const angle=item.yaw;
  const station=new THREE.Group();
  station.position.set(Math.sin(angle)*metersPerStation,floor,-Math.cos(angle)*metersPerStation);
  station.rotation.y=-angle;
  world.add(station);
  const shadow=mesh(station,new THREE.CircleGeometry(.47,32),
    new THREE.MeshBasicMaterial({color:0x160f07,transparent:true,opacity:.30,depthWrite:false}),0,.015,0);
  shadow.rotation.x=-Math.PI/2;
  box(station,wood,[0,.37,0],[.16,.74,.18]);
  box(station,wood,[0,.064,0],[.58,.13,.46]);
  box(station,wood,[0,.77,0],[.69,.13,.48]);
  const model=new THREE.Group();
  model.position.y=.84;
  station.add(model);
  artifact(model,item.id);
  label(station,item.label).position.set(0,1.54,.035);
  const focusMaterial=new THREE.MeshBasicMaterial({color:0xffce79});
  const light=mesh(station,new THREE.SphereGeometry(.036,12,8),focusMaterial,0,1.39,.07);
  const hit=new THREE.Mesh(new THREE.BoxGeometry(.92,.91,.63),
    new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));
  hit.position.set(0,1.11,0);
  station.add(hit);
  hit.userData={type:'clue',item,index};

  const ring=mesh(world,new THREE.RingGeometry(.145,.219,32),
    new THREE.MeshBasicMaterial({color:0xcde6db,side:THREE.DoubleSide}),station.position.x*.57,floor+.028,station.position.z*.57);
  ring.rotation.x=-Math.PI/2;
  const step=new THREE.Mesh(new THREE.CylinderGeometry(.31,.31,.17,16),
    new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));
  step.position.copy(ring.position);
  world.add(step);
  step.userData={type:'step',ring};
  return {station,light,hit,step,ring};
}

export async function runHeadset({session,image,role,items,seen,onClue,onEnd,endingTitle,speakingPrompt}) {
  let referenceType='local-floor';
  try {
    await session.requestReferenceSpace(referenceType);
  } catch {
    referenceType='local';
  }
  const floor=referenceType==='local-floor' ? 0 : -1.38;
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,depth:true});
  renderer.xr.enabled=true;
  renderer.xr.setReferenceSpaceType(referenceType);
  renderer.xr.setFramebufferScaleFactor(.9);
  const world=new THREE.Scene();
  world.add(new THREE.HemisphereLight(0xffe1aa,0x686058,2.3));
  const sun=new THREE.DirectionalLight(0xffe3bd,2);
  sun.position.set(-3,5,2);
  world.add(sun);
  makeSky(world,image);

  const camera=new THREE.PerspectiveCamera(65,1,.03,85);
  const rig=new THREE.Group();
  world.add(rig);
  rig.add(camera);
  const stations=items.map((item,index)=>makeStation(world,item,index,floor));

  const centerRing=mesh(world,new THREE.RingGeometry(.14,.215,32),
    new THREE.MeshBasicMaterial({color:0xcde6db,side:THREE.DoubleSide}),0,floor+.028,0);
  centerRing.rotation.x=-Math.PI/2;
  const centerStep=mesh(world,new THREE.CylinderGeometry(.3,.3,.17,16),
    new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),0,floor+.028,0);
  centerStep.userData={type:'step',ring:centerRing};
  const allSteps=[...stations.map(entry=>entry.step),centerStep];

  const board=new THREE.Group();
  world.add(board);
  const {context,texture,material}=textSurface(1152,640);
  mesh(board,new THREE.PlaneGeometry(1.64,.911),material,0,0,0);
  const confirm=label(board,'繼續',.48,.12);
  confirm.position.set(0,-.505,.018);
  confirm.userData={type:'continue'};

  const rays=[0,1].map(()=>{
    const beam=mesh(world,new THREE.CylinderGeometry(.005,.005,1,8),
      new THREE.MeshBasicMaterial({color:0xf5dc9c,transparent:true,opacity:.7}),0,0,0);
    beam.visible=false;
    return beam;
  });
  const raycaster=new THREE.Raycaster();
  const up=V(0,1,0);
  let card;
  let gazeTarget=null;
  let gazeSince=0;
  let initialized=false;
  let lastViewer;
  let exited=false;

  function showCard(kind,title,body,note='') {
    card=kind;
    gazeTarget=null;
    board.visible=true;
    const head=lastViewer;
    const facing=head.facing.clone();
    const towards=facing.clone().setY(0);
    if(towards.lengthSq()<1e-4) towards.set(0,0,-1);
    towards.normalize();
    board.position.copy(head.position).addScaledVector(towards,1.65);
    board.position.y-=.025;
    board.lookAt(head.position);
    context.fillStyle='#211c15';
    context.fillRect(0,0,1152,640);
    context.strokeStyle='#e3bd79';
    context.lineWidth=6;
    context.strokeRect(13,13,1126,614);
    context.fillStyle='#ebc17c';
    context.font='bold 34px system-ui, sans-serif';
    context.fillText(`${role.name}　·　線索 ${seen.size} / ${items.length}`,64,82,1024);
    context.fillStyle='#fff4dd';
    context.font='bold 57px system-ui, sans-serif';
    context.fillText(title,64,173,1024);
    context.font='45px system-ui, sans-serif';
    paragraph(context,body,64,264,1024,66);
    context.fillStyle='#ebc17c';
    context.font='31px system-ui, sans-serif';
    paragraph(context,note,64,520,1024,52);
    texture.needsUpdate=true;
  }

  function action(object) {
    if (object?.userData.type==='continue') {
      if(card==='ending') {
        session.end().catch(()=>{});
      } else if(card==='clue' && seen.size===items.length) {
        showCard('ending',endingTitle,role.ending,speakingPrompt);
      } else {
        card=null;
        board.visible=false;
      }
      return;
    }
    if(card || !object) return;
    const data=object.userData;
    if(data.type==='clue') {
      onClue(data.item);
      showCard('clue',data.item.title,data.item.body,'指向下方按下扳機，就能繼續。');
    } else if(data.type==='step') {
      const dx=object.position.x-lastViewer.position.x;
      const dz=object.position.z-lastViewer.position.z;
      rig.position.x+=dx;
      rig.position.z+=dz;
    }
  }

  const hitNodes=stations.map(station=>station.hit);
  function intersect(origin,direction,allowSteps) {
    raycaster.set(origin,direction);
    raycaster.near=0;
    raycaster.far=8;
    const targets=card ? [confirm] : allowSteps ? [...hitNodes,...allSteps] : hitNodes;
    return raycaster.intersectObjects(targets,false)[0];
  }
  function rayFrom(pose) {
    const matrix=pose.transform.matrix;
    return {position:V(matrix[12],matrix[13],matrix[14]).add(rig.position),
      facing:V(-matrix[8],-matrix[9],-matrix[10]).normalize()};
  }
  function handleSelect(event) {
    const space=renderer.xr.getReferenceSpace();
    if(!space || !lastViewer) return;
    const pose=event.frame.getPose(event.inputSource.targetRaySpace,space);
    if(!pose) return;
    const ray=rayFrom(pose);
    const hit=intersect(ray.position,ray.facing,true);
    // A trigger may also advance the currently open text panel.
    action(card ? confirm : hit?.object);
  }
  function clear() {
    if(exited) return;
    exited=true;
    renderer.setAnimationLoop(null);
    const resources=new Set();
    world.traverse(object=>{
      if(!object.geometry) return;
      resources.add(object.geometry);
      const material = object.material;
      // Shared object materials are reused for each launch.
      if(![wood,brass,paper,green,iron,ink].includes(material)) resources.add(material);
      if(material.map) resources.add(material.map);
      if(material.uniforms?.photo) resources.add(material.uniforms.photo.value);
    });
    for(const resource of resources) resource.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }

  await renderer.xr.setSession(session).catch(error=>{ clear(); throw error; });
  session.addEventListener('select',handleSelect);
  session.addEventListener('end',()=>{
    session.removeEventListener('select',handleSelect);
    clear();
    onEnd();
  },{once:true});
  board.visible=false;

  renderer.setAnimationLoop((time,frame)=>{
    const space=renderer.xr.getReferenceSpace();
    if(!frame || !space || exited) return;
    const viewer=frame.getViewerPose(space);
    if(!viewer) return;
    lastViewer=rayFrom(viewer);
    if(!initialized) {
      // Start relative to the actual seated or standing viewer.
      world.updateMatrixWorld(true);
      showCard('intro','先認識你的角色',role.intro,'用控制器指向線索。指向地上的圓圈，可以移到那裡。');
      initialized=true;
    }
    world.updateMatrixWorld(true);
    const tracked=[...session.inputSources].filter(source=>source.targetRayMode==='tracked-pointer');
    const highlights=new Set();
    for(const [index,beam] of rays.entries()) {
      const source=tracked[index];
      const pose=source && frame.getPose(source.targetRaySpace,space);
      beam.visible=Boolean(pose);
      if(!pose) continue;
      const ray=rayFrom(pose);
      const hit=intersect(ray.position,ray.facing,true);
      if(hit) highlights.add(hit.object);
      const distance=hit?.distance ?? 3.5;
      beam.position.copy(ray.position).addScaledVector(ray.facing,distance*.5);
      beam.quaternion.setFromUnitVectors(up,ray.facing);
      beam.scale.y=distance;
    }
    if(!tracked.length) {
      const hit=intersect(lastViewer.position,lastViewer.facing,false);
      const next=hit?.object ?? null;
      if(next!==gazeTarget) {
        gazeTarget=next;
        gazeSince=time;
      }
      if(next) {
        highlights.add(next);
        if(time-gazeSince>1500) {
          action(next);
          gazeSince=time;
        }
      }
    }
    for(const entry of stations) {
      const selected=highlights.has(entry.hit);
      entry.light.scale.setScalar(selected?1.7:1);
      entry.light.material.color.set(seen.has(entry.hit.userData.item.id)?0xa8dec0:0xffce79);
    }
    for(const step of allSteps) {
      step.userData.ring.material.color.set(highlights.has(step)?0xffd991:0xcde6db);
    }
    confirm.material.color.set(highlights.has(confirm)?0xffdf96:0xffffff);
    renderer.render(world,camera);
  });
}
