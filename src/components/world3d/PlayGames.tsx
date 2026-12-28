import {useEffect,useRef,useState} from 'react'
import {gameSound} from '../../konoSounds'

type Common={friend:string;sound:boolean;calm:boolean;close:()=>void}
/** Jump rope with a friend: tap as the rope comes round to KONO's feet. It turns a little faster as you go, and a
 * trip only ends the go. */
export function RopeGame({friend,best,sound,calm,onJumps,close}:Common&{best:number;onJumps:(n:number)=>void}){
 const [stage,setStage]=useState<'ready'|'on'|'over'>('ready'),[n,setN]=useState(0),rope=useRef<SVGPathElement>(null),kono=useRef<SVGGElement>(null),shade=useRef<SVGEllipseElement>(null)
 const run=useRef({a:0,jump:-1,count:0,raf:0,last:0,live:false})
 useEffect(()=>{const r=run.current;return ()=>cancelAnimationFrame(r.raf)},[])
 const draw=()=>{const r=run.current,up=r.jump>=0?Math.sin(Math.min(1,r.jump)*Math.PI)*34:0,y=78+Math.cos(r.a)*62;rope.current?.setAttribute('d',`M22 70 Q150 ${70+(y-70)*2} 278 70`);rope.current?.setAttribute('stroke-width',Math.sin(r.a)>0?'6':'3.5');kono.current?.setAttribute('transform',`translate(150 ${128-up}) scale(${1+(up?-.03:0)} ${1+up/500})`);shade.current?.setAttribute('rx',String(30-up*.35))}
 const step=(now:number)=>{
  const r=run.current,dt=Math.min(.05,(now-r.last)/1000);r.last=now;const speed=(2.7+Math.min(1.9,r.count*.075))*(calm?.8:1),before=r.a;r.a+=speed*dt;if(r.jump>=0){r.jump+=dt/.5;if(r.jump>=1)r.jump=-1}
  // The rope passes underfoot each time round (angle 0): KONO has to be off the ground
  if(Math.floor(r.a/(Math.PI*2))>Math.floor(before/(Math.PI*2))){
   const up=r.jump>=0&&r.jump<.93;if(up){r.count++;setN(r.count);gameSound('score',sound,Math.min(8,r.count/3))}
   else{r.live=false;gameSound('nope',sound);setStage('over');onJumps(r.count);draw();return}}
  draw();r.raf=requestAnimationFrame(step)
 }
 const start=()=>{const r=run.current;cancelAnimationFrame(r.raf);Object.assign(r,{a:-Math.PI*1.55,jump:-1,count:0,last:performance.now(),live:true});setN(0);setStage('on');r.raf=requestAnimationFrame(step)}
 const jump=()=>{const r=run.current;if(!r.live){if(stage!=='on')start();return}if(r.jump<0){r.jump=0;gameSound('place',sound)}}
 return <section className="w3-drawer" aria-label={'Jump rope with '+friend}><div className="w3-drawer-top"><p className="w3-drawer-title" role="status">{stage==='ready'?friend+' has a rope! Jump as it comes round to KONO’s feet.':stage==='over'?(n?'You jumped '+n+(n===1?' time!':' times!'):'Oops, tangled!'):'Jumps: '+n}</p><button type="button" className="w3-done" onClick={close}>Done</button></div>
  <button type="button" className="w3-rope" aria-label={stage==='on'?'Jump':'Start jumping'} onPointerDown={e=>{e.preventDefault();jump()}} onKeyDown={e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();e.stopPropagation();jump()}}}>
   <svg viewBox="0 0 300 160" aria-hidden="true" stroke="#7a4130" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round"><path d="M-600 138h1500v22H-600z" fill="#b9d977" stroke="none"/><ellipse ref={shade} cx="150" cy="142" rx="30" ry="6" fill="rgb(90 60 40/.25)" stroke="none"/><path d="M22 70v68M278 70v68" stroke="#a9682f" strokeWidth="7"/><circle cx="22" cy="68" r="7" fill="#ef7f6d"/><circle cx="278" cy="68" r="7" fill="#ef7f6d"/>
    <g ref={kono} transform="translate(150 128)"><ellipse cx="-11" cy="8" rx="9" ry="5" fill="#f2a93a"/><ellipse cx="11" cy="8" rx="9" ry="5" fill="#f2a93a"/><path d="M0-56c-6-7 8-9 4-2 20-2 32 13 31 30C35-7 20 6 0 6S-35-7-35-28C-36-45-22-57 0-56z" fill="#f3e0bd"/><circle cx="-13" cy="-28" r="5.5" fill="#2a2030" stroke="none"/><circle cx="13" cy="-28" r="5.5" fill="#2a2030" stroke="none"/><circle cx="-11" cy="-30" r="1.8" fill="#fff" stroke="none"/><circle cx="15" cy="-30" r="1.8" fill="#fff" stroke="none"/><ellipse cx="-22" cy="-19" rx="5" ry="3" fill="#ff9fb4" stroke="none"/><ellipse cx="22" cy="-19" rx="5" ry="3" fill="#ff9fb4" stroke="none"/><path d="M-6-21c2 4 5 4 6 0 1 4 4 4 6 0" fill="none"/></g>
    <path ref={rope} d="M22 70 Q150 -54 278 70" fill="none" stroke="#e2574c" strokeWidth="5"/></svg>
   <span>{stage==='on'?'Tap to jump':stage==='over'?'Tap to play again':'Tap to start'}</span></button>
  <p className="w3-hint">{best?'Your best: '+best+(best===1?' jump. ':' jumps. '):''}Ten in a row earns some stardust.</p></section>
}

