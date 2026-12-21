(function(){
  var ORIGIN='https://spielekiste-tv.vercel.app',f=document.getElementById('f'),ready=false;
  function local(){location.replace('index.html')}
  try{['MediaPlayPause','MediaPlay','MediaPause','ColorF2Yellow','ColorF3Blue','ChannelUp','ChannelDown'].forEach(function(k){tizen.tvinputdevice.registerKey(k)})}catch(e){}
  window.addEventListener('message',function(e){
    if(e.origin!==ORIGIN||e.source!==f.contentWindow)return;
    if(e.data==='sk_ready'){ready=true;clearTimeout(timer);f.style.opacity=1;document.getElementById('msg').style.display='none';f.focus();f.contentWindow.focus()}
    if(e.data==='sk_exit'){try{tizen.application.getCurrentApplication().exit()}catch(x){}}
  });
  var timer=setTimeout(function(){if(!ready)local()},7000);
  f.src=ORIGIN+'/index.html?t='+Date.now();
})();
