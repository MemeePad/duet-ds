import {api,checkRepo,encode} from './storage.js';
const chunkSize=8*1024*1024;
const ref=c=>c.branch.split('/').map(encodeURIComponent).join('/');
const json=async(c,url,options)=>(await api(c,url,options)).json();
const send=(c,url,body,method='POST')=>json(c,url,{method,body:JSON.stringify(body),signal:AbortSignal.timeout(120000)});
export const folder=cart=>'cartridges/'+cart.name.normalize('NFC').replace(/[^\p{L}\p{N} _.-]/gu,'_').slice(0,55).replace(/^\.+|[ .]+$/g,'')+'--'+cart.id;
export async function digest(blob){
  const bytes=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
  return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
}
export async function catalog(c){
  const head=await json(c,'/git/ref/heads/'+ref(c));
  const commit=await json(c,'/git/commits/'+head.object.sha);
  const root=await json(c,'/git/trees/'+commit.tree.sha);
  const dir=root.tree.find(x=>x.type==='tree'&&x.path==='cartridges');
  const entries=dir?(await json(c,'/git/trees/'+dir.sha)).tree:[];
  const games=entries.filter(x=>x.type==='tree'&&/--[0-9a-f]{64}$/.test(x.path)).map(x=>({id:x.path.slice(-64),name:x.path.slice(0,-66),dir:'cartridges/'+x.path,tree:x.sha}));
  return {games,head:head.object.sha,tree:commit.tree.sha};
}
export async function upload(c,cart,progress){
  await checkRepo(c);
  let base=await catalog(c);
  const known=()=>base.games.find(g=>g.id===cart.id);
  if(known())return known();
  const dir=folder(cart),tree=[],parts=[];
  for(let offset=0;offset<cart.file.size;offset+=chunkSize){
    const name=cart.file.size<=chunkSize?'game.nds':'game.nds.part'+String(parts.length+1).padStart(3,'0');
    progress('Uploading '+cart.name+' · '+(parts.length+1)+' / '+Math.ceil(cart.file.size/chunkSize));
    const bytes=new Uint8Array(await cart.file.slice(offset,offset+chunkSize).arrayBuffer());
    const {sha}=await send(c,'/git/blobs',{content:encode(bytes),encoding:'base64'});
    parts.push({sha,size:bytes.length});tree.push({path:dir+'/'+name,type:'blob',mode:'100644',sha});
  }
  tree.push({path:dir+'/cartridge.json',type:'blob',mode:'100644',content:JSON.stringify({version:1,id:cart.id,name:cart.name,size:cart.file.size,icon:cart.icon,parts})});
  for(let attempt=0;;attempt++){
    const t=await send(c,'/git/trees',{base_tree:base.tree,tree});
    const commit=await send(c,'/git/commits',{tree:t.sha,parents:[base.head],message:'Add cartridge '+cart.name});
    try{await send(c,'/git/refs/heads/'+ref(c),{sha:commit.sha,force:false},'PATCH');return {id:cart.id,name:cart.name,dir,icon:cart.icon}}
    catch(e){if(attempt>=2||![409,422].includes(e.status))throw e;base=await catalog(c);if(known())return known()}
  }
}
export async function downloadCart(c,game,progress){
  const meta=await metadata(c,game);
  return downloadParts(c,game,progress,meta);
}
export async function metadata(c,game){
  const path=game.dir.split('/').map(encodeURIComponent).join('/');
  const file=await json(c,'/contents/'+path+'/cartridge.json?ref='+encodeURIComponent(c.branch));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(file.content),x=>x.charCodeAt(0))));
}
async function downloadParts(c,game,progress,meta){
  if(meta.id!==game.id||meta.version!==1||!Array.isArray(meta.parts)||meta.parts.length<1||meta.parts.length>64||!Number.isSafeInteger(meta.size)||meta.size<512||meta.size>536870912)throw Error('Invalid cartridge manifest.');
  const chunks=[];let total=0;
  for(const part of meta.parts){
    if(!/^[a-f0-9]{40}$/.test(part.sha)||!Number.isSafeInteger(part.size)||part.size<=0||part.size>chunkSize)throw Error('Invalid cartridge part.');
    progress('Downloading '+game.name+' · '+(chunks.length+1)+' / '+meta.parts.length);
    const response=await api(c,'/git/blobs/'+part.sha,{headers:{Accept:'application/vnd.github.raw+json'},signal:AbortSignal.timeout(120000)});
    const bytes=await response.blob();if(bytes.size!==part.size)throw Error('Incomplete cartridge download.');
    total+=bytes.size;chunks.push(bytes);
  }
  const blob=new Blob(chunks);if(total!==meta.size||await digest(blob)!==game.id)throw Error('Cartridge verification failed. Try downloading again.');
  return {id:game.id,name:meta.name,file:blob};
}
