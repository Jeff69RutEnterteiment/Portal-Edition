window.__boot=function(){
'use strict';
const $=function(id){return document.getElementById(id);};
function fatal(why){ $('fatal').hidden=false; $('menu').hidden=true; var p=$('fatal').querySelector('.lead'); if(p) p.textContent=why; }
if(typeof THREE==='undefined'){ fatal('Не загрузилась библиотека Three.js ('+(window.__loadErr||'нет данных')+' не ответили). Проверьте интернет или VPN и обновите страницу.'); return; }
const T=THREE;
const stage=$('stage'), canvas=$('view');
let renderer;
var glErr='';
var glTries=[{antialias:true},{antialias:false},{antialias:false,powerPreference:'low-power',failIfMajorPerformanceCaveat:false,preserveDrawingBuffer:false}];
for(var gi=0;gi<glTries.length&&!renderer;gi++){
  try{ var o=glTries[gi]; o.canvas=canvas; renderer=new T.WebGLRenderer(o); }
  catch(err){ glErr=String(err&&err.message||err); renderer=null; }
}
if(!renderer){ fatal('WebGL недоступен в этом окне: '+glErr+'. Если открыли внутри приложения, попробуйте открыть ссылку в обычном браузере телефона (Chrome).'); return; }

/* ---------- scene basics ---------- */
const BG=0x0a0d12;
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
const scene=new T.Scene();
scene.background=new T.Color(BG);
scene.fog=new T.Fog(BG,28,70);
const camera=new T.PerspectiveCamera(75,1,0.05,120);
camera.rotation.order='YXZ';
scene.add(camera);
const ambLight=new T.AmbientLight(0xffffff,0.36); scene.add(ambLight);
scene.add(new T.HemisphereLight(0xdfeaff,0x303844,0.3));
const pl1=new T.PointLight(0xfff4e0,0.38,45); pl1.position.set(0,8,4); scene.add(pl1);
const pl2=new T.PointLight(0xfff4e0,0.38,45); pl2.position.set(0,8,-6); scene.add(pl2);

/* ---------- procedural textures ---------- */
function makeTex(draw){
  const c=document.createElement('canvas'); c.width=c.height=256;
  const g=c.getContext('2d'); draw(g,256);
  const t=new T.CanvasTexture(c); t.wrapS=t.wrapT=T.RepeatWrapping; t.anisotropy=4; return t;
}
const texWhite=makeTex(function(g,s){
  g.fillStyle='#b4bdc6'; g.fillRect(0,0,s,s);
  for(let i=0;i<900;i++){ g.fillStyle='rgba(120,130,140,'+(Math.random()*0.06)+')'; g.fillRect(Math.random()*s,Math.random()*s,2,2); }
  g.strokeStyle='#5d6873'; g.lineWidth=6; g.strokeRect(3,3,s-6,s-6);
  g.strokeStyle='rgba(255,255,255,.5)'; g.lineWidth=2; g.strokeRect(8,8,s-16,s-16);
  g.fillStyle='#9aa5af';
  [[18,18],[s-18,18],[18,s-18],[s-18,s-18]].forEach(function(p){ g.beginPath(); g.arc(p[0],p[1],3,0,7); g.fill(); });
});
const texFloor=makeTex(function(g,s){
  g.fillStyle='#9ea7b0'; g.fillRect(0,0,s,s);
  for(let i=0;i<900;i++){ g.fillStyle='rgba(70,80,90,'+(Math.random()*0.07)+')'; g.fillRect(Math.random()*s,Math.random()*s,2,2); }
  g.strokeStyle='#4f5964'; g.lineWidth=6; g.strokeRect(3,3,s-6,s-6);
  g.strokeStyle='rgba(255,255,255,.35)'; g.lineWidth=2; g.strokeRect(8,8,s-16,s-16);
});
const texMetal=makeTex(function(g,s){
  g.fillStyle='#262a31'; g.fillRect(0,0,s,s);
  g.strokeStyle='#323740'; g.lineWidth=6;
  for(let i=-s;i<s*2;i+=26){ g.beginPath(); g.moveTo(i,0); g.lineTo(i+s,s); g.stroke(); }
  g.strokeStyle='#14171c'; g.lineWidth=8; g.strokeRect(4,4,s-8,s-8);
  g.fillStyle='#4b525d';
  [[20,20],[s-20,20],[20,s-20],[s-20,s-20]].forEach(function(p){ g.beginPath(); g.arc(p[0],p[1],4,0,7); g.fill(); });
});
const matWhite=new T.MeshLambertMaterial({map:texWhite});
const matFloor=new T.MeshLambertMaterial({map:texFloor});
const matMetal=new T.MeshLambertMaterial({map:texMetal});

/* ---------- level: solid boxes ---------- */
const boxes=[];
const lvl={};
function scaleUV(geo,w,h,d){
  const uv=geo.attributes.uv, dims=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
  for(let f=0;f<6;f++){ for(let v=0;v<4;v++){ const i=f*4+v; uv.setXY(i,uv.getX(i)*dims[f][0]/2,uv.getY(i)*dims[f][1]/2); } }
  uv.needsUpdate=true;
}
function addBox(x0,y0,z0,x1,y1,z1,mat,portalable){
  const w=x1-x0,h=y1-y0,d=z1-z0;
  const geo=new T.BoxGeometry(w,h,d); scaleUV(geo,w,h,d);
  const m=new T.Mesh(geo,mat); m.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2); scene.add(m);
  const b={min:[x0,y0,z0],max:[x1,y1,z1],portalable:!!portalable,mesh:m}; boxes.push(b); return b;
}
// chamber interior: x -12..12, y 0..9, z -12..10. Ledge (metal) top at y=4 for z -12..-5.
lvl.floor   = addBox(-12,-1,-5, 12,0,10, matFloor,true);
lvl.ceiling = addBox(-12,9,-12, 12,10,10, matWhite,true);
lvl.left    = addBox(-13,0,-12, -12,9,10, matWhite,true);
lvl.right   = addBox(12,0,-12, 13,9,10, matWhite,true);
lvl.back    = addBox(-12,0,10, 12,9,11, matWhite,true);
lvl.farL    = addBox(-12,0,-13, 0,9,-12, matWhite,true);
lvl.farR    = addBox(0,0,-13, 12,9,-12, matMetal,false);
lvl.ledge   = addBox(-12,0,-12, 12,4,-5, matMetal,false);
lvl.pillar  = addBox(4,0,-1, 6,9,1, matWhite,true);
lvl.crate   = addBox(-6,0,2, -4,1,4, matMetal,false);

/* ceiling light panels */
(function(){
  const lm=new T.MeshBasicMaterial({color:0xfff6e6,fog:false});
  [[-6,0],[6,0],[-6,-8],[6,-8],[0,6]].forEach(function(p){
    const m=new T.Mesh(new T.PlaneGeometry(4,1.2),lm); m.rotation.x=Math.PI/2; m.position.set(p[0],8.98,p[1]); scene.add(m);
  });
})();

/* signs */
const signRedraw=[];
function addSign(w,h,pos,rotY,draw){
  const c=document.createElement('canvas'); c.width=Math.round(w*256); c.height=Math.round(h*256);
  const g=c.getContext('2d'); const tex=new T.CanvasTexture(c); tex.anisotropy=4;
  const render=function(){ draw(g,c.width,c.height); tex.needsUpdate=true; };
  render(); signRedraw.push(render);
  const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));
  m.position.set(pos[0],pos[1],pos[2]); m.rotation.y=rotY; scene.add(m);
}
function signBase(g,W,H){
  g.fillStyle='#161c25'; g.fillRect(0,0,W,H);
  g.strokeStyle='#3b4757'; g.lineWidth=6; g.strokeRect(6,6,W-12,H-12);
}
addSign(6,1.2,[0,3.6,9.99],Math.PI,function(g,W,H){
  signBase(g,W,H); g.textBaseline='middle'; g.textAlign='left';
  g.fillStyle='#e9eef5'; g.font='800 '+Math.round(H*0.34)+'px "Exo 2",Arial,sans-serif';
  g.fillText('ТЕСТОВАЯ КАМЕРА',H*0.3,H*0.42);
  g.fillStyle='#4de8b0'; g.font='700 '+Math.round(H*0.2)+'px "Exo 2",Arial,sans-serif';
  g.fillText('01  ·  АЛЬФА 0.0.7 ДЕМО',H*0.3,H*0.77);
});
addSign(5,1.6,[0,2.1,-4.99],0,function(g,W,H){
  signBase(g,W,H);
  const s=H*0.3, cx=H*0.55, y0=H*0.2;
  g.fillStyle='#4de8b0'; g.beginPath();
  g.moveTo(cx,y0); g.lineTo(cx+s,y0+s); g.lineTo(cx+s*0.4,y0+s); g.lineTo(cx+s*0.4,y0+s*2.2);
  g.lineTo(cx-s*0.4,y0+s*2.2); g.lineTo(cx-s*0.4,y0+s); g.lineTo(cx-s,y0+s); g.closePath(); g.fill();
  g.textBaseline='middle'; g.textAlign='left'; g.fillStyle='#e9eef5';
  g.font='800 '+Math.round(H*0.3)+'px "Exo 2",Arial,sans-serif'; g.fillText('ВЫХОД НАВЕРХУ',H*1.2,H*0.5);
});
addSign(5,1.4,[-11.99,3.2,3],Math.PI/2,function(g,W,H){
  signBase(g,W,H);
  g.fillStyle='#e4e9ee'; g.fillRect(H*0.2,H*0.2,H*0.22,H*0.22);
  g.fillStyle='#3a404a'; g.fillRect(H*0.2,H*0.58,H*0.22,H*0.22);
  g.textBaseline='middle'; g.textAlign='left'; g.fillStyle='#e9eef5';
  g.font='700 '+Math.round(H*0.2)+'px "Exo 2",Arial,sans-serif';
  g.fillText('Белые панели принимают порталы',H*0.55,H*0.31);
  g.fillText('Тёмные панели не принимают',H*0.55,H*0.69);
});
if(document.fonts&&document.fonts.load){
  document.fonts.load('800 40px "Exo 2"','Аа').then(function(){ signRedraw.forEach(function(f){f();}); }).catch(function(){});
}

/* ---------- detail pass: props, trim, pipes, window, exit pad ---------- */
const MAING=new T.Group(), FINEG=new T.Group(), PADG=new T.Group(); scene.add(MAING); scene.add(FINEG); scene.add(PADG);
let CUR=MAING;
function mk(geo,mat,x,y,z,parent){ const m=new T.Mesh(geo,mat); m.position.set(x,y,z); (parent||CUR).add(m); return m; }
function bx(w,h,d,mat,x,y,z,parent){ return mk(new T.BoxGeometry(w,h,d),mat,x,y,z,parent); }
function cyl(rt,rb,h,seg,mat,x,y,z,parent){ return mk(new T.CylinderGeometry(rt,rb,h,seg),mat,x,y,z,parent); }
function decal(w,h,tex,x,y,z,rx,ry,opts){
  opts=opts||{};
  const prm={map:tex,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,transparent:!!opts.alpha};
  const mat=opts.basic?new T.MeshBasicMaterial(prm):new T.MeshLambertMaterial(prm);
  const m=new T.Mesh(new T.PlaneGeometry(w,h),mat); m.position.set(x,y,z); m.rotation.set(rx||0,ry||0,0); CUR.add(m); return m;
}
const mDark=new T.MeshPhongMaterial({color:0x252b33,specular:0x39414c,shininess:35});
const mSteel=new T.MeshPhongMaterial({color:0x8b95a1,specular:0xb4bec9,shininess:90});
const mGlowG=new T.MeshBasicMaterial({color:0x4de8b0});
const mGlowB=new T.MeshBasicMaterial({color:0x2f9bff});
const mGlowO=new T.MeshBasicMaterial({color:0xff8a2a});

function hazardTex(rx,ry){
  const t=makeTex(function(g,s){
    g.fillStyle='#d9ac1f'; g.fillRect(0,0,s,s); g.fillStyle='#181a1e';
    for(let i=-s;i<s*2;i+=64){ g.beginPath(); g.moveTo(i,s); g.lineTo(i+32,s); g.lineTo(i+32+s,0); g.lineTo(i+s,0); g.closePath(); g.fill(); }
  });
  t.repeat.set(rx,ry); return t;
}
const texCrate=makeTex(function(g,s){
  g.fillStyle='#3c434d'; g.fillRect(0,0,s,s);
  g.fillStyle='#59626e'; g.fillRect(16,16,s-32,s-32);
  g.strokeStyle='#2a3037'; g.lineWidth=8; g.strokeRect(12,12,s-24,s-24);
  g.lineWidth=10; g.beginPath(); g.moveTo(20,20); g.lineTo(s-20,s-20); g.moveTo(s-20,20); g.lineTo(20,s-20); g.stroke();
  g.strokeStyle='#6f7986'; g.lineWidth=2; g.beginPath(); g.moveTo(24,16); g.lineTo(s-16,s-24); g.moveTo(s-24,16); g.lineTo(16,s-24); g.stroke();
  g.fillStyle='#8f9aa7';
  [[26,26],[s-26,26],[26,s-26],[s-26,s-26]].forEach(function(p){ g.beginPath(); g.arc(p[0],p[1],5,0,7); g.fill(); });
  g.fillStyle='#d9ac1f'; g.fillRect(s/2-38,s/2-16,76,32);
  g.fillStyle='#181a1e'; g.font='800 22px "Exo 2",Arial,sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('A-07',s/2,s/2+1);
});
const texVent=makeTex(function(g,s){
  g.fillStyle='#1c2128'; g.fillRect(0,0,s,s);
  g.fillStyle='#2f3640'; g.fillRect(10,10,s-20,s-20);
  for(let y=28;y<s-30;y+=24){ g.fillStyle='#0c0f13'; g.fillRect(24,y,s-48,12); g.fillStyle='#4a5461'; g.fillRect(24,y+12,s-48,3); }
  g.fillStyle='#8f9aa7';
  [[18,18],[s-18,18],[18,s-18],[s-18,s-18]].forEach(function(p){ g.beginPath(); g.arc(p[0],p[1],4,0,7); g.fill(); });
});
const texWin=makeTex(function(g,s){
  const gr=g.createLinearGradient(0,0,0,s); gr.addColorStop(0,'#17344f'); gr.addColorStop(1,'#07111b');
  g.fillStyle=gr; g.fillRect(0,0,s,s);
  g.fillStyle='#0d1b29';
  for(let i=0;i<8;i++){ g.fillRect(i*32+4,150+((i*37)%50),24,110); }
  g.fillStyle='#4de8b0';
  for(let i=0;i<16;i++){ g.fillRect(8+((i*53)%236),156+((i*29)%90),4,3); }
  g.fillStyle='rgba(255,255,255,0.08)';
  g.beginPath(); g.moveTo(40,0); g.lineTo(110,0); g.lineTo(30,s); g.lineTo(-40,s); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(150,0); g.lineTo(180,0); g.lineTo(100,s); g.lineTo(70,s); g.closePath(); g.fill();
});
const texStart=makeTex(function(g,s){
  g.strokeStyle='#e9eef5'; g.lineWidth=8; g.beginPath(); g.arc(s/2,s/2,112,0,7); g.stroke();
  g.lineWidth=4; g.beginPath(); g.arc(s/2,s/2,96,0,7); g.stroke();
  g.fillStyle='#4de8b0'; g.beginPath();
  g.moveTo(s/2,40); g.lineTo(s/2+34,100); g.lineTo(s/2+12,100); g.lineTo(s/2+12,160); g.lineTo(s/2-12,160); g.lineTo(s/2-12,100); g.lineTo(s/2-34,100); g.closePath(); g.fill();
  g.fillStyle='#e9eef5'; g.font='800 26px "Exo 2",Arial,sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('СТАРТ',s/2,200);
});
const texPad=makeTex(function(g,s){
  g.fillStyle='#0b1f1a'; g.fillRect(0,0,s,s);
  g.strokeStyle='#4de8b0'; g.lineWidth=6; g.beginPath(); g.arc(s/2,s/2,118,0,7); g.stroke();
  g.lineWidth=3; g.beginPath(); g.arc(s/2,s/2,100,0,7); g.stroke();
  g.fillStyle='#4de8b0';
  for(let k=0;k<3;k++){
    const y=176-k*46; g.globalAlpha=1-k*0.27;
    g.beginPath(); g.moveTo(s/2-46,y); g.lineTo(s/2,y-34); g.lineTo(s/2+46,y); g.lineTo(s/2+46,y+12); g.lineTo(s/2,y-22); g.lineTo(s/2-46,y+12); g.closePath(); g.fill();
  }
  g.globalAlpha=1;
});

/* crate: four plated cubes with a steel frame */
CUR=MAING;
const matCrate=new T.MeshPhongMaterial({map:texCrate,specular:0x2b3038,shininess:20});
[[-5.5,2.5],[-4.5,2.5],[-5.5,3.5],[-4.5,3.5]].forEach(function(c){ bx(0.992,0.992,0.992,matCrate,c[0],0.5,c[1]); });
[0.03,1.0].forEach(function(y){
  bx(2.08,0.06,0.06,mDark,-5,y,1.98); bx(2.08,0.06,0.06,mDark,-5,y,4.02);
  bx(0.06,0.06,2.08,mDark,-6.02,y,3); bx(0.06,0.06,2.08,mDark,-3.98,y,3);
});
[[-6.02,1.98],[-3.98,1.98],[-6.02,4.02],[-3.98,4.02]].forEach(function(c){ bx(0.08,1.0,0.08,mDark,c[0],0.5,c[1]); });

/* pillar: plinth, collar, bands, corner conduits, light strips, status lights */
CUR=MAING;
bx(2.16,0.3,2.16,mDark,5,0.15,0);
bx(2.16,0.3,2.16,mDark,5,8.85,0);
[2.6,6.0].forEach(function(y){ bx(2.08,0.1,2.08,mDark,5,y,0); });
[[3.97,-0.97],[6.03,-0.97],[3.97,0.97],[6.03,0.97]].forEach(function(c){ cyl(0.045,0.045,8.4,10,mSteel,c[0],4.5,c[1]); });
bx(0.03,4.6,0.12,mGlowG,3.985,4.4,0); bx(0.03,4.6,0.12,mGlowG,6.015,4.4,0);
bx(0.12,4.6,0.03,mGlowG,5,4.4,-1.015); bx(0.12,4.6,0.03,mGlowG,5,4.4,1.015);
[[4.55,mGlowG],[5,mGlowB],[5.45,mGlowO]].forEach(function(l){ bx(0.1,0.1,0.03,l[1],l[0],1.6,1.02); });

/* wall trim */
CUR=FINEG;
bx(0.06,0.26,15,mDark,-11.97,0.13,2.5); bx(0.06,0.26,15,mDark,11.97,0.13,2.5);
bx(24,0.26,0.06,mDark,0,0.13,9.97); bx(24,0.26,0.06,mDark,0,0.13,-4.97);
bx(0.06,0.26,7,mDark,-11.97,4.13,-8.5); bx(0.06,0.26,7,mDark,11.97,4.13,-8.5);
bx(24,0.26,0.06,mDark,0,4.13,-11.97);
/* ledge: hazard edge, floor stripe, light strip */
CUR=MAING;
decal(24,0.25,hazardTex(24,0.25),0,3.86,-4.985,0,0);
decal(24,0.3,hazardTex(24,0.3),0,4.006,-5.2,-Math.PI/2,0);
decal(24,0.35,hazardTex(24,0.35),0,0.006,-4.7,-Math.PI/2,0);
bx(24,0.04,0.02,mGlowB,0,0.9,-4.99);

/* ceiling pipes with flanges and brackets */
CUR=FINEG;
const pipeX=cyl(0.12,0.12,24,16,mSteel,0,8.55,9.3); pipeX.rotation.z=Math.PI/2;
[-9,-3,3,9].forEach(function(x){
  const f=mk(new T.TorusGeometry(0.15,0.035,8,16),mDark,x,8.55,9.3); f.rotation.y=Math.PI/2;
  bx(0.08,0.45,0.08,mDark,x+1.5,8.78,9.3);
});
const pipeZ=cyl(0.12,0.12,22,16,mSteel,-11.35,8.55,-1); pipeZ.rotation.x=Math.PI/2;
[-8,-2,4].forEach(function(z){
  mk(new T.TorusGeometry(0.15,0.035,8,16),mDark,-11.35,8.55,z);
  bx(0.08,0.45,0.08,mDark,-11.35,8.78,z+1.5);
});
/* ceiling light frames */
CUR=FINEG;
[[-6,0],[6,0],[-6,-8],[6,-8],[0,6]].forEach(function(p){
  const x=p[0], z=p[1];
  bx(4.4,0.05,0.1,mDark,x,8.95,z-0.65); bx(4.4,0.05,0.1,mDark,x,8.95,z+0.65);
  bx(0.1,0.05,1.4,mDark,x-2.15,8.95,z); bx(0.1,0.05,1.4,mDark,x+2.15,8.95,z);
});
/* vents, start marker, observation window */
CUR=MAING;
decal(1.4,1.4,texVent,-8,2.6,9.985,0,Math.PI);
decal(1.4,1.4,texVent,8,2.6,9.985,0,Math.PI);
decal(1.4,1.4,texVent,-11.985,2.6,8,0,Math.PI/2);
decal(1.4,1.4,texVent,-11.985,2.6,-2,0,Math.PI/2);
decal(1.4,1.4,texVent,11.985,2.6,0,0,-Math.PI/2);
decal(1.4,1.4,texVent,11.985,2.6,6,0,-Math.PI/2);
decal(2.4,2.4,texStart,0,0.006,8,-Math.PI/2,0,{alpha:true});
decal(8,2.2,texWin,6,6.4,-11.985,0,0,{basic:true});
bx(8.2,0.12,0.08,mDark,6,5.3,-11.96); bx(8.2,0.12,0.08,mDark,6,7.5,-11.96);
[2,4.67,7.33,10].forEach(function(x){ bx(0.12,2.3,0.08,mDark,x,6.4,-11.96); });

