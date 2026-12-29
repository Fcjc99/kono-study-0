import {HEARTS,heartsOf,islandLevel,LEVELS,PER_LEVEL,stampCount,STAMPS,stampStates,BUILDS,type IslandLife} from '../../store/islandLife'
import {JobPic} from './drawings'

/** What it all adds up to: the island's level, the stamps that raise it (ready ones first, then the nearest), and
 * how close KONO's friends have become. */
const Hearts=({n,name}:{n:number;name:string})=><span className="w3-hearts" role="img" aria-label={n+' of 5 hearts with '+name}>{Array.from({length:5},(_,i)=><svg key={i} width="20" height="18" viewBox="0 0 20 18" aria-hidden="true"><path d="M10 16C3 11 1.500 8 1.500 5.500a4 4 0 0 1 8.500-1 4 4 0 0 1 8.500 1C18.500 8 17 11 10 16z" fill={i<n?'#ef6f7f':'#fff'} stroke="#7a4130" strokeWidth="1.800" strokeLinejoin="round"/></svg>)}</span>
export default function Goals({life,pals,onCollect}:{life:IslandLife;/** Friends who are about today */pals:{id:string;name:string}[];onCollect:(id:string)=>void}){
 const level=islandLevel(life),count=stampCount(life),top=level>=LEVELS.length,into=count%PER_LEVEL,unlock=BUILDS.filter(b=>(b.level??1)>level).sort((a,b)=>a.level!-b.level!)[0]
 const all=stampStates(life).map((s,i)=>({...s,i,near:s.next?Math.min(1,s.have/s.next):-1})).sort((a,b)=>Number(b.ready)-Number(a.ready)||b.near-a.near||a.i-b.i)
 return <>
  <div className="w3-level"><p><b>Level {level}: {LEVELS[level-1]}</b>{top?'As lovely as an island can be.':PER_LEVEL-into+(PER_LEVEL-into===1?' more stamp':' more stamps')+' to level '+(level+1)+'.'+(unlock?' The '+unlock.name.toLowerCase()+' can be built at level '+unlock.level+'.':'')}</p>
   {!top&&<span className="w3-bar" aria-hidden="true"><i style={{width:into/PER_LEVEL*100+'%'}}/></span>}</div>
  <ul className="w3-stamps" aria-label={'Stamp book: '+count+' of '+STAMPS.length*3+' stamps'}>{all.map(({stamp:s,got,ready,have,next,near})=><li key={s.id} className={ready?'is-ready':got===3?'is-full':''}>
   <span className="w3-stamp" aria-hidden="true"><JobPic id={s.pic}/></span>
   <span className="w3-stamp-text"><b>{s.name}</b><small>{s.of[0].toUpperCase()+s.of.slice(1)+': '+(next?Math.min(have,next)+' of '+next:have)}</small>{next&&!ready&&<span className="w3-bar" aria-hidden="true"><i style={{width:near*100+'%'}}/></span>}</span>
   {ready?<button type="button" className="w3-build-go" aria-label={'Collect the stamp: '+s.name} onClick={()=>onCollect(s.id)}>Collect</button>:<span className="w3-dots" role="img" aria-label={got+' of 3 stamps'}>{[0,1,2].map(i=><i key={i} className={i<got?'is-got':''}/>)}</span>}</li>)}</ul>
  {pals.length>0&&<section className="w3-pals"><h3>Friends about today</h3><ul>{pals.map(p=>{const n=heartsOf(life,p.id),pts=life.found['pal:'+p.id]??0;return <li key={p.id}><b>{p.name}</b><Hearts n={n} name={p.name}/><small>{n>=5?'The best of friends':HEARTS[n]-pts<=2?'Nearly another heart':'Chat, play or give something'}</small></li>})}</ul></section>}
 </>
}
