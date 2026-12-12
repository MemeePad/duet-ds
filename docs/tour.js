const librarySteps=[
  ['#cloud','Connect GitHub','Open GitHub sync for a three-step setup. Your private repository holds your cartridges, names and saves. Already set up on another device? Use Pair a device there instead. Bringing a save from another emulator? See Player guide → Transfer a save.'],
  ['#play','Add your first cartridge','Pick a .nds file from your device. You can play while Duet uploads it.'],
  ['#collection','Choose a cartridge','Your cartridges appear here. Pick one to play. Save inside the game and wait for “Synced to GitHub” before switching devices.']
];
function installHint(){
  if(navigator.standalone||matchMedia('(display-mode: standalone)').matches)return null;
  const ua=navigator.userAgent;
  if(/iPhone|iPad|iPod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1))
    return ['Add Duet to your Home Screen','In Safari, tap Share (or open the page menu and choose Share). Choose Add to Home Screen, enable Open as Web App if shown, then tap Add. Launch Duet from its icon to play in its own window.'];
  if(/Android/i.test(ua))
    return ['Add Duet to your Home screen','In Chrome, open the ⋮ menu and tap Add to Home screen. Choose Install if offered, then confirm. Next time, open Duet from its icon.'];
  if(/Edg\//.test(ua))
    return ['Install Duet on your PC','Look for the app install icon at the right of the Edge address bar. Select it and confirm to open Duet in its own window.'];
  return ['Install Duet on your computer','In Chrome, click the install icon at the right of the address bar. You can also open ⋮ → Cast, save, and share → Install page as app.'];
}
const hint=installHint();
document.getElementById('installHelp').textContent=hint?hint[1]:'You’re using the installed app.';
export function startTour(replay=false){
  const steps=hint?[...librarySteps,[null,...hint]]:librarySteps;
  const key='duet-tour-1';
  if(!replay&&localStorage.getItem(key))return;
  const bubble=document.createElement('dialog'),spot=document.createElement('div');
  bubble.className='tour';bubble.setAttribute('aria-labelledby','tourTitle');spot.className='tourSpot';
  bubble.innerHTML='<small class="eyebrow"></small><h2 id="tourTitle"></h2><p></p><div class="actions"><button>Skip tutorial</button><button class="primary">Next</button></div>';
  document.body.append(spot,bubble);
  let index=0;
  function position(){
    const rect=bubble.getBoundingClientRect(),selector=steps[index][0];
    spot.hidden=!selector;
    bubble.classList.toggle('installHint',!selector);
    if(!selector){
      bubble.style.left=Math.max(12,innerWidth-rect.width-12)+'px';
      bubble.style.top='max(14px, env(safe-area-inset-top))';
      return;
    }
    const box=document.querySelector(selector).getBoundingClientRect();
    Object.assign(spot.style,{left:box.left-4+'px',top:box.top-4+'px',width:box.width+8+'px',height:box.height+8+'px'});
    bubble.style.left=Math.max(12,Math.min(box.left,innerWidth-rect.width-12))+'px';
    bubble.style.top=Math.max(8,Math.min(innerHeight-rect.height-8,box.bottom+rect.height+20<=innerHeight?box.bottom+12:box.top-rect.height-12))+'px';
  }
  function show(){
    const [selector,title,copy]=steps[index];bubble.querySelector('small').textContent='QUICK START  /  '+(index+1)+' OF '+steps.length;
    bubble.querySelector('h2').textContent=title;bubble.querySelector('p').textContent=copy;
    bubble.querySelector('.primary').textContent=index===steps.length-1?'Done':'Next';
    if(selector)document.querySelector(selector).scrollIntoView({block:'nearest'});position();
  }
  bubble.onclose=()=>{localStorage.setItem(key,'1');removeEventListener('resize',position);removeEventListener('scroll',position);spot.remove();bubble.remove()};
  bubble.querySelector('button').onclick=()=>bubble.close();
  bubble.querySelector('.primary').onclick=()=>{if(index+1===steps.length)bubble.close();else{index++;show()}};
  addEventListener('resize',position);addEventListener('scroll',position);bubble.showModal();show();
}