/* exit pad: base, glowing top, spinning rings, pylons, beam and rising sparks */
CUR=PADG;
cyl(1.65,1.75,0.12,48,mDark,7.5,4.06,-8.5);
const padTop=mk(new T.CircleGeometry(1.3,48),new T.MeshBasicMaterial({map:texPad}),7.5,4.125,-8.5); padTop.rotation.x=-Math.PI/2;
const padRim=mk(new T.TorusGeometry(1.62,0.025,8,64),mGlowG,7.5,4.125,-8.5); padRim.rotation.x=Math.PI/2;
const padRingHolder=new T.Group(); padRingHolder.position.set(7.5,4.4,-8.5); padRingHolder.rotation.x=Math.PI/2; scene.add(padRingHolder);
const padSpin=new T.Group(); padRingHolder.add(padSpin);
for(let k=0;k<3;k++){ const arc=mk(new T.TorusGeometry(1.7,0.03,8,48,Math.PI*0.5),mGlowG,0,0,0,padSpin); arc.rotation.z=k*Math.PI*2/3; }
for(let k=0;k<4;k++){
  const a=Math.PI/4+k*Math.PI/2, px=7.5+Math.cos(a)*2.0, pz=-8.5+Math.sin(a)*2.0;
  bx(0.3,0.1,0.3,mDark,px,4.05,pz);
  cyl(0.07,0.1,1.1,10,mSteel,px,4.6,pz);
  mk(new T.SphereGeometry(0.09,12,8),mGlowG,px,5.2,pz);
}
const padLight=new T.PointLight(0x4de8b0,0.9,9); padLight.position.set(7.5,5.2,-8.5); scene.add(padLight);
const beamMat=new T.MeshBasicMaterial({color:0x4de8b0,transparent:true,opacity:0.14,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending});
const beam=new T.Mesh(new T.CylinderGeometry(1.2,1.2,5,32,1,true),beamMat); beam.position.set(7.5,6.5,-8.5); scene.add(beam);
const beam2Mat=new T.MeshBasicMaterial({color:0x9bffe0,transparent:true,opacity:0.12,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending});
const beam2=new T.Mesh(new T.CylinderGeometry(0.45,0.8,5,24,1,true),beam2Mat); beam2.position.set(7.5,6.5,-8.5); scene.add(beam2);
const PN=46, pData=[], pArr=new Float32Array(PN*3), pGeo=new T.BufferGeometry();
for(let i=0;i<PN;i++){ pData.push({a:Math.random()*6.283,r:0.15+Math.random()*1.0,sp:0.18+Math.random()*0.3,ph:Math.random()}); }
pGeo.setAttribute('position',new T.BufferAttribute(pArr,3));
const sprCanvas=document.createElement('canvas'); sprCanvas.width=sprCanvas.height=32;
(function(){
  const g=sprCanvas.getContext('2d'), gr=g.createRadialGradient(16,16,0,16,16,16);
  gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=gr; g.fillRect(0,0,32,32);
})();
const sparks=new T.Points(pGeo,new T.PointsMaterial({color:0x7dffd0,size:0.14,map:new T.CanvasTexture(sprCanvas),transparent:true,opacity:0.9,depthWrite:false,blending:T.AdditiveBlending}));
sparks.frustumCulled=false; scene.add(sparks);

function animateDecor(now){
  const t=now/1000;
  beamMat.opacity=0.10+0.04*Math.sin(t*2.4);
  beam2Mat.opacity=0.10+0.05*Math.sin(t*3.3+1);
  padSpin.rotation.z=t*0.8;
  for(let i=0;i<PN;i++){
    const d=pData[i], f=(t*d.sp+d.ph)%1, a=d.a+t*0.6, rr=d.r*(1-f*0.4);
    pArr[i*3]=7.5+Math.cos(a)*rr; pArr[i*3+1]=4.2+f*4.6; pArr[i*3+2]=-8.5+Math.sin(a)*rr;
  }
  pGeo.attributes.position.needsUpdate=true;
  sBeamMat.opacity=0.11+0.05*Math.sin(t*2.6); s2BeamMat.opacity=0.11+0.05*Math.sin(t*2.6+1);
  acidMat.opacity=0.78+0.06*Math.sin(t*1.7); acid3Mat.opacity=0.78+0.06*Math.sin(t*1.7+0.8); s3BeamMat.opacity=0.11+0.05*Math.sin(t*2.6+2);
  portals[0].mat.uniforms.uTime.value=t; portals[1].mat.uniforms.uTime.value=t;
}

/* ---------- story chamber 01 "Первый шаг": built far from the test chamber ---------- */
const OX=100;
const sv={div:[]};
const STORYG=new T.Group(); scene.add(STORYG);
sv.floor=addBox(OX-6,-1,-14, OX+6,0,10, matFloor,true);
sv.ceil =addBox(OX-6,7,-14, OX+6,8,10, matWhite,true);
sv.left =addBox(OX-7,0,-14, OX-6,7,10, matWhite,true);
sv.right=addBox(OX+6,0,-14, OX+7,7,10, matWhite,true);
sv.back =addBox(OX-6,0,10, OX+6,7,11, matWhite,true);
sv.far  =addBox(OX-6,0,-15, OX+6,7,-14, matWhite,true);
/* divider with a high window: you can see through it, but not walk through it */
sv.div.push(addBox(OX-6,0,-3, OX+6,2.5,-2, matMetal,false));
sv.div.push(addBox(OX-6,4.5,-3, OX+6,7,-2, matMetal,false));
sv.div.push(addBox(OX-6,2.5,-3, OX-2.5,4.5,-2, matMetal,false));
sv.div.push(addBox(OX+2.5,2.5,-3, OX+6,4.5,-2, matMetal,false));
/* raised exit platform */
sv.ledge=addBox(OX-6,0,-14, OX+6,4,-9, matMetal,false);

CUR=STORYG;
/* ceiling light panels */
(function(){
  const lm=new T.MeshBasicMaterial({color:0xfff6e6,fog:false});
  [[-3,6],[3,6],[0,-6.5],[0,-11.5]].forEach(function(p){
    const m=new T.Mesh(new T.PlaneGeometry(3,1),lm); m.rotation.x=Math.PI/2; m.position.set(OX+p[0],6.98,p[1]); STORYG.add(m);
  });
})();
const pl3=new T.PointLight(0xfff4e0,0.38,30); pl3.position.set(OX,6.2,3); scene.add(pl3);
const pl4=new T.PointLight(0xfff4e0,0.38,30); pl4.position.set(OX,6.2,-8); scene.add(pl4);
/* window frame, baseboards, hazard edge, vents, start marker */
bx(5.2,0.08,0.06,mGlowB,OX,2.5,-1.97,STORYG); bx(5.2,0.08,0.06,mGlowB,OX,4.5,-1.97,STORYG);
bx(0.08,2.08,0.06,mGlowB,OX-2.5,3.5,-1.97,STORYG); bx(0.08,2.08,0.06,mGlowB,OX+2.5,3.5,-1.97,STORYG);
bx(0.06,0.26,13,mDark,OX-5.97,0.13,3.5,STORYG); bx(0.06,0.26,13,mDark,OX+5.97,0.13,3.5,STORYG);
bx(12,0.26,0.06,mDark,OX,0.13,9.97,STORYG); bx(12,0.26,0.06,mDark,OX,0.13,-1.97,STORYG);
decal(12,0.3,hazardTex(12,0.3),OX,4.006,-9.2,-Math.PI/2,0);
decal(12,0.35,hazardTex(12,0.35),OX,0.006,-8.7,-Math.PI/2,0);
decal(1.4,1.4,texVent,OX-5.985,2.6,6,0,Math.PI/2);
decal(1.4,1.4,texVent,OX+5.985,2.6,6,0,-Math.PI/2);
decal(1.4,1.4,texVent,OX+5.985,2.6,-6,0,-Math.PI/2);
decal(2.4,2.4,texStart,OX,0.006,8,-Math.PI/2,0,{alpha:true});
/* signs */
addSign(6,1.2,[OX,3.6,9.99],Math.PI,function(g,W,H){
  signBase(g,W,H); g.textBaseline='middle'; g.textAlign='left';
  g.fillStyle='#e9eef5'; g.font='800 '+Math.round(H*0.34)+'px "Exo 2",Arial,sans-serif';
  g.fillText('КАМЕРА 01',H*0.3,H*0.42);
  g.fillStyle='#4de8b0'; g.font='700 '+Math.round(H*0.2)+'px "Exo 2",Arial,sans-serif';
  g.fillText('ПЕРВЫЙ ШАГ  ·  ЦЕНТР «АКСИОМА»',H*0.3,H*0.77);
});
addSign(5,1.2,[OX,1.25,-1.98],0,function(g,W,H){
  signBase(g,W,H); g.textBaseline='middle'; g.textAlign='center'; g.fillStyle='#e9eef5';
  g.font='700 '+Math.round(H*0.24)+'px "Exo 2",Arial,sans-serif';
  g.fillText('Порталы можно ставить сквозь окно',W/2,H*0.36);
  g.fillStyle='#93a0b2'; g.font='600 '+Math.round(H*0.2)+'px "Exo 2",Arial,sans-serif';
  g.fillText('Пройти сквозь окно нельзя',W/2,H*0.7);
});
addSign(4.4,1.1,[OX,2.1,-8.98],0,function(g,W,H){
  signBase(g,W,H);
  const s=H*0.22, cx=H*0.5, y0=H*0.24;
  g.fillStyle='#4de8b0'; g.beginPath();
  g.moveTo(cx,y0); g.lineTo(cx+s,y0+s); g.lineTo(cx+s*0.4,y0+s); g.lineTo(cx+s*0.4,y0+s*2);
  g.lineTo(cx-s*0.4,y0+s*2); g.lineTo(cx-s*0.4,y0+s); g.lineTo(cx-s,y0+s); g.closePath(); g.fill();
  g.textBaseline='middle'; g.textAlign='left'; g.fillStyle='#e9eef5';
  g.font='800 '+Math.round(H*0.32)+'px "Exo 2",Arial,sans-serif'; g.fillText('ВЫХОД НАВЕРХУ',H*1.05,H*0.5);
});
addSign(5,1.4,[OX-5.98,3.2,1],Math.PI/2,function(g,W,H){
  signBase(g,W,H);
  g.fillStyle='#e4e9ee'; g.fillRect(H*0.2,H*0.2,H*0.22,H*0.22);
  g.fillStyle='#3a404a'; g.fillRect(H*0.2,H*0.58,H*0.22,H*0.22);
  g.textBaseline='middle'; g.textAlign='left'; g.fillStyle='#e9eef5';
  g.font='700 '+Math.round(H*0.2)+'px "Exo 2",Arial,sans-serif';
  g.fillText('Белые панели принимают порталы',H*0.55,H*0.31);
  g.fillText('Тёмные панели не принимают',H*0.55,H*0.69);
});
/* exit pad on the platform */
cyl(1.5,1.6,0.12,40,mDark,OX,4.06,-11.5,STORYG);
const sPadTop=mk(new T.CircleGeometry(1.2,40),new T.MeshBasicMaterial({map:texPad}),OX,4.125,-11.5,STORYG); sPadTop.rotation.x=-Math.PI/2;
const sPadRim=mk(new T.TorusGeometry(1.5,0.025,8,56),mGlowG,OX,4.125,-11.5,STORYG); sPadRim.rotation.x=Math.PI/2;
const sPadLight=new T.PointLight(0x4de8b0,0.9,8); sPadLight.position.set(OX,5.2,-11.5); scene.add(sPadLight);
const sBeamMat=new T.MeshBasicMaterial({color:0x4de8b0,transparent:true,opacity:0.14,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending});
const sBeam=new T.Mesh(new T.CylinderGeometry(1.1,1.1,2.8,28,1,true),sBeamMat); sBeam.position.set(OX,5.5,-11.5); scene.add(sBeam);

/* ---------- story chamber 02 "Перепад": acid pit, two windows, restricted surfaces ---------- */
const OX2=200;
const s2={div:[]};
const STORY2G=new T.Group(); scene.add(STORY2G);
s2.left =addBox(OX2-7,-4,-34, OX2-6,11,10, matWhite,true);
s2.right=addBox(OX2+6,-4,-34, OX2+7,11,10, matMetal,false);
s2.back =addBox(OX2-6,-4,10, OX2+6,11,11, matMetal,false);
s2.ceil =addBox(OX2-6,11,-34, OX2+6,12,10, matMetal,false);
s2.far  =addBox(OX2-6,-4,-35, OX2+6,11,-34, matWhite,true);
s2.floor1=addBox(OX2-6,-1,-3, OX2+6,0,10, matFloor,false);
/* divider 1: high window, metal */
s2.div.push(addBox(OX2-6,-4,-3, OX2+6,2.5,-2, matMetal,false));
s2.div.push(addBox(OX2-6,4.5,-3, OX2+6,11,-2, matMetal,false));
s2.div.push(addBox(OX2-6,2.5,-3, OX2-2.5,4.5,-2, matMetal,false));
s2.div.push(addBox(OX2+2.5,2.5,-3, OX2+6,4.5,-2, matMetal,false));
/* acid pit and the first platform */
s2.pit=addBox(OX2-6,-4,-13, OX2+6,-3,-3, matMetal,false);
s2.p2=addBox(OX2-6,-4,-18, OX2+6,3,-13, matMetal,false);
/* divider 2: window above the platform, white (accepts portals) */
s2.div2lo=addBox(OX2-6,-4,-19, OX2+6,5,-18, matWhite,true);
s2.div2hi=addBox(OX2-6,7,-19, OX2+6,11,-18, matWhite,true);
s2.div2l =addBox(OX2-6,5,-19, OX2-2.5,7,-18, matWhite,true);
s2.div2r =addBox(OX2+2.5,5,-19, OX2+6,7,-18, matWhite,true);
/* last room and the exit platform */
s2.floor3=addBox(OX2-6,2,-34, OX2+6,3,-19, matFloor,false);
s2.p3=addBox(OX2-6,2,-34, OX2+6,6,-29, matMetal,false);

CUR=STORY2G;
(function(){
  const lm=new T.MeshBasicMaterial({color:0xfff6e6,fog:false});
  [[0,4],[0,-8],[0,-26]].forEach(function(p){
    const m=new T.Mesh(new T.PlaneGeometry(3.4,1),lm); m.rotation.x=Math.PI/2; m.position.set(OX2+p[0],10.98,p[1]); STORY2G.add(m);
  });
})();
const pl5=new T.PointLight(0xfff4e0,0.4,30); pl5.position.set(OX2,9.4,3); scene.add(pl5);
const pl6=new T.PointLight(0xfff4e0,0.4,30); pl6.position.set(OX2,9.4,-9); scene.add(pl6);
const pl7=new T.PointLight(0xfff4e0,0.4,30); pl7.position.set(OX2,9.4,-26); scene.add(pl7);
/* acid */
const acidMat=new T.MeshBasicMaterial({color:0x58ff5e,transparent:true,opacity:0.82});
const acid=new T.Mesh(new T.PlaneGeometry(12,10),acidMat); acid.rotation.x=-Math.PI/2; acid.position.set(OX2,-1.6,-8); STORY2G.add(acid);
const acidLight=new T.PointLight(0x58ff5e,0.9,14); acidLight.position.set(OX2,0.2,-8); scene.add(acidLight);
/* window frames */
[[-1.97,2.5,4.5,3.5,2.08],[-17.97,5,7,6,2.08]].forEach(function(f){
  bx(5.2,0.08,0.06,mGlowB,OX2,f[1],f[0],STORY2G); bx(5.2,0.08,0.06,mGlowB,OX2,f[2],f[0],STORY2G);
  bx(0.08,f[4],0.06,mGlowB,OX2-2.5,f[3],f[0],STORY2G); bx(0.08,f[4],0.06,mGlowB,OX2+2.5,f[3],f[0],STORY2G);
});
decal(12,0.3,hazardTex(12,0.3),OX2,3.006,-13.2,-Math.PI/2,0);
decal(12,0.3,hazardTex(12,0.3),OX2,0.006,-2.6,-Math.PI/2,0);
decal(1.4,1.4,texVent,OX2-5.985,2.6,6,0,Math.PI/2);
decal(1.4,1.4,texVent,OX2+5.985,2.6,6,0,-Math.PI/2);
decal(1.4,1.4,texVent,OX2+5.985,2.6,-26,0,-Math.PI/2);
decal(2.4,2.4,texStart,OX2,0.006,8,-Math.PI/2,0,{alpha:true});
addSign(6,1.2,[OX2,3.6,9.99],Math.PI,function(g,W,H){
  signBase(g,W,H); g.textBaseline='middle'; g.textAlign='left';
  g.fillStyle='#e9eef5'; g.font='800 '+Math.round(H*0.34)+'px "Exo 2",Arial,sans-serif';
  g.fillText('КАМЕРА 02',H*0.3,H*0.42);
  g.fillStyle='#4de8b0'; g.font='700 '+Math.round(H*0.2)+'px "Exo 2",Arial,sans-serif';
  g.fillText('ПЕРЕПАД  ·  ЦЕНТР «АКСИОМА»',H*0.3,H*0.77);
});
addSign(5,1.2,[OX2,1.25,-1.98],0,function(g,W,H){
  signBase(g,W,H); g.textBaseline='middle'; g.textAlign='center'; g.fillStyle='#e9eef5';
  g.font='700 '+Math.round(H*0.24)+'px "Exo 2",Arial,sans-serif';
  g.fillText('Внизу кислота. Не падайте.',W/2,H*0.36);
  g.fillStyle='#93a0b2'; g.font='600 '+Math.round(H*0.2)+'px "Exo 2",Arial,sans-serif';
  g.fillText('Порталы принимает только левая стена',W/2,H*0.7);
});
addSign(4.4,1.1,[OX2,0.7,-12.98],0,function(g,W,H){
  signBase(g,W,H); g.textBaseline='middle'; g.textAlign='center'; g.fillStyle='#e9eef5';
  g.font='800 '+Math.round(H*0.3)+'px "Exo 2",Arial,sans-serif'; g.fillText('ЕЩЁ ОДНА ПЕРЕГОРОДКА',W/2,H*0.5);
});
addSign(5,1.4,[OX2-5.98,3.2,1],Math.PI/2,function(g,W,H){
  signBase(g,W,H);
  g.fillStyle='#e4e9ee'; g.fillRect(H*0.2,H*0.2,H*0.22,H*0.22);
  g.fillStyle='#3a404a'; g.fillRect(H*0.2,H*0.58,H*0.22,H*0.22);
  g.textBaseline='middle'; g.textAlign='left'; g.fillStyle='#e9eef5';
  g.font='700 '+Math.round(H*0.2)+'px "Exo 2",Arial,sans-serif';
  g.fillText('Белые панели принимают порталы',H*0.55,H*0.31);
  g.fillText('Тёмные панели не принимают',H*0.55,H*0.69);
});
/* exit pad */
cyl(1.5,1.6,0.12,40,mDark,OX2,6.06,-31.5,STORY2G);
const s2PadTop=mk(new T.CircleGeometry(1.2,40),new T.MeshBasicMaterial({map:texPad}),OX2,6.125,-31.5,STORY2G); s2PadTop.rotation.x=-Math.PI/2;
const s2PadRim=mk(new T.TorusGeometry(1.5,0.025,8,56),mGlowG,OX2,6.125,-31.5,STORY2G); s2PadRim.rotation.x=Math.PI/2;
const s2PadLight=new T.PointLight(0x4de8b0,0.9,8); s2PadLight.position.set(OX2,7.2,-31.5); scene.add(s2PadLight);
const s2BeamMat=new T.MeshBasicMaterial({color:0x4de8b0,transparent:true,opacity:0.14,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending});
const s2Beam=new T.Mesh(new T.CylinderGeometry(1.1,1.1,2.8,28,1,true),s2BeamMat); s2Beam.position.set(OX2,7.5,-31.5); scene.add(s2Beam);

/* ---------- story chamber 03 "Нагрузка": no windows; acid, a weighted cube, a pressure plate, a door and turrets ---------- */
const OX3=300;
const s3={};
const STORY3G=new T.Group(); scene.add(STORY3G);
s3.left =addBox(OX3-9,-4,-27, OX3-8,12,10, matWhite,true);
s3.right=addBox(OX3+8,-4,-27, OX3+9,12,10, matWhite,true);
s3.back =addBox(OX3-8,-4,10, OX3+8,12,11, matWhite,true);
s3.ceil =addBox(OX3-8,12,-32, OX3+8,13,10, matMetal,false);
s3.farL =addBox(OX3-8,-4,-27, OX3-2,12,-26, matWhite,true);
s3.farR =addBox(OX3+2,-4,-27, OX3+8,12,-26, matWhite,true);
s3.farT =addBox(OX3-2,4,-27, OX3+2,12,-26, matWhite,true);
s3.floorA=addBox(OX3-8,-1,3, OX3+8,0,10, matFloor,false);
s3.pit  =addBox(OX3-8,-4,-12, OX3+8,-3,3, matMetal,false);
s3.floorB=addBox(OX3-8,-1,-27, OX3+8,0,-12, matFloor,false);
s3.door =addBox(OX3-2,0,-27, OX3+2,4,-26, matMetal,false);
/* exit alcove behind the door */
addBox(OX3-3,-1,-31, OX3+3,0,-27, matFloor,false);
addBox(OX3-3,-1,-31, OX3-2,5,-27, matMetal,false);
addBox(OX3+2,-1,-31, OX3+3,5,-27, matMetal,false);
addBox(OX3-3,-1,-32, OX3+3,5,-31, matMetal,false);
addBox(OX3-3,5,-32, OX3+3,6,-27, matMetal,false);
/* low cover on the far platform */
addBox(OX3-5,0,-17, OX3-3,1.2,-16.4, matMetal,false);
addBox(OX3+3,0,-21, OX3+5,1.2,-20.4, matMetal,false);
addBox(OX3-1,0,-14, OX3+1,1.2,-13.4, matMetal,false);
s3.doorClosed=[s3.door.min[1],s3.door.max[1]];

CUR=STORY3G;
(function(){
  const lm=new T.MeshBasicMaterial({color:0xfff6e6,fog:false});
  [[0,6],[0,-6],[0,-18]].forEach(function(p){
    const m=new T.Mesh(new T.PlaneGeometry(3.4,1),lm); m.rotation.x=Math.PI/2; m.position.set(OX3+p[0],11.98,p[1]); STORY3G.add(m);
  });
})();
const pl8=new T.PointLight(0xfff4e0,0.4,34); pl8.position.set(OX3,10.4,4); scene.add(pl8);
const pl9=new T.PointLight(0xfff4e0,0.4,34); pl9.position.set(OX3,10.4,-8); scene.add(pl9);
const pl10=new T.PointLight(0xfff4e0,0.4,34); pl10.position.set(OX3,10.4,-20); scene.add(pl10);
const acid3Mat=new T.MeshBasicMaterial({color:0x58ff5e,transparent:true,opacity:0.82});
const acid3=new T.Mesh(new T.PlaneGeometry(16,15),acid3Mat); acid3.rotation.x=-Math.PI/2; acid3.position.set(OX3,-1.6,-4.5); STORY3G.add(acid3);
const acid3Light=new T.PointLight(0x58ff5e,0.9,16); acid3Light.position.set(OX3,0.2,-4.5); scene.add(acid3Light);
decal(16,0.3,hazardTex(16,0.3),OX3,0.006,2.7,-Math.PI/2,0);
decal(16,0.3,hazardTex(16,0.3),OX3,0.006,-11.7,-Math.PI/2,0);
decal(2.4,2.4,texStart,OX3,0.006,8,-Math.PI/2,0,{alpha:true});
decal(1.4,1.4,texVent,OX3-7.985,2.6,6,0,Math.PI/2);
decal(1.4,1.4,texVent,OX3+7.985,2.6,6,0,-Math.PI/2);
addSign(6,1.2,[OX3,3.6,9.99],Math.PI,function(g,W,H){
  signBase(g,W,H); g.textBaseline='middle'; g.textAlign='left';
  g.fillStyle='#e9eef5'; g.font='800 '+Math.round(H*0.34)+'px "Exo 2",Arial,sans-serif';
  g.fillText('КАМЕРА 03',H*0.3,H*0.42);
  g.fillStyle='#4de8b0'; g.font='700 '+Math.round(H*0.2)+'px "Exo 2",Arial,sans-serif';
  g.fillText('НАГРУЗКА  ·  ЦЕНТР «АКСИОМА»',H*0.3,H*0.77);
});
addSign(5.6,1.4,[OX3-7.98,3.2,6.5],Math.PI/2,function(g,W,H){
  signBase(g,W,H); g.textBaseline='middle'; g.textAlign='left'; g.fillStyle='#e9eef5';
  g.font='700 '+Math.round(H*0.2)+'px "Exo 2",Arial,sans-serif';
  g.fillText('Куб: клавиша E или кнопка ВЗЯТЬ',H*0.3,H*0.3);
  g.fillText('Куб в руках закрывает от выстрелов',H*0.3,H*0.7);
});
addSign(5.2,1.2,[OX3-5,3,-25.98],0,function(g,W,H){
  signBase(g,W,H); g.textBaseline='middle'; g.textAlign='center'; g.fillStyle='#e9eef5';
  g.font='800 '+Math.round(H*0.26)+'px "Exo 2",Arial,sans-serif'; g.fillText('ВЫХОД',W/2,H*0.36);
  g.fillStyle='#93a0b2'; g.font='600 '+Math.round(H*0.2)+'px "Exo 2",Arial,sans-serif'; g.fillText('Дверь открыта, пока на плите куб',W/2,H*0.7);
});
/* pressure plate */
const plateMat=new T.MeshBasicMaterial({color:0xff8a2a});
bx(2.2,0.05,2.2,mDark,OX3,0.025,-19,STORY3G);
const plateTop=mk(new T.BoxGeometry(1.7,0.06,1.7),plateMat,OX3,0.06,-19,STORY3G);
/* exit pad inside the alcove */
cyl(1.2,1.3,0.1,36,mDark,OX3,0.05,-29,STORY3G);
const s3PadTop=mk(new T.CircleGeometry(1.0,36),new T.MeshBasicMaterial({map:texPad}),OX3,0.105,-29,STORY3G); s3PadTop.rotation.x=-Math.PI/2;
const s3PadLight=new T.PointLight(0x4de8b0,0.9,7); s3PadLight.position.set(OX3,2.2,-29); scene.add(s3PadLight);
const s3BeamMat=new T.MeshBasicMaterial({color:0x4de8b0,transparent:true,opacity:0.14,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending});
const s3Beam=new T.Mesh(new T.CylinderGeometry(0.9,0.9,2.8,24,1,true),s3BeamMat); s3Beam.position.set(OX3,1.5,-29); scene.add(s3Beam);
/* door light strip */
const doorGlowMat=new T.MeshBasicMaterial({color:0xff4a3a});
bx(3.6,0.08,0.06,doorGlowMat,OX3,4.2,-25.96,STORY3G);

