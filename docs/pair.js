import {write} from './storage.js';

const $=id=>document.getElementById(id);
const enc=new TextEncoder(),dec=new TextDecoder();
const toText=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const toBytes=text=>Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));

async function deriveKey(code,salt){
  const base=await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:200000},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}

async function seal(cfg){
  const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0');
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const body=enc.encode(JSON.stringify({repo:cfg.repo,token:cfg.token}));
  const data=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await deriveKey(code,salt),body));
  const url=new URL(location.href);
  url.search='';url.hash='pair='+toText(new Uint8Array([...salt,...iv,...data]));
  return {code,url:url.href};
}

async function unseal(text,code){
  const bytes=toBytes(text);
  const key=await deriveKey(code,bytes.slice(0,16));
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(16,28)},key,bytes.slice(28));
  return JSON.parse(dec.decode(plain));
}

export async function showPairing(cfg){
  $('pairQr').innerHTML='';$('pairCode').textContent='';$('pairMsg').textContent='';
  $('pair').showModal();
  const {code,url}=await seal(cfg);
  const qr=qrcode(0,'L');qr.addData(url);qr.make();
  $('pairQr').innerHTML=qr.createSvgTag({cellSize:4,margin:0,scalable:true});
  $('pairCode').textContent=code.slice(0,3)+' '+code.slice(3);
  $('pairCopy').onclick=async()=>{
    try{await navigator.clipboard.writeText(url);$('pairMsg').textContent='Link copied. Open it on your other device.'}
    catch{$('pairMsg').textContent='Copy failed. Scan the QR code instead.'}
  };
}

export function incomingPairing(cfg,checkRepo){
  const match=location.hash.match(/^#pair=([\w-]+)$/);
  if(!match)return false;
  history.replaceState(null,'',location.pathname);
  $('pairInMsg').textContent=cfg?'This replaces the GitHub connection on this device.':'';
  $('pairIn').showModal();$('pairInput').focus();
  return new Promise(resolve=>{
    $('pairIn').onclose=()=>resolve(false);
    $('pairForm').onsubmit=async e=>{
      e.preventDefault();e.submitter.disabled=true;$('pairInMsg').textContent='Connecting…';
      try{
        let next;
        try{next=await unseal(match[1],$('pairInput').value.replace(/\D/g,''))}
        catch{throw Error('That code doesn’t match. Check the code on your other device.')}
        next.branch=await checkRepo(next);
        await write('config',next);
        $('pairIn').onclose=null;resolve(true);
      }catch(err){$('pairInMsg').textContent=err.message}
      finally{e.submitter.disabled=false}
    };
  });
}
