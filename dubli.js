/* Werkstatt: alle fertigen Dubletten auf einmal ins Repo + Sicherung im Browser (IndexedDB), damit ein Neuladen nichts löscht.
   Nutzt die globalen Funktionen von stimmen.html: DR, DB, META, LM, Stimme, post, b64, mark, toast, log, check */
(function(){
if(window.DUB===2)return;window.DUB=2;var alt=!document.getElementById('bHist'),info='';
var VK=['voice_id','model_id','stability','similarity_boost','style','speed','use_speaker_boost','seed','tags','raw'],idb=null,seen={},ready=false,busyNow=false,open=false,off={},last='';
function esc(t){return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;')}
function store(m){return idb.transaction('d',m).objectStore('d')}
function good(){return Object.keys(DR).filter(function(id){return DR[id]&&DR[id].buf&&DR[id].on&&DB.phrases[id]})}
function grp(id){return DB.phrases[id].game||'Прочее'}
/* gespeicherte Einstellungen genau aus der Aufnahme ableiten, nicht aus den Reglern */
function stOf(m){var b=Stimme.data.settings,st={};VK.forEach(function(k){var a=m[k]===undefined?'':m[k],c=b[k]===undefined?'':b[k];if(String(a)!==String(c))st[k]=a});if(m.lang)st.lang=m.lang;if(m.lead){st.lead=m.lead;if(m.lead_all)st.lead_all=1}else if(b.lead)st.lead='';return st}
window.saveDrafts=function(ids){
 if(busyNow)return;if(!Stimme.ready)return toast('Подожди, stimmen.json грузится','er');
 ids=(ids||good()).filter(function(id){return DR[id]&&DR[id].on});if(!ids.length)return toast('Нет готовых дублей. Сначала ↻','er');
 busyNow=true;paint(1);var i=0,done=0,part=[],tries=0,total=ids.length;
 function end(err){busyNow=false;paint(1);if(err)log('Дубли: сохранено '+done+' из '+total+'. '+err,'er');toast(err?'Сохранено '+done+' из '+total+'. '+err+'. Остальные не пропали, нажми ещё раз':'✓ Сохранено дублей: '+done+'. На сайте через минуту',err?'er':'ok',12000);if(done)setTimeout(function(){check(true)},3000)}
 function flush(next){if(!part.length)return next();var ps=part,files=[],ip={},pp={},mp={};part=[];
  ps.forEach(function(x){var old=Stimme.data.phrases[x.id];Stimme.data.phrases[x.id]={text:x.m.text,game:x.g,settings:x.st};x.key=Stimme.key(x.id);Stimme.data.phrases[x.id]=old;files.push({path:'stimmen/'+x.id+'.mp3',sha:x.sha});ip[x.id]=x.key;pp[x.id]={text:x.m.text,settings:x.st};mp[x.id]=x.m});
  toast('⏳ Записываю в репозиторий '+(done+ps.length)+' из '+total+'…',null,0);
  (function go(n){post('commit',{files:files,idxPatch:ip,phrasePatch:pp,metaPatch:mp,message:'Озвучка: '+(ps.length===1?ps[0].id+' переозвучена':'дубли вручную ('+ps.length+')')}).then(function(){
   ps.forEach(function(x){Stimme.data.phrases[x.id]={text:x.m.text,game:x.g,settings:x.st};DB.phrases[x.id].text=x.m.text;DB.phrases[x.id].settings=x.st;if(window.IDX)IDX[x.id]=x.key;META[x.id]=LM[x.id]=x.m;if(DR[x.id]===x.dr){delete DR[x.id];mark(x.id,false)}});done+=ps.length;if(window.paintRecipes)paintRecipes();next()
  }).catch(function(e){if(n>0)setTimeout(function(){go(n-1)},2500);else end('GitHub: '+e.message)})})(2)}
 (function nx(){if(i>=total)return flush(function(){end('')});if(part.length>=30)return flush(nx);var id=ids[i],dr=DR[id];if(!dr){i++;return nx()}toast('⏳ Загружаю '+(i+1)+' / '+total+' · '+id,null,0);
  post('blob',{b64:b64(new Uint8Array(dr.buf))}).then(function(d){part.push({id:id,sha:d.sha,dr:dr,m:dr.meta,g:grp(id),st:stOf(dr.meta)});i++;tries=0;nx()}).catch(function(e){if(tries++<3)return setTimeout(nx,2000*tries);var m=id+': '+e.message;flush(function(){end(m)})})})()};
/* Aufnahmen aus dem ElevenLabs-Verlauf als Dubletten zurückholen (letzte 48 Stunden) */
function norm(t){return String(t).replace(/\[[^\]]*\]/g,' ').toLowerCase().replace(/[^\p{L}\p{M}\d+]+/gu,' ').trim()}
function off2(){return Object.keys(DR).filter(function(id){return DR[id]&&DR[id].buf&&!DR[id].on&&DB.phrases[id]})}
window.findDrafts=function(){if(busyNow)return;if(!Stimme.ready)return toast('Подожди, stimmen.json грузится','er');busyNow=true;paint(1);toast('⏳ Смотрю историю ElevenLabs…',null,0);
 function stop(m,k){busyNow=false;info=m;log(m,k);paint(1);toast(m,k,12000)}
 var MM={};fetch('stimmen/meta.json?t='+Date.now()).then(function(r){if(!r.ok)throw new Error('meta.json '+r.status);return r.json()}).then(function(o){MM=o;return fetch('api/stimme?hist=1&pin='+pin()+'&_='+Date.now())}).then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d.error||r.status);return d})}).then(function(d){
  var by={},job=[];d.items.forEach(function(x){var n=norm(x.text);if(!by[n]||x.t>by[n].t)by[n]=x});
  Object.keys(DB.phrases).forEach(function(id){var x=by[norm(DB.phrases[id].text)];if(!x||DR[id]&&DR[id].on)return;if([MM[id],META[id]].some(function(m){return m&&m.at&&Date.parse(m.at)/1000>=x.t-1}))return;job.push({id:id,x:x})});
  var er=d.errors&&d.errors.length?' Ключей без доступа к истории: '+d.errors.length+' из '+d.keys+' ('+d.errors.slice(0,3).join(', ')+').':'';
  if(!job.length)return stop('В истории ElevenLabs несохранённых записей не нашлось (всего записей за 48 часов: '+d.items.length+').'+er,'er');
  var i=0,n=0,bad=0;(function nx(){if(i>=job.length)return stop('Возвращено из истории: '+n+(bad?', не скачалось: '+bad:'')+'. Послушай ▶ и сохрани кнопкой внизу.'+er,n?'ok':'er');var j=job[i++],x=j.x;toast('⏳ Скачиваю '+i+' / '+job.length+' · '+j.id,null,0);
   fetch('api/stimme?hist_id='+encodeURIComponent(x.id)+'&k='+x.k+'&pin='+pin()).then(function(r){if(!r.ok)throw 0;return r.arrayBuffer()}).then(function(buf){var s=x.settings,t=DB.phrases[j.id].text,tg=(x.text.match(/\[[^\]]*\]/g)||[]).join(' '),B=Stimme.data.settings,nm=function(v,d){return v==null||isNaN(+v)?+d:+v},
    m={text:t,voice:x.voice||x.voice_id,voice_id:x.voice_id,model_id:x.model_id,stability:nm(s.stability,B.stability),similarity_boost:nm(s.similarity_boost,B.similarity_boost),style:nm(s.style,0),speed:nm(s.speed,1),use_speaker_boost:s.use_speaker_boost!==false,at:new Date(x.t*1000).toISOString()};
    if(tg)m.tags=tg;if(/[.…]\s*$/.test(t)&&!/[.…]\s*$/.test(x.text))m.raw=1;var l=(DB.phrases[j.id].settings||{}).lang;if(l)m.lang=l;
    DR[j.id]={sig:'',buf:buf,url:URL.createObjectURL(new Blob([buf],{type:'audio/mpeg'})),meta:m};mark(j.id,true);n++;nx()}).catch(function(){bad++;nx()})})()
 }).catch(function(e){stop('История не открылась: '+e.message,'er')})};