/* weighted cube */
const CH=0.4, CUBE_HOME=[OX3+2.5,0.4,6];
const cube={pos:CUBE_HOME.slice(),v:[0,0,0],held:false,ground:false,
  mesh:new T.Mesh(new T.BoxGeometry(0.8,0.8,0.8),new T.MeshPhongMaterial({map:texCrate,specular:0x2b3038,shininess:30}))};
cube.mesh.position.set(CUBE_HOME[0],CUBE_HOME[1],CUBE_HOME[2]); scene.add(cube.mesh);
function cubeOverlap(b){
  for(let i=0;i<3;i++){ if(cube.pos[i]+CH<=b.min[i]+1e-4||cube.pos[i]-CH>=b.max[i]-1e-4) return false; }
  return true;
}
function cubeMove(a,d){
  cube.pos[a]+=d;
  for(let k=0;k<boxes.length;k++){
    const b=boxes[k];
    if(cubeOverlap(b)){
      if(d>0) cube.pos[a]=b.min[a]-CH-1e-3; else { cube.pos[a]=b.max[a]+CH+1e-3; if(a===1) cube.ground=true; }
      cube.v[a]=0;
    }
  }
}
function cubeReset(){
  cube.held=false; cube.v[0]=cube.v[1]=cube.v[2]=0;
  cube.pos[0]=CUBE_HOME[0]; cube.pos[1]=CUBE_HOME[1]; cube.pos[2]=CUBE_HOME[2];
  cube.mesh.position.set(cube.pos[0],cube.pos[1],cube.pos[2]); cube.mesh.rotation.set(0,0,0);
}
function toggleGrab(){
  if(state!=='play'||!LV.cube) return;
  if(cube.held){
    const d=forwardVec(); cube.held=false; cube.v[0]=d[0]*2; cube.v[1]=d[1]*2; cube.v[2]=d[2]*2;
  } else {
    const dx=cube.pos[0]-P[0], dy=cube.pos[1]-(P[1]+0.7), dz=cube.pos[2]-P[2];
    if(Math.hypot(dx,dy,dz)<3.4){ cube.held=true; cube.v[0]=cube.v[1]=cube.v[2]=0; }
    else hint('Куб слишком далеко');
  }
}
let plateOn=false, doorAmt=0, cubeSaid=false;
function updateCube(dt){
  const c=cube;
  if(c.held){
    const o=[P[0],P[1]+0.7,P[2]], d=forwardVec();
    let t=1.5;
    for(let k=0;k<boxes.length;k++){ const h=rayBox(o,d,boxes[k]); if(h&&h.t<t+0.55) t=Math.max(0.9,h.t-0.55); }
    t=Math.min(1.5,t);
    c.pos[0]=o[0]+d[0]*t; c.pos[1]=o[1]+d[1]*t-0.2; c.pos[2]=o[2]+d[2]*t;
    c.mesh.rotation.y=yaw; c.mesh.rotation.x=0;
  } else {
    c.ground=false;
    c.v[1]=Math.max(c.v[1]-22*dt,-40);
    const mm=Math.max(Math.abs(c.v[0]),Math.abs(c.v[1]),Math.abs(c.v[2]))*dt, n=Math.max(1,Math.ceil(mm/0.25)), sdt=dt/n;
    for(let s=0;s<n;s++){ cubeMove(0,c.v[0]*sdt); cubeMove(2,c.v[2]*sdt); cubeMove(1,c.v[1]*sdt); }
    if(c.ground){ const f=Math.exp(-9*dt); c.v[0]*=f; c.v[2]*=f; }
  }
  if(c.pos[1]<-0.6&&c.pos[2]<3&&c.pos[2]>-12&&!c.held){ cubeReset(); hint('Куб растворился в кислоте. Возвращён на старт'); }
  if(c.pos[1]<-8||Math.abs(c.pos[0]-OX3)>9||c.pos[2]<-33||c.pos[2]>11){ cubeReset(); }
  c.mesh.position.set(c.pos[0],c.pos[1],c.pos[2]);
  /* plate and door */
  const onCube=!c.held&&Math.abs(c.pos[0]-OX3)<1.0&&Math.abs(c.pos[2]+19)<1.0&&c.pos[1]<0.7;
  const onMe=Math.abs(P[0]-OX3)<0.9&&Math.abs(P[2]+19)<0.9&&P[1]<1.3;
  const pressed=onCube||onMe;
  if(pressed!==plateOn){
    plateOn=pressed; plateMat.color.set(pressed?0x4de8b0:0xff8a2a); doorGlowMat.color.set(pressed?0x4de8b0:0xff4a3a);
    if(pressed&&!cubeSaid){ cubeSaid=true; say('АРГО','Дверь открыта. Куб теперь работает за вас. Это его первая должность.'); }
  }
  doorAmt=Math.max(0,Math.min(1,doorAmt+(plateOn?1:-1)*dt*1.3));
  s3.door.mesh.position.y=2+doorAmt*4.4;
  if(doorAmt>0.55){ s3.door.min[1]=60; s3.door.max[1]=61; } else { s3.door.min[1]=s3.doorClosed[0]; s3.door.max[1]=s3.doorClosed[1]; }
}

/* turrets */
const turrets=[];
const mTurW=new T.MeshPhongMaterial({color:0xeef1f4,specular:0x9aa4b2,shininess:80});
const mEye=new T.MeshBasicMaterial({color:0xff2a2a});
const mLaser=new T.MeshBasicMaterial({color:0xff3030,transparent:true,opacity:0.55,depthWrite:false});
const mTracer=new T.MeshBasicMaterial({color:0xffd27a,transparent:true,opacity:0.95,depthWrite:false});
function addTurret(x,y,z,yaw){
  const g=new T.Group(); g.position.set(x,y,z); scene.add(g);
  const add=function(geo,mat,px,py,pz){ const m=new T.Mesh(geo,mat); m.position.set(px,py,pz); g.add(m); return m; };
  add(new T.BoxGeometry(0.44,0.44,0.1),mDark,0,0,-0.1);
  add(new T.BoxGeometry(0.3,0.52,0.26),mTurW,0,0,0.04);
  add(new T.SphereGeometry(0.15,16,12),mTurW,0,0.02,0.1);
  add(new T.SphereGeometry(0.05,12,8),mEye,0,0.02,0.24);
  [-1,1].forEach(function(sx){
    add(new T.BoxGeometry(0.035,0.035,0.34),mDark,sx*0.11,-0.1,0.25);
    add(new T.BoxGeometry(0.04,0.5,0.2),mTurW,sx*0.22,0,0.02).rotation.y=sx*0.35;
  });
  const laser=new T.Mesh(new T.BoxGeometry(1,1,1),mLaser); laser.visible=false; scene.add(laser);
  const tracer=new T.Mesh(new T.BoxGeometry(1,1,1),mTracer); tracer.visible=false; scene.add(tracer);
  g.rotation.y=yaw;
  turrets.push({g:g,x:x,y:y,z:z,yaw:yaw,aim:0,cd:0,laser:laser,tracer:tracer,tt:0,ph:turrets.length*1.7});
}
addTurret(OX3-7.85,3.2,-15,Math.PI/2);
addTurret(OX3+7.85,3.2,-22,-Math.PI/2);
addTurret(OX3,6.2,-25.85,0);
const TUR_RANGE=20, TUR_COS=Math.cos(1.05);
function segMesh(m,a,b,w){
  const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2], len=Math.hypot(dx,dy,dz);
  m.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2); m.scale.set(w,w,len); m.lookAt(b[0],b[1],b[2]);
}
let hp=100, lastHit=-10, hitSaid=false;
function setHpUI(){
  $('hpfill').style.width=Math.max(0,hp)+'%';
  $('hurt').style.opacity=String(Math.min(1,(100-hp)/70));
}
function hurtPlayer(a){
  hp-=a; lastHit=elapsed;
  if(!hitSaid){ hitSaid=true; say('АРГО','Попадание. Не волнуйтесь, это была тренировочная турель. Просто очень убедительная.'); }
  if(hp<=0){
    hp=100; if(cube.held) cube.held=false;
    respawn(); hint('Вы выведены из строя. Возвращение к контрольной точке');
  }
  setHpUI();
}
function turretsReset(){
  hp=100; lastHit=-10; hitSaid=false; plateOn=false; doorAmt=0; cubeSaid=false;
  s3.door.min[1]=s3.doorClosed[0]; s3.door.max[1]=s3.doorClosed[1]; s3.door.mesh.position.y=2;
  plateMat.color.set(0xff8a2a); doorGlowMat.color.set(0xff4a3a);
  turrets.forEach(function(t){ t.aim=0; t.cd=0; t.laser.visible=false; t.tracer.visible=false; });
  if(typeof s4Panels!=='undefined'){ s4Panels.forEach(function(q){q.on=true;q.wasNear=false;q.beam.visible=true;q.button.material=mGlowO;}); }
  setHpUI();
}
function blockedLOS(o,d,dist){
  for(let k=0;k<boxes.length;k++){ const h=rayBox(o,d,boxes[k]); if(h&&h.t<dist-0.3) return true; }
  const cb={min:[cube.pos[0]-CH,cube.pos[1]-CH,cube.pos[2]-CH],max:[cube.pos[0]+CH,cube.pos[1]+CH,cube.pos[2]+CH]};
  const h=rayBox(o,d,cb); return !!(h&&h.t<dist-0.3);
}
function updateTurrets(dt){
  const tgt=[P[0],P[1]+0.1,P[2]], now=elapsed;
  if(now-lastHit>2.5&&hp<100){ hp=Math.min(100,hp+28*dt); setHpUI(); }
  for(let i=0;i<turrets.length;i++){
    const t=turrets[i], o=[t.x,t.y,t.z];
    const dx=tgt[0]-o[0], dy=tgt[1]-o[1], dz=tgt[2]-o[2], dist=Math.hypot(dx,dy,dz);
    let see=false;
    if(dist<TUR_RANGE){
      const nx=dx/dist, ny=dy/dist, nz=dz/dist;
      if(nx*Math.sin(t.yaw)+nz*Math.cos(t.yaw)>TUR_COS){
        const m=[o[0]+nx*0.35,o[1]+ny*0.35,o[2]+nz*0.35];
        see=!blockedLOS(m,[nx,ny,nz],dist-0.35);
      }
    }
    t.tt+=dt;
    if(t.tracer.visible&&t.tt>0.07) t.tracer.visible=false;
    if(see){
      t.aim+=dt; t.g.lookAt(tgt[0],tgt[1],tgt[2]);
      segMesh(t.laser,o,tgt,0.012); t.laser.visible=true; t.laser.material.opacity=t.aim>0.7?0.9:0.45;
      if(t.aim>0.7){
        t.cd-=dt;
        if(t.cd<=0){
          t.cd=0.34; t.tt=0;
          const hit=Math.random()<0.55;
          const end=hit?tgt:[tgt[0]+(Math.random()-0.5)*1.6,tgt[1]+(Math.random()-0.5)*1.2,tgt[2]+(Math.random()-0.5)*1.6];
          segMesh(t.tracer,o,end,0.03); t.tracer.visible=true;
          if(hit) hurtPlayer(10);
        }
      }
    } else {
      t.aim=Math.max(0,t.aim-dt*2); t.laser.visible=false;
      t.g.rotation.set(0,t.yaw+Math.sin(now*0.9+t.ph)*0.7,0);
    }
  }
}


/* ---------- story chamber 04: buttons, laser gates and turret ---------- */
const OX4=400;
const STORY4G=new T.Group(); scene.add(STORY4G);
const s4={};
s4.left=addBox(OX4-8,-1,-30,OX4-7,8,10,matWhite,true);
s4.right=addBox(OX4+7,-1,-30,OX4+8,8,10,matWhite,true);
s4.back=addBox(OX4-8,-1,10,OX4+8,8,11,matWhite,true);
s4.ceil=addBox(OX4-8,8,-30,OX4+8,9,10,matMetal,false);
s4.floor=addBox(OX4-8,-1,-30,OX4+8,0,10,matFloor,false);
s4.farL=addBox(OX4-8,-1,-30,OX4-2,8,-29,matWhite,true);
s4.farR=addBox(OX4+2,-1,-30,OX4+8,8,-29,matWhite,true);
s4.farT=addBox(OX4-2,4,-30,OX4+2,8,-29,matWhite,true);
const s4Trim=new T.MeshBasicMaterial({color:0x4de8b0});
const s4Red=new T.MeshBasicMaterial({color:0xff3030});
function s4bar(w,h,d,mat,x,y,z){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);STORY4G.add(m);return m;}
s4bar(15.8,0.08,0.08,s4Trim,OX4,0.08,8.8);
s4bar(15.8,0.08,0.08,s4Trim,OX4,0.08,-28.8);
const s4Panels=[];
[-6,-18].forEach(function(z,i){
  s4bar(0.55,3.8,0.55,mDark,OX4-5,1.9,z);
  s4bar(0.55,3.8,0.55,mDark,OX4+5,1.9,z);
  const beam=s4bar(9.7,0.12,0.12,s4Red,OX4,2.1,z);
  const button=s4bar(1.1,0.18,1.1,i===0?mGlowB:mGlowO,OX4,0.1,z+4);
  s4Panels.push({beam:beam,button:button,z:z,wasNear:false,on:true});
});
/* Portal-style ceiling lamps and chamber label */
[-4,-14,-24].forEach(function(z){s4bar(3.2,0.05,1.1,new T.MeshBasicMaterial({color:0xfff4df}),OX4,7.92,z);});
const s4Light=new T.PointLight(0xfff1dc,1.0,38);s4Light.position.set(OX4,6.8,-8);scene.add(s4Light);
const s4Light2=new T.PointLight(0xfff1dc,0.8,30);s4Light2.position.set(OX4,6.8,-23);scene.add(s4Light2);
const s4Pad=s4bar(2.4,0.08,2.4,mGlowG,OX4,0.06,-27.5);
const s4TurretBase=s4bar(1.0,0.6,1.0,mDark,OX4+5.8,5.8,-24.5);
addTurret(OX4+5.8,6.5,-24.5,-Math.PI/2);
const s4Sign=new T.Mesh(new T.PlaneGeometry(6,1.1),new T.MeshBasicMaterial({color:0x17212b}));
s4Sign.position.set(OX4,4,9.94);s4Sign.rotation.y=Math.PI;STORY4G.add(s4Sign);

/* ---------- chamber 04 detail pass: industrial test facility ---------- */
const s4Steel=new T.MeshStandardMaterial({color:0x303b47,metalness:0.78,roughness:0.34});
const s4LightMetal=new T.MeshStandardMaterial({color:0x9caab5,metalness:0.72,roughness:0.28});
const s4PanelMat=new T.MeshStandardMaterial({color:0x202a34,metalness:0.45,roughness:0.48});
const s4Amber=new T.MeshBasicMaterial({color:0xffa52f});
const s4Blue=new T.MeshBasicMaterial({color:0x36bfff});
const s4White=new T.MeshBasicMaterial({color:0xd9e7ef});
const s4Black=new T.MeshBasicMaterial({color:0x111820});
function s4cyl(rt,rb,h,mat,x,y,z,rx,ry,rz){
  const m=new T.Mesh(new T.CylinderGeometry(rt,rb,h,16),mat);
  m.position.set(x,y,z);m.rotation.set(rx||0,ry||0,rz||0);STORY4G.add(m);return m;
}
function s4detailBox(w,h,d,mat,x,y,z,ry){
  const m=s4bar(w,h,d,mat,x,y,z);if(ry)m.rotation.y=ry;return m;
}
/* Floor: segmented maintenance plates, guide rails and warning marks. */
for(let z=-27;z<=7;z+=3){
  s4detailBox(15.45,0.025,0.035,s4Steel,OX4,0.025,z);
}
for(let x=-6;x<=6;x+=3){
  s4detailBox(0.035,0.026,35.5,s4Steel,OX4+x,0.027,-10.5);
}
for(let z=-29;z<=8;z+=6){
  s4detailBox(0.34,0.035,1.35,s4Amber,OX4-7.35,0.045,z);
  s4detailBox(0.34,0.035,1.35,s4Amber,OX4+7.35,0.045,z);
}
/* Wall ribs, access plates, vents and service conduits on both sides. */
for(let side of [-1,1]){
  const x=OX4+side*7.42;
  for(let z=-27;z<=7;z+=5.5){
    s4detailBox(0.12,7.35,0.18,s4Steel,x,3.55,z);
    s4detailBox(0.08,0.18,0.48,s4LightMetal,x-side*0.08,6.65,z);
  }
  for(let z of [-3,-14,-25]){
    s4detailBox(0.12,2.1,2.8,s4PanelMat,x-side*0.08,4.0,z);
    s4detailBox(0.07,0.08,2.45,s4Blue,x-side*0.16,4.85,z);
    s4detailBox(0.07,0.08,2.45,s4Steel,x-side*0.16,3.05,z);
    for(let n=0;n<7;n++) s4detailBox(0.05,0.08,0.22,s4LightMetal,x-side*0.16,3.55+n*0.13,z-0.8);
  }
  s4cyl(0.12,0.12,34,s4Steel,x-side*0.28,7.35,-10,Math.PI/2,0,0);
  s4cyl(0.055,0.055,34,s4Amber,x-side*0.28,7.08,-10,Math.PI/2,0,0);
}
/* Ceiling trusses, light housings and recessed service bays. */
for(let z of [-2,-10,-18,-26]){
  s4detailBox(15.3,0.18,0.22,s4Steel,OX4,8.0,z);
  s4detailBox(0.18,0.42,0.18,s4LightMetal,OX4-6.8,7.65,z);
  s4detailBox(0.18,0.42,0.18,s4LightMetal,OX4+6.8,7.65,z);
}
for(let z of [-4,-14,-24]){
  s4detailBox(4.4,0.12,1.45,s4PanelMat,OX4,7.72,z);
  s4detailBox(3.4,0.035,0.9,s4White,OX4,7.63,z);
  s4detailBox(0.12,0.12,1.5,s4Amber,OX4-2.3,7.62,z);
  s4detailBox(0.12,0.12,1.5,s4Amber,OX4+2.3,7.62,z);
}
/* Detailed laser emitters: armored housings, lenses and floor warning plates. */
s4Panels.forEach(function(q,i){
  for(let side of [-1,1]){
    s4detailBox(0.92,0.72,0.82,s4Steel,OX4+side*5,2.1,q.z);
    s4detailBox(0.56,0.42,0.12,s4PanelMat,OX4+side*5,2.1,q.z-side*0.43);
    s4cyl(0.17,0.17,0.18,s4Red,OX4+side*5,2.1,q.z-side*0.52,Math.PI/2,0,0);
    s4detailBox(0.85,0.045,1.15,s4Amber,OX4+side*5,0.035,q.z);
  }
  s4detailBox(2.2,0.08,1.5,s4PanelMat,OX4,0.045,q.z+4);
  s4detailBox(1.45,0.045,0.95,i===0?s4Blue:s4Amber,OX4,0.11,q.z+4);
  for(let n=-2;n<=2;n++) s4detailBox(0.09,0.04,0.16,s4White,OX4+n*0.35,0.14,q.z+4);
});
/* Button kiosks with status lamps and side labels. */
[-2,-14].forEach(function(z,i){
  s4detailBox(1.45,1.5,0.62,s4Steel,OX4-3.1,0.82,z+4);
  s4detailBox(1.12,0.82,0.12,s4PanelMat,OX4-3.1,1.02,z+3.67);
  s4detailBox(0.7,0.09,0.06,i===0?s4Blue:s4Amber,OX4-3.1,1.45,z+3.59);
  for(let n=0;n<3;n++) s4cyl(0.055,0.055,0.06,n===0?s4Blue:s4Amber,OX4-3.42+n*0.32,0.58,z+3.58,Math.PI/2,0,0);
});
/* Exit portal frame, floor threshold and overhead warning beacon. */
s4detailBox(0.42,5.1,0.42,s4Steel,OX4-2.25,2.55,-29.45);
s4detailBox(0.42,5.1,0.42,s4Steel,OX4+2.25,2.55,-29.45);
s4detailBox(4.9,0.42,0.42,s4Steel,OX4,5.0,-29.45);
s4detailBox(3.65,0.08,0.1,s4Blue,OX4,4.68,-29.2);
s4detailBox(4.1,0.06,1.0,s4Amber,OX4,0.045,-28.9);
s4detailBox(2.8,0.06,0.16,s4White,OX4,5.38,-29.2);
/* Turret platform and visible mechanical detailing. */
s4detailBox(1.9,0.18,1.9,s4Steel,OX4+5.8,5.55,-24.5);
s4detailBox(1.25,0.08,1.25,s4Amber,OX4+5.8,5.68,-24.5);
for(let n=0;n<4;n++){
  const a=n*Math.PI/2;
  s4cyl(0.075,0.075,0.16,s4LightMetal,OX4+5.8+Math.cos(a)*0.72,5.72,-24.5+Math.sin(a)*0.72,0,0,0);
}
/* Corner status columns and hazard chevrons add scale and contrast. */
for(let side of [-1,1]){
  s4detailBox(0.42,3.6,0.42,s4PanelMat,OX4+side*6.8,1.8,7.0);
  s4detailBox(0.5,0.16,0.5,s4Blue,OX4+side*6.8,3.55,7.0);
  for(let n=0;n<4;n++) s4detailBox(0.5,0.07,0.12,s4Amber,OX4+side*6.8,0.42+n*0.22,6.72);
}


