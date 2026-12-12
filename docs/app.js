import {startTour} from './tour.js';
import {showPairing,incomingPairing} from './pair.js';
import {readNames,updateName} from './names.js';
import {cartridgeIcon} from './art.js';
import {catalog,metadata,downloadCart,digest} from './cartridges.js';
import {configure} from './controls.js';
import {read,write,checkRepo,pull,push,decide,equal} from './storage.js';
import {Player} from './player.js';
import {$} from './pocket.js';
const say=t=>$('status').textContent=t;
let cart, cfg, local, coreLoaded=false, saving=Promise.resolve(), syncing, retry, changedRemote, booting=false, locked=false, backoff=5000;
const player=new Player([$('top'),$('bottom')],save,e=>say(e.message));
const key=()=> 'save/'+cart.id;
function persist(){const k=key(), snapshot={...local};saving=saving.catch(()=>{}).then(()=>write(k,snapshot));saving.catch(()=>{say('Device storage failed. Pause and export your save from the shelf.');});return saving}
function save(bytes){
  if(equal(bytes,local.bytes))return;
  local={...local,bytes,dirty:true};say('Saving on this device…');
  persist().then(()=>{
    if(local?.bytes===bytes&&local.dirty)say('Saved on this device'+(cfg?' · upload pending':''));
  },()=>{});
  clearTimeout(retry);if(cfg)retry=setTimeout(()=>sync(),600);
}
let collection=[],cloudGames=[],libraryBusy=false,uploads,catalogJob,queueWrite=Promise.resolve(),uploadAgain=false;
const cloudCart=()=>cloudGames.find(g=>g.id===cart?.id);
let chooserOpen=true,deviceNames={},sharedNames={},editingId=null,naming=false;
const displayName=game=>sharedNames[game.id]||deviceNames[game.id]||game.name;
function editName(game){
  editingId=game.id;
  $('renameText').value=displayName(game);
  $('renameMsg').textContent=cfg?'This name syncs to your GitHub library.':'This name is saved on this device.';
  $('renameDialog').showModal();$('renameText').select();
}
$('renameDialog').oncancel=e=>{if(naming)e.preventDefault()};
$('renameForm').onsubmit=async e=>{
  e.preventDefault();
  const name=$('renameText').value.trim();
  if(!name){$('renameMsg').textContent='Enter a cartridge name.';$('renameText').focus();return}
  if(naming)return;
  naming=true;$('renameSave').disabled=$('renameCancel').disabled=true;
  try{
    if(cfg){
      $('renameMsg').textContent='Saving name to GitHub…';
      await namesJob?.catch(()=>{});
      sharedNames={...sharedNames,...await updateName(cfg,editingId,name)};
      await write('names/'+channel(),sharedNames);
    }else{
      const next={...deviceNames,[editingId]:name};await write('names/device',next);deviceNames=next;
    }
    if(cart?.id===editingId){cart.name=name;$('playing').textContent=name}
    $('renameDialog').close();renderShelf();say('Cartridge renamed to '+name+'.');
  }catch(error){$('renameMsg').textContent='Could not save the name. '+error.message}
  finally{naming=false;$('renameSave').disabled=$('renameCancel').disabled=false}
};
function setChooser(open){
  chooserOpen=open;
  $('choose').setAttribute('aria-expanded',String(open));
  $('choose').textContent=open?'Hide cartridges ▴':'Show cartridges ▾';
  renderShelf();
}
$('choose').onclick=()=>{
  setChooser(!chooserOpen);
  if(chooserOpen)refreshNames()?.catch(e=>{$('transfer').textContent=e.message});
};
function confirmClose(next){
  const dialog=$('closeSession');
  $('closeDescription').textContent=next?'Close '+cart.name+' and open '+displayName(next)+'?':'End your current session of '+cart.name+'?';
  $('confirmClose').textContent=next?'Close and switch':'Close game';
  dialog.returnValue='';
  dialog.showModal();
  return new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue==='close'),{once:true}));
}
async function closeSession(){
  player.stop();
  await saving;
  await syncing;
  if(changedRemote)throw Error('Resolve the save conflict before closing this game.');
  clearTimeout(retry);player.unload();coreLoaded=false;cart=null;local=null;
}
$('closeGame').onclick=()=>withLibrary(async()=>{
  if(!cart||!await confirmClose())return;
  const pending=cfg&&local?.dirty;
  await closeSession();
  say(pending?'Game closed. Reopen this cartridge online to finish syncing.':'Game closed.');
});
function renderShelf(){
  $('closeGame').hidden=!coreLoaded;
  $('closeGame').disabled=libraryBusy;
  const all=new Map([...cloudGames,...collection].map(g=>[g.id,g]));
  $('collection').hidden=!chooserOpen||!$('loadingGame').hidden;$('emptyShelf').hidden=!!all.size;$('refresh').hidden=!cfg;
  $('localState').textContent=all.size+' cartridge'+(all.size===1?'':'s');
  $('games').replaceChildren(...Array.from(all.values()).sort((a,b)=>displayName(a).localeCompare(displayName(b))).map(game=>{
    const b=document.createElement('button'),detail=document.createElement('small');
    const image=document.createElement('img'),name=document.createElement('strong');
    b.className='cartCard';image.alt='';image.src=validIcon(game.icon)?game.icon:'cover.svg';
    name.textContent=displayName(game);detail.textContent=coreLoaded&&cart?.id===game.id?'▶ Resume':collection.some(g=>g.id===game.id)?'▶ Play':'↓ Download & play';
    b.append(image,name,detail);b.disabled=libraryBusy;
    b.onclick=async()=>{
      if(libraryBusy)return;
      if(coreLoaded&&cart.id!==game.id&&!await confirmClose(game))return;
      player.unlock();
      $('loadName').textContent=displayName(game);
      $('loadingGame').hidden=false;
      $('shelfTitle').textContent='Loading…';
      try{await withLibrary(()=>openGame(game))}
      finally{
        $('loadingGame').hidden=true;
        $('shelfTitle').textContent='Choose cartridge';
        setChooser($('player').hidden);
      }
    };
    const row=document.createElement('div'),rename=document.createElement('button');
    row.className='cartridgeItem';rename.className='renameAction';rename.textContent='Rename';
    rename.setAttribute('aria-label','Rename '+displayName(game));rename.disabled=libraryBusy;
    rename.onclick=()=>editName(game);row.append(b,rename);return row;
  }));
}
function validIcon(icon){return typeof icon==='string'&&icon.length<18000&&icon.startsWith('data:image/png;base64,')}
async function withLibrary(task){
  if(libraryBusy)return;libraryBusy=true;renderShelf();$('library').inert=true;$('cloud').disabled=true;
  try{await saving;await syncing;await task()}catch(e){say(e.message)}
  finally{libraryBusy=false;renderShelf();$('library').inert=false;$('cloud').disabled=!$('player').hidden}
}
async function remember(game){
  await write('rom/'+game.id,game.file);
  const entry={id:game.id,name:game.name,icon:await cartridgeIcon(game.file)};
  collection=[...collection.filter(g=>g.id!==game.id),entry];await write('shelf',collection);
  renderShelf();return entry;
}
function changeQueue(transform){
  const key='uploads/'+channel();
  queueWrite=queueWrite.catch(()=>{}).then(async()=>write(key,transform(await read(key)||[])));
  return queueWrite;
}
function uploadInBackground(game,report){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./upload-worker.js',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{
      if(data.progress){report(data.progress);return}
      worker.terminate();
      if(data.error)reject(Error(data.error));else resolve(data.entry);
    };
    worker.onerror=()=>{worker.terminate();reject(Error('The cartridge upload was interrupted. Refresh GitHub to retry.'))};
    worker.postMessage({config:cfg,game});
  });
}
async function transferQueue(){
  do{
    uploadAgain=false;await queueWrite;
    for(const id of await read('uploads/'+channel())||[]){
      const game=collection.find(g=>g.id===id);
      if(game&&!cloudGames.some(g=>g.id===id)){
        const file=await read('rom/'+id);
        const update=t=>{$('transfer').textContent=t};
        const remote=await uploadInBackground({...game,file},update);
        cloudGames=[...cloudGames.filter(g=>g.id!==id),remote];
        await write('cloud/'+channel(),cloudGames);renderShelf();
      }
      await changeQueue(ids=>ids.filter(x=>x!==id));
      if(cart?.id===id&&local){await syncing;if(cart?.id===id&&local)await sync()}
    }
  }while(uploadAgain);
  $('transfer').textContent='';
}
function startUploads(){
  if(!cfg||!navigator.onLine)return;
  if(uploads){uploadAgain=true;return}
  uploads=transferQueue().catch(e=>{$('transfer').textContent='Upload queued · '+e.message}).finally(()=>{uploads=null});
}
async function enqueue(id){
  if(!cfg||cloudGames.some(g=>g.id===id))return;
  await changeQueue(ids=>[...new Set([...ids,id])]);startUploads();
}
let namesJob;
function refreshNames(){
  if(!cfg||!navigator.onLine||naming)return;
  if(!namesJob)namesJob=(async()=>{
    let {names}=await readNames(cfg);
    for(const [id,name] of Object.entries(deviceNames)){
      if(naming)return;
      if(!names[id]&&!sharedNames[id]&&[...collection,...cloudGames].some(game=>game.id===id))
        names=await updateName(cfg,id,name,true);
    }
    if(naming)return;
    sharedNames={...sharedNames,...names};
    await write('names/'+channel(),sharedNames);
    renderShelf();
  })().finally(()=>{namesJob=null});
  return namesJob;
}
function refreshCloud(){
  if(!cfg||!navigator.onLine)return;
  if(!catalogJob)catalogJob=(async()=>{
    const {games:entries}=await catalog(cfg);
    cloudGames=entries.map(g=>({...cloudGames.find(x=>x.id===g.id),...g}));
    await write('cloud/'+channel(),cloudGames);renderShelf();startUploads();
    hydrateCloudIcons().catch(()=>{});
  })().finally(()=>{catalogJob=null});
  return catalogJob;
}
async function hydrateCloudIcons(){
  for(const g of cloudGames){
    if(g.icon!==undefined||collection.some(c=>c.id===g.id))continue;
    const meta=await metadata(cfg,g);
    g.icon=validIcon(meta.icon)?meta.icon:null;
    renderShelf();
  }
  await write('cloud/'+channel(),cloudGames);
}
async function loadShelf(){
  deviceNames=await read('names/device')||{};if(cfg)sharedNames=await read('names/'+channel())||{};
  collection=await read('shelf')||[];
  const old=await read('cartridge');
  if(old?.file){await remember(old);await write('cartridge',old.id)}
  if(cfg)cloudGames=await read('cloud/'+channel())||[];
  for(const g of collection)if(g.icon===undefined)g.icon=await cartridgeIcon(await read('rom/'+g.id));
  await write('shelf',collection);renderShelf();
}
async function openGame(game){
  clearTimeout(retry);
  if(cart?.id!==game.id){

    let entry=collection.find(g=>g.id===game.id),file;
    if(entry)file=await read('rom/'+game.id);
    else{const downloaded=await downloadCart(cfg,game,say);file=downloaded.file;entry=await remember(downloaded)}
    const state=await read('save/'+game.id);
    if(cart)await closeSession();
    cart={...entry,file};local=state||{bytes:null,sha:null,dirty:false};
    if(cfg&&local.channel!==channel()){local={...local,sha:null,dirty:!!local.bytes,channel:channel()};await persist()}
  }
  if(cfg){try{await catalogJob}catch{}await enqueue(game.id)}
  cart.name=displayName(collection.find(g=>g.id===game.id)||game);
  await boot();
}
function savePath(){return cloudCart()?cloudCart().dir+'/save.dsv':'saves/'+cart.id+'.dsv'}
async function latest(path){
  const remote=await pull(cfg,path);
  if(remote.sha||path.startsWith('saves/')||local.folder===path)return remote;
  const old=await pull(cfg,'saves/'+cart.id+'.dsv');
  if(old.sha){
    try{old.sha=await push(cfg,path,{bytes:old.bytes,sha:null});return old}
    catch(e){if(![409,422].includes(e.status))throw e;return pull(cfg,path)}
  }
  return remote;
}