/* Leiste unten */
var bar=document.createElement('div');bar.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:41;background:#0b1024;border-top:2px solid #6ee07a;padding:10px 12px;display:none;box-shadow:0 -6px 20px #0009';document.body.appendChild(bar);
var tb=document.getElementById('toast');
function paint(force){var ids=good(),by={};ids.forEach(function(id){(by[grp(id)]=by[grp(id)]||[]).push(id)});var gs=Object.keys(by),sel=ids.filter(function(id){return!off[grp(id)]}),rest=off2(),show=alt||ids.length||rest.length,k=[ids.join(),rest.join(),busyNow,open,info,JSON.stringify(off)].join('|');if(k===last&&!force)return;last=k;
 bar.style.display=show?'block':'none';if(tb)tb.style.bottom=show?(bar.offsetHeight||84)+'px':'14px';document.body.style.paddingBottom=show?'260px':'';
 var h='';if(open)h+='<div style="max-height:40vh;overflow:auto;margin-bottom:8px">'+gs.map(function(g,i){var no=by[g].filter(function(id){return!DR[id].meta.lead}).length;return'<label style="display:flex;gap:10px;align-items:center;color:#e8ecff;font-size:15px;margin:8px 0"><input type="checkbox" data-dg="'+i+'"'+(off[g]?'':' checked')+' style="width:auto;flex:0 0 auto"><span>'+esc(g)+': <b>'+by[g].length+'</b>'+(/Україн/.test(g)&&no?' <span style="color:#ffb74d">(без невидимого начала: '+no+')</span>':'')+'</span></label>'}).join('')+'</div>';
 if(info)h+='<div class="hn" style="margin:0 0 8px">'+esc(info)+'</div>';if(alt&&!ids.length&&!info)h+='<div style="color:#ffb74d;font-size:15px;margin-bottom:8px">В этой вкладке готовых дублей: 0</div>';
 if(rest.length)h+='<button class="s" data-dr="1" style="width:100%;margin:0 0 8px"'+(busyNow?' disabled':'')+'>↩ Вернуть отложенные ('+rest.length+'): после озвучки меняли галочку или текст</button>';
 if(alt||info)h+='<button class="o" data-dh="1" style="width:100%;margin:0 0 8px"'+(busyNow?' disabled':'')+'>♻️ Найти мои записи в истории ElevenLabs (бесплатно)</button>';
 h+='<div style="display:flex;gap:8px"><button class="g" data-da="1" style="flex:1;margin:0;font-size:17px"'+(busyNow||!sel.length?' disabled':'')+'>'+(busyNow?'⏳ Сохраняю…':'⬆ Сохранить все дубли ('+sel.length+')')+'</button><button class="s" data-do="1" style="margin:0">'+(open?'▾':'▴')+' Что</button></div>';bar.innerHTML=h;if(tb&&show)tb.style.bottom=(bar.offsetHeight+10)+'px';
 bar.onclick=function(e){var d=e.target.dataset;if(d.da)saveDrafts(good().filter(function(id){return!off[grp(id)]}));if(d.dh)findDrafts();if(d.dr){off2().forEach(function(id){mark(id,true)});paint(1)}if(d.do){open=!open;paint(1)}};
 bar.onchange=function(e){var d=e.target.dataset;if(d.dg!==undefined){off[gs[+d.dg]]=!e.target.checked;paint(1)}}}
