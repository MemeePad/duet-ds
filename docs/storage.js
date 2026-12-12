let opening;
function open(){return opening??=new Promise((resolve,reject)=>{
  const r=indexedDB.open('duet-ds-1',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('data');
  r.onsuccess=()=>resolve(r.result); r.onerror=()=>reject(r.error);
})}
export async function read(key){
  const db=await open();
  return new Promise((resolve,reject)=>{const r=db.transaction('data').objectStore('data').get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
}
export async function write(key,value){
  const db=await open();
  return new Promise((resolve,reject)=>{const tx=db.transaction('data','readwrite');tx.objectStore('data').put(value,key);tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)});
}
export function encode(bytes){
  let s=''; for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(s);
}
export function equal(a,b){return a?.length===b?.length && a?.every((v,i)=>v===b[i])}
export async function api(c,path,options={}){
  const r=await fetch('https://api.github.com/repos/'+c.repo+path,{cache:'no-store',signal:AbortSignal.timeout(18000),...options,headers:{Authorization:'Bearer '+c.token,Accept:'application/vnd.github+json',...options.headers}});
  if(!r.ok){const e=new Error('GitHub returned '+r.status+'. Check your connection, repository and token permissions.');e.status=r.status;throw e}return r;
}
export async function checkRepo(c){
  const repo=await (await api(c,'')).json();
  if(!repo.private)throw Error('Please select a private repository for your saves.');
  await api(c,'/branches/'+encodeURIComponent(repo.default_branch));return repo.default_branch;
}
const path=id=>'/contents/'+id.split('/').map(encodeURIComponent).join('/');
export async function pull(c,id){
  const ref='?ref='+encodeURIComponent(c.branch);let file;
  try{file=await (await api(c,path(id)+ref)).json()}catch(e){if(e.status!==404)throw e;await checkRepo(c);return {sha:null,bytes:null}}
  let bytes;
  if(file.encoding==='base64')bytes=Uint8Array.from(atob(file.content),x=>x.charCodeAt(0));
  else {const blob=await api(c,'/git/blobs/'+file.sha,{headers:{Accept:'application/vnd.github.raw+json'}});bytes=new Uint8Array(await blob.arrayBuffer())}
  if(!bytes.length||bytes.length!==file.size)throw Error('Incomplete GitHub save. Try again.');
  return {sha:file.sha,bytes};
}
export async function push(c,id,local){
  const body={message:'Save cartridge '+id.slice(0,10),content:encode(local.bytes),branch:c.branch};
  if(local.sha)body.sha=local.sha;
  return (await (await api(c,path(id),{method:'PUT',body:JSON.stringify(body)})).json()).content.sha;
}
export function decide(local,remote){
  if(local.bytes&&remote.bytes&&equal(local.bytes,remote.bytes))return 'same';
  if(local.dirty && local.sha!==remote.sha)return 'conflict';
  if(local.dirty)return 'push';
  if(local.sha!==remote.sha)return 'pull';
  return 'same';
}

