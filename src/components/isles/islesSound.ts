import type {IsleId} from '../../store/lanternIsles'

/** The sound of an isle, made on the spot with Web Audio (nothing to download): waves on the beach, leaves and
 * birds in the wood, wind over the snow. Very quiet, and only when KONO's sounds are on. Returns how to stop. */
export function ambience(isle:IsleId):()=>void{
 let ctx:AudioContext
 try{ctx=new AudioContext()}catch{return ()=>undefined}
 const out=ctx.createGain();out.gain.value=0;out.gain.linearRampToValueAtTime(isle==='beach'?.05:.026,ctx.currentTime+2);out.connect(ctx.destination)
 const len=ctx.sampleRate*4,buffer=ctx.createBuffer(1,len,ctx.sampleRate),data=buffer.getChannelData(0);let last=0
 for(let i=0;i<len;i++){last=(last+.02*(Math.random()*2-1))/1.02;data[i]=last*3.2}
 const noise=ctx.createBufferSource(),low=ctx.createBiquadFilter(),swell=ctx.createGain(),lfo=ctx.createOscillator(),depth=ctx.createGain()
 noise.buffer=buffer;noise.loop=true;low.type=isle==='snow'?'bandpass':'lowpass';low.frequency.value=isle==='beach'?620:isle==='forest'?900:420
 swell.gain.value=.55;lfo.frequency.value=isle==='beach'?.13:.07;depth.gain.value=.42;lfo.connect(depth).connect(swell.gain)
 noise.connect(low).connect(swell).connect(out);noise.start();lfo.start()
 const chirp=()=>{
  const at=ctx.currentTime+.05,base=2100+Math.random()*900
  for(let i=0;i<2+Math.floor(Math.random()*3);i++){const o=ctx.createOscillator(),g=ctx.createGain(),t=at+i*.13;o.frequency.setValueAtTime(base,t);o.frequency.exponentialRampToValueAtTime(base*1.35,t+.07);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.35,t+.015);g.gain.exponentialRampToValueAtTime(.001,t+.09);o.connect(g).connect(out);o.start(t);o.stop(t+.1)}
 }
 const birds=isle==='forest'?window.setInterval(()=>{if(Math.random()<.6)chirp()},3400):0
 return ()=>{window.clearInterval(birds);try{out.gain.cancelScheduledValues(ctx.currentTime);out.gain.setValueAtTime(out.gain.value,ctx.currentTime);out.gain.linearRampToValueAtTime(0,ctx.currentTime+.4)}catch{/* already closed */}window.setTimeout(()=>void ctx.close().catch(()=>undefined),500)}
}
