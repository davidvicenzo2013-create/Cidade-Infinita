let myId=null,ws=null,me={x:0,y:0,z:3,ry:0,vy:0,on:true},yaw=0,pitch=.35;const others=new Map(),keys={};let joy=null;
const log=(n,t,admin)=>{const d=document.createElement('div');
 if(admin){const a=document.createElement('b');a.textContent='[ADMIN] ';a.style.color='#ffd23f';d.append(a);}
 const b=document.createElement('b');b.textContent=n+': ';d.append(b,document.createTextNode(t));
 const L=$('log');L.appendChild(d);while(L.children.length>80)L.firstChild.remove();L.scrollTop=L.scrollHeight;};
const avatar0={g:null};

$('go').onclick=()=>{const name=$('nm').value.trim().slice(0,14);myName=name||'Eu';$('login').style.display='none';
 avatar0.g=makeAvatar(myName,myColor,false);connect(name,myColor);};
function connect(name,color){
 ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host);
 ws.onopen=()=>ws.send(JSON.stringify({t:'join',name,color}));
 ws.onmessage=e=>{const m=JSON.parse(e.data);
  if(m.t==='init')myId=m.id;
  else if(m.t==='chat')log(m.name,m.text,m.admin);
  else if(m.t==='blocks')m.list.forEach(addBlock);
  else if(m.t==='add')addBlock(m.b);
  else if(m.t==='del')delBlock(m.b);
  else if(m.t==='skins'){if(m.ok){owned=m.list||[];buildPal();log('Sistema','Skins especiais liberadas! Abra o 🎨 para escolher.');}}
  else if(m.t==='builder'){
   if(m.ok){builder=true;$('bp').style.display='grid';$('bBld').style.display='block';$('bBld').style.opacity=1;ghost.visible=true;
    if(m.admin){isAdmin=true;setLabel(avatar0.g,myName,true);log('Sistema','Você agora é ADMIN!');}
    log('Sistema','Construtor liberado! Use o botão 🔨 para ligar e desligar.');}
   else log('Sistema','Código incorreto.');}
  else if(m.t==='state'){$('cnt').textContent=m.players.length;const seen=new Set();
   if(typeof m.ph==='number'){tPh=m.ph;tFz=!!m.fz;tAt=performance.now();$('bFz').textContent=tFz?'▶ Tempo':'⏸ Tempo';}
   m.players.forEach(p=>{if(p.id===myId)return;seen.add(p.id);let o=others.get(p.id);
    if(!o){o={g:makeAvatar(p.name,p.color,p.admin),tx:p.x,ty:p.y||0,tz:p.z,try:p.ry,admin:!!p.admin,name:p.name,color:p.color};o.g.position.set(p.x,p.y||0,p.z);others.set(p.id,o);}
    else{
     if(o.color!==p.color){o.color=p.color;applySkin(o.g,p.color);}
     if(o.name!==p.name||o.admin!==!!p.admin){o.name=p.name;o.admin=!!p.admin;setLabel(o.g,p.name,o.admin);}}
    o.tx=p.x;o.ty=p.y||0;o.tz=p.z;o.try=p.ry;});
   for(const[id,o]of others)if(!seen.has(id)){scene.remove(o.g);others.delete(id);}}};
 ws.onclose=()=>{log('Sistema','Desconectado. Recarregue a página.');};}
function send(){const t=$('msg').value.trim();if(!t||!ws||ws.readyState!==1)return;$('msg').value='';ws.send(JSON.stringify({t:'chat',text:t}));}
$('send').onclick=send;
$('msg').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')send();});
addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys[k]=true;if(k===' ')e.preventDefault();
 if(builder&&!e.repeat){if(k==='e')place();else if(k==='q')remove();else if(k==='r')setLv(1);else if(k==='f')setLv(-1);else if(k==='g')setFly(!flying);}});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);

let drag=null;
ren.domElement.addEventListener('wheel',e=>{dist=Math.max(3,Math.min(30,dist+Math.sign(e.deltaY)*1.5));});
ren.domElement.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch'&&e.clientX<innerWidth/2)joy={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};
 else drag={id:e.pointerId,x:e.clientX,y:e.clientY};});
addEventListener('pointermove',e=>{
 if(joy&&e.pointerId===joy.id){joy.dx=(e.clientX-joy.x)/50;joy.dy=(e.clientY-joy.y)/50;}
 else if(drag&&e.pointerId===drag.id){yaw-=(e.clientX-drag.x)*.006;pitch=Math.max(.05,Math.min(1.2,pitch+(e.clientY-drag.y)*.005));drag.x=e.clientX;drag.y=e.clientY;}});
