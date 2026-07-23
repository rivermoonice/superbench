const canvas = document.getElementById('world');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x10171b);
scene.fog = new THREE.FogExp2(0x162126, 0.018);
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.08, 420);
camera.rotation.order = 'YXZ';
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.82;

const player = { pos: new THREE.Vector3(0, 2.15, 29), velocity: new THREE.Vector3(), yaw: Math.PI, pitch: -0.05, grounded: false };
const keys = {};
const colliders = [];
const clock = new THREE.Clock();
const torches = [], rain = [], fires = [];
const stone = new THREE.MeshStandardMaterial({ color: 0x3b4548, roughness: .87, metalness: .04 });
const darkStone = new THREE.MeshStandardMaterial({ color: 0x232c2f, roughness: .92 });
const wetStone = new THREE.MeshStandardMaterial({ color: 0x536166, roughness: .55, metalness: .08 });
const timber = new THREE.MeshStandardMaterial({ color: 0x3c2a20, roughness: .9 });
const timberLight = new THREE.MeshStandardMaterial({ color: 0x694a31, roughness: .82 });
const mud = new THREE.MeshStandardMaterial({ color: 0x302c27, roughness: 1 });
const waterMat = new THREE.MeshStandardMaterial({ color: 0x233d43, roughness: .22, metalness: .35, transparent: true, opacity: .8 });
const crystalMat = new THREE.MeshStandardMaterial({ color: 0x9ac9d0, emissive: 0x244952, emissiveIntensity: 1.7, roughness: .25, metalness: .2 });

function box(name, x, y, z, w, h, d, material = stone, solid = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); mesh.name = name; mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
  if (solid) colliders.push({ minX: x-w/2-.45, maxX: x+w/2+.45, minY: y-h/2, maxY: y+h/2, minZ: z-d/2-.45, maxZ: z+d/2+.45 });
  return mesh;
}
function cylinder(name, x, y, z, r, h, material = stone, radial = 10, solid = true) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h, radial), material); mesh.name = name; mesh.position.set(x,y,z); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
  if (solid) colliders.push({ minX:x-r-.4,maxX:x+r+.4,minY:y-h/2,maxY:y+h/2,minZ:z-r-.4,maxZ:z+r+.4 }); return mesh;
}
function addLabel(text, x, y, z) { const c=document.createElement('canvas'); c.width=512;c.height=96;const ctx=c.getContext('2d');ctx.fillStyle='#d8e0df';ctx.font='bold 28px Arial';ctx.letterSpacing='3px';ctx.fillText(text.toUpperCase(),16,55);const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,opacity:.72}));s.position.set(x,y,z);s.scale.set(6,1.1,1);scene.add(s); }
function torch(x,y,z) { const glow = new THREE.PointLight(0xffa34f, 2.1, 13, 2); glow.position.set(x,y,z); glow.castShadow=true; scene.add(glow); const bowl=cylinder('iron brazier',x,y-.35,z,.34,.18,darkStone,8,false); const flame=new THREE.Mesh(new THREE.SphereGeometry(.2,8,6),new THREE.MeshBasicMaterial({color:0xffa34f}));flame.position.set(x,y,z);scene.add(flame);torches.push({glow,flame,phase:Math.random()*8}); }
function stairs(x,z,count,width,stepH,dir=1) { for(let i=0;i<count;i++) box('causeway step',x, i*stepH+.09, z+i*.48*dir, width, .18+i*stepH, .5, wetStone); }
function mountain(x,z,s) { const m=new THREE.Mesh(new THREE.ConeGeometry(s, s*3.1, 7), darkStone);m.position.set(x,s*1.35,z);m.rotation.y=Math.random();m.castShadow=true;scene.add(m); }

