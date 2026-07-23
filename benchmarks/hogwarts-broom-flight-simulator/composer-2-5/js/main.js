/* Hogwarts Broom Flight Simulator · procedural Three.js benchmark */
const canvas = document.getElementById('flight-canvas');
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0a1025, 0.0065);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 900);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const clock = new THREE.Clock();
const world = new THREE.Group();
scene.add(world);
const assets = { trees: [], windows: [], particles: [], banners: [], hoops: [], eyes: [] };
const mat = (color, roughness = .7, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const stone = mat(0x5c6681, .92);
const stoneDark = mat(0x303950, 1);
const warm = mat(0xffb956, .35, .15); warm.emissive = new THREE.Color(0xb95f19); warm.emissiveIntensity = 1.7;
const moonMat = mat(0xf4f0d1, .45); moonMat.emissive = new THREE.Color(0xbfc3a2); moonMat.emissiveIntensity = 1.4;
const blue = mat(0x213b9a, .73); const robe = mat(0x183277, .95); const red = mat(0x8c2039, .65); const gold = mat(0xdca846, .34, .35); const wood = mat(0x6b351e, .75); const leaf = mat(0x102d38, .98); const redEye = mat(0xf03c36, .25); redEye.emissive = new THREE.Color(0xff160f); redEye.emissiveIntensity = 4;

function mesh(geometry, material, x=0, y=0, z=0, parent=world) { const o = new THREE.Mesh(geometry, material); o.position.set(x,y,z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; }
function group(x=0,y=0,z=0,parent=world) { const o = new THREE.Group(); o.position.set(x,y,z); parent.add(o); return o; }
function cylinder(r1, r2, h, material, x,y,z, radial=10, parent=world) { return mesh(new THREE.CylinderGeometry(r1,r2,h,radial), material,x,y,z,parent); }
function box(w,h,d,material,x,y,z,parent=world) { return mesh(new THREE.BoxGeometry(w,h,d), material,x,y,z,parent); }
function cone(r,h,material,x,y,z,parent=world) { return mesh(new THREE.ConeGeometry(r,h,8),material,x,y,z,parent); }

function createSky() {
  const starsGeo = new THREE.BufferGeometry(); const positions = [];
  for (let i=0; i<900; i++) { const r=260+Math.random()*220, a=Math.random()*Math.PI*2, y=35+Math.random()*170; positions.push(Math.cos(a)*r,y,Math.sin(a)*r); }
  starsGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  const stars = new THREE.Points(starsGeo, new THREE.PointsMaterial({ color:0xb8caff, size:.55, transparent:true, opacity:.8 })); scene.add(stars);
  const moon = mesh(new THREE.SphereGeometry(13,32,32), moonMat, -92,105,-150, scene);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ color:0xdce1b5, transparent:true, opacity:.14, blending:THREE.AdditiveBlending })); halo.scale.set(60,60,1); halo.position.copy(moon.position); scene.add(halo);
}
function createTerrain() { const g = new THREE.CircleGeometry(280, 64); const ground = mesh(g, mat(0x0b1825,.98),0,-7,0); ground.rotation.x=-Math.PI/2; }
function createCastle() {
  const castle=group(-18,0,-76); box(38,10,28,stone,0,0,0,castle); box(31,18,22,stone,-1,11,0,castle); box(18,11,28,stone,0,25,0,castle);
  const towers=[[-17,0,-10,9,30],[17,0,-10,8,35],[-15,0,10,6,25],[15,0,10,6,27],[0,0,-2,5,30]];
  towers.forEach(([x,y,z,r,h],i)=>{ cylinder(r,r*1.05,h,stone,x,h/2,z,12,castle); cone(r*1.28,10, i===4?mat(0x293b6f):stoneDark,x,h+5,z,castle); cylinder(r*.22,r*.22,1,warm,x,h*.64,z-r*.98,8,castle); });
  // archway entrance and battlements
  box(9,12,1.8,stoneDark,0,6,14.2,castle); cylinder(4.5,4.5,2,stoneDark,0,12,14.2,16,castle).rotation.x=Math.PI/2;
  for(let x=-17;x<=17;x+=4.3) box(2.2,2.2,2.2,stone,x,22,0,castle);
  for(let i=0;i<22;i++){ const x=-15+(i%8)*4.2, y=4+(i%3)*5, z=i%2? -11.1:11.1; box(1.2,2.2,.35,warm,x,y,z,castle); }
  const courtyard=box(19,.6,17,stoneDark,0,-.2,7,castle); courtyard.material.color.set(0x252e44);
}
function createStadium() {
  const stadium=group(58,-4,-38); const field=mesh(new THREE.CylinderGeometry(24,24,1,48),mat(0x173746,.96),0,0,0,stadium); field.scale.z=.7;
  box(34,8,3,stoneDark,0,4,20,stadium); box(34,8,3,stoneDark,0,4,-20,stadium);
  for(let side of [-1,1]) for(let i=-13;i<=13;i+=4.4) box(3,2.4,3,mat(side===1?0x343b72:0x26304f),i,9,side*20,stadium);
  [[-20,-20],[20,-20],[-20,20],[20,20]].forEach(([x,z])=>{ cylinder(3.5,3.8,25,stone,x,12,z,10,stadium); cone(5.2,7,stoneDark,x,28,z,stadium); });
  [-1,1].forEach(side=>{ for(let i=-1;i<=1;i++){ const hoop=group(side*27,11,i*3,stadium); cylinder(.15,.15,12,gold,0,0,0,8,hoop); hoop.rotation.z=Math.PI/2; const ring=new THREE.Mesh(new THREE.TorusGeometry(3,.22,8,24),gold); ring.rotation.x=Math.PI/2; hoop.add(ring); } });
  for(let i=0;i<8;i++){ const b=box(2.8,7,.12,i%2?red:blue,-24+i*7,18,20.2,stadium); b.rotation.z=(i%2?.08:-.08); assets.banners.push(b); }
}
function createLakeBridge() {
  const lake=mesh(new THREE.PlaneGeometry(145,82),new THREE.MeshPhysicalMaterial({color:0x123e5b, transparent:true, opacity:.72, roughness:.13, metalness:.28, transmission:.18}),-2,-5,38); lake.rotation.x=-Math.PI/2;
  for(let i=0;i<150;i++){ const p=mesh(new THREE.SphereGeometry(.06+Math.random()*.1,5,5),new THREE.MeshBasicMaterial({color:0xb4eaff,transparent:true,opacity:.55}),-75+Math.random()*145,-4.7+Math.random()*.18,-2+Math.random()*76); assets.particles.push(p); }
  const bridge=group(-6,-1,15); box(50,5,8,stone,-0,0,0,bridge); for(let i=-16;i<=16;i+=5) box(3,5,8,stoneDark,i,-3,0,bridge);
  const arch=mesh(new THREE.TorusGeometry(12,3.5,8,32,Math.PI),stoneDark,0,-1,4.2,bridge); arch.rotation.x=Math.PI/2; arch.rotation.z=Math.PI/2; arch.scale.z=.55;
}
function createForest() {
  for(let i=0;i<125;i++){ const x=-78+Math.random()*42, z=-18+Math.random()*100, h=7+Math.random()*12, t=group(x,-4.5,z); t.rotation.z=(Math.random()-.5)*.25; cylinder(.35+Math.random()*.45,.65,h,wood,0,h/2,0,7,t); for(let j=0;j<4;j++) cone(3.5-j*.45,5,leaf,0,h*.56+j*2.15,0,t); assets.trees.push(t); if(i%11===0){ [-.5,.5].forEach(s=>{ const e=mesh(new THREE.SphereGeometry(.16,8,8),redEye,s*1.2,h*.72,1.1,t); assets.eyes.push(e); }); } }
}
function createRider() {
  const rider=group(0,12,0); const broom=group(0,0,0,rider); broom.rotation.z=.05;
  cylinder(.16,.19,8,wood,0,0,0,10,broom).rotation.z=Math.PI/2; for(let i=0;i<14;i++){ const br=mesh(new THREE.ConeGeometry(.18,.9,6),gold,3.8+(i%2)*.16,(i-7)*.055,0,broom); br.rotation.z=Math.PI/2; br.rotation.y=(i-7)*.09; }
  const body=group(-1.1,.2,0,rider); cone(1.25,2.8,robe,0,1.25,0,body); cylinder(.55,.63,1.2,blue,0,3.1,0,10,body); cone(.78,1.2,mat(0x101734),0,4.25,0,body); box(.32,.24,2.5,red,-.08,3.1,0,body); const arm=box(1.7,.3,.38,robe,.2,2.9,0,body); arm.rotation.z=-.25; cylinder(.13,.13,3.6,wood,.3,2.5,0,body).rotation.z=Math.PI/2;
  const aura=new THREE.PointLight(0x6b8dff,1.8,11); aura.position.set(-1,3,0); rider.add(aura); return rider;
}
function createParticles() { const g=new THREE.BufferGeometry(), p=[]; for(let i=0;i<460;i++) p.push(-100+Math.random()*190,-2+Math.random()*48,-100+Math.random()*170); g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); const points=new THREE.Points(g,new THREE.PointsMaterial({color:0x9ec6ff,size:.12,transparent:true,opacity:.6,blending:THREE.AdditiveBlending})); world.add(points); assets.sparkles=points; }