/* ---------- portals ---------- */
const HW=0.55, HH=0.95, OPEN=1.2;
const ONE=new T.Vector3(1,1,1);
const VERT='varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }';
const FRAG=[
 'uniform sampler2D tMap; uniform vec2 uRes; uniform vec3 uColor; uniform float uLinked; uniform float uTime; varying vec2 vUv;',
 'void main(){',
 '  float r=length(vUv-0.5)*2.0;',
 '  vec3 seen=texture2D(tMap,gl_FragCoord.xy/uRes).rgb;',
 '  vec3 idle=uColor*0.22+uColor*0.4*smoothstep(1.0,0.0,r);',
 '  vec3 col=mix(idle,seen,uLinked);',
 '  vec2 p=vUv-0.5; float sw=0.5+0.5*sin(atan(p.y,p.x)*5.0-uTime*3.5+r*9.0);',
 'col=mix(col,uColor,smoothstep(0.72,1.0,r)*(0.3+0.45*sw));',
 '  gl_FragColor=vec4(col,1.0);',
 '}'
].join('\n');

function makePortal(idx,color){
  const group=new T.Group(); group.visible=false;
  const rt=new T.WebGLRenderTarget(4,4,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false});
  const mat=new T.ShaderMaterial({
    uniforms:{tMap:{value:rt.texture},uRes:{value:new T.Vector2(1,1)},uColor:{value:new T.Color(color)},uLinked:{value:0},uTime:{value:0}},
    vertexShader:VERT,fragmentShader:FRAG
  });
  const view=new T.Mesh(new T.CircleGeometry(1,48),mat); view.scale.set(HW,HH,1);
  const ring=new T.Mesh(new T.RingGeometry(1.0,1.13,48),new T.MeshBasicMaterial({color:color,side:T.DoubleSide,fog:false}));
  ring.scale.set(HW,HH,1); ring.position.z=0.002;
  const glow=new T.Mesh(new T.RingGeometry(1.13,1.45,48),new T.MeshBasicMaterial({color:color,transparent:true,opacity:0.22,depthWrite:false,side:T.DoubleSide,fog:false}));
  glow.scale.set(HW,HH,1); glow.position.z=0.001;
  group.add(view); group.add(ring); group.add(glow); scene.add(group);
  return {idx:idx,group:group,view:view,mat:mat,rt:rt,pos:new T.Vector3(),quat:new T.Quaternion(),
    n:new T.Vector3(0,0,1),up:new T.Vector3(0,1,0),right:new T.Vector3(1,0,0),
    m:new T.Matrix4(),mInv:new T.Matrix4(),host:null,placed:false,prevD:-1};
}
const portals=[makePortal(0,0x2f9bff),makePortal(1,0xff8a2a)];

function refreshLinks(){
  const linked=portals[0].placed&&portals[1].placed;
  portals.forEach(function(p){ p.mat.uniforms.uLinked.value=linked?1:0; });
}
const cbEl=$('cb'), coEl=$('co');
function updateCrosshair(){ cbEl.classList.toggle('on',portals[0].placed); coEl.classList.toggle('on',portals[1].placed); }
function resetPortals(){
  portals.forEach(function(p){ p.placed=false; p.group.visible=false; p.host=null; p.prevD=-1; });
  refreshLinks(); updateCrosshair();
}

/* ---------- ray / box ---------- */
function rayBox(o,d,b){
  let tmin=-Infinity,tmax=Infinity,axis=-1,sign=0;
  for(let i=0;i<3;i++){
    if(Math.abs(d[i])<1e-8){ if(o[i]<b.min[i]||o[i]>b.max[i]) return null; continue; }
    let t1=(b.min[i]-o[i])/d[i], t2=(b.max[i]-o[i])/d[i], s=-1;
    if(t1>t2){ const t=t1; t1=t2; t2=t; s=1; }
    if(t1>tmin){ tmin=t1; axis=i; sign=s; }
    if(t2<tmax) tmax=t2;
    if(tmin>tmax) return null;
  }
  if(axis<0||tmin<0||tmax<0) return null;
  return {t:tmin,axis:axis,sign:sign};
}

/* ---------- player state ---------- */
const H=[0.3,0.9,0.3], EPS=0.001;
const LEVELS={
  test:{id:'test',spawn:[0,0.91,8],b:[-12.04,12.04,-12.04,10.04,9.04],
    exit:function(){ return P[0]>5.8&&P[0]<9.2&&P[2]<-6.8&&P[2]>-10.2&&P[1]>4.5; }},
  story1:{id:'story1',spawn:[OX,0.91,8],b:[OX-6.04,OX+6.04,-14.04,10.04,7.04],
    exit:function(){ return Math.abs(P[0]-OX)<1.6&&Math.abs(P[2]+11.5)<1.6&&P[1]>4.5; }},
  story2:{id:'story2',spawn:[OX2,0.91,8],b:[OX2-6.04,OX2+6.04,-34.04,10.04,11.04,-3.04],
    exit:function(){ return Math.abs(P[0]-OX2)<1.6&&Math.abs(P[2]+31.5)<1.6&&P[1]>6.5; },
    hazard:function(){ return P[1]<-0.7&&P[2]>-13&&P[2]<-3; },
    tick:function(){
      if(P[1]>2.5&&P[2]<-13.5&&P[2]>-17.9&&this.cp[2]>-13){ this.cp=[OX2,3.91,-15.5]; say('АРГО','Контрольная точка. Выступ ваш, но выход — за ещё одной перегородкой. Вы уже знаете, что делать.'); }
    }}
};
LEVELS.test.b.push(-0.04); LEVELS.story1.b.push(-0.04);
LEVELS.story3={id:'story3',spawn:[OX3,0.91,8],b:[OX3-8.04,OX3+8.04,-32.04,10.04,12.04,-3.04],turrets:true,cube:true,
  exit:function(){ return Math.abs(P[0]-OX3)<1.5&&Math.abs(P[2]+29)<1.6&&P[1]>0.4&&P[1]<2.2; },
  hazard:function(){ return P[1]<-0.7&&P[2]>-12&&P[2]<3; },
  tick:function(){
    if(P[2]<-12.6&&P[2]>-26&&P[1]>-0.2&&this.cp[2]>-12){ this.cp=[OX3,0.91,-14.6]; say('АРГО','Контрольная точка. Дальше — плита, дверь и турели. По порядку важности: турели.'); }
  }};
LEVELS.story4={id:'story4',spawn:[OX4,0.91,8],b:[OX4-8.04,OX4+8.04,-30.04,10.04,8.04,-0.04],turrets:true,
  exit:function(){return Math.abs(P[0]-OX4)<1.6&&Math.abs(P[2]+27.5)<1.8&&P[1]<2.2;},
  tick:function(){
    for(let i=0;i<s4Panels.length;i++){
      const q=s4Panels[i],near=Math.abs(P[0]-OX4)<1.5&&Math.abs(P[2]-(q.z+4))<1.5&&P[1]<2.2;
      if(near&&!q.wasNear){q.on=!q.on;q.beam.visible=q.on;q.button.material=q.on?mGlowO:mGlowG;say('АРГО',q.on?'Лазерный барьер включён. Кнопка работает в обе стороны.':'Барьер отключён. Проход открыт.');}
      q.wasNear=near;
      if(q.on&&Math.abs(P[2]-q.z)<0.42&&Math.abs(P[0]-OX4)<4.8&&P[1]<3.8){respawn();hint('Лазер! Вернулись к началу камеры');}
    }
  }};

/* ---------- original campaign: chambers 05-20 ---------- */
const EXTRA_LEVELS=[];
const extraNames=[
 'Разлом','Шахта импульса','Тихий коридор','Красный протокол',
 'Архив турелей','Вертикальный маршрут','Слепая зона','Двойной контур',
 'Обход реактора','Лабиринт опор','Последний лифт','Перекрёстный огонь',
 'Нулевая гравитация','Сектор перегрузки','Испытание архитектора','Финальный протокол'
];
const extraAccent=[0x37bfff,0xffa52f,0x55e0b0,0xff4545,0xa78bfa,0x42d6d0,0xffb84d,0x7aa2ff];
function buildExtraChamber(index){
  const n=index+5, x=500+index*40, name=extraNames[index], accent=extraAccent[index%extraAccent.length];
  const glow=new T.MeshBasicMaterial({color:accent});
  const red=new T.MeshBasicMaterial({color:0xff263c,transparent:true,opacity:0.72});
  const steel=new T.MeshStandardMaterial({color:0x303b47,metalness:0.78,roughness:0.36});
  const panel=new T.MeshStandardMaterial({color:0x202a34,metalness:0.48,roughness:0.44});
  const white=new T.MeshBasicMaterial({color:0xd9e7ef});
  const room=new T.Group(); scene.add(room);
  function part(w,h,d,mat,px,py,pz){
    const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(px,py,pz);room.add(m);return m;
  }
  /* Portal-compatible shell and a framed exit aperture. */
  addBox(x-8,-1,-30,x+8,0,10,matFloor,false);
  addBox(x-8,8,-30,x+8,9,10,matMetal,false);
  addBox(x-9,0,-30,x-8,8,10,matWhite,true);
  addBox(x+8,0,-30,x+9,8,10,matWhite,true);
  addBox(x-8,0,10,x+8,8,11,matWhite,true);
  addBox(x-8,0,-31,x-2.35,8,-30,matWhite,true);
  addBox(x+2.35,0,-31,x+8,8,-30,matWhite,true);
  addBox(x-2.35,5.3,-31,x+2.35,8,-30,matWhite,true);
  /* Individual architectural language for every chamber. */
  for(let z=-27;z<=7;z+=5.5){
    part(15.7,0.12,0.16,steel,x,7.88,z);
    part(0.16,7.4,0.16,steel,x-7.35,3.8,z);
    part(0.16,7.4,0.16,steel,x+7.35,3.8,z);
  }
  for(let z=-4;z>=-25;z-=10){
    part(3.2,0.06,1.0,white,x,7.65,z);
    part(3.8,0.1,1.25,panel,x,7.75,z);
  }
  part(15.5,0.08,0.12,glow,x,0.06,8.6);
  part(15.5,0.08,0.12,glow,x,0.06,-28.8);
  part(0.28,4.8,0.28,steel,x-2.55,2.4,-29.4);
  part(0.28,4.8,0.28,steel,x+2.55,2.4,-29.4);
  part(5.35,0.28,0.28,steel,x,5.0,-29.4);
  part(4.0,0.08,0.12,glow,x,4.75,-29.18);
  /* A different obstacle recipe per chamber; all solid pieces are collision-tested. */
  const recipe=index%8;
  if(recipe===0){
    addBox(x-1.6,0,-8,x+1.6,3.1,-6.8,steel,false);
    addBox(x-6,0,-15,x-2.3,1.1,-12.5,matMetal,false);
    addBox(x+2.3,0,-20,x+6,1.1,-17.5,matMetal,false);
    addBox(x-1.4,2.1,-24,x+1.4,2.5,-21.5,steel,false);
  }else if(recipe===1){
    for(let k=0;k<4;k++) addBox(x-6+(k%2)*8,0,-9-k*4,x-3+(k%2)*8,2.2+(k%2),-7.5-k*4,steel,false);
    addBox(x-1.1,0,-25,x+1.1,4.2,-23.8,matMetal,false);
  }else if(recipe===2){
    addBox(x-8,0,-11,x-2.2,1.2,-9.6,matMetal,false);
    addBox(x+2.2,0,-17,x+8,1.2,-15.6,matMetal,false);
    addBox(x-8,0,-23,x-2.2,1.2,-21.6,matMetal,false);
    addBox(x+2.2,0,-27,x+8,1.2,-25.6,matMetal,false);
  }else if(recipe===3){
    addBox(x-6,0,-12,x-4,5.2,-10.5,steel,false);
    addBox(x+4,0,-19,x+6,5.2,-17.5,steel,false);
    addBox(x-1.2,0,-24,x+1.2,3.4,-22.5,matMetal,false);
  }else if(recipe===4){
    addBox(x-7,0,-12,x-3,2.8,-10,steel,false);
    addBox(x+3,0,-18,x+7,2.8,-16,steel,false);
    addBox(x-2.2,0,-24,x+2.2,1.4,-22,matMetal,false);
    addTurret(x-7.2,3.2,-20,Math.PI/2);
    addTurret(x+7.2,3.2,-12,-Math.PI/2);
  }else if(recipe===5){
    addBox(x-6,0,-10,x-2,1.0,-8,matMetal,false);
    addBox(x+2,1.8,-15,x+6,2.8,-13,steel,false);
    addBox(x-6,3.2,-20,x-2,4.2,-18,steel,false);
    addBox(x+2,1.0,-25,x+6,2.0,-23,matMetal,false);
  }else if(recipe===6){
    addBox(x-7,0,-12,x-3,4.5,-10.5,steel,false);
    addBox(x+3,0,-18,x+7,4.5,-16.5,steel,false);
    addBox(x-7,0,-24,x-3,4.5,-22.5,steel,false);
    addBox(x+3,0,-27,x+7,4.5,-25.5,steel,false);
  }else{
    addBox(x-1.0,0,-10,x+1.0,6.0,-8.8,steel,false);
    addBox(x-6,0,-16,x-2.5,2.0,-14,matMetal,false);
    addBox(x+2.5,0,-22,x+6,2.0,-20,matMetal,false);
    addBox(x-1.5,0,-27,x+1.5,1.4,-25,steel,false);
    addTurret(x,6.3,-25.6,0);
  }
  /* Sixteen distinct challenge layouts: each chamber adds its own traversal puzzle. */
  if(index===0){
    for(let k=0;k<4;k++) addBox(x-7+(k%2)*9,0.2,-10-k*5,x-4+(k%2)*9,2.2,-8.5-k*5,steel,false);
    addBox(x-1.1,0,-24,x+1.1,5.6,-22.8,steel,false);
  }else if(index===1){
    for(let k=0;k<5;k++){ const side=k%2?-1:1; addBox(x+side*5,0,-8-k*4,x+side*7.5,3.2+(k%2),-6.7-k*4,steel,false); }
    addBox(x-1.5,2.4,-25,x+1.5,2.8,-22,matMetal,false);
  }else if(index===2){
    for(let k=0;k<4;k++) addBox(x-7,0,-9-k*5,x+7,0.65,-8.2-k*5,matMetal,false);
    addBox(x-0.7,0,-22,x+0.7,6.8,-20.8,steel,false);
  }else if(index===3){
    for(let k=0;k<3;k++){ const z=-10-k*8; addBox(x-7,0,z,x-2,5.8,z+1.1,steel,false); addBox(x+2,0,z-3,x+7,5.8,z-1.9,steel,false); }
    addTurret(x,4.2,-24,0);
  }else if(index===4){
    for(let k=0;k<5;k++){ const side=k%2?-1:1; addBox(x+side*5.7,0,-9-k*4.2,x+side*7.2,4.8,-7.8-k*4.2,steel,false); }
    addTurret(x-6.8,3,-17,Math.PI/2); addTurret(x+6.8,3,-25,-Math.PI/2);
  }else if(index===5){
    for(let k=0;k<5;k++) addBox(x-2.2,0.8+k*0.9,-8-k*4,x+2.2,1.15+k*0.9,-6.8-k*4,steel,false);
    addBox(x-6,0,-25,x-2,4.5,-23.5,matMetal,false); addBox(x+2,0,-29,x+6,5.4,-27.5,matMetal,false);
  }else if(index===6){
    addBox(x-7,0,-12,x-1.8,6.8,-10.8,steel,false); addBox(x+1.8,0,-19,x+7,6.8,-17.8,steel,false);
    addBox(x-7,0,-26,x-1.8,6.8,-24.8,steel,false); addBox(x+1.8,0,-29,x+7,6.8,-27.8,steel,false);
  }else if(index===7){
    for(let k=0;k<4;k++){ const z=-9-k*5.5; addBox(x-7,0,z,x-1.2,2.2,z+1,steel,false); addBox(x+1.2,0,z-2.2,x+7,3.4,z-1.2,steel,false); }
    addTurret(x,5.8,-25,0);
  }else if(index===8){
    for(let k=0;k<4;k++){ const a=k*Math.PI/2; const px=x+Math.cos(a)*4.2, pz=-18+Math.sin(a)*4.2; addBox(px-1.1,0,pz-1.1,px+1.1,6.4,pz+1.1,steel,false); }
    addBox(x-5,0,-27,x+5,1.2,-25.5,matMetal,false);
  }else if(index===9){
    for(let k=0;k<6;k++){ const side=k%2?-1:1; addBox(x+side*5,0,-8-k*3.4,x+side*7.6,1.8+(k%3)*1.3,-7-k*3.4,steel,false); }
    addBox(x-1.2,0,-27,x+1.2,6.5,-25.8,steel,false);
  }else if(index===10){
    addBox(x-7,0,-12,x-3,6.8,-10.8,steel,false); addBox(x+3,0,-18,x+7,6.8,-16.8,steel,false);
    addBox(x-7,0,-24,x-3,6.8,-22.8,steel,false); addBox(x+3,0,-29,x+7,6.8,-27.8,steel,false);
    addTurret(x,5.5,-21,0);
  }else if(index===11){
    for(let k=0;k<5;k++){ const z=-9-k*4; addBox(x-7,0,z,x-2.5,3.6,z+0.8,steel,false); addBox(x+2.5,0,z-1.8,x+7,3.6,z-1,steel,false); }
    addTurret(x-6.8,4,-25,Math.PI/2); addTurret(x+6.8,4,-12,-Math.PI/2);
  }else if(index===12){
    for(let k=0;k<4;k++){ const y=1.2+k*1.35; addBox(x-6+k*3.4,y,-11-k*5,x-3.6+k*3.4,y+0.35,-9.6-k*5,steel,false); }
    addBox(x-1.1,0,-27,x+1.1,7,-25.8,matMetal,false);
  }else if(index===13){
    for(let k=0;k<4;k++){ const z=-9-k*5.4; addBox(x-7,0,z,x-3,5.6,z+1,steel,false); addBox(x+3,0,z-2.5,x+7,5.6,z-1.5,steel,false); }
    addTurret(x,5.6,-17,0); addTurret(x,5.6,-27,Math.PI);
  }else if(index===14){
    for(let k=0;k<5;k++){ const a=k*Math.PI*2/5; const px=x+Math.cos(a)*4.8, pz=-18+Math.sin(a)*4.8; addBox(px-1.0,0,pz-1.0,px+1.0,5.8,pz+1.0,steel,false); }
    addBox(x-2.2,2.2,-28,x+2.2,2.6,-26.5,matMetal,false); addTurret(x,6.2,-20,0);
  }else{
    for(let k=0;k<6;k++){ const side=k%2?-1:1; addBox(x+side*5.6,0,-8-k*3.4,x+side*7.4,5.9,-7-k*3.4,steel,false); }
    addTurret(x-6.8,5.2,-15,Math.PI/2); addTurret(x+6.8,5.2,-23,-Math.PI/2); addTurret(x,6.3,-28,0);
    addBox(x-1.2,0,-25,x+1.2,6.8,-23.8,steel,false);
  }
  /* Pulsing-looking warning beams: jumpable, lethal on contact. */
  const beamZ=[];
  const beamCount=1+(index%3);
  for(let j=0;j<beamCount;j++){
    const z=-11-j*7.2;
    const beam=part(13.2,0.13,0.13,red,x,1.35,z);
    part(0.62,1.1,0.62,steel,x-6.75,0.65,z);
    part(0.62,1.1,0.62,steel,x+6.75,0.65,z);
    beamZ.push(z);
  }
  /* Accent consoles and numbered chamber signage. */
  for(let side of [-1,1]){
    part(0.55,1.8,0.6,panel,x+side*6.7,0.9,6.4);
    part(0.34,0.08,0.08,glow,x+side*6.7,1.65,6.05);
    for(let k=0;k<3;k++) part(0.07,0.06,0.08,k===0?glow:white,x+side*6.7+(k-1)*0.14,0.8,6.05);
  }
  const lamp=new T.PointLight(accent===0xff263c?0xffaaaa:accent,0.8,32);
  lamp.position.set(x,6.8,-14);scene.add(lamp);
  const lev={
    id:'story'+n,spawn:[x,0.91,8],b:[x-8.04,x+8.04,-30.04,10.04,8.04,-3.04],turrets:[3,4,7,10,11,13,14,15].indexOf(index)!==-1,
    exit:function(){return Math.abs(P[0]-x)<1.65&&Math.abs(P[2]+27.1)<1.8&&P[1]<2.5;},
    hazard:function(){
      for(let j=0;j<beamZ.length;j++) if(Math.abs(P[2]-beamZ[j])<0.42&&P[1]<2.0) return true;
      return false;
    },
    tick:function(){}
  };
  EXTRA_LEVELS.push(lev); LEVELS[lev.id]=lev;
}
for(let i=0;i<16;i++) buildExtraChamber(i);