function configLabel(){$('cloudLabel').textContent=cfg?'GitHub connected':'Connect GitHub';$('disconnect').hidden=$('pairStart').hidden=!cfg}
$('pairStart').onclick=()=>{$('settings').close();showPairing(cfg)};
function channel(){return cfg.repo.toLowerCase()+'/'+cfg.branch}
async function reconcile(){
  if(!cart||!cfg)return true;
  try{
    const path=savePath();let remote=await latest(path);
    for(let attempt=0;attempt<2;attempt++){
      const action=decide(local,remote);
      if(action==='conflict'){player.stop();await saving;changedRemote=remote;if(!$('conflict').open)$('conflict').showModal();say('Choose a save version to continue.');return false}
      if(action==='push'){
        const snapshot={...local};
        try{const sha=await push(cfg,path,snapshot);local={...local,folder:path,sha,dirty:local.bytes!==snapshot.bytes};await persist();
          if(local.dirty){remote={sha,bytes:snapshot.bytes};continue}
        }catch(e){if(attempt===0&&[409,422].includes(e.status)){remote=await latest(path);continue}throw e}
      }else{
        if(action==='pull'&&coreLoaded){player.stop();await saving;if(local.dirty)continue}
        local={...local,folder:path,bytes:remote.bytes,sha:remote.sha,dirty:false};await persist();
        if(action==='pull'&&coreLoaded){location.reload();return false}
      }
      backoff=5000;say(local.bytes?'Synced to GitHub':'GitHub ready · waiting for your first in-game save');return true;
    }
    clearTimeout(retry);retry=setTimeout(()=>sync(),800);return false;
  }catch(e){if(local?.dirty&&navigator.onLine&&!document.hidden&&(!e.status||e.status>=500)){clearTimeout(retry);retry=setTimeout(()=>sync(),backoff);backoff=Math.min(120000,backoff*2)}say((local?.dirty?'Device save queued. ':'Cloud check unavailable. ')+e.message);return false}
}
function sync(){if(!syncing)syncing=reconcile().finally(()=>{syncing=null});return syncing}
let backgroundCount=0;
async function boot(){
  const atStart=backgroundCount;
  if(!cart){$('rom').click();return}
  if(booting)return;booting=true;player.unlock();$('play').disabled=true;
  try{
    const current=!cfg||await sync();if(!current){
      if(changedRemote||!confirm('GitHub could not confirm the latest save. Play with this device’s copy offline?'))return;
    }
    if(!coreLoaded){say('Opening cartridge…');await player.boot(cart.file,local.bytes);coreLoaded=true}
    $('player').append($('status'));$('playing').textContent=cart.name;$('library').hidden=true;$('player').hidden=false;$('cloud').disabled=true;
    if(atStart!==backgroundCount||player.view.document.hidden)player.stop();else player.run();say(cfg?(local.dirty?'Device save queued':!current?'Playing with the device copy':local.bytes?'Synced to GitHub':'GitHub ready · waiting for your first in-game save'):'Playing on this device');
  }catch(e){say(e.message)}finally{booting=false;$('play').disabled=false}
}
function showMenu(){
  leaveFullscreen();
  document.querySelector('main').append($('status'));
  $('library').hidden=false;$('player').hidden=true;$('cloud').disabled=false;
  setChooser(true);
}
async function shelf(){player.stop();showMenu();await saving;if(cfg)await sync()}
$('play').onclick=()=>$('rom').click();$('back').onclick=()=>shelf().catch(e=>say(e.message));
$('rom').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
    if(!/\.nds$/i.test(file.name)||file.size<512||file.size>536870912)throw Error('Choose an uncompressed Nintendo DS .nds file (up to 512 MB).');
    say('Checking cartridge…');const h=new DataView(await file.slice(0,512).arrayBuffer());
    for(const i of [32,48])if(!h.getUint32(i+12,true)||h.getUint32(i,true)+h.getUint32(i+12,true)>file.size)throw Error('Invalid Nintendo DS cartridge header.');
    await withLibrary(async()=>{
      const id=await digest(file),game={id,file,name:file.name.replace(/\.nds$/i,'')};
      await remember(game);setChooser(true);await enqueue(id);say('Cartridge added. Choose it to play.');
      navigator.storage?.persist?.().catch(()=>{});
    });  }catch(e){say(e.message)}finally{$('rom').value=''}
};
player.onRunningChange=running=>{
  $('pausedBadge').hidden=$('resumeTouch').hidden=running;
  $('pause').textContent=running?'Pause':'Resume';
};
function resume(){
  if(player.running||booting||!coreLoaded)return;
  if(changedRemote){if(!$('conflict').open)$('conflict').showModal();return}
  player.unlock();player.run();
  if(cfg)sync();
}
$('pausedBadge').onclick=$('resumeTouch').onclick=resume;
$('pause').onclick=async()=>{if(player.running){player.stop();$('pause').textContent='Resume';await saving;if(cfg)await sync()}else resume()};
$('cloud').onclick=()=>{$('repo').value=cfg?.repo||'';$('token').value='';$('configMsg').textContent='';$('settings').showModal()};
$('guide').onclick=()=>$('help').showModal();
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('config').onsubmit=async e=>{
  e.preventDefault();let candidate={repo:$('repo').value.trim(),token:$('token').value.trim()};
  if(!/^[\w.-]+\/[\w.-]+$/.test(candidate.repo)){$('configMsg').textContent='Use owner/repository.';return}
  try{e.submitter.disabled=true;$('configMsg').textContent='Checking repository…';candidate.branch=await checkRepo(candidate);
    await syncing;await write('config',candidate);location.reload()
  }catch(err){$('configMsg').textContent=err.message}finally{e.submitter.disabled=false}
};
$('disconnect').onclick=async()=>{
  try{await syncing;await write('config',null);location.reload()}
  catch(e){$('configMsg').textContent=e.message}
};
function download(){if(!local?.bytes){say('No cartridge save yet. Save in the game first.');$('help').close();return}const url=URL.createObjectURL(new Blob([local.bytes]));const a=document.createElement('a');a.href=url;a.download=cart.name+'.dsv';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
$('export').onclick=$('backup').onclick=download;
async function resolveConflict(useLocal){
  if(!changedRemote)return;const r=changedRemote;changedRemote=null;$('conflict').close();
  if(!useLocal&&local.bytes)download();
  local={...local,sha:r.sha,bytes:useLocal?local.bytes:r.bytes,dirty:useLocal};await persist();
  if(useLocal&&!(await sync()))return;location.reload();
}
$('remote').onclick=()=>resolveConflict(false);$('mine').onclick=()=>resolveConflict(true);
$('eco').checked=localStorage.getItem('eco')!=='off';player.eco=$('eco').checked;
$('eco').onchange=()=>{player.eco=$('eco').checked;localStorage.setItem('eco',player.eco?'on':'off')};
for(const [group,labels,bits,places] of [['dir',['↑','←','→','↓'],[3,1,0,2],[2,4,6,8]],['face',['X','Y','A','B'],[9,8,7,6],[2,4,6,8]],['smallkeys',['L','R','Select','Start'],[10,11,4,5],[]]]){
 labels.forEach((label,i)=>{const b=document.createElement('button');b.textContent=label;if(places.length){b.style.gridColumn=(places[i]-1)%3+1;b.style.gridRow=Math.ceil(places[i]/3)}$(group).append(b);
 b.dataset.bit=bits[i];});
}
const leaveFullscreen=configure(player,visibility);
const lower=$('bottom');function stylus(e){const r=lower.getBoundingClientRect();player.touch=[Math.max(0,Math.min(255,Math.floor((e.clientX-r.left)*256/r.width))),Math.max(0,Math.min(191,Math.floor((e.clientY-r.top)*192/r.height)))]}
lower.onpointerdown=e=>{lower.setPointerCapture(e.pointerId);stylus(e)};lower.onpointermove=e=>{if(lower.hasPointerCapture(e.pointerId))stylus(e)};lower.onlostpointercapture=()=>player.touch=null;
function background(){backgroundCount++;if(player.loaded)player.stop();if(cfg&&local?.dirty)sync()}
const mobile=/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function visibility(e){
  if(!locked||e.target!==$('player').ownerDocument)return;
  if(e.target.hidden&&(mobile||player.pauseHidden))background();
  else if(player.running){player.capture(true);player.schedule()}
  else if(!e.target.hidden&&cart&&cfg&&(!mobile||$('player').hidden))sync();
}
document.addEventListener('visibilitychange',visibility);
window.addEventListener('pagehide',background);
window.addEventListener('pageshow',e=>{if(e.persisted&&locked){player.stop();if(!mobile)showMenu()}});
async function reconnect(){
  if(!locked||!cfg)return;
  try{await Promise.all([refreshNames(),refreshCloud()]);if(cart&&!libraryBusy)await sync()}catch(e){$('transfer').textContent=e.message}
}
async function refreshSession(){
  if(!locked||libraryBusy||!$('player').hidden)return;
  await reconnect();
}
window.addEventListener('online',()=>{if($('player').hidden)refreshSession();else reconnect()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshSession()});
$('refresh').onclick=refreshSession;
async function start(lock){
  if(!lock){document.querySelector('main').inert=true;$('cloud').disabled=true;say('Duet is already open. Close the other Duet window, then reload here.');return}
  locked=true;
  cfg=await read('config');configLabel();await loadShelf();document.body.inert=false;
  $('replayTour').onclick=()=>{$('help').close();startTour(true)};
  if(await incomingPairing(cfg,checkRepo)){location.reload();return}
  startTour();
  if(cfg)reconnect();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
  await new Promise(()=>{});
}
document.body.inert=true;
if(navigator.locks)navigator.locks.request('duet-player-v1',{ifAvailable:true},l=>{if(!l)document.body.inert=false;return start(l)}).catch(e=>{document.body.inert=false;document.querySelector('main').inert=true;$('cloud').disabled=true;say(e.message)});
else {document.body.inert=false;say('Update Safari or Edge to a version with Web Locks to open Duet safely.');$('play').disabled=$('cloud').disabled=true}





