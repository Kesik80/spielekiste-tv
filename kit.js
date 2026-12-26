/* Spielekiste · gemeinsamer Baukasten: Töne, Bilder, Welten, Helden, Menü, Kinder-Modus */
(function(){
var K=window.KIT={W:1280,H:720};
/* ---------- Töne ---------- */
var AC=null;
function ac(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended'){try{AC.resume()}catch(e){}}return AC}
K.tone=function(f,d,type,vol,delay,f2){var a=ac();if(!a)return;try{var o=a.createOscillator(),n=a.createGain(),s=a.currentTime+(delay||0);o.type=type||'sine';o.frequency.setValueAtTime(f,s);if(f2)o.frequency.exponentialRampToValueAtTime(f2,s+d);n.gain.setValueAtTime(0,s);n.gain.linearRampToValueAtTime(vol||.2,s+.01);n.gain.exponentialRampToValueAtTime(.001,s+d);o.connect(n);n.connect(a.destination);o.start(s);o.stop(s+d+.05)}catch(e){}};
var NB=null;
K.noise=function(d,vol,fr){var a=ac();if(!a)return;try{if(!NB){NB=a.createBuffer(1,a.sampleRate,a.sampleRate);var c=NB.getChannelData(0);for(var i=0;i<c.length;i++)c[i]=Math.random()*2-1}
 var s=a.createBufferSource(),f=a.createBiquadFilter(),n=a.createGain(),t=a.currentTime;s.buffer=NB;f.type='lowpass';f.frequency.setValueAtTime(fr||900,t);f.frequency.exponentialRampToValueAtTime(80,t+d);n.gain.setValueAtTime(vol||.3,t);n.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(f);f.connect(n);n.connect(a.destination);s.start(t);s.stop(t+d)}catch(e){}};
var SC=[0,2,4,7,9];
K.note=function(k){return 392*Math.pow(2,(SC[k%5]+12*Math.floor(k/5))/12)};
var lastS={};
K.sfx=function(n,k){var t=Date.now();if(lastS[n]&&t-lastS[n]<45)return;lastS[n]=t;var T=K.tone;
 if(n==='coin'){T(K.note((k||0)%10),.12,'triangle',.22);T(K.note((k||0)%10+2),.22,'triangle',.18,.07)}
 else if(n==='pop')T(500,.12,'sine',.25,0,1100);
 else if(n==='dot')T(k%2?620:520,.05,'triangle',.1);
 else if(n==='jump')T(300,.14,'sine',.16,0,620);
 else if(n==='boom'){K.noise(.5,.4,1100);T(120,.35,'sine',.3,0,45)}
 else if(n==='dig'){K.noise(.12,.16,700)}
 else if(n==='shot')T(700,.09,'square',.05,0,260);
 else if(n==='hit')T(260+(k||0)*50,.09,'triangle',.16,0,420+(k||0)*50);
 else if(n==='boing')T(170,.3,'sine',.28,0,440);
 else if(n==='ouch'){T(420,.35,'triangle',.2,0,140)}
 else if(n==='power'){[0,2,4,6].forEach(function(i){T(K.note(i),.14,'triangle',.2,i*.035)})}
 else if(n==='click')T(660,.07,'triangle',.14);
 else if(n==='place')T(240,.1,'triangle',.22,0,170);
 else if(n==='win'){[0,2,3,5,7].forEach(function(i,j){T(K.note(i),.3,'triangle',.22,j*.12);T(K.note(i)/2,.3,'sine',.12,j*.12)})}
 else if(n==='lose'){[392,330,262].forEach(function(f,j){T(f,.3,'triangle',.2,j*.2)})}};
/* ---------- Zeichnen ---------- */
K.canvas=function(w,h,fn){var c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);if(fn)fn(c.getContext('2d'),w,h);return c};
K.rr=function(g,x,y,w,h,r,c){r=Math.min(r,w/2,h/2);g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();if(c){g.fillStyle=c;g.fill()}};
K.dot=function(g,x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,Math.max(0,r),0,6.29);g.fill()};
K.ell=function(g,x,y,a,b,c,rot){g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,rot||0,0,6.29);g.fill()};
K.lin=function(g,x0,y0,x1,y1,cs){var l=g.createLinearGradient(x0,y0,x1,y1);cs.forEach(function(c,i){l.addColorStop(i/(cs.length-1),c)});return l};
K.text=function(g,s,x,y,z,c,a,out){g.font='900 '+z+'px "Arial Rounded MT Bold",Nunito,Verdana,sans-serif';g.textAlign=a||'center';if(out){g.lineJoin='round';g.lineWidth=z*.2;g.strokeStyle=out===1?'#1b2a5a':out;g.strokeText(s,x,y)}g.fillStyle=c;g.fillText(s,x,y)};
/* Bilder (Twemoji), je Größe einmal vorgerendert */
var IM={},CA={};
K.pic=function(c){if(!IM[c]){IM[c]=new Image();IM[c].src='bilder/'+c+'.svg'}return IM[c]};
K.em=function(g,c,x,y,s,rot,flip){var im=K.pic(c);if(!im.complete||!im.naturalWidth)return;var z=Math.max(16,Math.ceil(s/16)*16),k=c+z;if(!CA[k])CA[k]=K.canvas(z,z,function(q){q.drawImage(im,0,0,z,z)});
 if(rot||flip){g.save();g.translate(x,y);if(rot)g.rotate(rot);if(flip)g.scale(-1,1);g.drawImage(CA[k],-s/2,-s/2,s,s);g.restore()}else g.drawImage(CA[k],x-s/2,y-s/2,s,s)};