addEventListener('pointerup',e=>{if(joy&&e.pointerId===joy.id)joy=null;if(drag&&e.pointerId===drag.id)drag=null;});

// ===== Física: colisão com altura (dá para pular em cima dos blocos) =====
const R=.45,SP=7,PH=1.9,ST=.35;
const ov=(b,x,z)=>x+R>b[0]&&x-R<b[2]&&z+R>b[1]&&z-R<b[3];
function blocked(x,z,y){const t=b=>ov(b,x,z)&&b[5]>y+ST&&b[4]<y+PH;
 for(const b of solids)if(t(b))return true;
 for(const m of bm.values())if(t(m.userData.r))return true;
 return false;}
function groundAt(x,z,y){let g=0;const t=b=>{if(ov(b,x,z)&&b[5]<=y+ST&&b[5]>g)g=b[5];};
 solids.forEach(t);for(const m of bm.values())t(m.userData.r);return g;}
let prev=performance.now(),lastSend=0;
function loop(t){const dt=Math.min(.05,(t-prev)/1000);prev=t;
 if(avatar0.g){
  let ix=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0),iz=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);
  if(joy){const l=Math.hypot(joy.dx,joy.dy);if(l>.15){const k=Math.min(1,l)/l;ix=joy.dx*k;iz=joy.dy*k;}}
  const l=Math.hypot(ix,iz),fl=flying&&builder,spd=fl?SP*1.7:SP;
  if(l>0){ix/=Math.max(1,l);iz/=Math.max(1,l);
   const s=Math.sin(yaw),c=Math.cos(yaw),dx=(ix*c+iz*s)*spd*dt,dz=(-ix*s+iz*c)*spd*dt;
   const nx=Math.max(-198,Math.min(198,me.x+dx));if(!blocked(nx,me.z,me.y))me.x=nx;
   const nz=Math.max(-198,Math.min(198,me.z+dz));if(!blocked(me.x,nz,me.y))me.z=nz;
   me.ry=Math.atan2(dx,dz);}
  const gr=groundAt(me.x,me.z,me.y),up=keys[' ']||btnUp,dn=keys.shift||btnDn;
  if(fl){me.vy=up?9:dn?-9:0;me.y=Math.max(gr,Math.min(60,me.y+me.vy*dt));me.on=false;}
  else{if(up&&me.on){me.vy=10.5;me.on=false;}
   me.vy-=24*dt;me.y+=me.vy*dt;
   if(me.y<=gr){me.y=gr;me.vy=0;me.on=true;}else me.on=false;}
  const g=avatar0.g;g.position.set(me.x,me.y,me.z);g.rotation.y=me.ry;
  if(builder){cell.x=Math.max(-99,Math.min(99,Math.round((me.x+Math.sin(me.ry)*2.5)/2)));
   cell.z=Math.max(-99,Math.min(99,Math.round((me.z+Math.cos(me.ry)*2.5)/2)));
   ghost.visible=true;ghost.position.set(cell.x*2,lv*2+1,cell.z*2);}
  if(ws&&ws.readyState===1&&t-lastSend>100){lastSend=t;ws.send(JSON.stringify({t:'move',x:+me.x.toFixed(2),y:+me.y.toFixed(2),z:+me.z.toFixed(2),ry:+me.ry.toFixed(2)}));}
  const d=dist;cam.position.set(me.x+Math.sin(yaw)*Math.cos(pitch)*d,Math.max(.4,me.y+Math.sin(pitch)*d+1.5),me.z+Math.cos(yaw)*Math.cos(pitch)*d);
  cam.lookAt(me.x,me.y+1.5,me.z);
 } else {cam.position.set(0,10,25);cam.lookAt(0,2,0);}
 others.forEach(o=>{const g=o.g,k=Math.min(1,dt*10);g.position.x+=(o.tx-g.position.x)*k;g.position.y+=(o.ty-g.position.y)*k;g.position.z+=(o.tz-g.position.z)*k;
  let a=o.try-g.rotation.y;a=Math.atan2(Math.sin(a),Math.cos(a));g.rotation.y+=a*k;});
 applyTime(tFz?tPh:(tPh+(performance.now()-tAt)/CYC)%1);
 ren.render(scene,cam);requestAnimationFrame(loop);}
requestAnimationFrame(loop);