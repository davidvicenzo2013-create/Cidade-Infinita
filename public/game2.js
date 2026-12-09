// ===== Construtor =====
const bgeo=new THREE.BoxGeometry(2,2,2),bmats={},bm=new Map();
let builder=false,bi=0,lv=0,cell={x:0,z:0};
const ghost=new THREE.Mesh(new THREE.BoxGeometry(2.05,2.05,2.05),new THREE.MeshBasicMaterial({color:0xffffff,wireframe:true}));
ghost.visible=false;scene.add(ghost);
const bkey=b=>b.x+','+b.y+','+b.z;
function addBlock(b){if(!BC.includes(b.c)||bm.has(bkey(b)))return;
 const m=bmats[b.c]||(bmats[b.c]=new THREE.MeshLambertMaterial({color:b.c}));
 const x=new THREE.Mesh(bgeo,m);x.position.set(b.x*2,b.y*2+1,b.z*2);
 x.userData.r=[b.x*2-1,b.z*2-1,b.x*2+1,b.z*2+1,b.y*2,b.y*2+2];scene.add(x);bm.set(bkey(b),x);}
function delBlock(b){const x=bm.get(bkey(b));if(x){scene.remove(x);bm.delete(bkey(b));}}
function send1(o){if(ws&&ws.readyState===1)ws.send(JSON.stringify(o));}
function place(){if(builder)send1({t:'place',x:cell.x,y:lv,z:cell.z,c:BC[bi]});}
function remove(){if(builder)send1({t:'remove',x:cell.x,y:lv,z:cell.z});}
function setLv(d){lv=Math.max(0,Math.min(9,lv+d));}
function setCol(){bi=(bi+1)%BC.length;$('bCol').style.background=BC[bi];$('bCol').style.color=bi==6?'#000':'#fff';}
function setFly(on){flying=!!on&&builder;me.vy=0;$('bFly').textContent=flying?'🕊 Voando':'🕊 Voar (G)';$('bFly').style.opacity=flying?1:.7;
 $('bDn2').style.display=flying?'block':'none';$('bJump').textContent=flying?'⬆ Subir':'⬆ Pular';}
function setBuilder(on){builder=on;$('bp').style.display=on?'grid':'none';ghost.visible=on;$('bBld').style.opacity=on?1:.5;if(!on)setFly(false);send1({t:'bmode',on});}
$('bPlace').onclick=place;$('bRem').onclick=remove;$('bUp').onclick=()=>setLv(1);$('bDn').onclick=()=>setLv(-1);$('bCol').onclick=setCol;
$('bCol').style.background=BC[0];
$('bFly').onclick=()=>setFly(!flying);
$('bDay').onclick=()=>send1({t:'time',a:'day'});$('bNight').onclick=()=>send1({t:'time',a:'night'});$('bFz').onclick=()=>send1({t:'time',a:'freeze'});
function holdBtn(id,set){const b=$(id);b.addEventListener('pointerdown',e=>{e.preventDefault();set(true);});
 ['pointerup','pointercancel','pointerleave'].forEach(ev=>b.addEventListener(ev,()=>set(false)));}
holdBtn('bJump',v=>btnUp=v);holdBtn('bDn2',v=>btnDn=v);
$('codeBtn').onclick=()=>{const c=prompt('Digite o código:');if(c)send1({t:'code',code:c});};
$('bBld').onclick=()=>setBuilder(!builder);
$('bChat').onclick=()=>{const h=$('hud');h.style.display=h.style.display==='none'?'':'none';};
$('bZin').onclick=()=>{dist=Math.max(3,dist-2)};
$('bZout').onclick=()=>{dist=Math.min(30,dist+2)};
$('sUp').onclick=()=>{$('log').scrollTop-=60};
$('sDn').onclick=()=>{$('log').scrollTop+=60};