/* ---------- Helden ---------- */
K.HEROES=[{p:'1f430',c:'#5aa9ff',d:'#2f6fc4'},{p:'1f431',c:'#ff7eb6',d:'#c94a84'},{p:'1f98a',c:'#58c96b',d:'#2f8a42'},{p:'1f43b',c:'#ff9f43',d:'#c96f1c'},{p:'1f43c',c:'#a77bff',d:'#6f47c4'},{p:'1f438',c:'#ffd23f',d:'#c79a12'}];
K.ANIMALS=['1f425','1f436','1f437','1f42e','1f427','1f42d','1f435','1f981','1f42f','1f438','1f422','1f984','1f41e','1f40c','1f419'];
K.FRUIT=['1f34e','1f353','1f34c','1f349','1f352','1f347','1f955'];
K.heroI=0;try{K.heroI=(+localStorage.getItem('sk_held')||0)%6}catch(e){}
/* x,y = Mitte der Füße, h = Körperhöhe */
K.hero=function(g,x,y,h,o){o=o||{};var H=K.HEROES[o.i===undefined?K.heroI:o.i],s=h/100,w=o.walk||0,sw=Math.sin(w)*10,f=o.face<0?-1:1,bob=o.walk?Math.abs(Math.cos(w))*3:0;
 g.save();g.translate(x,y);g.scale(s*f,s);if(!o.noShadow){g.globalAlpha*=.22;K.ell(g,0,0,30,7,'#000');g.globalAlpha/=.22}g.translate(0,-bob);if(o.tilt)g.rotate(o.tilt);
 g.lineCap='round';
 g.strokeStyle=H.d;g.lineWidth=13;g.beginPath();g.moveTo(-9,-24);g.lineTo(-10+sw,-6);g.moveTo(9,-24);g.lineTo(10-sw,-6);g.stroke();
 K.ell(g,-7+sw,-4,10,6,'#5a3b26');K.ell(g,13-sw,-4,10,6,'#5a3b26');
 g.strokeStyle=H.c;g.lineWidth=11;g.beginPath();
 if(o.up){g.moveTo(-17,-40);g.lineTo(-30,-64+sw);g.moveTo(17,-40);g.lineTo(30,-64-sw)}else{g.moveTo(-17,-40);g.lineTo(-25-sw*.5,-24);g.moveTo(17,-40);g.lineTo(25+sw*.5,-24)}g.stroke();
 K.rr(g,-20,-48,40,32,15,H.c);K.rr(g,-20,-28,40,8,4,H.d);K.dot(g,0,-24,4,'#fff3b0');
 K.em(g,H.p,0,-72,62);
 if(o.dizzy)for(var i=0;i<3;i++){var a=Date.now()/200+i*2.1;K.em(g,'2b50',Math.cos(a)*34,-106+Math.sin(a)*9,18)}
 g.restore()};
