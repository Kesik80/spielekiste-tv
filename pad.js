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

/* Touch-Steuerung für Tests im Handy-Browser (nicht auf dem TV) */
(function(){
 if(window.__touchpad)return;window.__touchpad=1;
 var q=location.search,isTV=!!window.tizen||/Tizen|SMART-TV|SmartTV/i.test(navigator.userAgent);
 var want=/[?&]touch=1/.test(q)?true:/[?&]touch=0/.test(q)?false:(!isTV&&('ontouchstart' in window||navigator.maxTouchPoints>0));
 if(!want)return;
 function emit(type,code,rep){
  var ev;try{ev=new KeyboardEvent(type,{bubbles:true,cancelable:true,repeat:!!rep})}catch(e){ev=document.createEvent('Event');ev.initEvent(type,true,true)}
  ['keyCode','which'].forEach(function(k){try{Object.defineProperty(ev,k,{get:function(){return code}})}catch(e){}});
  document.dispatchEvent(ev)}
 function init(){
  var css=document.createElement('style');
  css.textContent='.tp{position:fixed;z-index:99999;width:62px;height:62px;border-radius:50%;background:rgba(255,255,255,.18);border:2px solid rgba(255,255,255,.45);color:#fff;font:bold 22px sans-serif;display:flex;align-items:center;justify-content:center;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}.tp.on{background:rgba(255,224,102,.55)}.tp.s{width:48px;height:48px;font-size:14px;border-radius:12px}.tp.big{width:84px;height:84px;font-size:26px;background:rgba(80,200,120,.3)}#tpt{position:fixed;z-index:99999;right:6px;top:6px;width:34px;height:34px;border-radius:8px;background:rgba(0,0,0,.4);color:#fff;font:16px sans-serif;display:flex;align-items:center;justify-content:center;touch-action:none}';
  document.head.appendChild(css);
  var wrap=document.createElement('div');document.body.appendChild(wrap);
  var B=[['▲',38,'left:78px;bottom:140px',1,''],['▼',40,'left:78px;bottom:14px',1,''],['◀',37,'left:14px;bottom:77px',1,''],['▶',37+2,'left:142px;bottom:77px',1,''],
   ['OK',13,'right:20px;bottom:40px',0,'big'],['Zurück',10009,'right:116px;bottom:14px',0,'s'],['⏸',415,'right:116px;bottom:70px',0,'s'],['CH∧',427,'right:20px;bottom:140px',0,'s'],['CH∨',428,'right:76px;bottom:140px',0,'s'],['X',405,'right:172px;bottom:14px',0,'s'],['Y',406,'right:172px;bottom:70px',0,'s']];
  B.forEach(function(b){
   var el=document.createElement('div');el.className='tp '+b[4];el.textContent=b[0];el.style.cssText=b[2];wrap.appendChild(el);
   var timer=null,rep=null;
   function down(e){e.preventDefault();if(el.on)return;el.on=1;el.classList.add('on');emit('keydown',b[1],false);
    if(b[3]){timer=setTimeout(function(){rep=setInterval(function(){emit('keydown',b[1],true)},85)},320)}}
   function up(e){if(e)e.preventDefault();if(!el.on)return;el.on=0;el.classList.remove('on');clearTimeout(timer);clearInterval(rep);emit('keyup',b[1])}
   el.addEventListener('pointerdown',function(e){try{el.setPointerCapture(e.pointerId)}catch(x){}down(e)});
   el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('contextmenu',function(e){e.preventDefault()})});
  var t=document.createElement('div');t.id='tpt';t.textContent='🎮';t.addEventListener('click',function(){wrap.style.display=wrap.style.display==='none'?'block':'none'});document.body.appendChild(t)}
 if(document.body)init();else document.addEventListener('DOMContentLoaded',init)
})();
