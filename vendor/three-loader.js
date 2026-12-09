(function(){
var urls=['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js','https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js','https://unpkg.com/three@0.128.0/build/three.min.js'];
var failed=[],i=0;
function done(){ window.__loadErr=failed.join(', '); window.__boot(); }
function next(){
  if(window.THREE||i>=urls.length){ done(); return; }
  var u=urls[i++], s=document.createElement('script'), t=setTimeout(function(){ s.onload=s.onerror=null; failed.push(u.split('/')[2]+' (таймаут)'); next(); },12000);
  s.onload=function(){ clearTimeout(t); if(window.THREE) done(); else { failed.push(u.split('/')[2]+' (пусто)'); next(); } };
  s.onerror=function(){ clearTimeout(t); failed.push(u.split('/')[2]); next(); };
  s.src=u; document.head.appendChild(s);
}
window.__start=next;
})();
