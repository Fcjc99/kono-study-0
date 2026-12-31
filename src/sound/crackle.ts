/** A campfire, made on the spot with Web Audio (nothing to download): a low, slow breath of air and small dry pops,
 * now and then two or three together. Quiet enough to read by. Returns how to stop it. */
export function crackle():()=>void{
 let ctx:AudioContext
 try{ctx=new AudioContext()}catch{return ()=>undefined}
 const out=ctx.createGain();out.gain.value=0;out.gain.linearRampToValueAtTime(.5,ctx.currentTime+1.5);out.connect(ctx.destination)
 const len=ctx.sampleRate*4,buffer=ctx.createBuffer(1,len,ctx.sampleRate),d=buffer.getChannelData(0);let last=0;for(let i=0;i<len;i++){last=(last+.02*(Math.random()*2-1))/1.02;d[i]=last*3}
 const air=ctx.createBufferSource(),low=ctx.createBiquadFilter(),soft=ctx.createGain();air.buffer=buffer;air.loop=true;low.type='lowpass';low.frequency.value=340;soft.gain.value=.16;air.connect(low).connect(soft).connect(out);air.start()
 const snap=ctx.createBuffer(1,Math.round(ctx.sampleRate*.05),ctx.sampleRate),s=snap.getChannelData(0);for(let i=0;i<s.length;i++)s[i]=(Math.random()*2-1)*Math.pow(1-i/s.length,9)
 const pop=(at:number)=>{const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();n.buffer=snap;n.playbackRate.value=.6+Math.random()*1.1;f.type='bandpass';f.frequency.value=900+Math.random()*2600;f.Q.value=1.2;g.gain.value=.05+Math.random()*Math.random()*.4;n.connect(f).connect(g).connect(out);n.start(at)}
 const timer=window.setInterval(()=>{if(Math.random()<.62){const n=Math.random()<.2?3:1;for(let i=0;i<n;i++)pop(ctx.currentTime+Math.random()*.2)}},230)
 return ()=>{window.clearInterval(timer);try{out.gain.cancelScheduledValues(ctx.currentTime);out.gain.setValueAtTime(out.gain.value,ctx.currentTime);out.gain.linearRampToValueAtTime(0,ctx.currentTime+.4)}catch{/* already closed */}window.setTimeout(()=>void ctx.close().catch(()=>undefined),500)}
}