// ===== Skins e cores =====
const SG={s:new THREE.SphereGeometry(.5,20,14),c:new THREE.CylinderGeometry(.5,.5,1,20),b:new THREE.BoxGeometry(1,1,1)};
{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(EGG.v,3));g.setIndex(EGG.i);g.computeVertexNormals();SG.e=g;}
const smat={};const sm=c=>smat[c]||(smat[c]=new THREE.MeshLambertMaterial({color:c}));
function mkSkin(id){const g=new THREE.Group(),D=Math.PI/180;
 SKIN_DATA[id].forEach(([t,x,y,z,rx,ry,rz,sx,sy,sz,col])=>{const m=new THREE.Mesh(SG[t],sm(col));
  m.position.set(x,y,z);m.rotation.set(rx*D,ry*D,rz*D);m.scale.set(sx,sy,sz);g.add(m);});
 g.scale.setScalar(1.1);return g;}
function applySkin(g,c){const u=g.userData,d=SKIN_DATA[c];u.def.visible=!d;
 for(const k in u.sk)u.sk[k].visible=false;
 if(d){if(!u.sk[c]){u.sk[c]=mkSkin(c);g.add(u.sk[c]);}u.sk[c].visible=true;}
 else u.mat.color.set(c);}
function chooseColor(c){myColor=c;if(avatar0.g)applySkin(avatar0.g,c);send1({t:'color',c});$('pal').style.display='none';}
function saveName(){const n=$('nname').value.trim().slice(0,14);if(!n)return;myName=n;
 if(avatar0.g)setLabel(avatar0.g,myName,isAdmin);send1({t:'name',name:n});log('Sistema','Nome alterado para '+n);$('pal').style.display='none';}
function buildPal(){const p=$('pal');p.innerHTML='';
 const nr=document.createElement('div');nr.id='nrow';
 const ni=document.createElement('input');ni.id='nname';ni.maxLength=14;ni.value=myName;ni.placeholder='Seu nome';ni.autocomplete='off';
 ni.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')saveName();});
 const nb=document.createElement('button');nb.textContent='Salvar';nb.onclick=saveName;nr.append(ni,nb);p.appendChild(nr);
 COLORS.forEach(c=>{const b=document.createElement('button');b.style.background=c;b.onclick=()=>chooseColor(c);p.appendChild(b);});
 owned.forEach(id=>{const s=SKIN_BTN[id];if(!s)return;
  const b=document.createElement('button');b.className='sk';b.textContent=s[0];b.style.background=s[1];b.style.color=s[2];b.onclick=()=>chooseColor(id);p.appendChild(b);});}
$('bColor').onclick=()=>{const p=$('pal');if(p.style.display==='flex'){p.style.display='none';}else{buildPal();p.style.display='flex';}};

function avLabel(name,admin){const c=document.createElement('canvas');c.width=512;c.height=96;const x=c.getContext('2d');
 x.font='bold 28px system-ui';x.textAlign='left';x.lineWidth=6;x.strokeStyle='#000';
 const tag=admin?'[ADMIN] ':'',w1=x.measureText(tag).width,w2=x.measureText(name).width,sx=256-(w1+w2)/2;
 if(tag){x.strokeText(tag,sx,60);x.fillStyle='#ffd23f';x.fillText(tag,sx,60);}
 x.strokeText(name,sx+w1,60);x.fillStyle='#fff';x.fillText(name,sx+w1,60);
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false}));s.scale.set(6,1.1,1);s.position.y=2.5;return s;}
function setLabel(g,name,admin){const o=g.userData.l;if(o){g.remove(o);o.material.map.dispose();o.material.dispose();}
 const l=avLabel(name,admin);g.add(l);g.userData.l=l;}
function makeAvatar(name,color,admin){const g=new THREE.Group(),m=new THREE.MeshLambertMaterial({color:0xffffff}),def=new THREE.Group();
 g.userData.mat=m;g.userData.def=def;g.userData.sk={};
 const body=new THREE.Mesh(new THREE.CylinderGeometry(.4,.4,1,16),m);body.position.y=.8;def.add(body);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.4,16,12),m);head.position.y=1.5;def.add(head);
 const nose=new THREE.Mesh(new THREE.BoxGeometry(.2,.15,.3),new THREE.MeshLambertMaterial({color:0x111111}));nose.position.set(0,1.5,.4);def.add(nose);
 g.add(def);applySkin(g,color);setLabel(g,name,admin);scene.add(g);return g;}