async function loadCore(frame){
  const realm=frame.contentWindow;
  return new Promise((resolve,reject)=>{
    realm.wasmReady=()=>resolve(realm.Module);
    realm.Module={onAbort:()=>reject(Error('The emulator core could not start.'))};
    const script=realm.document.createElement('script');
    script.src=new URL('core/nds.js',document.baseURI).href;
    script.onerror=()=>reject(Error('Could not load the emulator core.'));
    realm.document.head.append(script);
  });
}
export class Player{
  constructor(canvases,onSave,onError){this.ctx=canvases.map(c=>c.getContext('2d',{alpha:false}));this.onSave=onSave;this.onError=onError;this.keys=new Map();this.touch=null;this.eco=true;this.muted=false}
  unlock(){
    try{this.audio??=new (window.AudioContext||window.webkitAudioContext)();if(!this.gain){this.gain=this.audio.createGain();this.gain.gain.value=this.volume??1;this.gain.connect(this.audio.destination)}this.audio.resume().catch(()=>{})}catch{}
  }
  async boot(file,save){
    this.unload();
    this.frame=document.createElement('iframe');this.frame.hidden=true;document.body.append(this.frame);
    const m=this.m=await loadCore(this.frame);
    const p=m._prepareRomBuffer(file.size);
    if(!p)throw Error('There is not enough memory for this cartridge.');
    for(let i=0;i<file.size;i+=4194304)m.HEAPU8.set(new Uint8Array(await file.slice(i,i+4194304).arrayBuffer()),p+i);
    if(save?.length){const ptr=m._savGetPointer(save.length);m.HEAPU8.set(save,ptr)}
    m._savUpdateChangeFlag();
    if(!m._loadROM(file.size))throw Error('The DS core could not load this cartridge. Check that it is a patched .nds file.');
    this.video=m._getSymbol(4);this.pcm=m._getSymbol(6)/2;this.frames=0;this.loaded=true;
  }
  unload(){
    this.loaded=false;this.changed=false;
    this.frame?.remove();this.frame=null;this.heap=null;this.images=null;this.m=null;
  }
  capture(force=false){
    if(!this.loaded)return;
    if(this.m._savUpdateChangeFlag()){this.changed=true;this.lastChange=performance.now()}
    if(this.changed&&(force||performance.now()-this.lastChange>=350)){
      const n=this.m._savGetSize(),p=this.m._savGetPointer(0);
      if(n){this.changed=false;this.onSave(this.m.HEAPU8.slice(p,p+n))}
    }
  }
  get view(){return this.ctx[0].canvas.ownerDocument.defaultView}
  run(){
    if(this.running||!this.loaded||this.view.document.hidden)return;
    this.running=true;this.onRunningChange?.(true);this.prev=performance.now();this.acc=17;this.audioEnd=0;
    const tick=now=>{
      if(!this.running)return;
      try{
        if(!this.view.document.hidden)this.pollController?.();
        const saving=Boolean(this.autoBoost&&this.changed&&now-this.lastChange<350);
        const speed=saving?4:this.fast?2:1;
        if(speed!==this.speed)this.onSpeed?.(speed>1,saving);
        this.speed=speed;
        this.acc=Math.min(this.view.document.hidden?300:Math.max(90,40*speed),this.acc+Math.max(0,now-this.prev)*speed);
        this.prev=now;
        while(this.acc>=1000/59.8261){
          this.acc-=1000/59.8261;const draw=!this.view.document.hidden&&this.frames%((this.eco?2:1)*this.speed)===0;
          let mask=this.view.document.hidden?0:this.padMask||0;for(const bit of this.keys.values())mask|=1<<bit;
          this.m._runFrame(+draw,mask,+!!this.touch,...(this.touch||[0,0]));
          if(draw){const heap=this.m.HEAPU8.buffer;if(this.heap!==heap){this.heap=heap;this.images=this.ctx.map((_,i)=>new ImageData(new Uint8ClampedArray(heap,this.video+i*196608,196608),256,192))}
            this.ctx.forEach((ctx,i)=>ctx.putImageData(this.images[i],0,0))}
          this.frames++;if(this.frames%4===0)this.drainAudio();
          if(this.frames%6===0)this.capture();
        }
        this.schedule()
      }catch(e){this.stop();this.onError(e)}
    };this.schedule=()=>{this.clock?.cancelAnimationFrame(this.raf);this.clock?.clearTimeout(this.timer);this.clock=this.view;if(!this.running)return;if(this.view.document.hidden)this.timer=this.clock.setTimeout(()=>tick(performance.now()),40);else this.raf=this.clock.requestAnimationFrame(()=>tick(performance.now()))};this.schedule()
  }
  drainAudio(){
    const n=this.m._fillAudioBuffer(4096),a=this.audio;
    if(!n||this.muted||a?.state!=='running'||this.audioEnd>a.currentTime+.22)return;
    const b=a.createBuffer(2,n,48000),pcm=new Int16Array(this.m.HEAPU8.buffer);
    for(let c=0;c<2;c++){const out=b.getChannelData(c);for(let i=0;i<n;i++)out[i]=pcm[this.pcm+i*2+c]/32768}
    const s=a.createBufferSource();s.buffer=b;s.playbackRate.value=this.speed||1;s.connect(this.gain);const at=Math.max(a.currentTime+.012,this.audioEnd||0);s.start(at);this.audioEnd=at+b.duration/(this.speed||1);
  }
  stop(){this.running=false;this.speed=1;this.onRunningChange?.(false);this.clock?.clearTimeout(this.timer);this.onStop?.();this.clock?.cancelAnimationFrame(this.raf);this.keys.clear();this.touch=null;this.capture(true);this.audio?.suspend().catch(()=>{})}
}



