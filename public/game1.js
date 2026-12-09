// ===== ESTRUTURAS: adicione uma nova por dia aqui =====
const STRUCTURES = [
  {day:1, name:"Casa Vermelha", color:0xb5483f, solid:true, boxes:[
    [0,-6,12,.6,4],[-6,0,.6,12,4],[6,0,.6,12,4],[-4,6,4,.6,4],[4,6,4,.6,4],[0,6,2,.6,1]]},
  {day:1, name:"Pilares", color:0xdddddd, solid:true, boxes:[
    [-20,-10,1.5,1.5,8],[-14,-10,1.5,1.5,8],[-8,-10,1.5,1.5,8],[-20,-4,1.5,1.5,8],[-14,-4,1.5,1.5,8],[-8,-4,1.5,1.5,8]]},
];
// ======================================================
const $=id=>document.getElementById(id), COLORS=['#ff5a5f','#ffb347','#f4e04d','#5ad17a','#4f8cff','#b57bff'];
const BC=[...COLORS,'#dddddd','#555555'];
const SKIN_BTN={skin1:['Shedletsky','#f1c40e','#000'],skin2:['1x1x1x1','#00ff0c','#000'],skin3:['1x1x1x1 Egg','#fffd00','#000']};
let myColor=COLORS[4],myName='Eu',dist=9,owned=[],isAdmin=false,flying=false,btnUp=false,btnDn=false;
COLORS.forEach((c,i)=>{const b=document.createElement('button');b.className='sw'+(i==4?' on':'');b.style.background=c;
 b.onclick=()=>{myColor=c;document.querySelectorAll('.sw').forEach(s=>s.classList.remove('on'));b.classList.add('on')};$('cols').appendChild(b)});
$('day').textContent='Dia '+Math.max(...STRUCTURES.map(s=>s.day));

const scene=new THREE.Scene();scene.background=new THREE.Color(0xa9a9ad);scene.fog=new THREE.Fog(0xa9a9ad,40,160);
const cam=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.1,400);
const ren=new THREE.WebGLRenderer({antialias:true});ren.setSize(innerWidth,innerHeight);ren.setPixelRatio(Math.min(devicePixelRatio,2));
document.body.prepend(ren.domElement);
addEventListener('resize',()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();ren.setSize(innerWidth,innerHeight)});
const hemi=new THREE.HemisphereLight(0xffffff,0x666668,.9);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffffff,.6);sun.position.set(30,60,20);scene.add(sun);
const moon=new THREE.DirectionalLight(0x9fb0ff,0);scene.add(moon);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(400,400),new THREE.MeshLambertMaterial({color:0x8a8a8c}));
floor.rotation.x=-Math.PI/2;scene.add(floor);
const grid=new THREE.GridHelper(400,200,0x777779,0x7d7d7f);grid.position.y=.01;scene.add(grid);

// ===== Dia e noite (ciclo de 22 min, sincronizado pelo servidor) =====
const CYC=22*60*1000;let tPh=.1,tFz=false,tAt=performance.now();
const SKY_D=new THREE.Color(0xa9a9ad),SKY_N=new THREE.Color(0x090c1a),SKY_S=new THREE.Color(0xd9895a),sky=new THREE.Color(),WHITE=new THREE.Color(0xffffff),NIGHTC=new THREE.Color(0x8c9bd6);
const sunM=new THREE.Mesh(new THREE.SphereGeometry(14,16,12),new THREE.MeshBasicMaterial({color:0xfff2b0,fog:false}));
const moonM=new THREE.Mesh(new THREE.SphereGeometry(10,16,12),new THREE.MeshBasicMaterial({color:0xdfe6ff,fog:false}));
scene.add(sunM,moonM);
const sp=[];for(let i=0;i<400;i++){const u=Math.random()*2-1,a=Math.random()*6.283,r=Math.sqrt(1-u*u);sp.push(Math.cos(a)*r*320,Math.abs(u)*320,Math.sin(a)*r*320);}
const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
const stars=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:2,sizeAttenuation:false,fog:false,transparent:true,opacity:0}));
stars.frustumCulled=false;scene.add(stars);
function applyTime(ph){
 const a=ph*Math.PI*2,h=Math.sin(a),c=Math.cos(a),d=Math.min(1,Math.max(0,(h+.12)/.4));
 sky.copy(SKY_N).lerp(SKY_D,d);sky.lerp(SKY_S,Math.max(0,1-Math.abs(h)/.3)*.6);
 scene.background.copy(sky);scene.fog.color.copy(sky);
 hemi.color.copy(WHITE).lerp(NIGHTC,1-d);hemi.intensity=.28+.62*d;
 sun.intensity=.6*d;moon.intensity=.3*(1-d);
 sun.position.set(c*80,Math.max(h,.1)*80,30);moon.position.set(-c*80,Math.max(-h,.1)*80,-30);
 const p=cam.position;
 sunM.position.set(p.x+c*280,p.y+h*280,p.z-80);sunM.visible=h>-.03;
 moonM.position.set(p.x-c*280,p.y-h*280,p.z+80);moonM.visible=h<.03;
 stars.position.copy(p);stars.material.opacity=1-d;
 const hr=(6+ph*24)%24,H=Math.floor(hr),M=Math.floor((hr-H)*60);
 $('clk').textContent=(d>.5?'☀️ ':'🌙 ')+String(H).padStart(2,'0')+':'+String(M).padStart(2,'0');}

const solids=[];
function label(text,color){const c=document.createElement('canvas');c.width=256;c.height=96;const x=c.getContext('2d');
 x.font='bold 28px system-ui';x.textAlign='center';x.lineWidth=6;x.strokeStyle='#000';x.fillStyle=color||'#fff';
 x.strokeText(text,128,60);x.fillText(text,128,60);const t=new THREE.CanvasTexture(c);
 return new THREE.Sprite(new THREE.SpriteMaterial({map:t,depthTest:false}));}
STRUCTURES.forEach(s=>{const m=new THREE.MeshLambertMaterial({color:s.color});let cx=0,cz=0;
 s.boxes.forEach(([x,z,w,d,h])=>{const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);b.position.set(x,h/2,z);scene.add(b);
  if(s.solid)solids.push([x-w/2,z-d/2,x+w/2,z+d/2,0,h]);cx+=x;cz+=z;});
 const l=label(s.name+' (dia '+s.day+')');l.scale.set(8,3,1);l.position.set(cx/s.boxes.length,9,cz/s.boxes.length);scene.add(l);});