createSky(); createTerrain(); createCastle(); createStadium(); createLakeBridge(); createForest(); createParticles();
const rider=createRider(); world.add(rider);
scene.add(new THREE.HemisphereLight(0x6878b0,0x080b14,1.4)); const key=new THREE.DirectionalLight(0x9ba9e8,2.2); key.position.set(-60,100,-90); key.castShadow=true; key.shadow.mapSize.set(2048,2048); key.shadow.camera.left=-120; key.shadow.camera.right=120; key.shadow.camera.top=120; key.shadow.camera.bottom=-120; scene.add(key);

const routes=[
 {name:'CASTLE ARRIVAL', speed:128, points:[[-82,42,22],[-55,34,-25],[-35,48,-62],[-12,27,-74],[-23,20,-98],[-5,26,-76]]},
 {name:'CASTLE CLOSE PASS',speed:116,points:[[-2,15,-38],[-28,13,-45],[-45,12,-68],[-12,17,-88],[12,15,-72],[2,22,-48]]},
 {name:'STADIUM RUN',speed:145,points:[[4,16,-48],[33,10,-45],[58,12,-45],[84,17,-38],[62,27,-25],[51,36,-43]]},
 {name:'LAKE & BRIDGE',speed:132,points:[[46,26,-23],[36,7,4],[10,2,15],[-22,4,34],[-48,8,55],[-20,20,71]]},
 {name:'SCARY FOREST',speed:104,points:[[-17,18,65],[-45,10,82],[-65,13,55],[-72,18,22],[-57,22,-7],[-41,25,30]]},
 {name:'FINAL HERO SHOT',speed:138,points:[[-45,36,52],[-5,45,20],[42,39,-15],[68,41,-57],[18,52,-105],[-32,47,-70]]}
];
let routeIndex=0, routeT=.02, paused=false, fast=false, follow=false, lastTime=performance.now(), frames=0, fpsTime=0, currentFps=60;
const routeName=document.getElementById('route-name'), routeNo=document.getElementById('route-index'), speedEl=document.getElementById('speed'), modeEl=document.getElementById('camera-mode'), fpsEl=document.getElementById('fps'), progress=document.getElementById('progress-bar'), status=document.getElementById('status-text'), markers=document.getElementById('route-markers');
routes.forEach((_,i)=>{ const dot=document.createElement('i'); if(i===0)dot.className='active'; markers.appendChild(dot); });
function updateHud(){ const r=routes[routeIndex]; routeName.textContent=r.name; routeNo.textContent=String(routeIndex+1).padStart(2,'0'); speedEl.textContent=Math.round(r.speed*(fast?2.5:1)); modeEl.textContent=follow?'FOLLOW':'CINEMATIC'; progress.style.width=`${routeT*100}%`; [...markers.children].forEach((d,i)=>d.classList.toggle('active',i===routeIndex)); status.textContent=paused?'FLIGHT PAUSED':fast?'FAST MODE · 250%':'AUTO-FLIGHT ACTIVE'; }
function pointAt(points,t){ const n=points.length-1, x=t*n, i=Math.min(Math.floor(x),n-1), f=x-i, a=points[i], b=points[i+1]; const smooth=f*f*(3-2*f); return new THREE.Vector3(a[0]+(b[0]-a[0])*smooth,a[1]+(b[1]-a[1])*smooth,a[2]+(b[2]-a[2])*smooth); }
function fly(dt){ if(!paused){ routeT += dt*(fast?0.12:0.048); if(routeT>1){routeT=0; routeIndex=(routeIndex+1)%routes.length;} } const r=routes[routeIndex], pos=pointAt(r.points,routeT), ahead=pointAt(r.points,Math.min(routeT+.015,1)); const tangent=ahead.clone().sub(pos).normalize(); rider.position.lerp(pos,.12); rider.lookAt(ahead); rider.rotation.z=Math.sin(performance.now()*.0016)*.045;
  if(follow){ const camPos=pos.clone().add(tangent.clone().multiplyScalar(-9)).add(new THREE.Vector3(0,3.2,0)); camera.position.lerp(camPos,.08); camera.lookAt(pos.clone().add(tangent.multiplyScalar(12))); } else { const orbit=pos.clone().add(new THREE.Vector3(Math.sin(performance.now()*.00019)*25,10+Math.sin(performance.now()*.00031)*6,Math.cos(performance.now()*.00019)*25)); camera.position.lerp(orbit,.025); camera.lookAt(pos); }
  updateHud();
}
function animate(now){ requestAnimationFrame(animate); const dt=Math.min(clock.getDelta(),.04); fly(dt); assets.sparkles.rotation.y += dt*.018; assets.particles?.forEach((p,i)=>{p.position.y += Math.sin(now*.0005+i)*dt*.012;}); frames++; if(now-fpsTime>600){currentFps=Math.round(frames*1000/(now-fpsTime)); fpsEl.textContent=currentFps; frames=0; fpsTime=now;} renderer.render(scene,camera); }
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
addEventListener('keydown',(e)=>{ if(e.code==='Space'){paused=!paused; e.preventDefault();} if(e.key==='ArrowRight'){routeIndex=(routeIndex+1)%routes.length;routeT=0;} if(e.key==='ArrowLeft'){routeIndex=(routeIndex+routes.length-1)%routes.length;routeT=0;} if(e.key.toLowerCase()==='m')follow=!follow; if(e.key.toLowerCase()==='f')fast=!fast; updateHud(); });
updateHud(); animate(performance.now()); setTimeout(()=>document.getElementById('loading').classList.add('done'),650);