/* ---------- Welten ---------- */
K.WORLDS=['wiese','strand','winter','dschungel','suess','nacht','wasser'];
var WD={
 wiese:{sky:['#4fb4ff','#a8e4ff','#eafaff'],h:['#9adf8f','#6fcb6a','#4fb453'],gr:'#56bd58',gd:'#3f9c45',deco:['1f33b','1f337','1f333','1f344'],tree:'1f333'},
 strand:{sky:['#3fb8f0','#9fe6ff','#fff4d0'],h:['#5cc8e8','#38a9d6','#f7dc9a'],gr:'#f5d78c',gd:'#e0b85e',deco:['1f41a','1f980','1f334','1f334'],tree:'1f334'},
 winter:{sky:['#7fb8ec','#c4e2fa','#f6fbff'],h:['#d4e8f8','#e6f3fd','#f8fcff'],gr:'#ffffff',gd:'#cfe3f5',deco:['26c4','1f384','1f332','1f332'],tree:'1f332'},
 dschungel:{sky:['#37a88c','#8fdcae','#e6f7c0'],h:['#5cb870','#3f9a58','#2f8048'],gr:'#48a850',gd:'#2f8038',deco:['1f334','1f344','1f333','1f98b'],tree:'1f334'},
 suess:{sky:['#ff9fd0','#ffd0e6','#fff2f8'],h:['#ffb8dc','#e4b4f5','#c79bf0'],gr:'#ffc4e2',gd:'#f08fc0',deco:['1f36d','1f369','1f9c1','1f36a'],tree:'1f36d'},
 nacht:{sky:['#1c2260','#4a4aa0','#9a78c8'],h:['#4c4a96','#3a3a80','#2c3068'],gr:'#3e7a68',gd:'#2c5c50',deco:['1f344','1f332','1f333','1f33b'],tree:'1f332',night:1},
 wasser:{sky:['#1a86c8','#2fa8dc','#7fdcf0'],h:['#2b94c4','#2280b0','#1c6e9c'],gr:'#f0d490',gd:'#d4b060',deco:['1f41a','1f980','1f420','1f41a'],tree:'1f41a',sea:1}};
K.world=function(n){return WD[n]};
function cloud(g,x,y,s){var q=[[-46,4,26],[-18,-14,34],[18,-10,30],[46,6,24],[0,10,30]];g.save();g.globalAlpha=.95;q.forEach(function(c){K.dot(g,x+c[0]*s,y+c[1]*s+5*s,c[2]*s,'#dcebf7')});q.forEach(function(c){K.dot(g,x+c[0]*s,y+c[1]*s,c[2]*s,'#fff')});g.restore()}
var SCN={};
/* Hintergrundbild 1280x720; gy = Bodenlinie */
K.scene=function(n,gy){gy=gy||640;var key=n+gy,w=WD[n],ok=w.deco.concat(['1f319']).every(function(c){var p=K.pic(c);return p.complete});if(SCN[key]&&SCN[key].ok)return SCN[key];
 var c=K.canvas(1280,720,function(g){var i,x,seed=7;function r(){seed=(seed*16807)%2147483647;return seed/2147483647}
  g.fillStyle=K.lin(g,0,0,0,gy,w.sky);g.fillRect(0,0,1280,720);
  if(w.night){for(i=0;i<70;i++)K.dot(g,r()*1280,r()*gy*.6,r()*2+.6,'rgba(255,255,230,.85)');K.dot(g,1130,110,70,'rgba(255,240,180,.15)');K.em(g,'1f319',1130,110,96)}
  else if(w.sea){for(i=0;i<6;i++){g.fillStyle='rgba(255,255,255,.07)';x=80+i*220;g.beginPath();g.moveTo(x,0);g.lineTo(x+90,0);g.lineTo(x-60,720);g.lineTo(x-260,720);g.fill()}for(i=0;i<30;i++){g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=2;g.beginPath();g.arc(r()*1280,r()*gy,3+r()*10,0,6.29);g.stroke()}}
  else{K.dot(g,1150,96,110,'rgba(255,240,150,.2)');K.dot(g,1150,96,78,'rgba(255,240,150,.35)');K.dot(g,1150,96,52,'#ffe24d');[[170,110,.9],[520,70,.7],[840,150,1]].forEach(function(q){cloud(g,q[0],q[1],q[2])})}
  w.h.forEach(function(col,k){var b=gy-150+k*50,a=60-k*14,ph=k*2.1+1;g.fillStyle=col;g.beginPath();g.moveTo(0,720);for(x=0;x<=1280;x+=16)g.lineTo(x,b-Math.sin(x/(210-k*30)+ph)*a-Math.sin(x/97+ph)*a*.25);g.lineTo(1280,720);g.fill();
   if(k<2)for(i=0;i<5;i++){x=40+r()*1200;K.em(g,w.tree,x,b-Math.sin(x/(210-k*30)+ph)*a-Math.sin(x/97+ph)*a*.25-(16+k*10),44+k*20)}});
  g.fillStyle=K.lin(g,0,gy,0,720,[w.gr,w.gd]);g.fillRect(0,gy,1280,720-gy);g.fillStyle='rgba(255,255,255,.35)';g.fillRect(0,gy,1280,6);
  for(i=0;i<8;i++)K.em(g,w.deco[i%w.deco.length],40+i*172+r()*60,gy+12+r()*20,30+r()*16)});
 c.ok=ok;SCN[key]=c;return c};