/* Sicherung: Änderungen an DR laufend mitschreiben */
function sync(){if(!window.DB||!window.DR)return;if(idb&&ready){var id;for(id in DR){var x=DR[id];if(x&&x.buf&&(!seen[id]||seen[id].r!==x||seen[id].on!==!!x.on)){seen[id]={r:x,on:!!x.on};if(x.on)store('readwrite').put({id:id,buf:x.buf,meta:x.meta});else store('readwrite').delete(id)}}for(id in seen)if(!DR[id]){delete seen[id];store('readwrite').delete(id)}}paint()}
function restore(){if(!window.DB||!window.Stimme||!Stimme.ready||!document.querySelector('#phr textarea'))return setTimeout(restore,300);
 var rq=store('readonly').getAll();rq.onsuccess=function(){var n=0;(rq.result||[]).forEach(function(e){if(DR[e.id]||!DB.phrases[e.id])return;var ta=document.querySelector('#phr textarea[data-id="'+e.id+'"]');if(ta){ta.value=e.meta.text;DB.phrases[e.id].text=e.meta.text}var x=DR[e.id]={sig:'',buf:e.buf,url:URL.createObjectURL(new Blob([e.buf],{type:'audio/mpeg'})),meta:e.meta};seen[e.id]={r:x,on:true};mark(e.id,true);n++});ready=true;if(n)toast('Восстановлено дублей: '+n+'. Их можно сохранить кнопкой внизу','ok',8000)};rq.onerror=function(){ready=true}}
try{var o=indexedDB.open('stimmen-dubli',1);o.onupgradeneeded=function(){o.result.createObjectStore('d',{keyPath:'id'})};o.onsuccess=function(){idb=o.result;restore()}}catch(e){}
setInterval(sync,700);sync();
})();
