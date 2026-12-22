import Icon from './Icon'

export type HangTag={id:string;title:string;time?:string;done:boolean}

const blossom=(x:number,y:number,s=1)=><g key={x+'-'+y} transform={`translate(${x} ${y}) scale(${s})`}>
 <g fill="url(#sk-petal)">{[0,72,144,216,288].map(a=><path key={a} d="M0-1.6c-4.4-5.4-5.4-10.2-1.7-13.4l1.7 2.6 1.7-2.6c3.7 3.2 2.7 8-1.7 13.4z" transform={`rotate(${a})`}/>)}</g>
 <circle r={2.6} fill="#ffe7a1"/>
</g>
/** Sakura's branch: drawn once, across the top of the Today hero. */
export function SakuraBranch({className='sk-branch'}:{className?:string}){
 return <svg className={className} viewBox="0 0 600 70" preserveAspectRatio="xMinYMin slice" aria-hidden="true">
  <defs><radialGradient id="sk-petal" cx=".5" cy=".7" r=".9"><stop offset="0" stopColor="#ffe3ea"/><stop offset=".75" stopColor="var(--sk-pink,#ee9db6)"/><stop offset="1" stopColor="#d9708f"/></radialGradient>
   <linearGradient id="sk-wood" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#7a4d44"/><stop offset="1" stopColor="var(--sk-branch,#5a3a33)"/></linearGradient></defs>
  <path d="M-10 40q70-6 130 4t190-14q80-6 140 6t160-10" stroke="url(#sk-wood)" strokeWidth={6} fill="none" strokeLinecap="round"/>
  <path d="M110 43q22-22 50-24M200 36q10 14 30 16M400 40q20-18 46-20M500 34q12 14 32 14" stroke="url(#sk-wood)" strokeWidth={3} fill="none" strokeLinecap="round"/>
  {[[22,36,1],[70,40,.85],[158,20,1],[140,44,.8],[232,52,.9],[262,28,1],[292,24,.75],[352,42,.9],[420,38,1],[446,20,.8],[506,46,.9],[540,30,1],[584,36,.85]].map(([x,y,s])=>blossom(x,y,s))}
  <g fill="#7aa35b"><path d="M96 42q8-10 16-6-6 9-16 6z"/><path d="M210 38q6 8 14 6-4-9-14-6z"/><path d="M470 40q8-10 16-6-6 9-16 6z"/></g>
 </svg>
}

/** The Today hero in the Sakura theme: a blossoming branch with today's things hanging from it as paper tags
 * (done ones stamped with a red seal), the date written down the side, and KONO's line and coins underneath.
 * Same parts as the usual hero (KONO's face opens the island, the coins open KONO Town). */
export default function SakuraHero({today,tags,hello,line,pose,onKono,coins,coinLabel,onTown,progress}:{
 today:string;tags:HangTag[];hello:string;line:string;pose:string;onKono:()=>void;coins:number;coinLabel:string;onTown:()=>void
 progress?:{due:number;done:number}
}){
 const d=new Date(today+'T12:00:00')
 const shown=tags.slice(0,4)
 return <section className="today-kono today-hero sk-hero" aria-label="KONO">
  <SakuraBranch/>
  <div className="sk-hero-body">
   <ul className="sk-tags" aria-label="Due today">
    {shown.length?shown.map((t,i)=><li key={t.id} className={t.done?'is-done':undefined} style={{'--drop':[10,34,18,40][i]+'px','--tilt':[-2,1.5,-1,2][i]+'deg'} as React.CSSProperties}>
     <small>{t.done?'Done':t.time||'Today'}</small><b>{t.title||'Untitled'}</b>
     {t.done&&<span className="sk-seal" aria-hidden="true"><Icon name="check" size={18}/></span>}
    </li>):<li className="is-empty" style={{'--drop':'14px','--tilt':'-1.5deg'} as React.CSSProperties}><small>Today</small><b>Nothing due</b></li>}
   </ul>
   <p className="sk-date"><span className="sk-sr">{d.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</span><strong aria-hidden="true">{d.getDate()}</strong><small aria-hidden="true">{d.toLocaleDateString(undefined,{month:'long'})} · {d.toLocaleDateString(undefined,{weekday:'long'})}</small></p>
  </div>
  <div className="sk-hero-kono">
   <button type="button" className="today-kono-face" aria-label="Visit KONO’s island" onClick={onKono}><img src={pose} alt="" width={48} height={48}/></button>
   <p><b>{hello}.</b> {line}</p>
   {progress&&progress.due>0&&<span className="sk-count" role="img" aria-label={progress.done+' of '+progress.due+' due today done'}>{progress.done}<small>/{progress.due}</small></span>}
   <button type="button" className="today-coins" aria-label={coinLabel} onClick={onTown}><span aria-hidden="true">🪙</span> {Math.max(0,coins).toLocaleString()}</button>
  </div>
 </section>
}