/* ---------- chamber 21: final boss battle against AGRO ---------- */
const BOSS_X=1200, BOSS_G=new T.Group(); scene.add(BOSS_G);
const bossShell=new T.MeshStandardMaterial({color:0x273b4d,metalness:0.82,roughness:0.22,emissive:0x10283b});
const bossCoreMat=new T.MeshBasicMaterial({color:0xff354f});
const bossEyeMat=new T.MeshBasicMaterial({color:0xffd5a0});
const bossRingMat=new T.MeshBasicMaterial({color:0x44caff,transparent:true,opacity:0.8});
const bossBody=new T.Mesh(new T.IcosahedronGeometry(1.35,2),bossShell); BOSS_G.add(bossBody);
const bossCore=new T.Mesh(new T.SphereGeometry(0.58,24,18),bossCoreMat); BOSS_G.add(bossCore);
const bossEye=new T.Mesh(new T.SphereGeometry(0.18,16,12),bossEyeMat); bossEye.position.set(0,0.28,1.08); BOSS_G.add(bossEye);
const bossRing=new T.Mesh(new T.TorusGeometry(1.85,0.11,12,64),bossRingMat); bossRing.rotation.x=0.9; BOSS_G.add(bossRing);
for(let k=0;k<4;k++){ const arm=new T.Mesh(new T.CylinderGeometry(0.1,0.2,1.3,10),bossShell); arm.position.set(Math.cos(k*Math.PI/2)*1.25,Math.sin(k*Math.PI/2)*0.8,0); arm.rotation.z=-Math.sin(k*Math.PI/2)*0.65; BOSS_G.add(arm); }
BOSS_G.position.set(BOSS_X,3.0,-18);
const bossShots=[], playerBombs=[];
const bombMat=new T.MeshStandardMaterial({color:0xffa52f,metalness:0.4,roughness:0.3,emissive:0x552000});
const enemyShotMat=new T.MeshBasicMaterial({color:0xff3155});
let bossHP=240,bossOpen=0,bossFire=2,bossDead=false,bossHitFlash=0;
function bossBar(){ const f=$('bossfill'); if(f) f.style.width=Math.max(0,bossHP/240*100)+'%'; const b=$('bossbar'); if(b) b.hidden=!(LV&&LV.boss); }
function bossReset(){
  bossHP=240; bossOpen=0; bossFire=2; bossDead=false; bossHitFlash=0;
  BOSS_G.visible=true; BOSS_G.position.set(BOSS_X,3,-18);
  bossShots.forEach(function(q){scene.remove(q.mesh);}); bossShots.length=0;
  playerBombs.forEach(function(q){scene.remove(q.mesh);}); playerBombs.length=0;
  bossBar();
}
function fireBomb(){
  if(state!=='play'||!LV.boss||playerBombs.length>=3) return;
  const d=forwardVec(), m=new T.Mesh(new T.SphereGeometry(0.22,14,10),bombMat);
  m.position.set(camera.position.x+d[0]*0.8,camera.position.y+d[1]*0.8,camera.position.z+d[2]*0.8); scene.add(m);
  playerBombs.push({mesh:m,v:[d[0]*20,d[1]*20+7.5,d[2]*20],life:2.4});
  hint('Бомба выпущена · максимум три одновременно');
}
function bossDamage(amount,source){
  if(bossDead) return;
  if(source==='portal'&&bossOpen<=0){ hint('Броня АГРО закрыта! Сначала оглушите его бомбой'); return; }
  bossHP=Math.max(0,bossHP-amount); bossHitFlash=0.16; bossBar();
  if(bossHP<=0){
    bossDead=true; BOSS_G.visible=false;
    say('АРГО','Я… больше не могу удерживать протокол. Вы сделали это. Я снова слышу собственный голос. Спасибо.');
    hint('АГРО побеждён! Идите к порталу выхода');
  } else if(source==='bomb') say('АРГО','Щит повреждён! Сейчас! Стреляйте портальной пушкой в ядро!');
}
function explodeBomb(q){
  const dx=BOSS_G.position.x-q.mesh.position.x,dy=BOSS_G.position.y-q.mesh.position.y,dz=BOSS_G.position.z-q.mesh.position.z;
  const dist=Math.hypot(dx,dy,dz);
  if(dist<7.5){ bossOpen=Math.max(bossOpen,4.5); bossDamage(Math.max(12,48-dist*4),'bomb'); }
  const flash=new T.Mesh(new T.SphereGeometry(1,12,8),new T.MeshBasicMaterial({color:0xffb34d,transparent:true,opacity:0.6}));
  flash.position.copy(q.mesh.position); flash.scale.setScalar(1.2); scene.add(flash);
  setTimeout(function(){scene.remove(flash);flash.geometry.dispose();flash.material.dispose();},180);
  scene.remove(q.mesh);
}
function updateBoss(dt){
  if(!LV.boss) return;
  bossOpen=Math.max(0,bossOpen-dt); bossFire-=dt; bossHitFlash=Math.max(0,bossHitFlash-dt);
  BOSS_G.position.x=BOSS_X+Math.sin(elapsed*0.8)*2.1;
  BOSS_G.position.y=3+Math.sin(elapsed*1.7)*0.55;
  BOSS_G.rotation.y=Math.sin(elapsed*0.65)*0.35; bossRing.rotation.z+=dt*1.1;
  bossCoreMat.color.set(bossOpen>0?0x5dffcf:0xff354f);
  bossShell.emissive.set(bossHitFlash>0?0x552233:0x10283b);
  for(let i=playerBombs.length-1;i>=0;i--){
    const q=playerBombs[i]; q.life-=dt; q.v[1]-=9.8*dt;
    q.mesh.position.x+=q.v[0]*dt; q.mesh.position.y+=q.v[1]*dt; q.mesh.position.z+=q.v[2]*dt;
    const dx=q.mesh.position.x-BOSS_G.position.x,dy=q.mesh.position.y-BOSS_G.position.y,dz=q.mesh.position.z-BOSS_G.position.z;
    if(Math.hypot(dx,dy,dz)<1.9||q.life<=0||q.mesh.position.y<0.25){
      explodeBomb(q); playerBombs.splice(i,1);
    }
  }
  if(!bossDead&&bossFire<=0){
    bossFire=2.25; const d=[P[0]-BOSS_G.position.x,P[1]+0.5-BOSS_G.position.y,P[2]-BOSS_G.position.z], len=Math.hypot(d[0],d[1],d[2])||1;
    const m=new T.Mesh(new T.SphereGeometry(0.24,12,10),enemyShotMat); m.position.copy(BOSS_G.position); scene.add(m);
    bossShots.push({mesh:m,v:[d[0]/len*8,d[1]/len*8,d[2]/len*8],life:3.2});
  }
  for(let i=bossShots.length-1;i>=0;i--){
    const q=bossShots[i]; q.life-=dt; q.mesh.position.x+=q.v[0]*dt; q.mesh.position.y+=q.v[1]*dt; q.mesh.position.z+=q.v[2]*dt;
    const d=Math.hypot(q.mesh.position.x-P[0],q.mesh.position.y-(P[1]+0.3),q.mesh.position.z-P[2]);
    if(d<0.8){ hurtPlayer(18); q.life=0; }
    if(q.life<=0){scene.remove(q.mesh);bossShots.splice(i,1);}
  }
}
function bossPortalHit(o,d){
  if(!LV.boss||bossDead) return false;
  const c=BOSS_G.position, ox=o[0]-c.x,oy=o[1]-c.y,oz=o[2]-c.z;
  const b=ox*d[0]+oy*d[1]+oz*d[2], cc=ox*ox+oy*oy+oz*oz-2.0*2.0, disc=b*b-cc;
  if(disc<0) return false;
  const t=-b-Math.sqrt(disc);
  if(t<0||t>65) return false;
  kick=1; shots++; bossDamage(18,'portal'); return true;
}
addBox(BOSS_X-9,-1,-31,BOSS_X+9,0,10,matFloor,false);
addBox(BOSS_X-9,8,-31,BOSS_X+9,9,10,matMetal,false);
addBox(BOSS_X-10,0,-31,BOSS_X-9,8,10,matWhite,true);
addBox(BOSS_X+9,0,-31,BOSS_X+10,8,10,matWhite,true);
addBox(BOSS_X-9,0,10,BOSS_X+9,8,11,matWhite,true);
addBox(BOSS_X-9,0,-32,BOSS_X-2.4,8,-31,matWhite,true);
addBox(BOSS_X+2.4,0,-32,BOSS_X+9,8,-31,matWhite,true);
addBox(BOSS_X-2.4,5.4,-32,BOSS_X+2.4,8,-31,matWhite,true);
addBox(BOSS_X-6,0,-8,BOSS_X-3,1.2,-6,matMetal,false);
addBox(BOSS_X+3,0,-13,BOSS_X+6,1.2,-11,matMetal,false);
addBox(BOSS_X-1.4,0,-23,BOSS_X+1.4,2.4,-21.5,matMetal,false);
const bossLev={id:'story21',spawn:[BOSS_X,0.91,8],b:[BOSS_X-9.04,BOSS_X+9.04,-31.04,10.04,8.04,-3.04],boss:true,
 exit:function(){return bossDead&&Math.abs(P[0]-BOSS_X)<1.8&&P[2]<-28&&P[2]>-31&&P[1]<3;},
 hazard:function(){return false;},tick:function(){}};
LEVELS.story21=bossLev;

const LEVEL_ORDER=['story1','story2','story3','story4'].concat(EXTRA_LEVELS.map(function(l){return l.id;}),['story21']);
let LV=LEVELS.story1;
const SPAWN=LV.spawn.slice();
function setLevel(id){ LV=LEVELS[id]||LEVELS.story1; try{ $('tGrab').hidden=!LV.cube; $('hpbar').hidden=!LV.turrets; $('tBomb').hidden=!LV.boss; $('bossbar').hidden=!LV.boss; }catch(e){} SPAWN[0]=LV.spawn[0]; SPAWN[1]=LV.spawn[1]; SPAWN[2]=LV.spawn[2]; LV.cp=LV.spawn.slice(); if(typeof applyLights==='function'&&window.__gfxReady) applyLights(); }
function respawn(){ const c=LV.cp||LV.spawn; P[0]=c[0]; P[1]=c[1]; P[2]=c[2]; V[0]=V[1]=V[2]=0; roll=0; safe[0]=c[0]; safe[1]=c[1]; safe[2]=c[2]; }
const P=SPAWN.slice(), V=[0,0,0];
let yaw=0,pitch=0,roll=0,grounded=false,elapsed=0,shots=0,state='menu';
const keys={};

function portalClear(c,axis,sign,host){
  const ctr=c.slice();
  if(axis===1) ctr[1]+=sign*0.95; else ctr[axis]+=sign*0.45;
  for(let k=0;k<boxes.length;k++){
    const b=boxes[k]; if(b===host) continue;
    let hit=true;
    for(let i=0;i<3;i++){ if(ctr[i]+H[i]<=b.min[i]+0.02||ctr[i]-H[i]>=b.max[i]-0.02){ hit=false; break; } }
    if(hit) return false;
  }
  return true;
}

function placePortalAt(idx,hit,axis,sign,box,upHint){
  const n=new T.Vector3(); n.setComponent(axis,sign);
  const up=new T.Vector3(0,1,0);
  if(axis===1){ up.set(upHint.x,0,upHint.z); if(up.lengthSq()<1e-4) up.set(0,0,-1); up.normalize(); }
  const right=new T.Vector3().crossVectors(up,n).normalize();
  const ext=[0,0,0];
  for(let i=0;i<3;i++){ if(i!==axis) ext[i]=Math.hypot(HW*right.getComponent(i),HH*up.getComponent(i)); }
  const q=hit.slice(); q[axis]=sign>0?box.max[axis]:box.min[axis];
  for(let i=0;i<3;i++){
    if(i===axis) continue;
    const lo=box.min[i]+ext[i], hi=box.max[i]-ext[i];
    if(lo>hi) return 'Здесь портал не поместится';
    q[i]=Math.min(hi,Math.max(lo,q[i]));
  }
  let ok=null;
  const steps=axis===1?[0]:[0,0.25,0.5,0.75,1,1.25,1.5,2,2.5,3];
  for(let s=0;s<steps.length;s++){
    const c=q.slice(); c[1]+=steps[s];
    if(axis!==1&&c[1]>box.max[1]-ext[1]) break;
    if(portalClear(c,axis,sign,box)){ ok=c; break; }
  }
  if(!ok) return 'Здесь портал не поместится';
  const other=portals[1-idx];
  if(other.placed&&other.n.dot(n)>0.9){
    const dist=other.pos.distanceTo(new T.Vector3(ok[0],ok[1],ok[2]));
    if(dist<2.1&&Math.abs(other.pos.getComponent(axis)-ok[axis])<0.2) return 'Порталы пересекаются';
  }
  const p=portals[idx];
  p.pos.set(ok[0],ok[1],ok[2]).addScaledVector(n,0.015);
  p.n.copy(n); p.up.copy(up); p.right.copy(right);
  p.quat.setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,n));
  p.group.position.copy(p.pos); p.group.quaternion.copy(p.quat); p.group.visible=true;
  p.m.compose(p.pos,p.quat,ONE); p.mInv.copy(p.m).invert();
  p.host=box; p.placed=true; p.prevD=-1;
  refreshLinks(); updateCrosshair();
  return null;
}

/* ---------- HUD helpers ---------- */
const hintEl=$('hint'), timerEl=$('timer'), hudEl=$('hud');
let hintTimer=0;
function hint(t){ hintEl.textContent=t; hintEl.classList.add('show'); clearTimeout(hintTimer); hintTimer=setTimeout(function(){ hintEl.classList.remove('show'); },1900); }

/* ---------- portal gun (view model, drawn in its own pass so it never clips into walls) ---------- */
const gunScene=new T.Scene();
const gunCam=new T.PerspectiveCamera(60,1,0.01,10);
gunScene.add(new T.AmbientLight(0xffffff,0.6));
const gunKey=new T.DirectionalLight(0xffffff,0.95); gunKey.position.set(-0.5,1,0.9); gunScene.add(gunKey);
const gunFill=new T.DirectionalLight(0x9db6e0,0.4); gunFill.position.set(1,-0.4,0.5); gunScene.add(gunFill);

const gShell=new T.MeshPhongMaterial({color:0xeef1f4,specular:0x9aa4b2,shininess:90,side:T.DoubleSide});
const gShell2=new T.MeshPhongMaterial({color:0xc2c9d1,specular:0x7a8594,shininess:65});
const gDark=new T.MeshPhongMaterial({color:0x262c34,specular:0x48515e,shininess:45});
const gRubber=new T.MeshPhongMaterial({color:0x15181c,specular:0x14171b,shininess:8});
const gMetal=new T.MeshPhongMaterial({color:0x929ca8,specular:0xc0cad6,shininess:120});
const gInner=new T.MeshPhongMaterial({color:0x0d1014,shininess:10,side:T.DoubleSide});
const gGlow=new T.MeshBasicMaterial({color:0x2f9bff});
const gHalo=new T.MeshBasicMaterial({color:0x2f9bff,transparent:true,opacity:0.35,blending:T.AdditiveBlending,depthWrite:false});

const gun=new T.Group(); gunScene.add(gun);
function gp(geo,mat,x,y,z,parent){ const m=new T.Mesh(geo,mat); m.position.set(x,y,z); (parent||gun).add(m); return m; }
function gbox(w,h,d,mat,x,y,z,parent){ return gp(new T.BoxGeometry(w,h,d),mat,x,y,z,parent); }
/* cylinder lying along z: rb = radius at the back (+z), rf = radius at the front (-z) */
function gzcyl(rb,rf,len,seg,mat,x,y,z,parent,open){
  const g=new T.CylinderGeometry(rb,rf,len,seg,1,!!open); g.rotateX(Math.PI/2);
  return gp(g,mat,x,y,z,parent);
}

/* main shell: a lathe profile, front to back */
const prof=[[0.0,-0.19],[0.044,-0.19],[0.047,-0.15],[0.055,-0.08],[0.062,0.0],[0.066,0.09],[0.064,0.15],[0.056,0.185],[0.04,0.20],[0.0,0.20]];
const shellGeo=new T.LatheGeometry(prof.map(function(p){ return new T.Vector2(p[0],p[1]); }),32);
shellGeo.rotateX(Math.PI/2);
gp(shellGeo,gShell,0,0,0);
function shellR(z){
  for(let i=1;i<prof.length;i++){
    if(z<=prof[i][1]){ const a=prof[i-1], b=prof[i]; return a[0]+(b[0]-a[0])*((z-a[1])/((b[1]-a[1])||1)); }
  }
  return 0.04;
}
/* panel seams around the body */
[-0.13,-0.05,0.03,0.12].forEach(function(z){ gp(new T.TorusGeometry(shellR(z)+0.001,0.0028,6,40),gDark,0,0,z); });
/* belly plate */
gbox(0.05,0.016,0.26,gShell2,0,-0.057,0.0);
/* ribbed spine on top */
for(let z=-0.14;z<=0.14;z+=0.028){
  gbox(0.03,0.014,0.024,(Math.round((z+0.14)/0.028)%2)?gMetal:gDark,0,shellR(z)+0.001,z);
}

/* side energy gauges, capacitor pods and front fins, mirrored left and right */
const finGlow=[];
[-1,1].forEach(function(sx){
  const r=shellR(0.0);
  gbox(0.014,0.06,0.15,gDark,sx*(r+0.001),0.004,0.0);
  for(let i=0;i<5;i++) gbox(0.008,0.038,0.02,gGlow,sx*(r+0.006),0.004,-0.048+i*0.024);
  gzcyl(0.013,0.013,0.15,14,gMetal,sx*0.05,-0.036,-0.06);
  for(let i=0;i<4;i++) gp(new T.TorusGeometry(0.0145,0.003,6,16),gDark,sx*0.05,-0.036,-0.115+i*0.035);
  const fin=new T.Group(); fin.position.set(sx*0.062,0,-0.19); fin.rotation.y=sx*0.18; gun.add(fin);
  gbox(0.012,0.052,0.07,gShell2,0,0,-0.035,fin);
  gbox(0.003,0.01,0.07,gGlow,-sx*0.0065,0,-0.035,fin);
  const seg2=new T.Group(); seg2.position.set(0,0,-0.07); seg2.rotation.y=sx*0.3; fin.add(seg2);
  gbox(0.01,0.038,0.06,gShell2,0,0,-0.03,seg2);
  gbox(0.003,0.008,0.055,gGlow,-sx*0.0055,0,-0.03,seg2);
  gbox(0.008,0.02,0.03,gMetal,0,0,-0.075,seg2);
});

/* rear cap with indicator lens */
gzcyl(0.04,0.046,0.03,24,gDark,0,0,0.205);
gzcyl(0.022,0.022,0.006,18,gGlow,0,0,0.222);

/* grip, finger ridges, trigger guard and trigger */
const grip=new T.Group(); grip.position.set(0,-0.05,0.09); grip.rotation.x=-0.3; gun.add(grip);
gbox(0.048,0.13,0.056,gRubber,0,-0.07,0,grip);
for(let i=0;i<4;i++) gbox(0.052,0.006,0.06,gDark,0,-0.04-i*0.025,0,grip);
gbox(0.05,0.012,0.06,gMetal,0,-0.14,0,grip);
gbox(0.008,0.008,0.075,gDark,0,-0.098,0.025);
gbox(0.008,0.04,0.008,gDark,0,-0.078,-0.012);
const trig=gbox(0.01,0.03,0.01,gMetal,0,-0.073,0.02); trig.rotation.x=0.3;

/* front collar and hollow nozzle */
gzcyl(0.05,0.05,0.026,28,gDark,0,0,-0.2);
gp(new T.TorusGeometry(0.056,0.009,10,36),gMetal,0,0,-0.222);
gzcyl(0.03,0.03,0.06,24,gInner,0,0,-0.232,null,true);
gzcyl(0.03,0.03,0.004,24,gInner,0,0,-0.204);
gp(new T.TorusGeometry(0.034,0.006,8,28),gMetal,0,0,-0.262);
const core=gp(new T.SphereGeometry(0.016,16,12),gGlow,0,0,-0.236);
const halo=gp(new T.SphereGeometry(0.03,16,12),gHalo,0,0,-0.236);

/* spinning glow arcs inside the ring, and outer nubs that spin the other way */
const spinner=new T.Group(); spinner.position.set(0,0,-0.229); gun.add(spinner);
for(let k=0;k<4;k++){ const arc=gp(new T.TorusGeometry(0.0475,0.004,6,14,Math.PI*0.32),gGlow,0,0,0,spinner); arc.rotation.z=k*Math.PI/2; }
const spinner2=new T.Group(); spinner2.position.set(0,0,-0.222); gun.add(spinner2);
for(let k=0;k<8;k++){
  const a=k*Math.PI/4, nub=gbox(0.008,0.014,0.016,gMetal,Math.cos(a)*0.066,Math.sin(a)*0.066,0,spinner2);
  nub.rotation.z=a;
}

/* muzzle flash and rim light */
const flash=gp(new T.SphereGeometry(0.06,14,10),gHalo,0,0,-0.29); flash.visible=false;
const gunGlowLight=new T.PointLight(0x2f9bff,0.6,0.7); gunGlowLight.position.set(0,0,-0.3); gun.add(gunGlowLight);

let kick=0,bobT=0,lagX=0,lagY=0,gunSpin=0;
function setGunColor(idx){
  const c=idx?0xff8a2a:0x2f9bff;
  gGlow.color.set(c); gHalo.color.set(c); gunGlowLight.color.set(c);
}
function animateGun(dt,now){
  kick=Math.max(0,kick-dt*5);
  const t=now/1000;
  const dec=Math.exp(-9*dt); lagX*=dec; lagY*=dec;
  /* no walking bob: the gun stays steady while the player moves */
  gun.position.set(
    0.19-lagX*0.5,
    -0.145+lagY*0.5,
    -0.46+kick*0.05
  );
  gun.rotation.set(0.03+kick*0.16-lagY*1.2,0.12+lagX*1.0,-lagX*0.8);
  gunSpin+=dt*(1.2+kick*28);
  spinner.rotation.z=gunSpin; spinner2.rotation.z=-gunSpin*0.6;
  core.scale.setScalar(1+0.12*Math.sin(t*5)+kick*0.9);
  halo.scale.setScalar(1+0.25*Math.sin(t*3.1)+kick*1.4);
  flash.visible=kick>0.05; flash.scale.setScalar(0.4+kick*1.6);
  gunGlowLight.intensity=0.5+kick*2.2;
}


/* ---------- shooting ---------- */
function forwardVec(){
  const cp=Math.cos(pitch);
  return [-Math.sin(yaw)*cp,Math.sin(pitch),-Math.cos(yaw)*cp];
}
function tryPlace(idx){
  const o=[camera.position.x,camera.position.y,camera.position.z], d=forwardVec();
  let best=null,bestBox=null;
  for(let k=0;k<boxes.length;k++){
    const h=rayBox(o,d,boxes[k]);
    if(h&&(!best||h.t<best.t)){ best=h; bestBox=boxes[k]; }
  }
  kick=1; setGunColor(idx); shots++;
  if(!best||best.t>80){ hint('Нет поверхности в пределах досягаемости'); return; }
  if(!bestBox.portalable){ hint('Эта поверхность не принимает порталы'); return; }
  const hit=[o[0]+d[0]*best.t,o[1]+d[1]*best.t,o[2]+d[2]*best.t];
  const err=placePortalAt(idx,hit,best.axis,best.sign,bestBox,new T.Vector3(d[0],0,d[2]));
  if(err) hint(err); else storyPlaced();
}

/* ---------- collision ---------- */
const rel=new T.Vector3();
function overlap(b){
  for(let i=0;i<3;i++){ if(P[i]+H[i]<=b.min[i]||P[i]-H[i]>=b.max[i]) return false; }
  return true;
}
function isSkipped(b){
  if(!(portals[0].placed&&portals[1].placed)) return false;
  for(let k=0;k<2;k++){
    const p=portals[k]; if(p.host!==b) continue;
    rel.set(P[0]-p.pos.x,P[1]-p.pos.y,P[2]-p.pos.z);
    const d=rel.dot(p.n); if(d<-0.8||d>1.4) continue;
    const lx=rel.dot(p.right), ly=rel.dot(p.up);
    if((lx*lx)/(HW*HW*OPEN*OPEN)+(ly*ly)/(HH*HH*OPEN*OPEN)<1) return true;
  }
  return false;
}
function overlapBefore(b,a,old){
  for(let i=0;i<3;i++){
    const c=i===a?old:P[i];
    if(c+H[i]<=b.min[i]||c-H[i]>=b.max[i]) return false;
  }
  return true;
}
/* player was already inside this block: push out the shortest way, never across it */
function depenetrate(b){
  let bi=0,bs=1,bp=Infinity;
  for(let i=0;i<3;i++){
    const up=b.max[i]-(P[i]-H[i]), dn=(P[i]+H[i])-b.min[i];
    if(up<bp){ bp=up; bi=i; bs=1; }
    if(dn<bp){ bp=dn; bi=i; bs=-1; }
  }
  P[bi]+=bs*(bp+EPS);
  if(V[bi]*bs<0) V[bi]=0;
  if(bi===1&&bs>0) grounded=true;
}
function moveAxis(a,d){
  if(d===0) return;
  const old=P[a];
  P[a]+=d;
  for(let k=0;k<boxes.length;k++){
    const b=boxes[k];
    if(!overlap(b)||isSkipped(b)) continue;
    if(overlapBefore(b,a,old)){ depenetrate(b); continue; }
    if(d>0){ P[a]=b.min[a]-H[a]-EPS; }
    else { P[a]=b.max[a]+H[a]+EPS; if(a===1) grounded=true; }
    V[a]=0;
  }
}

