import type {CSSProperties} from 'react'

/** The little level in a task's bar (themes/daily.css, alive.ts): a stretch of KONO's island for each class, KONO, a coin
 * for each step (three without any), and a crop at the end that grows with it. Only a picture of what the bar says. */
export default function TaskRun({steps,at,bud=5,big=false}:{steps:number;at:number;bud?:number;big?:boolean}){const n=Math.min(6,steps||3),grown=at>=1?3:!at?0:at<.5?1:2;return <span className={'task-run'+(big?' is-big':'')} aria-hidden="true" style={{'--at':at,'--k':bud,'--g':grown} as CSSProperties}>{Array.from({length:n},(_,i)=><i key={i} className={at>i/n?'is-got':undefined} style={{'--p':(i+1)/(n+1)} as CSSProperties}/>)}<u/><b/></span>}
