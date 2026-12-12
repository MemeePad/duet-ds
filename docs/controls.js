import {controllerMask,controllerReader} from './gamepad.js';
const names=['Right','Left','Down','Up','Select','Start','B','A','Y','X','L','R','2× speed'];
const defaults=['ArrowRight','ArrowLeft','ArrowDown','ArrowUp','ShiftLeft','Enter','KeyZ','KeyX','KeyA','KeyS','KeyQ','KeyW','Space'];
import {$,setupPocket,isMobile} from './pocket.js';
export function configure(player,visibility){
  let codes;try{codes=JSON.parse(localStorage.duetKeys)}catch{}
  if(!Array.isArray(codes)||codes.length!==defaults.length||new Set(codes).size!==codes.length)codes=[...defaults];
  const deck=$('player'),speed=$('speed'),options=$('controls');
  let assign=-1,latched=false;const held=new Set();
  function lights(){
    deck.querySelectorAll('[data-bit]').forEach(b=>b.classList.toggle('held',Boolean(player.padMask & (1<<Number(b.dataset.bit)))||Array.from(player.keys.values()).includes(Number(b.dataset.bit))));
    player.fast=latched||held.size>0;
    speed.setAttribute('aria-pressed',String(player.fast));speed.classList.toggle('held',player.fast);
  }
  player.onSpeed=(fast,automatic)=>{speed.textContent=automatic?'Save · 4×':'2×';speed.classList.toggle('boosting',fast)};
  function release(){player.padMask=0;player.keys.clear();held.clear();player.touch=null;lights()}
  player.onStop=()=>{latched=false;release();player.onSpeed(false,false)};

  const compact=$('compactTouch'),screens=deck.querySelector('.screens');
  deck.classList.toggle('mobileDeck',isMobile);
  compact.checked=localStorage.duetCompactTouch==='true';
  function applyCompact(){
    const separate=deck.classList.contains('mobileDeck')&&compact.checked;
    deck.classList.toggle('compactTouch',compact.checked);
    $('touchSlot').hidden=!separate;
    const target=separate?$('touchSlot'):screens;
    if($('bottom').parentNode!==target)target.append($('bottom'));
    if(isMobile)$('layout').disabled=separate;
  }
  compact.onchange=()=>{localStorage.duetCompactTouch=compact.checked;applyCompact()};
  applyCompact();
  const palette=$('padPalette');
  palette.value=localStorage.duetPadPalette||'forest';
  if(!palette.value)palette.value='forest';
  deck.dataset.palette=palette.value;
  palette.onchange=()=>{deck.dataset.palette=palette.value;localStorage.duetPadPalette=palette.value};
  const mode=$('speedMode');mode.value=localStorage.duetSpeedMode||'hold';
  mode.onchange=()=>{localStorage.duetSpeedMode=mode.value;latched=false;held.clear();lights()};
  function boost(source,down){if(down){if(!player.running)return;if(mode.value==='toggle')latched=!latched;else held.add(source)}else held.delete(source);lights()}
  speed.onpointerdown=e=>{e.preventDefault();speed.setPointerCapture(e.pointerId);boost(e.pointerId,true)};
  speed.onlostpointercapture=e=>boost(e.pointerId,false);
  speed.onclick=e=>{if(!e.detail&&mode.value==='toggle')boost('accessible',true)};
  function bindings(){
    $('bindings').replaceChildren(...codes.map((code,i)=>{const b=document.createElement('button');b.textContent=names[i]+' · '+(assign===i?'Press key…':code.replace(/^Key/,'').replace('Arrow',''));b.onclick=()=>{assign=i;bindings()};return b}));
  }
  function showPane(editing){
    assign=-1;
    $('generalPane').hidden=editing;$('bindingsPane').hidden=!editing;
    options.setAttribute('aria-labelledby',editing?'bindingsTitle':'settingsTitle');
    options.scrollTop=0;
    if(editing){bindings();player.pollController();$('settingsBack').focus()}
    else if(options.open)$('editBindings').focus();
  }
  $('editBindings').onclick=()=>showPane(true);
  $('settingsBack').onclick=()=>showPane(false);
  function showOptions(){release();showPane(false);options.showModal()}

  $('options').onclick=$('configure').onclick=$('shelfSettings').onclick=showOptions;options.onclose=()=>{assign=-1};
  $('defaults').onclick=()=>{codes=[...defaults];localStorage.duetKeys=JSON.stringify(codes);assign=-1;bindings()};
  function keyDown(e){
    if(assign>=0&&options.open){
      e.preventDefault();if(e.repeat)return;
      if(e.code!=='Escape'){const previous=codes.indexOf(e.code);if(previous>=0)codes[previous]=codes[assign];codes[assign]=e.code;localStorage.duetKeys=JSON.stringify(codes)}
      assign=-1;bindings();return;
    }
    if(!player.running||deck.ownerDocument.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey)return;
    const id=codes.indexOf(e.code);if(id<0)return;e.preventDefault();if(e.repeat)return;
    if(id===12)boost(e.code,true);else{player.keys.set(e.code,id);lights()}
  }
  function keyUp(e){player.keys.delete(e.code);held.delete(e.code);lights()}
  const dir=$('dir'),captured=new Map();
  deck.addEventListener('gotpointercapture',e=>captured.set(e.pointerId,e.target));
  deck.addEventListener('lostpointercapture',e=>{if(captured.get(e.pointerId)===e.target)captured.delete(e.pointerId)});
  function endPress(e){
    const keyReleased=player.keys.delete(e.pointerId);
    const speedReleased=held.delete(e.pointerId);
    if(keyReleased||speedReleased)lights();
  }
  function steer(e){
    if(!player.running||!dir.hasPointerCapture(e.pointerId))return;
    if(!e.buttons){endPress(e);return}
    const hit=dir.ownerDocument.elementFromPoint(e.clientX,e.clientY)?.closest('button[data-bit]');
    if(hit&&dir.contains(hit))player.keys.set(e.pointerId,Number(hit.dataset.bit));
    else player.keys.delete(e.pointerId);
    lights();
  }
  dir.onpointerdown=e=>{
    if(!player.running)return;
    e.preventDefault();dir.setPointerCapture(e.pointerId);steer(e);
  };
  dir.onpointermove=steer;
  dir.onlostpointercapture=e=>{player.keys.delete(e.pointerId);lights()};
  for(const b of deck.querySelectorAll('#face [data-bit],#smallkeys [data-bit]')){
    b.onpointerdown=e=>{if(!player.running)return;e.preventDefault();b.setPointerCapture(e.pointerId);player.keys.set(e.pointerId,Number(b.dataset.bit));lights()};
    b.onlostpointercapture=e=>{player.keys.delete(e.pointerId);lights()};
  }
  for(const [id,key,fallback] of [['backgroundPause','pauseHidden',false],['autoBoost','autoBoost',true],['mute','muted',false]]){
    const input=$(id);input.checked=localStorage[key]===undefined?fallback:localStorage[key]==='true';player[key]=input.checked;
    input.onchange=()=>{player[key]=input.checked;localStorage[key]=input.checked;if(key==='muted'&&!input.checked&&player.running)player.unlock()};
  }
  const volume=$('volume'),level=$('volumeLevel');
  volume.value=localStorage.duetVolume??'100';
  function setVolume(){
    player.volume=Number(volume.value)/100;
    if(player.gain)player.gain.gain.setTargetAtTime(player.volume,player.audio.currentTime,.015);
    level.textContent=volume.value+'%';
  }
  setVolume();volume.oninput=()=>{setVolume();localStorage.duetVolume=volume.value};
  function layout(value){deck.dataset.layout=value;$('layout').textContent=value==='stack'?'↕ Stacked':'↔ Side by side';$('layout').title='Switch screen arrangement'}
  $('layout').onclick=()=>layout(deck.dataset.layout==='side'?'stack':'side');
  const pad=$('gamepad'), hide=$('hidePad');
  function showPad(visible){
    release();pad.hidden=!visible;deck.classList.toggle('no-pad',!visible);
    hide.textContent=visible?'Hide buttons':'Show buttons';hide.setAttribute('aria-expanded',String(visible));
  }
  hide.hidden=isMobile;$('full').hidden=isMobile;
  showPad(isMobile||localStorage.duetPad!=='hidden');
  hide.onclick=()=>{showPad(pad.hidden);localStorage.duetPad=pad.hidden?'hidden':'shown';deck.dispatchEvent(new Event('padchange'))};
  const full=$('full');function fullscreen(on){deck.classList.toggle('expanded',on);full.textContent=on?'Exit fullscreen':'Fullscreen'}
  let detach;
  function bindView(view){
    detach?.();release();
    const orientation=view.matchMedia('(orientation: portrait)'),doc=view.document;
    const readController=controllerReader(view,$('controllerStatus'));
    function pollController(){
      const pad=readController();
      const active=player.running&&!doc.hidden&&doc.hasFocus()&&!doc.querySelector('dialog[open]');
      const mask=active?controllerMask(pad):0;
      if(mask!==player.padMask){player.padMask=mask;lights()}
    }
    player.pollController=pollController;
    view.addEventListener('gamepadconnected',pollController);view.addEventListener('gamepaddisconnected',pollController);
    pollController();
    const rotate=()=>{
      for(const [id,el] of captured)if(el.hasPointerCapture(id))el.releasePointerCapture(id);
      captured.clear();release();
      layout(orientation.matches?'stack':'side');
    };
    const screenChanged=()=>fullscreen(!!doc.fullscreenElement);
    rotate();orientation.addEventListener('change',rotate);
    doc.addEventListener('pointerup',endPress,true);doc.addEventListener('pointercancel',endPress,true);
    doc.addEventListener('keydown',keyDown);doc.addEventListener('keyup',keyUp);
    doc.addEventListener('fullscreenchange',screenChanged);view.addEventListener('blur',release);
    detach=()=>{doc.removeEventListener('pointerup',endPress,true);doc.removeEventListener('pointercancel',endPress,true);view.removeEventListener('gamepadconnected',pollController);view.removeEventListener('gamepaddisconnected',pollController);orientation.removeEventListener('change',rotate);doc.removeEventListener('keydown',keyDown);doc.removeEventListener('keyup',keyUp);doc.removeEventListener('fullscreenchange',screenChanged);view.removeEventListener('blur',release)};
    return detach;
  }
  bindView(window);
  const dock=setupPocket(player,bindView,visibility);
  full.onclick=async()=>{if(deck.classList.contains('expanded')){if(deck.ownerDocument.fullscreenElement)await deck.ownerDocument.exitFullscreen();fullscreen(false)}else{fullscreen(true);try{await deck.requestFullscreen?.()}catch{}}};
  return ()=>{dock();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});fullscreen(false)};
}

