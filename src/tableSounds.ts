import {bench} from './arcadeAudio'
import {loadSamples,playSample,say,type Call} from './tableSamples'

/** What you hear at KONO's tables (KONO Seven, KONO Last Card, Mini Golf and KONO Mahjong): paper, wood and ivory, the
 * weather of Storm, bubbles, a toy cannon, and every robot in a voice of its own. Written here, like the arcade's other
 * effects, and placed left or right by who it comes from. */
export const TABLE_SOUNDS=['thunder','quake','swirl','magic','bloom','roar','flap','firework','call-out','wash','slide','flip','slap','shuffle','deal','clack','pick','shell','bust','saved','safe','seven','gather','zap','bubble','burst','click','boom','whoosh','swap','nap','back','rainbow','yours','alert','call','kong','win','grab','nope','tide','wave','ding','hello','glad','aww','rattle','unwrap','snow','spark','flare','slam'] as const
export type TableSound=typeof TABLE_SOUNDS[number]
/** A sound in a moment: what, when (ms from now), whose seat (0 is you; -1 the middle), and how big. */
export type Beat={s:TableSound;at?:number;seat?:number;level?:number;/** Which robot is speaking */bot?:number;/** What's called out */call?:Call}
/** Left to right, by seat, at a table of five. */
const PAN=[0,-.6,-.25,.25,.6]
/** Bea is bright, Rusty scratchy and mid, Dot high and quick, Moss low and slow. They babble, as people in small towns do. */
const VOICE=[{f:0,pace:0},{f:330,pace:.085},{f:220,pace:.09},{f:415,pace:.07},{f:156,pace:.12}]
/** The two notes a mouth adds, for a, e, i, o and u. */
const VOWELS=[[800,1250],[480,1900],[320,2300],[470,880],[350,760]] as const
/** Short, dry sounds need more than ringing ones to be heard as loud. */
const LOUD:Partial<Record<TableSound,number>>={slide:4.5,pick:4.5,grab:3.6,slap:3,deal:2.6,flip:2.3,clack:3,boom:2.3,burst:2.6,wave:2.3,gather:1.7,seven:1,win:1,kong:1,call:1.1,hello:2.4,glad:2.4,aww:2.4,bust:1.9}
const last:Record<string,number>={}
export function tableSound(kind:TableSound,enabled:boolean,{seat=-1,level=0,bot=seat,call='pong'}:{seat?:number;level?:number;bot?:number;call?:Call}={}){
 if(!enabled)return
 const b=bench();if(!b)return
 const {c,tone,hiss,hz}=b,t=c.currentTime+.005,key=kind+seat
 // The same thing twice at once is heard once.
 if(t-(last[key]??-1)<.03)return
 last[key]=t
 const o=c.createGain();o.gain.value=LOUD[kind]??1.5
 if(c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=PAN[seat]??0;o.connect(p).connect(b.out)}else o.connect(b.out)
 const n=Math.max(0,Math.min(12,level)),paper=(at:number,vol=.22,f=2600)=>{hiss(c,o,{at,dur:.07,vol,type:'bandpass',freq:f,to:f*.55,q:.9});tone(c,o,{type:'triangle',freq:170,to:90,at:at+.035,dur:.05,vol:vol*.5})}
 const bell=(m:number,at:number,vol=.13,dur=.5)=>{tone(c,o,{freq:hz(m),at,dur,vol,wet:true});tone(c,o,{freq:hz(m+12),at,dur:dur*.5,vol:vol*.35})}
 const wood=(f:number,at:number,vol=.3)=>{tone(c,o,{freq:f,to:f*.8,at,dur:.07,vol,attack:.001});tone(c,o,{type:'triangle',freq:f*2.7,at,dur:.03,vol:vol*.35,attack:.001});hiss(c,o,{at,dur:.018,vol:vol*.5,freq:3000})}
 // A recorded one where there is one; what's below is for the rest, and until they've come
 if(kind==='call-out'?say(c,o,bot,call,t):playSample(c,o,kind,t,level)){o.gain.value=1;return}
 switch(kind){
  case 'slide':hiss(c,o,{at:t,dur:.16,vol:.2,type:'bandpass',freq:1500,to:4200,q:.8});break
  case 'flip':hiss(c,o,{at:t,dur:.05,vol:.2,type:'bandpass',freq:3600,q:1.2});paper(t+.09,.2,2200);break
  // A card thrown down: a crack of paper on wood
  case 'slap':hiss(c,o,{at:t,dur:.05,vol:.42,type:'bandpass',freq:2300,q:.6});tone(c,o,{freq:190+n*12,to:70,at:t,dur:.13,vol:.5,attack:.001});break
  // Tiles washed: pushed round and round before they're dealt
  case 'wash':for(let i=0;i<14;i++)wood(1100+((i*5)%7)*130,t+i*.06+(i%3)*.012,.1+.1*Math.sin(i/13*Math.PI));break
  case 'shuffle':for(let i=0;i<22;i++)hiss(c,o,{at:t+i*.021+(i%3)*.004,dur:.03,vol:.07+.09*Math.sin(i/21*Math.PI),type:'bandpass',freq:2000+i*110,q:1.4});paper(t+.52,.26,1800);break
  case 'deal':for(let i=0;i<Math.max(4,n);i++)paper(t+i*.085,.14,2100+(i%4)*260);break
  // Ivory on wood, and ivory on ivory
  case 'clack':wood(1180+n*14,t,.3);tone(c,o,{freq:2900,at:t+.012,dur:.05,vol:.06,attack:.001});break
  case 'pick':wood(1650,t,.14);break
  // Each shell in a row rings one note higher up
  case 'shell':wood(740,t,.18);bell(72+[0,2,4,7,9,12,16][Math.min(6,n)],t+.02,.14,.45);break
  case 'bust':hiss(c,o,{at:t,dur:.16,vol:.3,type:'bandpass',freq:1400,to:500,q:.6});tone(c,o,{type:'sawtooth',freq:330,to:82,at:t+.03,dur:.5,vol:.13});tone(c,o,{type:'triangle',freq:247,to:62,at:t+.05,dur:.55,vol:.2});break
  case 'saved':tone(c,o,{freq:220,to:880,at:t,dur:.2,vol:.2});for(let i=0;i<4;i++)bell(76+[0,3,7,12][i],t+.16+i*.06,.12);break
  case 'safe':bell(67,t);bell(72,t+.1);bell(76,t+.2,.14,.7);break
  case 'seven':for(let i=0;i<7;i++){bell(72+[0,2,4,5,7,9,12][i],t+i*.08,.15,.6);if(i%2===0)hiss(c,o,{at:t+i*.08,dur:.05,vol:.05,freq:7000})}for(const m of [72,76,79,84])bell(m,t+.62,.1,1.2);break
  // Cards coming to someone, one after another, heavier the more there are
  case 'gather':for(let i=0;i<Math.max(1,Math.min(9,level));i++){paper(t+i*.075,.18,2500-i*90);if(level>1)tone(c,o,{type:'triangle',freq:hz(64-i),at:t+i*.075,dur:.07,vol:.1})}break
  case 'thunder':case 'zap':{hiss(c,o,{at:t,dur:.08,vol:.4,freq:3500});for(let i=0;i<5;i++)tone(c,o,{type:'sawtooth',freq:1900-i*240,to:300,at:t+i*.028,dur:.05,vol:.1});hiss(c,o,{at:t+.07,dur:.75+n*.05,vol:.34,type:'lowpass',freq:420,to:90,q:.7});tone(c,o,{freq:72,to:34,at:t+.06,dur:.6,vol:.42});break}
  case 'bubble':for(let i=0;i<3;i++)tone(c,o,{freq:300+i*130+n*30,to:620+i*190+n*30,at:t+i*.075,dur:.075,vol:.19});break
  case 'firework':case 'burst':hiss(c,o,{at:t,dur:.06,vol:.5,type:'bandpass',freq:1800,q:.5});tone(c,o,{freq:900,to:160,at:t,dur:.11,vol:.4,attack:.001});for(let i=0;i<5;i++)tone(c,o,{freq:1300+((i*7)%5)*260,to:2200,at:t+.07+i*.045,dur:.04,vol:.06});break
  case 'click':wood(520,t,.34);wood(390,t+.09,.24);break
  case 'quake':case 'roar':case 'slam':case 'boom':tone(c,o,{freq:150,to:32,at:t,dur:.55,vol:.75,attack:.002});hiss(c,o,{at:t,dur:.45,vol:.45,type:'lowpass',freq:1500,to:110,q:.5});hiss(c,o,{at:t,dur:.04,vol:.3,freq:2500});break
  case 'swirl':case 'flap':case 'flare':case 'whoosh':hiss(c,o,{at:t,dur:.55,vol:.3,type:'bandpass',freq:300,to:3200,q:.9});for(let i=0;i<5;i++)bell(69+i*3,t+.2+i*.06,.06,.7);break
  case 'swap':tone(c,o,{freq:420,to:840,at:t,dur:.2,vol:.16});tone(c,o,{freq:840,to:420,at:t+.17,dur:.2,vol:.16});paper(t+.34);break
  case 'nap':for(const [i,f] of [330,262,208].entries())tone(c,o,{type:'triangle',freq:f,to:f*.86,at:t+i*.17,dur:.24,vol:.2,attack:.03});break
  case 'back':tone(c,o,{type:'triangle',freq:700,to:300,at:t,dur:.17,vol:.2});tone(c,o,{type:'triangle',freq:300,to:700,at:t+.17,dur:.17,vol:.2});break
  case 'magic':case 'bloom':case 'rainbow':for(let i=0;i<6;i++)bell(72+[0,4,7,11,14,19][i],t+i*.05,.09,.7);break
  case 'yours':bell(76,t,.1,.35);bell(83,t+.09,.11,.5);break
  case 'alert':for(let i=0;i<3;i++){tone(c,o,{type:'square',freq:988,at:t+i*.1,dur:.06,vol:.05});tone(c,o,{freq:1976,at:t+i*.1,dur:.07,vol:.08})}break
  // Pong and Chow: tiles brought together, and a bright call
  case 'call':wood(1100,t,.3);wood(1240,t+.07,.3);wood(1390,t+.14,.34);bell(74,t+.16,.15);bell(81,t+.22,.15,.7);break
  case 'kong':for(const [f,v] of [[98,.4],[147,.2],[233,.12],[349,.07]] as const)tone(c,o,{freq:f,to:f*.985,at:t,dur:1.5,vol:v,attack:.006,wet:true});hiss(c,o,{at:t,dur:.3,vol:.1,type:'bandpass',freq:1200,q:.4});for(let i=0;i<4;i++)wood(1000+i*110,t+i*.06,.22);break
  case 'win':for(const [i,m] of [67,72,76,79,84].entries())bell(m,t+i*.09,.16,.6);for(const m of [72,76,79,84,88])bell(m,t+.5,.09,1.5);for(let i=0;i<12;i++)hiss(c,o,{at:t+.5+i*.05,dur:.05,vol:.05,freq:5000+i*300});break
  case 'grab':hiss(c,o,{at:t,dur:.045,vol:.13,type:'bandpass',freq:2800,q:1});tone(c,o,{freq:420,to:560,at:t,dur:.05,vol:.08});break
  case 'nope':tone(c,o,{type:'triangle',freq:196,at:t,dur:.08,vol:.2});tone(c,o,{type:'triangle',freq:165,at:t+.1,dur:.12,vol:.2});break
  case 'tide':hiss(c,o,{at:t,dur:1,vol:.2,type:'lowpass',freq:1800,to:200,q:.6});bell(64,t+.1,.08,1);bell(60,t+.3,.08,1);break
  case 'wave':for(let i=0;i<3;i++)hiss(c,o,{at:t+i*.19,dur:.3,vol:.2,type:'bandpass',freq:500+i*200,to:1900+i*300,q:.6});break
  case 'spark':hiss(c,o,{at:t,dur:.06,vol:.2,freq:3800});for(let i=0;i<3;i++)tone(c,o,{type:'sawtooth',freq:1700-i*300,to:400,at:t+i*.03,dur:.04,vol:.05});break
  case 'ding':bell(84+n,t,.13,.5);break
  // A surprise box: something's in there… and out it comes
  case 'rattle':for(let i=0;i<7;i++)wood(560+((i*3)%5)*90,t+i*.07,.1+i*.02);tone(c,o,{freq:260,to:620,at:t,dur:.52,vol:.09});break
  case 'unwrap':hiss(c,o,{at:t,dur:.05,vol:.4,type:'bandpass',freq:1700,q:.6});tone(c,o,{freq:240,to:960,at:t,dur:.12,vol:.3});for(let i=0;i<8;i++)bell(72+[0,4,7,12,16,19,24,28][i],t+.05+i*.045,.1,.7);break
  case 'snow':hiss(c,o,{at:t,dur:.2,vol:.2,type:'bandpass',freq:900,to:2600,q:.8});hiss(c,o,{at:t+.24,dur:.12,vol:.4,type:'lowpass',freq:1500,to:300});for(let i=0;i<4;i++)bell(91-i*3,t+.3+i*.07,.06,.6);break
  case 'hello':case 'glad':case 'aww':case 'call-out':{
   // Two to four syllables, up when they're pleased and down when they aren't
   const v=VOICE[kind==='call-out'?bot||1:bot]??VOICE[1],tune=kind==='hello'?[0,5,2]:kind==='call-out'?[0,7]:kind==='glad'?[0,4,7,9]:[4,1,-4]
   tune.forEach((k,i)=>{
    const at=t+i*v.pace*1.55,f=v.f*2**(k/12),src=c.createOscillator(),env=c.createGain(),len=v.pace*1.35
    src.type='sawtooth';src.frequency.setValueAtTime(f*.96,at);src.frequency.linearRampToValueAtTime(f*(kind==='aww'?.86:1.06),at+len)
    env.gain.setValueAtTime(.0001,at);env.gain.linearRampToValueAtTime(.3,at+.014);env.gain.exponentialRampToValueAtTime(.0001,at+len)
    for(const [n,q] of VOWELS[(bot*2+i*3+(kind==='aww'?3:0))%5].entries()){const m=c.createBiquadFilter(),a=c.createGain();m.type='bandpass';m.frequency.value=q*(v.f>300?1.12:1);m.Q.value=6;a.gain.value=n?.5:1;src.connect(m).connect(a).connect(env)}
    env.connect(o);src.start(at);src.stop(at+len+.05)
   });break
  }
 }
}
/** Fetches the recorded sounds, when a table opens. `calls`: and what's called out at the mahjong table. */
export function readyTable(enabled:boolean,calls:boolean){const b=enabled?bench():null;if(b)loadSamples(b.c,calls)}
/** Plays beats in time. Gives back how to stop the ones still to come. */
export function playBeats(beats:Beat[],enabled:boolean){
 if(!enabled)return ()=>undefined
 const jobs=beats.map(b=>window.setTimeout(()=>tableSound(b.s,true,b),b.at??0))
 return ()=>jobs.forEach(j=>window.clearTimeout(j))
}
