const root=document.documentElement;
const viewport=window.visualViewport;
function updateZoom(){
  root.toggleAttribute('data-zoom-recovery',(viewport?.scale??1)>1.01);
}
updateZoom();
viewport?.addEventListener('resize',updateZoom);
window.addEventListener('pageshow',updateZoom);
function guardPinch(event){
  if((viewport?.scale??1)<=1.01 && event.cancelable)event.preventDefault();
}
document.addEventListener('gesturestart',guardPinch,{passive:false});
document.addEventListener('gesturechange',guardPinch,{passive:false});

const deck=document.getElementById('player');
if(deck && (navigator.maxTouchPoints>0 || matchMedia('(any-pointer:coarse)').matches)){
  const meta=document.querySelector('meta[name="viewport"]');
  const normalViewport=meta.content;
  function lockPlayer(){
    const playing=!deck.hidden && deck.ownerDocument===document;
    root.toggleAttribute('data-play-lock',playing);
    meta.content=playing?normalViewport+', minimum-scale=1, maximum-scale=1, user-scalable=no':normalViewport;
    if(playing){
      document.getSelection()?.removeAllRanges();
      window.scrollTo(0,0);
    }
  }
  new MutationObserver(lockPlayer).observe(deck,{attributes:true,attributeFilter:['hidden']});
  lockPlayer();
  const cancel=e=>{if(e.cancelable)e.preventDefault()};
  for(const type of ['selectstart','contextmenu','dblclick','dragstart']){
    deck.addEventListener(type,cancel);
  }
  deck.addEventListener('touchstart',e=>{
    if(e.touches.length>1 || e.target.closest('#gamepad,canvas,#status'))cancel(e);
  },{passive:false});
  deck.addEventListener('touchmove',cancel,{passive:false});
  for(const type of ['gesturestart','gesturechange','gestureend'])deck.addEventListener(type,cancel,{passive:false});
}
