import Coin from './Coin'
import type {HeroProps} from './heroTypes'

/** Star points for a four-point star of radius r, centred on 0,0. */
const star=(r:number)=>`M0 ${-r}L${r*.24} ${-r*.24} ${r} 0 ${r*.24} ${r*.24} 0 ${r} ${-r*.24} ${r*.24} ${-r} 0 ${-r*.24} ${-r*.24}Z`
/** Where the day's stars sit, in a 300 × 260 sky, zig-zagging down in time order; each label sits on the open
 * side of its star (right of the left-hand stars, left of the right-hand ones). */
const SPOTS:[number,number][]=[[54,30],[226,98],[74,166],[238,232]]

/** The moon of the day: its lit share follows how much of today's homework is done. */
function Moon({lit}:{lit:number}){
 return <svg className="sn-moon" viewBox="0 0 54 54" aria-hidden="true">
  <defs><radialGradient id="sn-moonlight" cx=".35" cy=".3" r=".9"><stop offset="0" stopColor="#fffbe8"/><stop offset="1" stopColor="var(--sn-moon,#f3dc9a)"/></radialGradient><clipPath id="sn-moonclip"><circle cx={27} cy={27} r={20}/></clipPath></defs>
  <circle cx={27} cy={27} r={26} fill="var(--sn-moon,#f3dc9a)" opacity={.14}/>
  <circle cx={27} cy={27} r={20} fill="url(#sn-moonlight)"/>
  <g clipPath="url(#sn-moonclip)"><circle cx={27+42*lit} cy={27} r={21} fill="var(--sn-shade,rgba(20,24,60,.8))"/></g>
  <circle cx={27} cy={27} r={20} fill="none" stroke="var(--sn-moon,#f3dc9a)" strokeWidth={1.2} opacity={.8}/>
 </svg>
}

/** Starry Night's Today hero: the day drawn as a constellation in time order. Done homework is a lit gold star,
 * the next is the brightest star with a halo, the rest are outlines, joined by a dotted line; a moon in the
 * corner waxes as the day gets done. KONO's line and the coins sit underneath, as in the usual hero. */
export default function StarryHero({today,tags,hello,line,pose,onKono,coins,coinLabel,onTown,progress}:HeroProps){
 const d=new Date(today+'T12:00:00')
 // Time order across the sky: done first (already behind you), then what's left.
 const sky=[...tags.filter(t=>t.done),...tags.filter(t=>!t.done)].slice(0,4)
 const next=sky.findIndex(t=>!t.done)
 const lit=progress&&progress.due?progress.done/progress.due:0
 return <section className="today-kono today-hero sn-hero" aria-label="KONO">
  <div className="sn-head">
   <p className="sn-date"><strong>{d.toLocaleDateString(undefined,{weekday:'long'})}</strong><em>{d.toLocaleDateString(undefined,{month:'long',day:'numeric'})}</em></p>
   <p className="sn-phase"><Moon lit={lit}/>{progress&&progress.due>0?<span>{progress.done} of {progress.due} done</span>:<span>A clear sky</span>}</p>
  </div>
  <div className="sn-sky">
   <svg className="sn-chart" viewBox="0 0 300 260" preserveAspectRatio="none" aria-hidden="true">
    <defs><radialGradient id="sn-halo"><stop offset="0" stopColor="var(--sn-glow,#c3cbff)" stopOpacity=".75"/><stop offset="1" stopColor="var(--sn-glow,#c3cbff)" stopOpacity="0"/></radialGradient></defs>
    <g className="sn-dust">{[[20,22],[120,16],[170,40],[280,26],[30,230],[150,250],[292,140],[150,130],[24,110],[200,180]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r={i%3?.9:1.4}/>)}</g>
    {sky.length>1&&<path className="sn-line" d={'M'+SPOTS.slice(0,sky.length).map(p=>p.join(' ')).join(' L')}/>}
    {sky.map((t,i)=>{const [x,y]=SPOTS[i];return <g key={t.id} transform={`translate(${x} ${y})`} className={t.done?'is-done':i===next?'is-next':'is-later'}>
     {i===next&&<circle r={30} fill="url(#sn-halo)"/>}
     <path d={star(t.done?9:i===next?15:8)}/>
    </g>})}
   </svg>
   <ul className="sn-labels" aria-label="Due today">
    {sky.length?sky.map((t,i)=>{const [x,y]=SPOTS[i];return <li key={t.id} className={(t.done?'is-done':i===next?'is-next':'')+(i%2?' is-left':'')} style={i%2?{right:(100-x/300*100)+'%',top:(y/260*100)+'%'}:{left:(x/300*100)+'%',top:(y/260*100)+'%'}}>
     <small>{t.done?'Done':i===next?'Up next':t.time||'Today'}</small><b>{t.title||'Untitled'}</b>
    </li>}):<li className="is-empty" style={{left:'40%',top:'40%'}}><small>Today</small><b>Nothing due</b></li>}
   </ul>
  </div>
  <div className="sn-foot">
   <button type="button" className="today-kono-face" aria-label="Visit KONO’s island" onClick={onKono}><img src={pose} alt="" width={44} height={44}/></button>
   <p><b>{hello}.</b> {line}</p>
   <button type="button" className="today-coins" aria-label={coinLabel} onClick={onTown}><Coin/> {Math.max(0,coins).toLocaleString()}</button>
  </div>
 </section>
}