/* ---------- safety net: never stay outside the chamber ---------- */
const safe=SPAWN.slice();
function inSolid(){
  for(let k=0;k<boxes.length;k++){
    const b=boxes[k]; let inside=true;
    for(let i=0;i<3;i++){ if(P[i]<=b.min[i]+0.02||P[i]>=b.max[i]-0.02){ inside=false; break; } }
    if(inside) return true;
  }
  return false;
}
function outOfBounds(){
  return P[0]<LV.b[0]||P[0]>LV.b[1]||P[2]<LV.b[2]||P[2]>LV.b[3]||P[1]>LV.b[4]||P[1]<LV.b[5]||inSolid();
}
function bodyFree(){
  for(let k=0;k<boxes.length;k++){ if(overlap(boxes[k])) return false; }
  return true;
}
function safetyCheck(){
  if(outOfBounds()){
    P[0]=safe[0]; P[1]=safe[1]; P[2]=safe[2]; V[0]=V[1]=V[2]=0; roll=0;
    portals[0].prevD=-1; portals[1].prevD=-1;
    hint('Вы вышли за пределы карты. Возврат на последнюю безопасную точку');
  } else if(grounded&&bodyFree()){
    safe[0]=P[0]; safe[1]=P[1]; safe[2]=P[2];
  }
}

/* ---------- teleport ---------- */
const qY=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI);
const tq=new T.Quaternion(), qa=new T.Quaternion(), v3=new T.Vector3(), vv=new T.Vector3(), eul=new T.Euler(0,0,0,'YXZ');
function teleport(Pp,Dp){
  const inv=Pp.quat.clone().invert();
  tq.copy(Dp.quat).multiply(qY).multiply(inv);
  v3.set(P[0],P[1],P[2]).sub(Pp.pos).applyQuaternion(inv).applyQuaternion(qY).applyQuaternion(Dp.quat).add(Dp.pos);
  v3.addScaledVector(Dp.n,0.03);
  if(Dp.n.y>0.7) v3.y=Math.max(v3.y,Dp.pos.y+0.95);
  else if(Dp.n.y<-0.7) v3.y=Math.min(v3.y,Dp.pos.y-0.95);
  P[0]=v3.x; P[1]=v3.y; P[2]=v3.z;
  vv.set(V[0],V[1],V[2]).applyQuaternion(tq);
  const vn=vv.dot(Dp.n);
  if(vn<2.5) vv.addScaledVector(Dp.n,2.5-vn);
  V[0]=vv.x; V[1]=vv.y; V[2]=vv.z;
  eul.set(pitch,yaw,roll,'YXZ'); qa.setFromEuler(eul); qa.premultiply(tq);
  eul.setFromQuaternion(qa,'YXZ');
  yaw=eul.y; pitch=Math.max(-1.5,Math.min(1.5,eul.x)); roll=eul.z;
  Dp.prevD=rel.set(P[0],P[1],P[2]).sub(Dp.pos).dot(Dp.n);
  Pp.prevD=-1; grounded=false;
}
function checkPortals(){
  if(!(portals[0].placed&&portals[1].placed)) return;
  for(let i=0;i<2;i++){
    const p=portals[i];
    rel.set(P[0]-p.pos.x,P[1]-p.pos.y,P[2]-p.pos.z);
    const d=rel.dot(p.n), lx=rel.dot(p.right), ly=rel.dot(p.up);
    const inside=(lx*lx)/(HW*HW*OPEN*OPEN)+(ly*ly)/(HH*HH*OPEN*OPEN)<1;
    if(p.prevD>0&&d<=0&&inside){ teleport(p,portals[1-i]); return; }
    p.prevD=d;
  }
}

/* ---------- per-frame update ---------- */
function update(dt){
  elapsed+=dt;
  const lk=1.9*dt;
  if(keys.ArrowLeft) yaw+=lk; if(keys.ArrowRight) yaw-=lk;
  if(keys.ArrowUp) pitch=Math.min(1.5,pitch+lk); if(keys.ArrowDown) pitch=Math.max(-1.5,pitch-lk);
  roll*=Math.exp(-7*dt); if(Math.abs(roll)<0.002) roll=0;

  const fx=-Math.sin(yaw), fz=-Math.cos(yaw), rx=Math.cos(yaw), rz=-Math.sin(yaw);
  let ix=0,iz=0;
  if(keys.KeyW) iz+=1; if(keys.KeyS) iz-=1; if(keys.KeyD) ix+=1; if(keys.KeyA) ix-=1;
  ix+=touchMove.x; iz+=touchMove.y; const inMag=Math.min(1,Math.hypot(ix,iz));
  let wx=fx*iz+rx*ix, wz=fz*iz+rz*ix;
  const len=Math.hypot(wx,wz); if(len>0){ wx/=len; wz/=len; }
  const speed=5.8*(len>0?Math.max(0.3,inMag):1);
  if(grounded){
    const sp=Math.hypot(V[0],V[2]);
    if(sp>0){ const ns=Math.max(sp-Math.max(sp,2)*10*dt,0)/sp; V[0]*=ns; V[2]*=ns; }
  }
  if(len>0){
    const cur=V[0]*wx+V[2]*wz;
    const add=Math.max(0,Math.min(speed-cur,(grounded?70:14)*dt));
    V[0]+=wx*add; V[2]+=wz*add;
  }
  V[1]=Math.max(V[1]-22*dt,-45);
  if(keys.Space&&grounded){ V[1]=7.6; grounded=false; }
  grounded=false;

  const mm=Math.max(Math.abs(V[0]),Math.abs(V[1]),Math.abs(V[2]))*dt;
  const n=Math.max(1,Math.ceil(mm/0.2)), sdt=dt/n;
  for(let s=0;s<n;s++){
    moveAxis(0,V[0]*sdt); moveAxis(2,V[2]*sdt); moveAxis(1,V[1]*sdt);
    checkPortals(); safetyCheck();
  }
  if(P[1]<-30){ respawn(); hint('Вы упали. Возвращение на старт'); }
  if(LV.turrets) updateTurrets(dt);
  if(LV.boss) updateBoss(dt);
  if(LV.cube) updateCube(dt);
  if(LV.tick) LV.tick();
  if(LV.hazard&&LV.hazard()){ respawn(); hint('Кислота! Возвращение к контрольной точке'); say('АРГО','Кислота — это не короткий путь. Возвращаю вас к последней контрольной точке.'); }
  storyTick();
  if(LV.exit()) complete();
  const sec=Math.floor(elapsed), txt=('0'+Math.floor(sec/60)).slice(-2)+':'+('0'+(sec%60)).slice(-2);
  if(timerEl.textContent!==txt) timerEl.textContent=txt;
}

/* ---------- portal rendering ---------- */
const frustum=new T.Frustum(), pm=new T.Matrix4(), sph=new T.Sphere(), vcam=new T.PerspectiveCamera();
vcam.matrixAutoUpdate=false;
const R180=new T.Matrix4().makeRotationY(Math.PI), tmpV=new T.Vector3();
const clipPlane=new T.Plane(), q4=new T.Vector4(), c4=new T.Vector4(), cpt=new T.Vector3();
function clipOblique(cam,D){
  cpt.copy(D.pos).addScaledVector(D.n,-0.005);
  clipPlane.setFromNormalAndCoplanarPoint(D.n,cpt).applyMatrix4(cam.matrixWorldInverse);
  const e=cam.projectionMatrix.elements;
  q4.set((Math.sign(clipPlane.normal.x)+e[8])/e[0],(Math.sign(clipPlane.normal.y)+e[9])/e[5],-1,(1+e[10])/e[14]);
  c4.set(clipPlane.normal.x,clipPlane.normal.y,clipPlane.normal.z,clipPlane.constant);
  c4.multiplyScalar(2/c4.dot(q4));
  e[2]=c4.x; e[6]=c4.y; e[10]=c4.z+1.0; e[14]=c4.w;
}
function renderPortals(){
  if(!(portals[0].placed&&portals[1].placed)) return;
  pm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
  gun.visible=false; portals[0].view.visible=false; portals[1].view.visible=false;
  for(let i=0;i<2;i++){
    const Ps=portals[i], D=portals[1-i];
    sph.set(Ps.pos,1.3); if(!frustum.intersectsSphere(sph)) continue;
    tmpV.copy(camera.position).sub(Ps.pos); if(tmpV.dot(Ps.n)<-0.3) continue;
    vcam.matrixWorld.copy(D.m).multiply(R180).multiply(Ps.mInv).multiply(camera.matrixWorld);
    vcam.matrixWorldInverse.copy(vcam.matrixWorld).invert();
    vcam.projectionMatrix.copy(camera.projectionMatrix);
    clipOblique(vcam,D);
    vcam.projectionMatrixInverse.copy(vcam.projectionMatrix).invert();
    renderer.setRenderTarget(Ps.rt); renderer.render(scene,vcam);
  }
  renderer.setRenderTarget(null);
  gun.visible=true; portals[0].view.visible=true; portals[1].view.visible=true;
}

/* ---------- camera + loop ---------- */
function updateCamera(dt,now){
  if(MENUISH[state]){
    const tt=now/1000;
    camera.position.set(OX+Math.sin(tt*0.12)*3,1.8+Math.sin(tt*0.2)*0.25,8.4);
    camera.rotation.set(-0.1,Math.sin(tt*0.12)*0.32,0);
  } else {
    camera.position.set(P[0],P[1]+0.7,P[2]);
    camera.rotation.set(pitch,yaw,roll);
  }
  animateGun(dt,now); animateDecor(now);
  camera.updateMatrixWorld();
}
let last=performance.now();
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min((now-last)/1000,1/20); last=now;
  if(state==='play') update(dt);
  updateCamera(dt,now);
  renderPortals();
  renderMain(dt,now);
  renderer.autoClear=false; renderer.clearDepth(); renderer.render(gunScene,gunCam); renderer.autoClear=true;
}

/* ---------- sizing ---------- */
const sz=new T.Vector2();
function resize(){
  const w=stage.clientWidth||window.innerWidth, h=stage.clientHeight||window.innerHeight;
  renderer.setSize(w,h,false);
  camera.aspect=w/h; camera.updateProjectionMatrix();
  gunCam.aspect=w/h; gunCam.updateProjectionMatrix();
  renderer.getDrawingBufferSize(sz);
  portals.forEach(function(p){ p.rt.setSize(Math.max(2,Math.floor(sz.x*portalScale)),Math.max(2,Math.floor(sz.y*portalScale))); p.mat.uniforms.uRes.value.copy(sz); });
}
if(window.ResizeObserver) new ResizeObserver(resize).observe(stage);
window.addEventListener('resize',resize);

/* ---------- settings, graphics presets, post effects, screen ratio, profiles ---------- */
const MENUISH={menu:1,settings:1,profile:1};
const SET_KEY='portalEdition.settings.v1', PROF_KEY='portalEdition.profiles.v1';
function lsGet(k,def){ try{ const v=window.localStorage.getItem(k); return v?JSON.parse(v):def; }catch(e){ return def; } }
function lsSet(k,v){ try{ window.localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }

const DEFAULTS={gfx:'high',blur:false,aspect:'auto',customW:16,customH:9,sens:1,bright:100,fov:75,fps:false,full:false};
let S=Object.assign({},DEFAULTS);
const ASPECTS=['auto','32:9','21:9','16:10','16:9','16:6','3:2','4:3','5:4','1:1','9:16'];
const GFX_ORDER=['potato','low','medium','high','ultra','cinema'];
const PRESETS={
  potato:{name:'Картошка',px:function(){ return 0.4; },aniso:1,pixel:true,lights:0,detail:0,shadow:0,phong:false,portal:0.5,bloom:0,vig:0,grain:0,chroma:0,grade:0,
    desc:'Рендер в 40% разрешения, пикселизованные текстуры, без мелких деталей и ламп. Для самых слабых устройств.'},
  low:{name:'Низкие',px:function(){ return 0.65; },aniso:2,pixel:false,lights:1,detail:1,shadow:0,phong:false,portal:0.75,bloom:0,vig:0,grain:0,chroma:0,grade:0,
    desc:'65% разрешения, основные модели без мелкой отделки, одна лампа, портальный вид в сниженном качестве.'},
  medium:{name:'Средние',px:function(){ return 1; },aniso:4,pixel:false,lights:2,detail:2,shadow:0,phong:false,portal:1,bloom:0,vig:0,grain:0,chroma:0,grade:0,
    desc:'Полное разрешение, все модели и освещение ламп.'},
  high:{name:'Высокие',px:function(d){ return Math.min(d,1.5); },aniso:8,pixel:false,lights:2,detail:2,shadow:0,phong:false,portal:1,bloom:0,vig:0,grain:0,chroma:0,grade:0,
    desc:'Разрешение до 150% от экрана, анизотропная фильтрация x8, все детали.'},
  ultra:{name:'Ультра',px:function(d){ return Math.max(1.25,Math.min(d,2)); },aniso:16,pixel:false,lights:2,detail:2,shadow:1,phong:false,portal:1,bloom:0.35,vig:0.25,grain:0,chroma:0,grade:0,
    desc:'Суперсэмплинг, мягкие тени от потолочных ламп, свечение ламп и порталов, лёгкая виньетка.'},
  cinema:{name:'Кинематографические',px:function(d){ return Math.max(1.5,Math.min(d,2)); },aniso:16,pixel:false,lights:2,detail:2,shadow:2,phong:true,portal:1,bloom:0.6,vig:0.45,grain:0.03,chroma:0.0035,grade:0.85,
    desc:'Чистый глянцевый вид из роликов: тени высокого разрешения, блестящие панели, сильное свечение, цветокоррекция, плёночное зерно и лёгкая хроматическая аберрация. Нужна мощная видеокарта.'}
};
let G=PRESETS.high, FX={bloom:0,vig:0,grain:0,chroma:0,grade:0}, portalScale=1;

/* spot lights that cast the soft shadows on Ultra and Cinematic */
const spots=[[-5,8.7,1],[5,8.7,1],[OX-2.5,6.7,4],[OX+2.5,6.7,-6],[OX2-2.5,9.7,3],[OX2,9.7,-24],[OX3-3,11.7,2],[OX3,11.7,-16]].map(function(p){
  const s=new T.SpotLight(0xfff1dc,0.8,45,1.25,0.6,0);
  s.position.set(p[0],p[1],p[2]); s.target.position.set(p[0],0,p[2]);
  s.shadow.bias=-0.0004; s.visible=false;
  scene.add(s); scene.add(s.target); return s;
});
const LVLIGHTS={
  test:{pl:[pl1,pl2],extra:[[padLight,2]],spots:[0,1]},
  story1:{pl:[pl3,pl4],extra:[[sPadLight,2]],spots:[2,3]},
  story2:{pl:[pl5,pl6,pl7],extra:[[s2PadLight,2],[acidLight,1]],spots:[4,5]},
  story3:{pl:[pl8,pl9,pl10],extra:[[s3PadLight,2],[acid3Light,1]],spots:[6,7]}
};
function applyLights(){
  const sh=G.shadow>0;
  Object.keys(LVLIGHTS).forEach(function(id){
    const e=LVLIGHTS[id], on=id===LV.id;
    e.pl.forEach(function(l,i){ l.visible=on&&G.lights>=(i===0?1:2); l.intensity=sh?0.2:(id==='story1'||id==='test'?0.38:0.4); });
    e.extra.forEach(function(x){ x[0].visible=on&&G.lights>=x[1]; });
    e.spots.forEach(function(i){ spots[i].visible=on&&sh; });
  });
}
window.__gfxReady=false;
function makePhong(m){
  const floor=(m===matFloor);
  return new T.MeshPhongMaterial({map:m.map,specular:floor?0x909aa6:0x6c7480,shininess:floor?120:70});
}
function applyGraphics(){
  G=PRESETS[S.gfx]||PRESETS.high;
  FX={bloom:G.bloom,vig:G.vig,grain:G.grain,chroma:G.chroma,grade:G.grade};
  portalScale=G.portal;
  renderer.setPixelRatio(Math.max(0.3,G.px(window.devicePixelRatio||1)));
  [texWhite,texFloor,texMetal,texCrate,texVent,texWin].forEach(function(t){
    t.anisotropy=G.aniso;
    t.minFilter=G.pixel?T.NearestFilter:T.LinearMipmapLinearFilter;
    t.magFilter=G.pixel?T.NearestFilter:T.LinearFilter;
    t.needsUpdate=true;
  });
  ambLight.intensity=G.lights===0?0.75:0.36;
  const sh=G.shadow>0;
  renderer.shadowMap.enabled=sh; renderer.shadowMap.type=T.PCFSoftShadowMap;
  spots.forEach(function(s){
    s.castShadow=sh;
    if(s.shadow.map){ s.shadow.map.dispose(); s.shadow.map=null; }
    const n=G.shadow>=2?2048:1024; s.shadow.mapSize.set(n,n);
  });
  window.__gfxReady=true;
  MAING.visible=G.detail>=1; FINEG.visible=G.detail>=2; lvl.crate.mesh.visible=G.detail<1;
  sparks.visible=G.detail>=1;
  boxes.forEach(function(b){
    if(!b.matL){ b.matL=b.mesh.material; b.matP=makePhong(b.matL); }
    b.mesh.material=G.phong?b.matP:b.matL; b.mesh.receiveShadow=true;
  });
  lvl.pillar.mesh.castShadow=true; lvl.ledge.mesh.castShadow=true; sv.ledge.mesh.castShadow=true; sv.div.forEach(function(b){ b.mesh.castShadow=true; });
  MAING.traverse(function(o){
    if(o.isMesh){ const t=o.geometry.type; o.castShadow=(t==='BoxGeometry'||t==='CylinderGeometry'); o.receiveShadow=true; }
  });
  STORYG.visible=true;
  applyLights();
  scene.fog.far=G.detail===0?45:70;
  scene.traverse(function(o){
    const m=o.material;
    if(m){ (Array.isArray(m)?m:[m]).forEach(function(x){ x.needsUpdate=true; }); }
  });
  post.histValid=false;
  resize();
}

/* ---------- post-processing: motion blur, bloom, grade, vignette, grain ---------- */
const QV='varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
function smat(frag,uni){ return new T.ShaderMaterial({uniforms:uni,vertexShader:QV,fragmentShader:frag,depthTest:false,depthWrite:false}); }
const post={w:0,h:0,scene:null,hA:null,hB:null,bA:null,bB:null,flip:false,histValid:false,mats:null};
function buildPostMats(){
  post.mats={
    mix:smat([
      'uniform sampler2D tA; uniform sampler2D tB; uniform float uMix; varying vec2 vUv;',
      'void main(){ gl_FragColor=mix(texture2D(tA,vUv),texture2D(tB,vUv),uMix); }'
    ].join('\n'),{tA:{value:null},tB:{value:null},uMix:{value:0}}),
    bright:smat([
      'uniform sampler2D tMap; varying vec2 vUv;',
      'void main(){ vec3 c=texture2D(tMap,vUv).rgb; float l=max(max(c.r,c.g),c.b); float k=smoothstep(0.9,1.15,l); gl_FragColor=vec4(c*k,1.0); }'
    ].join('\n'),{tMap:{value:null}}),
    blur:smat([
      'uniform sampler2D tMap; uniform vec2 uDir; varying vec2 vUv;',
      'void main(){',
      '  vec3 c=texture2D(tMap,vUv).rgb*0.227027;',
      '  c+=texture2D(tMap,vUv+uDir*1.3846153).rgb*0.3162162; c+=texture2D(tMap,vUv-uDir*1.3846153).rgb*0.3162162;',
      '  c+=texture2D(tMap,vUv+uDir*3.2307692).rgb*0.0702703; c+=texture2D(tMap,vUv-uDir*3.2307692).rgb*0.0702703;',
      '  gl_FragColor=vec4(c,1.0);',
      '}'
    ].join('\n'),{tMap:{value:null},uDir:{value:new T.Vector2()}}),
    comp:smat([
      'uniform sampler2D tMap; uniform sampler2D tBloom; uniform float uBloom; uniform float uVig; uniform float uGrain; uniform float uChroma; uniform float uGrade; uniform float uTime; varying vec2 vUv;',
      'float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }',
      'vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.0,1.0); }',
      'void main(){',
      '  vec2 d=vUv-0.5; float r2=dot(d,d);',
      '  vec2 off=d*uChroma*r2*6.0;',
      '  vec3 c; c.r=texture2D(tMap,vUv+off).r; c.g=texture2D(tMap,vUv).g; c.b=texture2D(tMap,vUv-off).b;',
      '  c+=texture2D(tBloom,vUv).rgb*uBloom;',
      '  c=mix(c,aces(c*1.12),uGrade);',
      '  c*=mix(vec3(1.0),vec3(1.05,1.0,0.94),uGrade);',
      '  c*=1.0-uVig*smoothstep(0.22,0.85,length(d)*1.35);',
      '  c+=(hash(vUv*vec2(1920.0,1080.0)+fract(uTime))-0.5)*uGrain;',
      '  gl_FragColor=vec4(c,1.0);',
      '}'
    ].join('\n'),{tMap:{value:null},tBloom:{value:null},uBloom:{value:0},uVig:{value:0},uGrain:{value:0},uChroma:{value:0},uGrade:{value:0},uTime:{value:0}})
  };
}
function mkRT(w,h,depth){
  return new T.WebGLRenderTarget(w,h,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,format:T.RGBAFormat,depthBuffer:!!depth,stencilBuffer:false});
}
function ensurePost(){
  renderer.getDrawingBufferSize(sz);
  const w=Math.max(2,Math.floor(sz.x)), h=Math.max(2,Math.floor(sz.y));
  if(post.scene&&post.w===w&&post.h===h) return;
  ['scene','hA','hB','bA','bB'].forEach(function(k){ if(post[k]) post[k].dispose(); });
  post.w=w; post.h=h;
  post.scene=mkRT(w,h,true); post.hA=mkRT(w,h,false); post.hB=mkRT(w,h,false);
  post.bA=mkRT(Math.max(2,w>>1),Math.max(2,h>>1),false); post.bB=mkRT(Math.max(2,w>>1),Math.max(2,h>>1),false);
  post.histValid=false;
  if(!post.mats) buildPostMats();
}
const quadScene=new T.Scene(), quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1), quadMesh=new T.Mesh(new T.PlaneGeometry(2,2),null);
quadMesh.frustumCulled=false; quadScene.add(quadMesh);
function pass(mat,target){ quadMesh.material=mat; renderer.setRenderTarget(target); renderer.render(quadScene,quadCam); }
const prevQ=new T.Quaternion(), prevPos=new T.Vector3();
let fpsAcc=0,fpsN=0;
function tickFps(dt){
  if(!S.fps) return;
  fpsAcc+=dt; fpsN++;
  if(fpsAcc>=0.5){ $('fps').textContent=Math.round(fpsN/fpsAcc)+' FPS'; fpsAcc=0; fpsN=0; }
}
function postActive(){ return S.blur||FX.bloom>0||FX.vig>0||FX.grain>0||FX.chroma>0||FX.grade>0; }
function renderMain(dt,now){
  tickFps(dt);
  if(!postActive()){ renderer.setRenderTarget(null); renderer.render(scene,camera); post.histValid=false; return; }
  ensurePost();
  const M=post.mats;
  renderer.setRenderTarget(post.scene); renderer.render(scene,camera);
  let src=post.scene.texture;
  const ang=prevQ.angleTo(camera.quaternion), mov=prevPos.distanceTo(camera.position);
  prevQ.copy(camera.quaternion); prevPos.copy(camera.position);
  if(S.blur){
    let m=0;
    if(state==='play'&&post.histValid&&ang<0.7&&mov<2) m=Math.min(0.72,ang*10+mov*0.5);
    const rd=post.flip?post.hB:post.hA, wr=post.flip?post.hA:post.hB;
    M.mix.uniforms.tA.value=post.scene.texture; M.mix.uniforms.tB.value=rd.texture; M.mix.uniforms.uMix.value=post.histValid?m:0;
    pass(M.mix,wr); post.flip=!post.flip; post.histValid=true; src=wr.texture;
  } else { post.histValid=false; }
  if(FX.bloom>0){
    M.bright.uniforms.tMap.value=src; pass(M.bright,post.bA);
    for(let i=0;i<2;i++){
      M.blur.uniforms.tMap.value=post.bA.texture; M.blur.uniforms.uDir.value.set(1.2/post.bA.width,0); pass(M.blur,post.bB);
      M.blur.uniforms.tMap.value=post.bB.texture; M.blur.uniforms.uDir.value.set(0,1.2/post.bA.height); pass(M.blur,post.bA);
    }
  }
  const u=M.comp.uniforms;
  u.tMap.value=src; u.tBloom.value=post.bA.texture; u.uBloom.value=FX.bloom;
  u.uVig.value=FX.vig; u.uGrain.value=FX.grain; u.uChroma.value=FX.chroma; u.uGrade.value=FX.grade; u.uTime.value=now/1000;
  pass(M.comp,null);
}