/* ---------- Effekte ---------- */
var P=[],CC=['#ff5d6c','#ffb02e','#ffe14d','#5bd66b','#4cc3ff','#b07bff','#ff86c8'];
K.confetti=function(x,y,n){for(var i=0;i<(n||60);i++)P.push({x:x,y:y,vx:(Math.random()-.5)*760,vy:-Math.random()*620-120,l:1.6+Math.random(),c:CC[i%7],s:7+Math.random()*8,r:Math.random()*6,g:850})};
K.puff=function(x,y,c,n,v){for(var i=0;i<(n||10);i++){var a=Math.random()*6.28,q=(.3+Math.random()*.7)*(v||180);P.push({x:x,y:y,vx:Math.cos(a)*q,vy:Math.sin(a)*q-40,l:.55,c:c,s:6+Math.random()*7,round:1,g:300})}};
K.stars=function(x,y,n){for(var i=0;i<(n||6);i++){var a=i/(n||6)*6.28+Math.random()*.4;P.push({x:x,y:y,vx:Math.cos(a)*200,vy:Math.sin(a)*200-60,l:.7,s:26,e:'2b50',r:0,g:200})}};
K.fly=function(s,x,y,c,z){P.push({x:x,y:y,vx:0,vy:-70,l:1.1,t:s,c:c||'#fff',s:z||40,g:0})};
K.clear=function(){P=[]};
K.upd=function(d){for(var i=P.length-1;i>=0;i--){var p=P[i];p.l-=d;if(p.l<=0){P.splice(i,1);continue}p.x+=p.vx*d;p.y+=p.vy*d;p.vy+=p.g*d;if(p.r!==undefined)p.r+=d*5}if(P.length>260)P.splice(0,P.length-260)};
K.fx=function(g){P.forEach(function(p){g.globalAlpha=Math.min(1,p.l*2);if(p.t)K.text(g,p.t,p.x,p.y,p.s,p.c,'center',1);else if(p.e)K.em(g,p.e,p.x,p.y,p.s,p.r);else if(p.round)K.dot(g,p.x,p.y,p.s*Math.min(1,p.l*2.2)*.6,p.c);else{g.save();g.translate(p.x,p.y);g.rotate(p.r);g.fillStyle=p.c;g.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);g.restore()}});g.globalAlpha=1};
/* ---------- Kinder-Modus und Menü ---------- */
K.kids=true;var MK='';
K.init=function(name){MK='sk_kids_'+name;try{K.kids=localStorage.getItem(MK)!=='0'}catch(e){}};
function ok(){return window.__pad&&window.__pad.on?'A':'OK'}K.ok=ok;
/* ← → Held, ↑ ↓ Modus */
K.menuKey=function(k,noHero){if(k===37||k===39){if(noHero)return false;K.heroI=(K.heroI+(k===39?1:5))%6;try{localStorage.setItem('sk_held',K.heroI)}catch(e){}K.sfx('jump');return true}
 if(k===38||k===40){K.kids=!K.kids;try{localStorage.setItem(MK,K.kids?'1':'0')}catch(e){}K.sfx('click');return true}return false};
