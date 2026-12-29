import {useState} from 'react'
import Drawing from './Drawing'
import type {Art} from './strokes'
import {CRITTERS,ISLES,LAST_PAGE,picture,clue,isOpen,type IsleId,type Progress} from '../../store/lanternIsles'

const day=(iso:string)=>new Date(iso).toLocaleDateString(undefined,{month:'short',day:'numeric'})
/** KONO's field journal: a spread for each isle, with its animals (as you drew them, or a clue to where they are)
 * and the pages of Wren's diary found there. */
export default function Journal({done,arts,start,close}:{done:Progress;arts:Record<string,Art>;start:IsleId;close:()=>void}){
 const [tab,setTab]=useState<IsleId>(start),isle=ISLES.find(i=>i.id===tab)!,open=isOpen(tab,done.lit)
 const [pick,setPick]=useState<string|null>(null),list=CRITTERS.filter(c=>c.isle===tab),big=list.find(c=>c.id===pick&&done.drawn.has(c.id))
 const got=isle.pages.map((text,i)=>({n:i+1,text,at:done.pages.get(tab+'-'+(i+1))}))
 return <section className="journal" aria-label="Field journal">
  <header><h2>Field journal</h2><p>{done.drawn.size} of {CRITTERS.length} sketched</p><button type="button" className="isles-x" aria-label="Close the journal" onClick={close}>×</button></header>
  <div className="journal-tabs" role="group" aria-label="Isles">{ISLES.map(i=><button type="button" key={i.id} aria-pressed={i.id===tab} onClick={()=>{setTab(i.id);setPick(null)}}>{isOpen(i.id,done.lit)?i.name:'In the fog'}</button>)}</div>
  {!open?<p className="journal-fog">You can’t see this isle yet. Light the lantern before it and the fog will lift.</p>
  :<div className="journal-spread">
   <div className="journal-left">
    <ul className="journal-grid">{list.map(c=>{const at=done.drawn.get(c.id);return <li key={c.id}>{at
     ?<button type="button" aria-pressed={pick===c.id} onClick={()=>setPick(p=>p===c.id?null:c.id)}>{arts[c.id]?<Drawing art={arts[c.id]}/>:<img src={picture(c.id)} alt=""/>}<b>{c.name}</b></button>
     :<div className="is-blank"><span aria-hidden="true">?</span><small>{clue(c).map((t,i)=>i?<em key={t}>{t}</em>:t)}</small></div>}</li>})}</ul>
   </div>
   <div className="journal-right">
    {big&&arts[big.id]&&<Drawing art={arts[big.id]} label={'Your drawing of the '+big.name.toLowerCase()}/>}
    {big&&<article className="journal-note"><img src={picture(big.id)} alt=""/><div><h3>{big.name}</h3><p>{big.note}</p><small>Sketched {day(done.drawn.get(big.id)!)}</small></div></article>}
    <h3>Wren’s diary</h3>
    <ol className="diary">{got.map(g=><li key={g.n} className={g.at?'':'is-lost'}>{g.at?g.text:'A page is missing here.'}</li>)}</ol>
    {done.last&&<p className="diary is-last">{LAST_PAGE}</p>}
   </div>
  </div>}
 </section>
}