// Natural bowl and valley floor.
box('mud valley',0,-1.2,0,180,2,180,mud,false);
for(let i=0;i<24;i++){const a=i/24*Math.PI*2; mountain(Math.cos(a)*72,Math.sin(a)*72,10+Math.random()*12);}
// Deeping Wall: a broad curved defensive arc.
for(let i=0;i<15;i++){const a=-1.05+i/14*2.1;const r=22;const x=Math.sin(a)*r,z=Math.cos(a)*r-2;box('Deeping Wall',x,4.8,z,2.1,9,5.1,wetStone);const c=box('crenellation',x,9.9,z,2.3,.9,5.5,stone);}
for(let i=0;i<13;i++){const a=-1.05+i/12*2.1;const r=23.4;box('parapet walk',Math.sin(a)*r,9.4,Math.cos(a)*r-2,1.4,.35,3.2,darkStone,false);}
// Hornburg keep, side towers, hoardings and gate.
box('Hornburg central keep',0,7,-5,15,14,13,stone);
box('Great Hall roof',0,15,-5,12,2,10,timber);
for(const x of [-8.8,8.8]) { cylinder('Hornburg side tower',x,7,-5,3.3,15,stone,12); cylinder('tower cap',x,15,-5,3.6,1.2,timberLight,12,false); }
box('ornate gate',0,3.2,1.7,5.2,5.7,.8,darkStone);box('gate arch beam',0,6.05,1.5,7,.65,.95,timberLight);
for(const x of [-2.4,2.4]) { box('wooden hoarding',x,10.3,1.1,1.8,3.4,.7,timberLight); }
addLabel('THE HORNBURG',-3,13,-5);
// Causeway and courtyard.
for(let i=0;i<10;i++){const z=31-i*2.7;box('causeway slab',0,-.05,z,8,.22,2.6,wetStone,false);box('causeway wall left',-5,1.25,z,1.2,2.7,2.8,stone);box('causeway wall right',5,1.25,z,1.2,2.7,2.8,stone);}
stairs(0,5,7,7,.3,-1);addLabel('THE CAUSEWAY',-5,3,22);
for(let i=0;i<7;i++){const x=-7+i*2.2;box('scaffolding post',x,3,6, .28,5,.28,timberLight);box('scaffolding rail',x,5.2,6,2.3,.22,.3,timberLight);}
for(const x of [-4,4]) for(const z of [8,13]) box('supply crate',x,.8,z,1.5,1.5,1.5,timber);
// Internal ramp, culvert, caves and ladders.
for(let i=0;i<12;i++) box('internal ramp',-11+i*.45,.25+i*.22,11-i*.9,5,.35,1.9,wetStone,false);
box('Deeping Culvert',-13,-.05,7,3,.7,18,darkStone);box('culvert water',-13,.26,7,1.4,.08,17,waterMat,false);
box('Glittering Caves entrance',14,3,10,8,6,2,darkStone);for(let i=0;i<11;i++){const c=new THREE.Mesh(new THREE.ConeGeometry(.12+Math.random()*.2,1.2+Math.random()*1.7,6),crystalMat);c.position.set(11+Math.random()*6,1+Math.random()*5,8.5+Math.random()*2);c.rotation.z=Math.PI;scene.add(c);}addLabel('GLITTERING CAVES',11,7,9);
for(let i=0;i<4;i++){const ladder=box('siege ladder',-15+i*1.7,5, -2+i*.8,.22,10,1.3,timberLight,false);ladder.rotation.z=-.22;}
for(let i=0;i<10;i++) { const arrow=box('scattered arrow',-5+Math.random()*10,.2,5+Math.random()*12,.05,.05,1.4,timberLight,false);arrow.rotation.y=Math.random()*Math.PI; }
for(const p of [[-8,5,-1],[8,5,-1],[-7,3,8],[7,3,8],[0,6,1]]) torch(...p);
for(let i=0;i<18;i++){const a=Math.random()*Math.PI*2,r=45+Math.random()*16,x=Math.cos(a)*r,z=Math.sin(a)*r;const l=new THREE.PointLight(0xff6c32,1.3,7);l.position.set(x,1,z);scene.add(l);fires.push({light:l,phase:Math.random()*8});}
// Lighting, rain, and stars of smoke.
scene.add(new THREE.HemisphereLight(0x78909a,0x141311,.55));const moon=new THREE.DirectionalLight(0xa8c6d2,.7);moon.position.set(-30,45,20);moon.castShadow=true;moon.shadow.mapSize.set(1024,1024);scene.add(moon);
const rainGeo=new THREE.BufferGeometry(), rainCount=1700, rainPos=new Float32Array(rainCount*3), rainVel=[];for(let i=0;i<rainCount;i++){rainPos[i*3]=(Math.random()-.5)*105;rainPos[i*3+1]=Math.random()*35;rainPos[i*3+2]=(Math.random()-.5)*105;rainVel.push(.35+Math.random()*.35);}rainGeo.setAttribute('position',new THREE.BufferAttribute(rainPos,3));scene.add(new THREE.Points(rainGeo,new THREE.PointsMaterial({color:0x8fb9d0,size:.09,transparent:true,opacity:.62,depthWrite:false})));
function blocked(x,z,y){return colliders.some(c=>x>c.minX&&x<c.maxX&&z>c.minZ&&z<c.maxZ&&y-.9<c.maxY&&y+1.2>c.minY);}
function location(){const x=player.pos.x,z=player.pos.z; if(z>25)return 'The Causeway';if(z>13&&Math.abs(x)<9)return 'Lower Courtyard';if(x<-10)return 'The Culvert';if(x>10)return 'Glittering Caves';if(z<2&&Math.abs(x)<9)return "The Hornburg";return 'Deeping Wall';}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05), time=clock.elapsedTime;const forward=new THREE.Vector3(-Math.sin(player.yaw),0,-Math.cos(player.yaw)), right=new THREE.Vector3(Math.cos(player.yaw),0,-Math.sin(player.yaw));const dir=new THREE.Vector3();if(keys.KeyW)dir.add(forward);if(keys.KeyS)dir.sub(forward);if(keys.KeyD)dir.add(right);if(keys.KeyA)dir.sub(right);if(dir.lengthSq())dir.normalize();const run=keys.ShiftLeft||keys.ShiftRight;const speed=run?10:5.2;const next=player.pos.clone().addScaledVector(dir,speed*dt);if(!blocked(next.x,player.pos.z,player.pos.y))player.pos.x=next.x;if(!blocked(player.pos.x,next.z,player.pos.y))player.pos.z=next.z;player.velocity.y-=22*dt;player.pos.y+=player.velocity.y*dt;if(player.pos.y<2.15){player.pos.y=2.15;player.velocity.y=0;player.grounded=true;}camera.position.copy(player.pos);camera.rotation.set(player.pitch,player.yaw,0);torches.forEach(t=>{const flicker=1+Math.sin(time*11+t.phase)*.12;t.glow.intensity=2.1*flicker;t.flame.scale.y=flicker;});fires.forEach(f=>f.light.intensity=1.1+Math.sin(time*7+f.phase)*.3);const rp=rainGeo.attributes.position.array;for(let i=0;i<rainCount;i++){const j=i*3;rp[j]+=dt*1.5;rp[j+1]-=dt*(18+rainVel[i]*8);if(rp[j+1]<-2){rp[j+1]=35;rp[j]=(Math.random()-.5)*105;} }rainGeo.attributes.position.needsUpdate=true;document.getElementById('location').textContent=location();document.getElementById('bearing').textContent=['N','NE','E','SE','S','SW','W','NW'][Math.round(((player.yaw%(Math.PI*2)+Math.PI*2)%(Math.PI*2))/(Math.PI/4))%8];document.getElementById('pace').textContent=run?'RUN':'WALK';renderer.render(scene,camera);}

document.getElementById('enter-button').addEventListener('click',()=>{document.getElementById('start-screen').classList.add('hidden');document.getElementById('hud').classList.add('active');canvas.requestPointerLock();});document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas){document.getElementById('start-screen').classList.remove('hidden');document.getElementById('hud').classList.remove('active');}});document.addEventListener('mousemove',e=>{if(document.pointerLockElement!==canvas)return;player.yaw-=e.movementX*.0022;player.pitch-=e.movementY*.0018;player.pitch=THREE.MathUtils.clamp(player.pitch,-1.45,1.45);});addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Space'&&player.grounded){player.velocity.y=8.4;player.grounded=false;}if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();});addEventListener('keyup',e=>keys[e.code]=false);addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});animate();