K.modeBar=function(g,y){var t=Date.now()/1000;[['Kinder','ohne Verlieren',1,'#e8408c'],['Normal','für Große',0,'#3f5fe8']].forEach(function(m,i){var on=!!m[2]===K.kids,x=640+(i?165:-165),w=on?300:236,h=on?78:56;
 if(on){K.rr(g,x-w/2-7,y-h/2-7,w+14,h+14,46,'#ffe14d');K.rr(g,x-w/2,y-h/2,w,h,39,m[3]);K.dot(g,x+w/2-34,y,21,'#fff');g.strokeStyle='#2fa84f';g.lineWidth=8;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(x+w/2-44,y);g.lineTo(x+w/2-36,y+9);g.lineTo(x+w/2-23,y-9);g.stroke();
  if(m[2])K.em(g,'1f425',x-w/2+40,y+Math.sin(t*5)*3,50);else K.em(g,'1f3c6',x-w/2+40,y,44);K.text(g,m[0],x-2,y+2,34,'#fff');K.text(g,m[1],x-2,y+27,18,'#fff')}
 else{K.rr(g,x-w/2,y-h/2,w,h,28,'rgba(40,50,80,.62)');K.text(g,m[0],x,y+10,28,'rgba(255,255,255,.6)')}});K.text(g,'▲',292,y-4,26,'#fff','center',1);K.text(g,'▼',292,y+26,26,'#fff','center',1)};
K.menu=function(g,o){var t=Date.now()/1000,i;g.drawImage(K.scene(o.world||'wiese'),0,0);if(o.deco)o.deco(g,t);
 K.text(g,o.title,640,130,o.size||92,o.col||'#ffe14d','center',1);if(o.sub)K.text(g,K.kids?o.sub:(o.subN||o.sub),640,190,32,'#fff','center',1);
 if(!o.noHero){for(i=0;i<6;i++){var x=290+i*140,on=i===K.heroI;if(on){K.rr(g,x-66,232,132,176,30,'rgba(255,255,255,.92)');g.strokeStyle='#ff7043';g.lineWidth=7;K.rr(g,x-66,232,132,176,30);g.stroke()}
  K.hero(g,x,on?394-Math.abs(Math.sin(t*5))*14:388,on?138:104,{i:i,walk:on?t*8:0,up:on})}K.text(g,'◀',190,340,44,'#fff','center',1);K.text(g,'▶',1090,340,44,'#fff','center',1)}
 K.modeBar(g,456);var s=1+Math.sin(t*4)*.04;g.save();g.translate(640,550);g.scale(s,s);K.rr(g,-130,-48,260,100,50,'#c9481f');K.rr(g,-130,-54,260,100,50,'#ff7043');K.text(g,ok(),0,18,58,'#fff');g.restore();
 (K.kids?(o.kids||[]):(o.norm||[])).forEach(function(l,j){K.text(g,l,640,650+j*30,23,'#fff','center',1)});
 if(o.best)K.text(g,'Rekord: '+o.best,1250,700,24,'#ffe14d','right',1)};
K.panel=function(g,title,lines,col){g.fillStyle='rgba(20,30,80,.55)';g.fillRect(0,0,1280,720);K.rr(g,300,200,680,320,46,'#dfe9ff');K.rr(g,300,192,680,320,46,'#fff');K.text(g,title,640,300,72,col||'#ff7043');(lines||[]).forEach(function(l,i){K.text(g,l,640,378+i*52,32,'#3a4a78')})};
K.pause=function(g){K.panel(g,'PAUSE',[ok()+': weiter','Zurück: Menü'],'#5a7bff')};
K.over=function(g,a,b){K.panel(g,'Nochmal?',[a,ok()+': nochmal   •   Zurück: Menü'].concat(b||[]),'#ff5d6c')};
/* Zählstimme: nutzt die Aufnahmen aus dem Zahlenbauer */
K.voice=false;
K.loadVoice=function(ids){if(!window.Stimme)return;Stimme.init(function(o){K.voice=o;if(o){var a=[],i;for(i=1;i<=12;i++)a.push('z'+i);for(i=1;i<=5;i++)a.push('lob_'+i);Stimme.load(a.concat(ids||[]))}})};
K.say=function(id,done){if(K.voice)Stimme.say(id,done);else if(done)setTimeout(done,700)};
K.count=function(n){if(n>=1&&n<=20)K.say('z'+n)};
K.lob=function(done){K.say('lob_'+(1+Math.floor(Math.random()*5)),done)};
K.HEROES.forEach(function(h){K.pic(h.p)});['2b50','1f425','1f319','1f3c6'].forEach(K.pic);
for(var w in WD)WD[w].deco.forEach(K.pic);
})();