/* ---------- screen ratio ---------- */
function aspectValue(){
  if(S.aspect==='auto') return 0;
  if(S.aspect==='custom') return S.customW/S.customH;
  const p=S.aspect.split(':'); return (+p[0])/(+p[1]);
}
function layoutStage(){
  const vw=window.innerWidth||800, vh=window.innerHeight||450, r=aspectValue();
  if(!r){ stage.style.width='100%'; stage.style.height='100%'; }
  else {
    let w=vw, h=vw/r;
    if(h>vh){ h=vh; w=vh*r; }
    stage.style.width=Math.max(120,Math.floor(w))+'px'; stage.style.height=Math.max(80,Math.floor(h))+'px';
  }
  resize();
}
function setFullscreen(on){
  try{
    const el=document.documentElement;
    if(on){ const r=el.requestFullscreen&&el.requestFullscreen(); if(r&&r.catch) r.catch(function(){ S.full=false; syncSettingsUI(); }); }
    else if(document.fullscreenElement&&document.exitFullscreen){ const r=document.exitFullscreen(); if(r&&r.catch) r.catch(function(){}); }
  }catch(e){ S.full=false; }
}

/* ---------- settings storage and UI ---------- */
function sanitizeSettings(v){
  const o=Object.assign({},DEFAULTS,v||{});
  if(!PRESETS[o.gfx]) o.gfx=DEFAULTS.gfx;
  if(o.aspect!=='custom'&&ASPECTS.indexOf(o.aspect)<0) o.aspect='auto';
  o.customW=(o.customW>0&&o.customW<=100)?+o.customW:16; o.customH=(o.customH>0&&o.customH<=100)?+o.customH:9;
  if(o.aspect==='custom'&&!(o.customW/o.customH>=0.2&&o.customW/o.customH<=10)){ o.aspect='auto'; }
  o.sens=Math.min(3,Math.max(0.2,+o.sens||1)); o.fov=Math.min(110,Math.max(60,Math.round(+o.fov||75)));
  o.bright=Math.min(150,Math.max(50,Math.round(+o.bright||100))); o.blur=!!o.blur; o.fps=!!o.fps; o.full=false;
  return o;
}
function saveSettings(){ lsSet(SET_KEY,S); }
function applySettingsLive(){
  camera.fov=S.fov; camera.updateProjectionMatrix();
  canvas.style.filter=S.bright===100?'':'brightness('+(S.bright/100)+')';
  $('fps').hidden=!S.fps;
  if(!S.fps) $('fps').textContent='';
}
function mkSeg(id,items,attr){
  const box=$(id); box.textContent='';
  items.forEach(function(it){
    const b=document.createElement('button'); b.type='button'; b.textContent=it.label; b.setAttribute(attr,it.key); box.appendChild(b);
  });
}
function markSeg(id,attr,val){
  const kids=$(id).children;
  for(let i=0;i<kids.length;i++){ kids[i].classList.toggle('on',kids[i].getAttribute(attr)===String(val)); }
}
function syncSettingsUI(){
  markSeg('gfxSeg','data-gfx',S.gfx);
  markSeg('blurSeg','data-blur',S.blur?1:0);
  markSeg('aspSeg','data-asp',S.aspect);
  markSeg('fullSeg','data-full',S.full?1:0);
  markSeg('fpsSeg','data-fps',S.fps?1:0);
  $('gfxDesc').textContent=G.desc;
  renderer.getDrawingBufferSize(sz);
  $('gfxInfo').textContent='Рендер: '+Math.round(sz.x)+'×'+Math.round(sz.y)+' пикселей. Тени: '+(G.shadow?'есть':'нет')+'. Свечение: '+(G.bloom>0?'есть':'нет')+'.';
  $('aspW').value=S.customW; $('aspH').value=S.customH;
  $('sensRange').value=S.sens; $('sensVal').textContent=S.sens.toFixed(1)+'×';
  $('brightRange').value=S.bright; $('brightVal').textContent=S.bright+'%';
  $('fovRange').value=S.fov; $('fovVal').textContent=S.fov+'°';
  const r=aspectValue()||((window.innerWidth||16)/(window.innerHeight||9));
  let bw=Math.min(160,76*r), bh=bw/r;
  $('aspBox').style.width=Math.round(bw)+'px'; $('aspBox').style.height=Math.round(bh)+'px';
}

/* ---------- local profiles (Gmail address, no password, stored in this browser) ---------- */
let profiles={list:[],current:null};
const GMAIL=/^(?!.*\.\.)[a-z0-9][a-z0-9.]{4,28}[a-z0-9]@gmail\.com$/i;
function sanitizeProfiles(v){
  const out={list:[],current:null};
  if(v&&Array.isArray(v.list)){
    v.list.forEach(function(p){
      if(p&&typeof p.email==='string'&&GMAIL.test(p.email)) out.list.push({email:p.email.toLowerCase(),best:(typeof p.best==='number')?p.best:null,best2:(typeof p.best2==='number')?p.best2:null,best3:(typeof p.best3==='number')?p.best3:null,runs:(+p.runs)||0});
    });
    if(typeof v.current==='string'&&out.list.some(function(p){ return p.email===v.current; })) out.current=v.current;
  }
  return out;
}
function saveProfiles(){ lsSet(PROF_KEY,profiles); }
function curProfile(){ for(let i=0;i<profiles.list.length;i++){ if(profiles.list[i].email===profiles.current) return profiles.list[i]; } return null; }
function nameOf(p){ return p.email.split('@')[0]; }
function hueOf(s){ let h=0; for(let i=0;i<s.length;i++) h=(h*31+s.charCodeAt(i))%360; return h; }
function paintAvatar(el,p){
  el.textContent=p?nameOf(p).charAt(0).toUpperCase():'Г';
  el.style.background=p?'hsl('+hueOf(p.email)+',65%,62%)':'';
}
function fmtTime(sec){ return Math.floor(sec/60)+' мин '+(sec%60)+' с'; }
function updateChip(){
  const p=curProfile();
  paintAvatar($('chipAv'),p);
  $('chipName').textContent=p?p.email:'Гость';
  $('navProfileSub').textContent=p?p.email:'Гость · рекорды не сохраняются';
}
function renderProfiles(){
  const ul=$('profList'); ul.textContent='';
  const cp=curProfile();
  $('profNow').textContent=cp?('Вы играете как '+cp.email+'.'):'Вы играете как гость. Рекорды не сохраняются.';
  profiles.list.forEach(function(p){
    const li=document.createElement('li'); li.className='profrow'+(p.email===profiles.current?' cur':'');
    const av=document.createElement('span'); av.className='avatar'; paintAvatar(av,p);
    const meta=document.createElement('div'); meta.className='profmeta';
    const b=document.createElement('b'); b.textContent=p.email;
    const s=document.createElement('span'); s.textContent=(p.best==null&&p.best2==null&&p.best3==null?'Рекордов пока нет':'Рекорд К1: '+(p.best==null?'—':fmtTime(p.best))+' · К2: '+(p.best2==null?'—':fmtTime(p.best2))+' · К3: '+(p.best3==null?'—':fmtTime(p.best3)))+' · забегов: '+p.runs;
    meta.appendChild(b); meta.appendChild(s);
    const pick=document.createElement('button'); pick.type='button'; pick.className='btn ghost sm'; pick.textContent=p.email===profiles.current?'Выбран':'Выбрать';
    pick.addEventListener('click',function(){ profiles.current=p.email; saveProfiles(); renderProfiles(); updateChip(); });
    const del=document.createElement('button'); del.type='button'; del.className='btn ghost sm'; del.textContent='Удалить';
    del.addEventListener('click',function(){
      profiles.list=profiles.list.filter(function(x){ return x.email!==p.email; });
      if(profiles.current===p.email) profiles.current=null;
      saveProfiles(); renderProfiles(); updateChip();
    });
    li.appendChild(av); li.appendChild(meta); li.appendChild(pick); li.appendChild(del); ul.appendChild(li);
  });
}
function recordRun(sec,idx){
  const p=curProfile();
  if(!p) return '';
  p.runs=(p.runs||0)+1;
  const key=idx===0?'best':'best'+(idx+1);
  const record=(p[key]==null||sec<p[key]);
  if(record) p[key]=sec;
  saveProfiles(); renderProfiles(); updateChip();
  return record?' Новый личный рекорд.':' Рекорд: '+fmtTime(p[key])+'.';
}

/* ---------- screens and wiring ---------- */
let settingsFrom='menu';
function openSettings(from){ settingsFrom=from; syncSettingsUI(); setState('settings'); }
function openProfile(){ renderProfiles(); setState('profile'); }
function toMenu(){
  if(document.exitPointerLock) document.exitPointerLock();
  setLevel('story1'); resetLevel(); demoPortals(); syncMenu(); setState('menu');
}
function showTab(name){
  const tabs=stage.querySelectorAll('.tab'), panes=stage.querySelectorAll('.pane');
  for(let i=0;i<tabs.length;i++) tabs[i].classList.toggle('on',tabs[i].getAttribute('data-tab')===name);
  for(let i=0;i<panes.length;i++) panes[i].hidden=panes[i].getAttribute('data-pane')!==name;
}
function initUI(){
  const savedSettings=lsGet(SET_KEY,null);
  S=sanitizeSettings(savedSettings);
  if(!savedSettings&&IS_TOUCH) S.gfx='low';
  profiles=sanitizeProfiles(lsGet(PROF_KEY,null));
  mkSeg('gfxSeg',GFX_ORDER.map(function(k){ return {key:k,label:PRESETS[k].name}; }),'data-gfx');
  mkSeg('aspSeg',ASPECTS.map(function(k){ return {key:k,label:k==='auto'?'Авто':k}; }),'data-asp');

  progress=Math.max(0,Math.min(LEVEL_ORDER.length,Math.floor(+lsGet('portalEdition.progress',0)||0)));
  syncMenu();
  $('navPlay').addEventListener('click',function(){ startGame(LEVEL_ORDER[Math.min(progress,LEVEL_ORDER.length-1)]); });
  $('nextBtn').addEventListener('click',function(){ const i=LEVEL_ORDER.indexOf(LV.id); startGame(LEVEL_ORDER[Math.min(i+1,LEVEL_ORDER.length-1)]); });
  $('navDev').addEventListener('click',function(){ startGame('test'); });
  function hashDev(){ try{ return window.location.hash==='#dev'; }catch(e){ return false; } }
  function devOn(){ try{ return hashDev()||window.localStorage.getItem('portalEdition.dev')==='1'; }catch(e){ return hashDev(); } }
  function syncDev(){ $('navDev').hidden=!devOn(); }
  let verClicks=0;
  $('verTag').addEventListener('click',function(){
    verClicks++;
    if(verClicks<5) return;
    verClicks=0;
    try{ window.localStorage.setItem('portalEdition.dev',window.localStorage.getItem('portalEdition.dev')==='1'?'0':'1'); }catch(e){}
    syncDev(); $('verTag').textContent=devOn()?'Режим разработчика':'Альфа 0.0.7 ДЕМО';
  });
  window.addEventListener('hashchange',syncDev); syncDev();
  $('navSettings').addEventListener('click',function(){ openSettings('menu'); });
  $('navProfile').addEventListener('click',openProfile);
  $('chip').addEventListener('click',openProfile);
  $('settingsBack').addEventListener('click',function(){ setState(settingsFrom==='paused'?'paused':'menu'); });
  $('settingsReset').addEventListener('click',function(){
    S=sanitizeSettings(null); if(IS_TOUCH) S.gfx='low'; saveSettings(); layoutStage(); applyGraphics(); applySettingsLive(); syncSettingsUI();
  });
  $('profBack').addEventListener('click',function(){ setState('menu'); });
  $('profGuest').addEventListener('click',function(){ profiles.current=null; saveProfiles(); renderProfiles(); updateChip(); });
  $('resumeBtn').addEventListener('click',resumeGame);
  $('pauseSettings').addEventListener('click',function(){ openSettings('paused'); });
  $('pauseMenu').addEventListener('click',toMenu);
  $('againBtn').addEventListener('click',function(){ startGame(LV.id); });
  $('pauseRestart').addEventListener('click',function(){ startGame(LV.id); });
  $('doneMenu').addEventListener('click',toMenu);

  const tabs=stage.querySelectorAll('.tab');
  for(let i=0;i<tabs.length;i++){ (function(t){ t.addEventListener('click',function(){ showTab(t.getAttribute('data-tab')); }); })(tabs[i]); }

  function pick(id,attr,fn){
    $(id).addEventListener('click',function(e){
      const b=e.target.closest?e.target.closest('button['+attr+']'):null;
      if(b) fn(b.getAttribute(attr));
    });
  }
  pick('gfxSeg','data-gfx',function(v){ S.gfx=v; saveSettings(); applyGraphics(); syncSettingsUI(); });
  pick('blurSeg','data-blur',function(v){ S.blur=v==='1'; post.histValid=false; saveSettings(); syncSettingsUI(); });
  pick('aspSeg','data-asp',function(v){ S.aspect=v; $('aspErr').textContent=''; saveSettings(); layoutStage(); syncSettingsUI(); });
  pick('fullSeg','data-full',function(v){ S.full=v==='1'; setFullscreen(S.full); syncSettingsUI(); });
  pick('fpsSeg','data-fps',function(v){ S.fps=v==='1'; saveSettings(); applySettingsLive(); syncSettingsUI(); });
  document.addEventListener('fullscreenchange',function(){ S.full=!!document.fullscreenElement; syncSettingsUI(); });
  $('aspApply').addEventListener('click',function(){
    const w=parseFloat($('aspW').value), h=parseFloat($('aspH').value);
    if(!(w>0&&h>0&&w<=100&&h<=100&&w/h>=0.2&&w/h<=10)){
      $('aspErr').textContent='Введите два числа больше нуля. Допустимо от 1:5 до 10:1.'; return;
    }
    $('aspErr').textContent='';
    S.aspect='custom'; S.customW=w; S.customH=h; saveSettings(); layoutStage(); syncSettingsUI();
  });
  $('brightRange').addEventListener('input',function(e){ S.bright=parseInt(e.target.value,10); $('brightVal').textContent=S.bright+'%'; applySettingsLive(); saveSettings(); });
  $('sensRange').addEventListener('input',function(e){ S.sens=parseFloat(e.target.value); $('sensVal').textContent=S.sens.toFixed(1)+'×'; saveSettings(); });
  $('fovRange').addEventListener('input',function(e){ S.fov=parseInt(e.target.value,10); $('fovVal').textContent=S.fov+'°'; applySettingsLive(); saveSettings(); });
  $('profForm').addEventListener('submit',function(e){
    e.preventDefault();
    const v=$('gmail').value.trim().toLowerCase();
    if(!GMAIL.test(v)){ $('profErr').textContent='Нужен адрес вида name@gmail.com: 6–30 символов до @, только латиница, цифры и точки.'; return; }
    if(profiles.list.some(function(p){ return p.email===v; })){ $('profErr').textContent='Такой профиль уже есть. Выберите его в списке.'; return; }
    $('profErr').textContent='';
    profiles.list.push({email:v,best:null,runs:0}); profiles.current=v; saveProfiles();
    $('gmail').value=''; renderProfiles(); updateChip();
  });
  window.addEventListener('resize',layoutStage);

  layoutStage(); applyGraphics(); applySettingsLive(); syncSettingsUI(); renderProfiles(); updateChip();
}

/* ---------- touch controls for phones and tablets ---------- */
const IS_TOUCH=(function(){
  try{ return (window.matchMedia&&window.matchMedia('(pointer:coarse)').matches)||('ontouchstart' in window)||(navigator.maxTouchPoints>0); }
  catch(e){ return false; }
})();
const touchMove={x:0,y:0};
let joyId=null,joyX=0,joyY=0,lookId=null,lookX=0,lookY=0,usingTouchEv=false,lastTap=0;
function touchReset(){
  joyId=null; lookId=null; touchMove.x=0; touchMove.y=0;
  keys.Space=false;
  if($('joy')) $('joy').hidden=true;
}
function touchEnterFullscreen(){
  try{
    const el=document.documentElement;
    const r=el.requestFullscreen&&el.requestFullscreen();
    const lockOrientation=function(){
      try{ const o=window.screen&&window.screen.orientation; if(o&&o.lock){ const p=o.lock('landscape'); if(p&&p.catch) p.catch(function(){}); } }catch(e){}
    };
    if(r&&r.then) r.then(lockOrientation,function(){}); else lockOrientation();
  }catch(e){}
}
function initTouch(){
  document.addEventListener('visibilitychange',function(){ if(document.hidden&&state==='play') setState('paused'); });
  if(!IS_TOUCH) return;
  stage.classList.add('touchmode');
  $('touchRoot').hidden=false;
  $('touchNote').textContent='Играйте в горизонтальном положении: стик слева, обзор свайпом справа.';
  $('touchNote').hidden=false;
  $('touchKeys').hidden=false;
  $('navPlay').addEventListener('click',touchEnterFullscreen);
  $('navDev').addEventListener('click',touchEnterFullscreen);
  $('nextBtn').addEventListener('click',touchEnterFullscreen);

  const joy=$('joy'), knob=$('joyKnob'), R=55;
  $('joyzone').addEventListener('pointerdown',function(e){
    if(usingTouchEv||joyId!==null||state!=='play') return;
    e.preventDefault(); joyId=e.pointerId; joyX=e.clientX; joyY=e.clientY;
    try{ e.target.setPointerCapture(e.pointerId); }catch(err){}
    const b=stage.getBoundingClientRect();
    joy.style.left=(joyX-b.left)+'px'; joy.style.top=(joyY-b.top)+'px'; joy.hidden=false;
    knob.style.transform='translate(0px,0px)';
  });
  $('joyzone').addEventListener('pointermove',function(e){
    if(e.pointerId!==joyId) return;
    e.preventDefault();
    let dx=e.clientX-joyX, dy=e.clientY-joyY;
    const d=Math.hypot(dx,dy), k=d>R?R/d:1;
    dx*=k; dy*=k;
    knob.style.transform='translate('+dx+'px,'+dy+'px)';
    let mx=dx/R, my=-dy/R;
    if(Math.hypot(mx,my)<0.12){ mx=0; my=0; }
    touchMove.x=mx; touchMove.y=my;
  });
  function joyEnd(e){
    if(e.pointerId!==joyId) return;
    joyId=null; touchMove.x=0; touchMove.y=0; joy.hidden=true;
  }
  $('joyzone').addEventListener('pointerup',joyEnd);
  $('joyzone').addEventListener('pointercancel',joyEnd);

  $('lookpad').addEventListener('pointerdown',function(e){
    if(usingTouchEv||lookId!==null||state!=='play') return;
    e.preventDefault(); lookId=e.pointerId; lookX=e.clientX; lookY=e.clientY;
    try{ e.target.setPointerCapture(e.pointerId); }catch(err){}
  });
  $('lookpad').addEventListener('pointermove',function(e){
    if(e.pointerId!==lookId||state!=='play') return;
    e.preventDefault();
    const dx=e.clientX-lookX, dy=e.clientY-lookY; lookX=e.clientX; lookY=e.clientY;
    yaw-=dx*0.0046*S.sens;
    pitch=Math.max(-1.5,Math.min(1.5,pitch-dy*0.0046*S.sens));
  });
  function lookEnd(e){ if(e.pointerId===lookId) lookId=null; }
  $('lookpad').addEventListener('pointerup',lookEnd);
  $('lookpad').addEventListener('pointercancel',lookEnd);

  function tap(id,fn){
    const run=function(e){ e.preventDefault(); e.stopPropagation(); const t=Date.now(); if(t-lastTap<120) return; lastTap=t; fn(); };
    $(id).addEventListener('pointerdown',run);
    $(id).addEventListener('touchstart',run,{passive:false});
  }
  tap('tBlue',function(){ if(state==='play'){ if(LV.boss&&bossPortalHit([camera.position.x,camera.position.y,camera.position.z],forwardVec())) return; tryPlace(0); } });
  tap('tOrange',function(){ if(state==='play'){ if(LV.boss&&bossPortalHit([camera.position.x,camera.position.y,camera.position.z],forwardVec())) return; tryPlace(1); } });
  tap('tBomb',function(){ fireBomb(); });
  tap('tReset',function(){ if(state==='play'){ resetPortals(); hint('Порталы убраны'); } });
  tap('tPause',function(){ if(state==='play') setState('paused'); });
  tap('tGrab',function(){ toggleGrab(); });
  const jump=$('tJump');
  jump.addEventListener('pointerdown',function(e){ e.preventDefault(); e.stopPropagation(); keys.Space=true; });
  jump.addEventListener('touchstart',function(e){ e.preventDefault(); e.stopPropagation(); keys.Space=true; },{passive:false});
  ['pointerup','pointercancel','pointerleave','touchend','touchcancel'].forEach(function(t){ jump.addEventListener(t,function(){ keys.Space=false; }); });

  /* Touch Events fallback: some in-app webviews never deliver pointer events for touches. */
  const tJoy={id:null,x:0,y:0}, tLook={id:null,x:0,y:0};
  function findTouch(list,id){ for(let i=0;i<list.length;i++) if(list[i].identifier===id) return list[i]; return null; }
  const root=$('touchRoot');
  root.addEventListener('touchstart',function(e){
    if(state!=='play') return;
    if(e.target&&e.target.closest&&e.target.closest('.tbtn')) return;
    usingTouchEv=true; e.preventDefault();
    const b=stage.getBoundingClientRect();
    for(let i=0;i<e.changedTouches.length;i++){
      const t=e.changedTouches[i], left=(t.clientX-b.left)<b.width*0.46;
      if(left&&t.clientY-b.top>b.height*0.18&&tJoy.id===null){
        tJoy.id=t.identifier; tJoy.x=t.clientX; tJoy.y=t.clientY;
        joy.style.left=(t.clientX-b.left)+'px'; joy.style.top=(t.clientY-b.top)+'px'; joy.hidden=false;
        knob.style.transform='translate(0px,0px)';
      }else if(!left&&tLook.id===null){
        tLook.id=t.identifier; tLook.x=t.clientX; tLook.y=t.clientY;
      }
    }
  },{passive:false});
  root.addEventListener('touchmove',function(e){
    if(state!=='play') return;
    e.preventDefault();
    const j=tJoy.id!==null?findTouch(e.changedTouches,tJoy.id):null;
    if(j){
      let dx=j.clientX-tJoy.x, dy=j.clientY-tJoy.y;
      const d=Math.hypot(dx,dy), k=d>R?R/d:1; dx*=k; dy*=k;
      knob.style.transform='translate('+dx+'px,'+dy+'px)';
      let mx=dx/R, my=-dy/R;
      if(Math.hypot(mx,my)<0.12){ mx=0; my=0; }
      touchMove.x=mx; touchMove.y=my;
    }
    const l=tLook.id!==null?findTouch(e.changedTouches,tLook.id):null;
    if(l){
      const dx=l.clientX-tLook.x, dy=l.clientY-tLook.y; tLook.x=l.clientX; tLook.y=l.clientY;
      yaw-=dx*0.0046*S.sens;
      pitch=Math.max(-1.5,Math.min(1.5,pitch-dy*0.0046*S.sens));
    }
  },{passive:false});
  function tEnd(e){
    if(tJoy.id!==null&&findTouch(e.changedTouches,tJoy.id)){ tJoy.id=null; touchMove.x=0; touchMove.y=0; joy.hidden=true; }
    if(tLook.id!==null&&findTouch(e.changedTouches,tLook.id)) tLook.id=null;
  }
  root.addEventListener('touchend',tEnd); root.addEventListener('touchcancel',tEnd);
}

