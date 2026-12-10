/* Gamepad -> Tastatur-Brücke für alle Spiele (Samsung TV / Bluetooth-Gamepad) */
(function(){
 if(window.__pad)return;
 var P=window.__pad={native:{},map:null,on:false};
 var CODES={up:38,down:40,left:37,right:39,ok:13,back:10009,x:405,y:406,l1:33,r1:34,start:415,r2:404,l2:403};
 var REPEAT={up:1,down:1,left:1,right:1,ok:1};
 try{P.map=JSON.parse(localStorage.getItem('pad_map')||'null')}catch(e){}
 var st={},since={},nextRep={},badge=null,badgeT=0;
 function emit(type,code,rep){
  var ev;try{ev=new KeyboardEvent(type,{bubbles:true,cancelable:true,repeat:!!rep})}catch(e){ev=document.createEvent('Event');ev.initEvent(type,true,true)}
  ['keyCode','which'].forEach(function(k){try{Object.defineProperty(ev,k,{get:function(){return code}})}catch(e){}});
  document.dispatchEvent(ev)}
 function bt(b,i){return !!(b[i]&&(b[i].pressed||b[i].value>.5))}
 function read(gp){
  var a=gp.axes||[],b=gp.buttons||[],r={};
  if(P.map){for(var k in P.map){var m=P.map[k];r[k]=m.t==='b'?bt(b,m.i):(a[m.i]!==undefined&&(m.s>0?a[m.i]>.55:a[m.i]<-.55))}return r}
  var std=gp.mapping==='standard';
  r.up=(std&&bt(b,12))||a[1]<-.55||a[7]<-.55;r.down=(std&&bt(b,13))||a[1]>.55||a[7]>.55;
  r.left=(std&&bt(b,14))||a[0]<-.55||a[6]<-.55;r.right=(std&&bt(b,15))||a[0]>.55||a[6]>.55;
  r.ok=bt(b,0);r.back=bt(b,1);r.x=bt(b,2);r.y=bt(b,3);r.l1=bt(b,4);r.r1=bt(b,5);r.start=std?bt(b,9):(bt(b,9)||bt(b,13));
  return r}
 function showBadge(t){
  if(!document.body)return;
  if(!badge){badge=document.createElement('div');badge.style.cssText='position:fixed;right:12px;bottom:10px;padding:6px 14px;border-radius:14px;background:rgba(20,40,80,.85);color:#9fe3ff;font:bold 18px sans-serif;z-index:99999;pointer-events:none;transition:opacity .6s';document.body.appendChild(badge)}
  badge.textContent=t;badge.style.opacity=1;badgeT=Date.now()+3500}
 document.addEventListener('keydown',function(e){
  if(!e.isTrusted)return;var now=Date.now();
  for(var act in CODES)if(CODES[act]===e.keyCode&&st[act]&&now-since[act]<500)P.native[e.keyCode]=true},true);
 function poll(){
  requestAnimationFrame(poll);
  if(window.__padOff)return;
  var gps=navigator.getGamepads?navigator.getGamepads():[],gp=null;
  for(var i=0;i<gps.length;i++)if(gps[i]&&gps[i].connected){gp=gps[i];break}
  if(badge&&badgeT&&Date.now()>badgeT){badge.style.opacity=0;badgeT=0}
  if(!gp){P.on=false;return}
  if(!P.on){P.on=true;showBadge('🎮 Gamepad verbunden')}
  var cur=read(gp),now=Date.now();
  for(var act in CODES){
   var code=CODES[act],down=!!cur[act];
   if(down&&!st[act]){st[act]=1;since[act]=now;nextRep[act]=now+350;if(!P.native[code])emit('keydown',code,false)}
   else if(down&&st[act]){if(REPEAT[act]&&now>=nextRep[act]){nextRep[act]=now+85;if(!P.native[code])emit('keydown',code,true)}}
   else if(!down&&st[act]){st[act]=0;if(!P.native[code])emit('keyup',code)}}}
 window.addEventListener('gamepadconnected',function(){showBadge('🎮 Gamepad verbunden')});
 window.addEventListener('gamepaddisconnected',function(){P.on=false;showBadge('Gamepad getrennt')});
 requestAnimationFrame(poll);
})();