/** Which way? A friend makes up its mind to look left or right; toss it a berry on that side. Its eyes give it away,
 * if you're quick. */
/** Each friend's own colours, ears and mouth */
const FACES:Record<string,{fur:string;ears?:'cat'|'long'|'round'|'tuft';bill?:string}>={cat:{fur:'#f0b878',ears:'cat'},fox:{fur:'#ee9a5a',ears:'cat'},duck:{fur:'#57a05c',bill:'#f7b93e'},frog:{fur:'#9bcf6a',ears:'round'},bunny:{fur:'#f3e6da',ears:'long'},turtle:{fur:'#a9cf8a'},hedgehog:{fur:'#e6c49a',ears:'round'},owl:{fur:'#b98a5c',ears:'tuft',bill:'#f2a53a'}}
export function GuessGame({friend,who,sound,calm,onDone,close}:Common&{/** Which friend, for its face */who:string;onDone:(right:number)=>void}){
 const ROUNDS=5,face=FACES[who]??FACES.cat,[round,setRound]=useState(0),[right,setRight]=useState(0),[stage,setStage]=useState<'ready'|'think'|'pick'|'show'|'over'>('ready'),[side,setSide]=useState(0),[peek,setPeek]=useState(0),[mine,setMine]=useState(0),timers=useRef<number[]>([])
 useEffect(()=>()=>{for(const t of timers.current)window.clearTimeout(t)},[])
 const later=(f:()=>void,ms:number)=>timers.current.push(window.setTimeout(f,ms))
 const go=(n:number)=>{const s=Math.random()<.5?-1:1,quick=Math.max(150,420-n*55)*(calm?1.5:1);setRound(n);setSide(s);setMine(0);setPeek(0);setStage('think');later(()=>setPeek(s),500+Math.random()*700);later(()=>setPeek(0),1300+quick);later(()=>setStage('pick'),1500+quick)}
 const toss=(s:number)=>{if(stage!=='pick')return;const ok=s===side,total=right+(ok?1:0);setMine(s);setStage('show');setRight(total);gameSound(ok?'win':'nope',sound);later(()=>{if(round+1<ROUNDS)go(round+1);else{setStage('over');onDone(total)}},1300)}
 const look=stage==='show'?side:peek,line=stage==='ready'?'Which way will '+friend+' turn? Watch its eyes, then toss a berry to that side.':stage==='think'?'Hmm… '+friend+' is thinking.':stage==='pick'?'Which way?':stage==='show'?(mine===side?'Yes! Caught it!':'Other way! Never mind.'):right+' of '+ROUNDS+(right>=4?'. You know '+friend+' very well.':'. '+friend+' had a lovely time.')
 return <section className="w3-drawer" aria-label={'Which way, with '+friend}><div className="w3-drawer-top"><p className="w3-drawer-title" role="status">{line}</p><button type="button" className="w3-done" onClick={close}>Done</button></div>
  <div className="w3-guess"><button type="button" disabled={stage!=='pick'} onClick={()=>toss(-1)}>← Left</button>
   <svg viewBox="0 0 160 130" width="190" aria-hidden="true" stroke="#7a4130" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round"><g style={{transform:`translateX(${stage==='show'?look*16:0}px) rotate(${stage==='show'?look*7:0}deg)`,transformOrigin:'80px 110px',transition:calm?'none':'transform .22s cubic-bezier(.3,1.6,.6,1)'}}>{face.ears&&<path d={{cat:'M44 44 38 14l26 16M116 44l6-30-26 16',long:'M50 40C34-4 62-8 68 30M110 40c16-44-12-48-18-10',round:'M36 42c-10-20 20-28 24-10M124 42c10-20-20-28-24-10',tuft:'M42 40 34 20l22 10M118 40l8-20-22 10'}[face.ears]} fill={face.fur}/>}<path d="M80 24c-34 0-50 22-50 46s20 44 50 44 50-20 50-44-16-46-50-46z" fill={face.fur}/><ellipse cx="60" cy="68" rx="15" ry="17" fill="#fffaf0"/><ellipse cx="100" cy="68" rx="15" ry="17" fill="#fffaf0"/><g fill="#2a2030" stroke="none" style={{transform:`translateX(${look*8}px)`,transition:calm?'none':'transform .09s'}}><circle cx="60" cy="70" r="8"/><circle cx="100" cy="70" r="8"/></g><ellipse cx="42" cy="88" rx="8" ry="5" fill="#ff9fb4" stroke="none"/><ellipse cx="118" cy="88" rx="8" ry="5" fill="#ff9fb4" stroke="none"/>{face.bill?<path d={stage==='show'&&mine===side?'M66 88c8-8 20-8 28 0-2 14-26 14-28 0z':'M66 90c8-7 20-7 28 0-8 5-20 5-28 0z'} fill={face.bill}/>:<path d={stage==='show'&&mine===side?'M70 90c4 12 16 12 20 0z':'M73 92c3 5 11 5 14 0'} fill={stage==='show'&&mine===side?'#c0504a':'none'}/>}</g>{stage==='show'&&<circle cx={80+mine*62} cy="72" r="8" fill="#5a76cf"/>}</svg>
   <button type="button" disabled={stage!=='pick'} onClick={()=>toss(1)}>Right →</button></div>
  <div className="w3-chimes-foot"><p className="w3-hint">{stage==='ready'||stage==='over'?'Four or more out of five earns a little something.':'Round '+(round+1)+' of '+ROUNDS}</p>{(stage==='ready'||stage==='over')&&<button type="button" className="w3-done" onClick={()=>{setRight(0);go(0)}}>{stage==='over'?'Play again':'Start'}</button>}</div></section>
}
