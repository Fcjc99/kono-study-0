import type {HeroProps} from './heroTypes'

/** Stone Garden's Today hero: one quiet path of stepping stones from now to evening, in time order (the stone
 * you're on is ringed; done stones sit to one side, faded), a dry-brush ensō beside the date, and one small
 * vermilion seal. No shadows, no colour but the seal. KONO and the coins follow below a hairline. */
export default function StoneHero({today,tags,hello,line,pose,onKono,coins,coinLabel,onTown,progress}:HeroProps){
 const d=new Date(today+'T12:00:00')
 const path=[...tags.filter(t=>!t.done),...tags.filter(t=>t.done)].slice(0,4)
 return <section className="today-kono today-hero sg-hero" aria-label="KONO">
  <div className="sg-head">
   <p className="sg-date"><small>{d.toLocaleDateString(undefined,{weekday:'long'})}</small><strong>{d.toLocaleDateString(undefined,{month:'long',day:'numeric'})}</strong></p>
   <svg className="sg-enso" viewBox="0 0 70 70" aria-hidden="true"><defs><filter id="sg-dry"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves={2}/><feDisplacementMap in="SourceGraphic" scale={4}/></filter></defs><path d="M50 14a26 26 0 1 0 12 18" fill="none" stroke="currentColor" strokeWidth={6} strokeLinecap="round" filter="url(#sg-dry)"/>{progress&&progress.due>0&&<text x={35} y={41} textAnchor="middle">{progress.done}/{progress.due}</text>}</svg>
  </div>
  <ol className="sg-path" aria-label="Due today">
   {path.length?path.map((t,i)=><li key={t.id} className={t.done?'is-done':i===0?'is-now':undefined}>
    <span className="sg-stone" aria-hidden="true"/><div><b>{t.title||'Untitled'}</b><small>{t.done?'Done':i===0?'Now':t.time||'Today'}</small></div>
   </li>):<li className="is-empty"><span className="sg-stone" aria-hidden="true"/><div><b>Nothing due</b><small>A quiet day</small></div></li>}
  </ol>
  <div className="sg-foot">
   <button type="button" className="today-kono-face" aria-label="Visit KONO’s island" onClick={onKono}><img src={pose} alt="" width={40} height={40}/></button>
   <p><b>{hello}.</b> {line}</p>
   <button type="button" className="today-coins" aria-label={coinLabel} onClick={onTown}><span aria-hidden="true">🪙</span> {Math.max(0,coins).toLocaleString()}</button>
   <span className="sg-seal" aria-hidden="true"/>
  </div>
 </section>
}
