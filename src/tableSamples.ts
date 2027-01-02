/** Recorded sounds for KONO's tables (public/audio/table; where they come from: public/licenses/table-sounds.txt), fetched
 * when a table opens. Until they're here, or if they can't be had, src/tableSounds.ts makes the sound itself. */
type Part={/** They take turns */files:string[];vol:number;/** In how many seconds */at?:number;/** One for each level, this far apart */every?:number;/** At most this many */most?:number}
const tiles=['tile-1','tile-2','tile-3'],cards=['card-2','card-3','card-1'],wood=['wood-1','wood-2']
export const SAMPLES:Record<string,Part[]>={
 // Ivory on wood, and ivory on ivory
 clack:[{files:tiles,vol:.55},{files:wood,vol:.75}],
 pick:[{files:['pick-1','pick-2'],vol:.34}],
 wash:[{files:['wash-1'],vol:.6},{files:['wash-2'],vol:.4,at:.34},{files:['wash-2'],vol:.45,at:.72}],
 call:[{files:['thud'],vol:.9},{files:tiles,vol:.6,at:.26},{files:tiles,vol:.6,at:.36},{files:tiles,vol:.7,at:.46},{files:['bell'],vol:.5,at:.46}],
 kong:[{files:['thud'],vol:1},{files:['gong'],vol:.75},{files:tiles,vol:.55,at:.26},{files:tiles,vol:.6,at:.34},{files:tiles,vol:.6,at:.42},{files:tiles,vol:.7,at:.5}],
 // Cards
 slide:[{files:['slide-3','slide-1','slide-2'],vol:.8}],
 flip:[{files:['slide-1','slide-2'],vol:.6},{files:cards,vol:.6,at:.08}],
 slap:[{files:cards,vol:.95},{files:wood,vol:.45}],
 shuffle:[{files:['fan'],vol:.8},{files:['fan'],vol:.7,at:.36},{files:['card-1'],vol:.8,at:.82}],
 deal:[{files:cards,vol:.5,every:.085,most:12}],
 gather:[{files:['slide-3','slide-1','slide-2'],vol:.6,every:.075,most:9}],
 unwrap:[{files:['open'],vol:.9}],
 // Signs
 saved:[{files:['set'],vol:.9},{files:['glass'],vol:.4,at:.2}],
 safe:[{files:['safe'],vol:.95}],
 ding:[{files:['glass'],vol:.5}],
 yours:[{files:['yours'],vol:.7}],
 alert:[{files:['offer'],vol:1}],
 win:[{files:['win'],vol:1}],
 // The special effects
 thunder:[{files:['crackle'],vol:.5},{files:['slam'],vol:.7,at:.02},{files:['crackle'],vol:.42,at:.16},{files:['slam'],vol:.6,at:.17},{files:['thunder'],vol:1.5,at:.1}],
 slam:[{files:['slam'],vol:.8},{files:['thud'],vol:.7}],
 spark:[{files:['crackle'],vol:.34}],
 flare:[{files:['whoosh'],vol:.34},{files:['crackle'],vol:.16,at:.12}],
 zap:[{files:['crackle'],vol:.7},{files:['slam'],vol:.8,at:.02},{files:['thunder'],vol:1.2,at:.08}],
 quake:[{files:['slam'],vol:.95},{files:['rumble'],vol:1.7},{files:['blast'],vol:.5,at:.03}],
 boom:[{files:['blast'],vol:1},{files:['rumble'],vol:1.5}],
 swirl:[{files:['swirl-2'],vol:.45},{files:['swirl-1'],vol:.45,at:.12}],
 magic:[{files:['magic-1','magic-2'],vol:.6}],
 bloom:[{files:['bloom'],vol:.75},{files:['swirl-1'],vol:.25,at:.1}],
 roar:[{files:['whoosh'],vol:.5},{files:['roar'],vol:.85,at:.12}],
 flap:[{files:['flap'],vol:.5,every:.3,most:6}],
 firework:[{files:['firework-1','firework-2'],vol:.42,every:.3,most:7}],
 burst:[{files:['pop-1','pop-2'],vol:1},{files:['splash'],vol:.5,at:.04}],
 bubble:[{files:['bubbles'],vol:.8}],
 whoosh:[{files:['whoosh'],vol:.55}],
}
/** What's called out loud at the mahjong table, and by whom (by which friend it is; 0 is you). */
export const CALLS=['pong','chow','kong','tsumo','ron','ready'] as const
export type Call=typeof CALLS[number]
const SPEAKER:Record<number,string>={0:'you',1:'bea',3:'dot',4:'moss'}
export const voiceFile=(bot:number,call:Call)=>'say-'+(SPEAKER[bot]??'you')+'-'+call

const kept=new Map<string,AudioBuffer>(),asked=new Set<string>(),turn:Record<string,number>={}
/** Fetches what a table needs. */
export function loadSamples(c:BaseAudioContext,calls:boolean){
 const names=[...Object.values(SAMPLES).flatMap(l=>l.flatMap(p=>p.files)),...(calls?Object.keys(SPEAKER).flatMap(b=>CALLS.map(w=>voiceFile(Number(b),w))):[])]
 for(const n of new Set(names)){if(asked.has(n))continue;asked.add(n);void fetch('/audio/table/'+n+'.mp3').then(r=>{if(!r.ok)throw new Error(n);return r.arrayBuffer()}).then(b=>c.decodeAudioData(b)).then(b=>{kept.set(n,b)}).catch(()=>{asked.delete(n)})}
}
const play=(c:BaseAudioContext,out:AudioNode,b:AudioBuffer,at:number,vol:number)=>{const s=c.createBufferSource(),g=c.createGain();s.buffer=b;g.gain.value=vol;s.connect(g).connect(out);s.start(at)}
/** Plays a recorded sound, if it's here: whether it did. */
export function playSample(c:BaseAudioContext,out:AudioNode,kind:string,at:number,level:number):boolean{
 const parts=SAMPLES[kind];if(!parts?.every(p=>p.files.every(f=>kept.has(f))))return false
 for(const p of parts)for(let i=0;i<(p.every?Math.max(1,Math.min(p.most!,level)):1);i++){const n=turn[kind]=(turn[kind]??0)+1;play(c,out,kept.get(p.files[n%p.files.length])!,at+(p.at??0)+i*(p.every??0),p.vol)}
 return true
}
/** Someone calls out. */
export function say(c:BaseAudioContext,out:AudioNode,bot:number,call:Call,at:number):boolean{const b=kept.get(voiceFile(bot,call));if(b)play(c,out,b,at,2.3);return !!b}
