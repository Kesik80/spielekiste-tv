// Fernbedienung für Sternschwarm
(function(){
  var G=window.YEVA_STERN,held={};
  function $(id){return document.getElementById(id)}
  function open(id){return !$(id).classList.contains('hidden')}
  try{['MediaPlayPause','MediaPlay','MediaPause'].forEach(function(k){tizen.tvinputdevice.registerKey(k)})}catch(e){}
  document.addEventListener('keydown',function(e){
    var k=e.keyCode,st=G.state(),back=k===10009||k===27,pp=k===10252||k===415||k===19,ok=k===13;
    if((k>=37&&k<=40)||ok||back)e.preventDefault();
    if(k===37||k===39){held[k]=true}
    if(e.repeat)return;
    if(st.run){
      if(st.paused){if(back)location.href='index.html';else if(ok||pp)G.setPause(false)}
      else if(back||pp){held={};G.setPause(true)}
      return;
    }
    if(back){location.href='index.html';return}
    if(open('veil')){
      if(k>=37&&k<=40){held={};G.mode(G.mode()==='kind'?'retro':'kind')}
      else if(ok)$('go').click();
    }else if(open('over')&&ok){
      if(!$('newtop').hidden)$('saveTop').click();else $('again').click();
    }
  });
  document.addEventListener('keyup',function(e){delete held[e.keyCode]});
  var last=0;
  function loop(n){
    var d=Math.min(.05,(n-last)/1000||0);last=n;
    var r=G.raw(),dir=(held[39]?1:0)-(held[37]?1:0);
    G.hold(true);
    G.aim(dir?Math.max(0,Math.min(r.W,r.ship.x+dir*r.H*.9*d)):null);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
