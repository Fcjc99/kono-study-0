import {useCallback,useEffect,useRef,useState} from 'react'
import {gameSound} from '../../konoSounds'

const STONES=[['Red','#f0605a'],['Orange','#f7944a'],['Yellow','#ffd152'],['Green','#8ccf6a'],['Blue','#7fa8e8'],['Purple','#c0a3ee']] as const
/** One more note, never the same twice running */
const grow=(notes:number[])=>{let n=Math.floor(Math.random()*6);if(n===notes[notes.length-1])n=(n+1+Math.floor(Math.random()*5))%6;return [...notes,n]}
/** Chime stones: KONO plays a little tune, you play it back, and each round adds a note. A wrong note only ends the
 * tune; there is nothing to lose. */
export default function ChimeGame({best,sound,onTune,close}:{best:number;sound:boolean;/** A whole tune played back: how many notes */onTune:(n:number)=>void;close:()=>void}){
 const [tune,setTune]=useState<number[]>([]),[lit,setLit]=useState(-1),[turn,setTurn]=useState<'ready'|'kono'|'you'|'over'>('ready'),at=useRef(0),timers=useRef<number[]>([])
 const later=useCallback((f:()=>void,ms:number)=>{timers.current.push(window.setTimeout(f,ms))},[])
 useEffect(()=>()=>{for(const t of timers.current)window.clearTimeout(t)},[])
 const ring=(i:number)=>{gameSound('score',sound,i*1.5);setLit(i);later(()=>setLit(l=>l===i?-1:l),260)}
 // Each note waits for the one before it to have been seen, so a slow phone never drops one
 const play=(notes:number[])=>{
  setTune(notes);setTurn('kono');at.current=0;const gap=Math.max(330,560-notes.length*22)
  const next=(k:number)=>{if(k===notes.length){setTurn('you');return}ring(notes[k]);window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>later(()=>next(k+1),gap)))}
  later(()=>next(0),500)
 }
 const tap=(i:number)=>{
  if(turn!=='you'){if(turn!=='kono')ring(i);return}
  if(i!==tune[at.current]){gameSound('nope',sound);setTurn('over');return}
  ring(i);at.current++
  if(at.current===tune.length){onTune(tune.length);later(()=>play(grow(tune)),650);setTurn('kono')}
 }
 const line=turn==='ready'?'KONO plays a tune. Can you play it back?':turn==='kono'?(tune.length?'Listen…':'')
  :turn==='you'?'Your turn! '+tune.length+(tune.length===1?' note':' notes'):tune.length>1?'Lovely! You played '+(tune.length-1)+(tune.length===2?' note':' notes')+' in a row.':'Oops! Have another go.'
 return <section className="w3-drawer" aria-label="Chime stones"><div className="w3-drawer-top"><p className="w3-drawer-title" role="status">{line}</p><button type="button" className="w3-done" onClick={close}>Done</button></div>
  <div className="w3-chimes" role="group" aria-label="The stones">{STONES.map(([name,color],i)=><button type="button" key={name} className={lit===i?'is-lit':''} style={{background:color,height:132-i*9}} aria-label={name} onClick={()=>tap(i)}><span aria-hidden="true">{i+1}</span></button>)}</div>
  <div className="w3-chimes-foot"><p className="w3-hint">{best?'Longest tune: '+best+(best===1?' note':' notes'):'Five notes in a row earns some stardust.'}</p>{(turn==='ready'||turn==='over')&&<button type="button" className="w3-done" onClick={()=>play(grow(grow([])))}>{turn==='over'?'Play again':'Start'}</button>}</div>
 </section>
}