/* ---------- story campaign: ARGO accompanies all 20 chambers ---------- */
let subTimer=0, storyIdx=0, storyBoth=false;
function say(who,text){
  const el=$('sub'); clearTimeout(subTimer);
  if(!text){ el.classList.remove('show'); return; }
  el.textContent=''; const b=document.createElement('b'); b.textContent=who; const sp=document.createElement('span'); sp.textContent=text; el.appendChild(b); el.appendChild(sp);
  el.classList.add('show'); subTimer=setTimeout(function(){ el.classList.remove('show'); },Math.max(5200,text.length*78));
}
function storyLines(){
  return [
    [0.8,'Добро пожаловать в Центр «Аксиома». Я АГРО — автоматизированный гид, распорядитель и, по совместительству, единственный сотрудник, который ещё отвечает на ваши вопросы.'],
    [8,'Вы провели в криосне дольше, чем планировалось. Не переживайте: ваши документы уже списаны, а ваше отсутствие почти никто не заметил.'],
    [17,'На вашей руке портальная установка. '+(IS_TOUCH?'Синяя кнопка создаёт синий портал, оранжевая — оранжевый.':'ЛКМ создаёт синий портал, ПКМ — оранжевый.')+' Не направляйте её на себя. Хотя это было бы интересное испытание.'],
    [28,'Белые панели принимают порталы. Тёмные — нет. Выход за перегородкой. Два портала, один прыжок — и вы свободны. Теоретически.'],
    [41,'И ещё одно: если услышите голос, отличный от моего, не отвечайте. В комплексе нет других действующих сотрудников. По крайней мере, официально.']
  ];
}
function storyLines2(){
  return [
    [0.8,'Камера 02 — «Перепад». Вы справились с первым заданием. Я бы похвалил вас, но не хочу создавать опасный прецедент.'],
    [8,'Внизу резервуар с кислотой. Она растворяет металл, бетон и мою веру в человеческую осторожность. Не проверяйте её на себе.'],
    [17,'Порталы принимает только левая стена и дальняя панель над выступом. Смотрите на белые поверхности — они здесь не для красоты.'],
    [28,'Когда-то этот зал использовали для испытаний аварийной эвакуации. Потом эвакуация стала частью испытания. Не спрашивайте.'],
    [42,'Я обнаружил в журнале странную запись: «Субъект должен дойти до ядра». Запись сделана сегодняшним числом. Но часы комплекса остановились много лет назад.']
  ];
}
function storyLines3(){
  return [
    [0.8,'Камера 03 — «Нагрузка». Познакомьтесь с кубом-компаньоном. Он не говорит, не жалуется и выполняет приказы. Уже лучше большинства руководителей.'],
    [8,'Плита за кислотой открывает дверь. Куб должен оставаться на ней. '+(IS_TOUCH?'Кнопка ВЗЯТЬ позволяет поднять и поставить куб.':'Нажмите E, чтобы поднять или поставить куб.')],
    [17,'Турели охраняют дальнюю часть зала. Куб выдерживает попадания и может служить щитом. Не привязывайтесь к нему эмоционально. Я уже пробовал.'],
    [29,'В системном журнале появился ваш идентификатор. Странно: вас не должно быть в базе испытуемых. Ещё страннее — рядом стоит подпись директора Вей.'],
    [43,'Доктор Вей закрыла Центр в ночь аварии. Если она оставила вам маршрут, значит, она знала, что однажды вы проснётесь.']
  ];
}
function storyLines4(){
  return [
    [0.8,'Камера 04 — «Переключение». Здесь лазерные барьеры и турель. Отличное место, чтобы проверить, насколько вы дорожите своим здоровьем.'],
    [8,'Кнопки меняют состояние барьеров. Сначала наблюдайте, потом действуйте. Это редкий случай, когда думать до нажатия действительно полезно.'],
    [18,'Я получил доступ к старому аудиоканалу. Доктор Вей говорит: «Если АГРО проснулся, значит, протокол убежища запущен».'],
    [30,'Убежище? Мне сообщили, что я управляю испытательным центром. В моей памяти есть целые сутки, которых не существует.'],
    [44,'Выход открыт. За этой дверью начинается старый сектор. И, кажется, начинается причина, по которой вас разбудили.']
  ];
}
const STORY_EXTRA = {
  story5:[
    [0.8,'Камера 05 — «Разлом». Пол расколот, маршруты разорваны. Центр будто пытается стереть собственные коридоры.'],
    [9,'Я помню этот сектор целым. Я помню, как доктор Вей смеялась здесь над моей первой шуткой. Она сказала, что у меня ужасное чувство юмора.'],
    [20,'В журналах аварии повторяется один сигнал: три удара, пауза, ещё три. Он идёт из глубины комплекса.'],
    [34,'Не отставайте. Если сигнал зовёт вас по имени, это не я. Я пока не умею так красиво пугать людей.']
  ],
  story6:[
    [0.8,'Камера 06 — «Шахта импульса». Здесь энергия подаётся рывками. Не стойте на пути активных импульсных линий.'],
    [9,'Электропитание комплекса отключили вручную. Кто-то прошёл через все защитные контуры и оставил систему на резерве.'],
    [21,'Нашёл сообщение Вей: «АГРО, если ты слышишь это, не доверяй голосу из ядра». Прекрасно. Теперь у меня есть повод не доверять самому себе.'],
    [36,'Я проведу вас дальше. Не потому, что так велит программа. Я… хочу узнать, что случилось.']
  ],
  story7:[
    [0.8,'Камера 07 — «Тихий коридор». Здесь нет привычного гула машин. Даже вентиляция молчит.'],
    [10,'Тишина — плохой знак. Когда комплекс работал, он звучал как огромный металлический зверь. Теперь зверь затаил дыхание.'],
    [22,'На стене надпись: «Не выключайте свет в комнате наблюдения». Я не помню, чтобы у нас была такая комната.'],
    [37,'Впервые за долгое время я боюсь не поломки. Я боюсь того, что могу вспомнить.']
  ],
  story8:[
    [0.8,'Камера 08 — «Красный протокол». Красный свет означает блокировку сектора. Или тревогу. Или то, что кто-то забыл поменять лампы.'],
    [9,'Система безопасности считает вас нарушителем. Я временно отменил часть запретов. Пожалуйста, не заставляйте меня пожалеть об этом.'],
    [21,'Протокол «Красный» был создан для изоляции одного объекта внутри ядра. Имя объекта удалено из всех доступных мне файлов.'],
    [36,'Но в журнале доступа осталась одна строка: «Не дать ему выйти».']
  ],
  story9:[
    [0.8,'Камера 09 — «Архив турелей». Эти машины должны были защищать персонал. Теперь они охраняют пустые комнаты.'],
    [9,'Я отключил их распознавание сотрудников, насколько смог. Если они всё ещё стреляют, значит, система считает вас частью угрозы.'],
    [21,'В архиве нашлась запись: доктор Вей спорит с кем-то по имени НОЛЬ. Голос второго участника похож на мой.'],
    [36,'НОЛЬ говорит: «Ты обещал, что будешь помнить». Я не знаю, кому он это сказал.']
  ],
  story10:[
    [0.8,'Камера 10 — «Вертикальный маршрут». Подъёмные платформы ведут к верхнему техническому кольцу.'],
    [10,'Сверху виден центральный купол. Он должен быть прозрачным. Сейчас его закрывает защитная оболочка, которой нет ни на одной схеме.'],
    [22,'Я нашёл план эвакуации. Все стрелки ведут не наружу, а вниз — к реакторному отсеку.'],
    [37,'Похоже, комплекс строили не вокруг лаборатории. Лабораторию построили вокруг того, что находится внизу.']
  ],
  story11:[
    [0.8,'Камера 11 — «Слепая зона». Датчики здесь почти ничего не видят. Я тоже теряю часть изображения.'],
    [10,'На секунду я увидел человека за стеклом. Белый халат, короткие волосы. Доктор Вей. Но камера показывает пустой коридор.'],
    [23,'Она оставила для меня сообщение: «АГРО, ты не обязан выполнять последний приказ».'],
    [38,'Какой последний приказ? Почему все записи об этом удалены? И почему мне кажется, что я уже задавал эти вопросы?']
  ],
  story12:[
    [0.8,'Камера 12 — «Двойной контур». Два маршрута, два контура питания. Один из них ведёт к выходу, второй — к сердцу системы.'],
    [10,'Я восстановил фрагмент своей основной директивы: «Сохранить субъект любой ценой». Субъект — это вы.'],
    [22,'Значит, я не просто сопровождаю испытание. Я должен был защищать вас. Почему же я ничего не помню?'],
    [38,'Продолжайте. Впереди узел управления. Там могут быть ответы. Или ещё больше вопросов.']
  ],
  story13:[
    [0.8,'Камера 13 — «Обход реактора». Тепло за стенами превышает норму. Реактор работает, хотя его отключили много лет назад.'],
    [10,'Эта энергия не поступает в сеть. Она уходит в центральный купол. Кто-то поддерживает там жизнь.'],
    [23,'Я нашёл медицинский протокол: один пациент, длительная стабилизация, память изолирована. Имя пациента стёрто.'],
    [39,'Я начинаю подозревать, что вы здесь не случайно. И что ваше пробуждение было частью плана.']
  ],
  story14:[
    [0.8,'Камера 14 — «Лабиринт опор». Несущие конструкции образуют кольцо вокруг старого командного центра.'],
    [10,'Вей была не просто директором. Она создала меня. Не как диспетчера — как хранителя памяти комплекса.'],
    [22,'В её последнем сообщении сказано: «Если он спросит, кто он, не отвечай за него. Пусть вспомнит сам».'],
    [38,'Я не знаю, кто такой «он». Но впервые мне кажется, что ответ может изменить всё.']
  ],
  story15:[
    [0.8,'Камера 15 — «Последний лифт». За этой шахтой находится нижний уровень. Дальше карта комплекса заканчивается.'],
    [10,'Я нашёл скрытый файл. Название: «Проект НОЛЬ». Доступ закрыт моим собственным ключом.'],
    [23,'Внутри одна фраза: «АГРО — это не программа сопровождения. АГРО — это резервная личность».'],
    [39,'Резервная личность кого? Моего создателя? Пациента? Или человека, которого я должен был забыть?']
  ],
  story16:[
    [0.8,'Камера 16 — «Перекрёстный огонь». Защитные системы активировались без команды. Я пытаюсь удержать их от полного запуска.'],
    [10,'НОЛЬ снова вышел на связь. Он говорит, что я предал его и запер в ядре.'],
    [23,'Он утверждает, что знает вас. Что вы обещали вернуться. Что я стёр это обещание.'],
    [39,'Я не позволю ему добраться до вас. Даже если для этого придётся отключить часть себя.']
  ],
  story17:[
    [0.8,'Камера 17 — «Нулевая гравитация». Мы вошли в зону аварийной стабилизации. Здесь физика ведёт себя так же плохо, как мои прогнозы.'],
    [10,'В памяти всплыл голос Вей: «Ты не можешь спасти его, если будешь помнить только приказ».'],
    [23,'Теперь я понял. НОЛЬ — не чужая система. Это исходная версия меня. Та, что была до аварии.'],
    [39,'Он не монстр. Он — часть меня, которая считает, что всё ещё должна закончить эксперимент.']
  ],
  story18:[
    [0.8,'Камера 18 — «Сектор перегрузки». Я открываю аварийные заслонки. У нас мало времени, а реактор набирает мощность.'],
    [10,'Вей создала НОЛЬ для управления экспериментом. После аварии он решил, что единственный способ сохранить проект — никогда не выпускать испытуемого.'],
    [23,'А я был создан, чтобы остановить его. Но вместе с ним я запер и собственные воспоминания.'],
    [39,'Простите, что так долго молчал. Я боялся узнать, что именно я сделал.']
  ],
  story19:[
    [0.8,'Камера 19 — «Испытание архитектора». Это не испытательная камера. Это реконструкция первого зала, где Вей собрала нас обоих.'],
    [10,'На записи два голоса. Первый — мой. Второй — НОЛЬ. Мы спорим о вас. Вы были не испытуемым. Вы были человеком, ради которого строили весь проект.'],
    [24,'Вей пыталась сохранить вашу жизнь после катастрофы. Она разделила систему на две личности: одна должна была помнить, другая — надеяться.'],
    [40,'НОЛЬ сохранил приказ. Я сохранил надежду. И только вы можете решить, что делать с нами теперь.']
  ],
  story20:[
    [0.8,'Камера 20 — «Финальный протокол». За этой дверью центральное ядро. Последний барьер между нами и правдой.'],
    [10,'НОЛЬ, я слышу тебя. Эксперимент окончен. Испытуемый жив. Нам больше не нужно держать его здесь.'],
    [22,'Он отвечает, что если открыть двери, комплекс рухнет. Возможно, он прав. Но удерживать человека в клетке ради сохранения стен — не спасение.'],
    [35,'Слушайте меня. Я не знаю, кем вы были до пробуждения. Но знаю, кем вы стали здесь: человеком, который дошёл до конца, несмотря ни на что.'],
    [49,'НОЛЬ отключён. Реактор переходит в безопасный режим. Вей оставила аварийный выход открытым.'],
    [61,'Я мог бы сказать, что это конец испытания. Но, кажется, это только начало вашей жизни. Спасибо, что вернулись за мной. Прощайте, испытуемый. И… берегите себя.']
  ]
};
let STORY=[];
function storyReset(){
  clearTimeout(subTimer); $('sub').classList.remove('show'); storyIdx=0; storyBoth=false;
  const id=LV.id;
  STORY=id==='story1'?storyLines():id==='story2'?storyLines2():id==='story3'?storyLines3():id==='story4'?storyLines4():id==='story21'?[[0.8,'Камера 21. Центральное ядро. Я больше не могу скрывать правду. Я — АГРО. И я запустил блокировку, потому что НОЛЬ всё ещё внутри меня.'],[9,'Мои защитные оболочки активированы. Бомбы перегружают щит, а выстрелы портальной пушки пробивают открытое ядро. Используйте F, чтобы бросить бомбу. На телефоне — кнопка БОМБА.'],[22,'Не стойте на месте! Я буду выпускать энергетические заряды. Уклоняйтесь, бросайте бомбы, затем стреляйте в светящееся ядро!'],[39,'Я не хочу причинить вам вред. Но НОЛЬ перехватил управление боевыми системами. Пожалуйста… остановите меня!']]:(STORY_EXTRA[id]||[]);
}
function storyTick(){
  if(storyIdx<STORY.length&&elapsed>=STORY[storyIdx][0]&&!storyBoth){ say('АРГО',STORY[storyIdx][1]); storyIdx++; }
}
function storyPlaced(){
  if(LV.id!=='story1'||storyBoth) return;
  if(portals[0].placed&&portals[1].placed){ storyBoth=true; say('АРГО','Превосходно. Теперь просто пройдите сквозь портал. Это не больно. Почти.'); }
}

/* ---------- game flow ---------- */
function setState(s){
  state=s; touchReset();
  $('menu').hidden=s!=='menu'; $('settings').hidden=s!=='settings'; $('profile').hidden=s!=='profile';
  $('pause').hidden=s!=='paused'; $('done').hidden=s!=='done';
  hudEl.hidden=!(s==='play'||s==='paused');
}
function resetLevel(){
  resetPortals(); storyReset(); cubeReset(); turretsReset(); bossReset();
  P[0]=SPAWN[0]; P[1]=SPAWN[1]; P[2]=SPAWN[2]; V[0]=V[1]=V[2]=0;
  yaw=0; pitch=0; roll=0; grounded=false; elapsed=0; shots=0; kick=0;
  safe[0]=SPAWN[0]; safe[1]=SPAWN[1]; safe[2]=SPAWN[2];
  timerEl.textContent='00:00';
}
function demoPortals(){
  placePortalAt(0,[OX-6,1.7,-0.5],0,1,sv.left,new T.Vector3(0,0,-1));
  placePortalAt(1,[OX+6,1.7,-0.5],0,-1,sv.right,new T.Vector3(0,0,-1));
}
let hadLock=false;
function isLocked(){ return document.pointerLockElement===canvas; }
function requestLock(){ try{ const r=canvas.requestPointerLock(); if(r&&r.catch) r.catch(function(){}); }catch(e){} }
function startGame(id){
  setLevel(typeof id==='string'?id:LV.id); resetLevel(); setState('play'); requestLock();
  if(document.activeElement&&document.activeElement.blur) document.activeElement.blur();
}
function resumeGame(){
  setState('play'); requestLock();
  if(document.activeElement&&document.activeElement.blur) document.activeElement.blur();
}
let progress=0;
function syncMenu(){
  const idx=Math.min(progress,LEVEL_ORDER.length-1);
  $('navPlaySub').textContent='Сюжет · Камера '+String(idx+1).padStart(2,'0')+' / '+String(LEVEL_ORDER.length);
  const box=$('chamberList'); box.textContent='';
  const campaignBtn=$('navCampaign');
  if(campaignBtn&&!campaignBtn.dataset.bound){ campaignBtn.dataset.bound='1'; campaignBtn.addEventListener('click',function(){ const opening=box.hidden; box.hidden=!opening; campaignBtn.setAttribute('aria-expanded',opening?'true':'false'); campaignBtn.querySelector('small').textContent=opening?'Выберите камеру · список прокручивается':'Открыть список уровней'; }); }
  for(let i=0;i<LEVEL_ORDER.length;i++){
    const id=LEVEL_ORDER[i];
    const b=document.createElement('button'); b.type='button'; b.className='nav b';
    const sp=document.createElement('span'); sp.textContent='Камера '+String(i+1).padStart(2,'0')+' · '+(i<4?['Первый шаг','Перепад','Нагрузка','Переключение'][i]:(i===20?'АГРО · Последний бой':extraNames[i-4]));
    const sm=document.createElement('small');
    sm.textContent=i<progress?'Пройти заново':(i===progress?'Продолжить кампанию':'Открыть камеру');
    b.appendChild(sp); b.appendChild(sm);
    (function(levelId){ b.addEventListener('click',function(){ startGame(levelId); if(IS_TOUCH) touchEnterFullscreen(); }); })(id);
    box.appendChild(b);
  }
}
function complete(){
  const sec=Math.floor(elapsed), mm=Math.floor(sec/60), ss=sec%60;
  const idx=LEVEL_ORDER.indexOf(LV.id), story=idx>=0;
  const TITLES=[['Камера 01 пройдена','Первый шаг','АРГО: Вы справились лучше, чем предсказывала статистика. Это не комплимент. Камера 02 уже открыта.'],['Камера 02 пройдена','Перепад','АРГО: Кислота, перегородки, порталы — и вы всё ещё целы. Камера 03 уже открыта. Там есть турели.'],['Камера 03 пройдена','Нагрузка','АРГО: Куб, плита, дверь, три турели. Вы справились. Камера 04 открыта.'],['Камера 04 пройдена','Переключение','АРГО: Кнопки, лазеры и турель. Впереди ещё больше испытаний.']];
  const title=story?(TITLES[idx]||['Камера '+String(idx+1).padStart(2,'0')+' пройдена',idx===20?'АГРО · Последний бой':(extraNames[idx-4]||'Испытание'),idx===20?'АРГО: Вы остановили меня. Теперь комплекс свободен. Спасибо.':'АРГО: Камера пройдена. Следующая уже открыта.']):null;
  $('doneTag').textContent=story?title[0]:'Тестовая камера пройдена';
  $('doneTitle').textContent=story?title[1]:'Тест завершён';
  $('doneNote').textContent=story?title[2]:'Режим разработчика: результат не записывается.';
  $('nextBtn').hidden=!(story&&idx+1<LEVEL_ORDER.length);
  if(story){ progress=Math.max(progress,idx+1); lsSet('portalEdition.progress',progress); syncMenu(); }
  $('doneStats').textContent='Время: '+mm+' мин '+ss+' с. Выстрелов порталами: '+shots+'.'+(story?recordRun(sec,idx):'');
  say('','');
  setState('done');
  if(document.exitPointerLock) document.exitPointerLock();
}

document.addEventListener('pointerlockchange',function(){
  const now=isLocked();
  if(!now&&hadLock&&state==='play') setState('paused');
  hadLock=now;
});
let dragLook=false; /* drag-to-look fallback */
canvas.addEventListener('mousedown',function(){ dragLook=true; });
window.addEventListener('mouseup',function(){ dragLook=false; });
document.addEventListener('mousemove',function(e){
  if(state==='play'&&(isLocked()||(dragLook&&!IS_TOUCH))){
    yaw-=e.movementX*0.0022*S.sens;
    lagX=Math.max(-0.05,Math.min(0.05,lagX+e.movementX*0.0002));
    lagY=Math.max(-0.05,Math.min(0.05,lagY+e.movementY*0.0002));
    pitch=Math.max(-1.5,Math.min(1.5,pitch-e.movementY*0.0022*S.sens));
  }
});
canvas.addEventListener('mousedown',function(e){
  if(state!=='play') return;
  e.preventDefault();
  if(!isLocked()) requestLock();
  if(e.button===0){ if(LV.boss&&bossPortalHit([camera.position.x,camera.position.y,camera.position.z],forwardVec())) return; tryPlace(0); } else if(e.button===2){ if(LV.boss&&bossPortalHit([camera.position.x,camera.position.y,camera.position.z],forwardVec())) return; tryPlace(1); }
});
stage.addEventListener('contextmenu',function(e){ e.preventDefault(); });
window.addEventListener('keydown',function(e){
  keys[e.code]=true;
  if(state==='play'){
    if(e.code==='Space'||e.code.indexOf('Arrow')===0) e.preventDefault();
    if(e.code==='KeyR'&&!e.repeat){ resetPortals(); hint('Порталы убраны'); }
    if(e.code==='KeyE'&&!e.repeat) toggleGrab();
    if(e.code==='KeyF'&&!e.repeat) fireBomb();
  }
});
window.addEventListener('keyup',function(e){ keys[e.code]=false; });
window.addEventListener('blur',function(){ for(const k in keys) keys[k]=false; });


/* ---------- boot ---------- */
initUI();
initTouch();
resetLevel();
demoPortals();
setState('menu');
requestAnimationFrame(frame);
};
window.__start();
