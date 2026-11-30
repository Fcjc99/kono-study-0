import {useState} from 'react'
import type {Treat} from '../store/konoCare'
import {paintPose,type LookId} from '../store/konoLooks'
import {DAILY_BONUS,FORMS,PETPETS,petpetSrc,type PetpetId,PATHS,STAGES,type Ancestor,type DiaryDay,type Form,type KonoTimes,type DailyItem,type Growth,type Need,type PathId,type Trait} from '../store/konoPet'
import './kono-pet.css'

/** What KONO's corner needs to show KONO as a pet (worked out in Workspace from store/konoPet). */
type Petpet=typeof PETPETS[number]
export type PetInfo={
 growth:Growth;path:PathId;traits:[Trait,Trait];clean:number;needs:Need[]
 /** The form KONO evolved into (none before Teen), every form it has been, and how it looks now (a paint goes on top). */
 form:Form|null;forms:Form[];look:LookId|null
 /** Which KONO this is, the ones before it (store/konoPet › generations), and whether it can graduate now. */
 gen:number;ancestors:Ancestor[];canGraduate:boolean;onGraduate:()=>void
 /** KONO's petpet (store/konoPet › PETPETS), whether one can join yet, and choosing one. */
 petpet:Petpet|null;canPetpet:boolean;onAdopt:(id:PetpetId)=>void
 /** This week's KONO Times (store/konoPet › konoTimes). */
 times:KonoTimes
 daily:{items:DailyItem[];done:number;all:boolean;claimed:boolean;shell:boolean};shellCoins:number
 diary:DiaryDay[];birthday:string|null;topSnack:Treat|null;hearts:{level:number;title:string};you:string
 canTuck:boolean
 onBath:()=>void;onFetch:()=>void;onShell:()=>void;onClaim:()=>void
 /** Opens the Arcade (playing there is playing together). */
 onArcade:()=>void
}

const ago=(day:string)=>{const d=Math.round((Date.parse(new Date().toISOString().slice(0,10))-Date.parse(day))/86_400_000);return d<=0?'today':d===1?'1 day old':d+' days old'}
const dayName=(day:string)=>{const d=new Date(day+'T12:00:00'),t=new Date();t.setHours(12,0,0,0);const n=Math.round((t.getTime()-d.getTime())/86_400_000);return n===0?'Today':n===1?'Yesterday':d.toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'})}

/** The stage badge and how far to the next one (on top of KONO in the corner). */
export function StageBadge({growth}:{growth:Growth}){
 const {stage,next,progress}=growth
 return <div className="pet-stage" aria-label={'KONO is a '+stage.name.toLowerCase()+(next?', '+Math.round(progress*100)+'% of the way to '+next.name.toLowerCase():'')}>
  <span aria-hidden="true">{stage.icon}</span><b>{stage.name}</b>
  {next&&<span className="pet-stage-bar" aria-hidden="true"><i style={{width:Math.round(progress*100)+'%'}}/></span>}
 </div>
}

/** What KONO would like right now, as chips under KONO. */
export function NeedChips({needs,onArcade}:{needs:Need[];onArcade:()=>void}){
 if(!needs.length)return <p className="pet-needs is-content">😊 KONO is happy and has everything it needs.</p>
 return <ul className="pet-needs" aria-label="KONO would like">{needs.map(n=><li key={n.id} className={'is-'+n.id}><span aria-hidden="true">{n.icon}</span><b>{n.label}</b><small>{n.hint}</small>{n.id==='bored'&&<button type="button" className="pet-go" onClick={onArcade}>🎮 Arcade</button>}</li>)}</ul>
}

/** A petpet asks to join (from the Kid stage on): pick one of four little companions. */
export function PetpetPicker({pet}:{pet:PetInfo}){
 if(!pet.canPetpet||pet.petpet)return null
 return <section className="pet-adopt" aria-label="Choose a petpet">
  <h3>🐾 A little friend wants to join KONO!</h3>
  <p>Pick a petpet. It stays by KONO’s side.</p>
  <div>{PETPETS.map(p=><button type="button" key={p.id} onClick={()=>pet.onAdopt(p.id)} aria-label={p.name+' the '+p.kind+': '+p.note}><img src={petpetSrc(p.id)} alt=""/><b>{p.name}</b><small>{p.kind}</small></button>)}</div>
 </section>
}

/** KONO's day: six little things to do together, a bonus for all six, and the day's seashell. */
export function TodayPanel({pet}:{pet:PetInfo}){
 const {daily:d}=pet,[looking,setLooking]=useState(false)
 const p=Math.round(d.done/d.items.length*100)
 const look=()=>{setLooking(true);window.setTimeout(()=>{setLooking(false);pet.onShell()},1100)}
 return <div className="pet-today">
  <div className="pet-today-head">
   <div className="pet-ring" style={{'--p':p} as React.CSSProperties} aria-hidden="true"><b>{d.done}</b><small>of {d.items.length}</small></div>
   <div><b>KONO’s day</b><p>{d.all?(d.claimed?'All done! See you tomorrow.':'All done! Your bonus is ready.'):'Do these together for a bonus of '+DAILY_BONUS+' 🪙.'}</p></div>
  </div>
  <ul className="pet-daily" aria-label="KONO’s day">{d.items.map(i=><li key={i.id} className={i.done?'is-done':''}><span className="pet-daily-icon" aria-hidden="true">{i.icon}</span><span>{i.label}</span>{i.id==='game'&&!i.done&&<button type="button" className="pet-go" onClick={pet.onArcade}>Play</button>}<span className="pet-daily-tick" aria-label={i.done?'done':'not yet'}>{i.done?'✓':''}</span></li>)}</ul>
  {d.all&&!d.claimed&&<button type="button" className="pet-claim" onClick={pet.onClaim}>🎁 Collect {DAILY_BONUS} 🪙</button>}
  <div className={'pet-beach'+(looking?' is-looking':'')+(d.shell?' is-found':'')}>
   <span className="pet-beach-scene" aria-hidden="true"><i className="pet-wave"/><i className="pet-shell">🐚</i></span>
   {d.shell?<p>🐚 KONO already found today’s seashell. Come back tomorrow!</p>:<button type="button" disabled={looking} onClick={look}>{looking?'KONO is looking…':'🐚 Look for a seashell'}</button>}
  </div>
 </div>
}

/** KONO's diary: a page for each day of the last week with something in it, written by KONO. */
function Times({t}:{t:KonoTimes}){
 return <article className="pet-times" aria-label="The KONO Times">
  <header><b>The KONO Times</b><small>{t.week}</small></header>
  <h4>{t.headline}</h4>
  {t.stories.length>0&&<ul>{t.stories.map(x=><li key={x}>{x}</li>)}</ul>}
  {t.family.length>0&&<><h5>Around the family</h5><ul>{t.family.map(x=><li key={x}>{x}</li>)}</ul></>}
 </article>
}

export function DiaryPanel({pet}:{pet:PetInfo}){
 return <><Times t={pet.times}/><DiaryPages pet={pet}/></>
}
function DiaryPages({pet}:{pet:PetInfo}){
 if(!pet.diary.length)return <p className="pet-empty">📔 KONO’s diary is empty for now. Feed it, play together or finish something, and KONO will write about it.</p>
 return <ol className="pet-diary" aria-label="KONO’s diary">{pet.diary.map(p=><li key={p.day}><h4><span aria-hidden="true">{p.mood}</span> {dayName(p.day)}</h4><p>Dear diary, {p.lines.join(' ')}</p><small>— KONO</small></li>)}</ol>
}

/** KONO's profile card: its stage and what it's growing into, its personality, its birthday and favorites. */
export function ProfilePanel({pet}:{pet:PetInfo}){
 const {growth:g}=pet,path=PATHS[pet.path],showPath=g.stage.id!=='baby'&&g.stage.id!=='little'
 return <div className="pet-profile">
  <div className="pet-card">
   <div className="pet-card-top"><span className="pet-card-stage">{pet.form?pet.form.icon+' '+pet.form.name+' · '+g.stage.name:g.stage.icon+' '+g.stage.name}</span><span className="pet-card-hearts" aria-label={pet.hearts.level+' hearts: '+pet.hearts.title}>{'♥'.repeat(Math.min(5,pet.hearts.level))}{pet.hearts.level>5?' +'+(pet.hearts.level-5):''}</span></div>
   <img className="pet-card-kono" src={paintPose('/garden/kono/happy.webp',pet.look)} alt="" style={{'--kono-scale':g.stage.scale} as React.CSSProperties}/>
   <h3>KONO{pet.gen>1&&<small className="pet-gen"> · generation {pet.gen}</small>}</h3>
   <p className="pet-card-note">{pet.form?.note??g.stage.note}</p>
   <dl>
    <div><dt>Personality</dt><dd>{pet.traits.map(t=><span key={t.id} className="pet-trait">{t.icon} {t.name}</span>)}</dd></div>
    {showPath&&<div><dt>{g.stage.id==='grown'?'Became':'Growing into'}</dt><dd>{path.icon} {path.name}: {path.note}</dd></div>}
    <div><dt>Loves</dt><dd>{pet.traits[0].likes}</dd></div>
    {pet.topSnack&&<div><dt>Favorite food</dt><dd>{pet.topSnack.emoji} {pet.topSnack.name}</dd></div>}
    {pet.birthday&&<div><dt>Birthday</dt><dd>{new Date(pet.birthday+'T12:00:00').toLocaleDateString(undefined,{month:'long',day:'numeric'})} · {ago(pet.birthday)}</dd></div>}
    {pet.petpet&&<div><dt>Petpet</dt><dd><img className="pet-card-petpet" src={petpetSrc(pet.petpet.id)} alt=""/> {pet.petpet.name} the {pet.petpet.kind}</dd></div>}
    <div><dt>Best friend</dt><dd>{pet.you} · {pet.hearts.title}</dd></div>
   </dl>
  </div>
  <ol className="pet-stages" aria-label="Growing up">{STAGES.map(s=>{const reached=STAGES.indexOf(s)<=STAGES.indexOf(g.stage);return <li key={s.id} className={(reached?'is-reached':'')+(s.id===g.stage.id?' is-now':'')}><span aria-hidden="true">{reached?s.icon:'?'}</span><small>{s.name}</small></li>})}</ol>
  <FormBook forms={pet.forms}/>
  <FamilyTree pet={pet}/>
  <button type="button" className="pet-save" onClick={()=>void saveCard(pet)}>📸 Save KONO’s card</button>
  {g.next&&<p className="pet-next">{g.toNext} more bond point{g.toNext===1?'':'s'} until KONO is a {g.next.name.toLowerCase()}. Finish work, care for KONO every day and grant its wishes.</p>}
 </div>
}

/** KONO's family tree: every KONO before this one (as the form it graduated in), and, once a grown-up has
 * been grown up for a week, graduating: it sets off to explore and leaves an egg for a new KONO. */
function FamilyTree({pet}:{pet:PetInfo}){
 const [asking,setAsking]=useState(false)
 const grown=pet.growth.stage.id==='grown'
 if(!pet.ancestors.length&&!grown)return null
 return <section className="pet-tree" aria-label="KONO’s family tree">
  <h3>Family tree <small>{pet.gen===1?'the first KONO':'generation '+pet.gen}</small></h3>
  <ol>{pet.ancestors.map(a=><li key={a.gen}><img src={paintPose('/garden/kono/happy.webp',a.form?.id??null)} alt="" loading="lazy"/><b>{a.form?.name??'KONO'}</b><small>Generation {a.gen} · {a.teen?a.teen.name+' → ':''}{a.form?.name??''}</small><small>Exploring since {new Date(a.at).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}</small></li>)}
   <li className="is-now"><img src={paintPose('/garden/kono/happy.webp',pet.look)} alt=""/><b>{pet.form?.name??'KONO'}</b><small>Generation {pet.gen} · now</small></li>
  </ol>
  {grown&&(pet.canGraduate?(asking?<div className="pet-graduate is-asking" role="group" aria-label="Graduate KONO">
    <p>🎓 {pet.form?.name??'KONO'} will set off to explore the world and leave you an egg. A new baby KONO hatches, with one of its traits. Your hearts and everything you’ve collected stay.</p>
    <div><button type="button" className="primary" onClick={()=>{setAsking(false);pet.onGraduate()}}>🥚 Graduate</button><button type="button" onClick={()=>setAsking(false)}>Not yet</button></div>
   </div>:<button type="button" className="pet-graduate" onClick={()=>setAsking(true)}>🎓 Graduate {pet.form?.name??'KONO'}…</button>)
   :<p className="pet-next">After a week as a grown-up, KONO can graduate and leave an egg for the next generation.</p>)}
 </section>
}

/** Every form KONO can evolve into: the ones it has been in color, the rest as silhouettes with a hint. */
function FormBook({forms}:{forms:Form[]}){
 const seen=new Set(forms.map(f=>f.id))
 return <section className="pet-forms" aria-label="Form book">
  <h3>Form book <small>{seen.size} of {FORMS.length} found</small></h3>
  {(['teen','adult'] as const).map(phase=><div key={phase} className="pet-forms-row"><b>{phase==='teen'?'Teen':'Grown-up'}</b><ul>{FORMS.filter(f=>f.phase===phase).map(f=>{const got=seen.has(f.id);return <li key={f.id} className={(got?'is-found':'')+(f.rare?' is-rare':'')} title={got?f.note:f.how}>
   <img src={paintPose('/garden/kono/happy.webp',f.id)} alt="" loading="lazy"/><span>{got?f.name:'???'}</span><small>{got?f.icon:f.how}</small>
  </li>})}</ul></div>)}
 </section>
}

/** KONO's card as a picture (shared on a phone, downloaded on a computer). */
async function saveCard(pet:PetInfo){
 const W=600,H=820,c=document.createElement('canvas');c.width=W;c.height=H
 const x=c.getContext('2d');if(!x)return
 const bg=x.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#ffe2ef');bg.addColorStop(.6,'#e4dcff');bg.addColorStop(1,'#d4ecff')
 x.fillStyle=bg;x.beginPath();x.roundRect(0,0,W,H,48);x.fill()
 const img=new Image();img.src=paintPose('/garden/kono/happy.webp',pet.look)
 await new Promise(r=>{img.onload=r;img.onerror=r})
 const size=240*pet.growth.stage.scale;x.imageSmoothingEnabled=false
 if(img.complete&&img.naturalWidth)x.drawImage(img,(W-size)/2,60+(240-size),size,size)
 const g=pet.growth,center=(t:string,y:number,font:string,color='#3a2050')=>{x.font=font;x.fillStyle=color;x.textAlign='center';x.fillText(t,W/2,y)}
 center('KONO',360,'800 52px system-ui, sans-serif')
 center(pet.form?pet.form.icon+' '+pet.form.name+' · '+g.stage.name:g.stage.icon+' '+g.stage.name,408,'700 28px system-ui, sans-serif','#6a4fb8')
 const rows:[string,string][]=[['Personality',pet.traits.map(t=>t.icon+' '+t.name).join('  ')],['Loves',pet.traits[0].likes],...(pet.topSnack?[['Favorite food',pet.topSnack.emoji+' '+pet.topSnack.name] as [string,string]]:[]),['Best friend',pet.you+' · '+pet.hearts.title]]
 rows.forEach(([k,v],i)=>{const y=450+i*76;x.fillStyle='rgba(255,255,255,.7)';x.beginPath();x.roundRect(40,y,W-80,62,18);x.fill()
  x.textAlign='left';x.font='800 16px system-ui, sans-serif';x.fillStyle='#8a6fa8';x.fillText(k.toUpperCase(),62,y+38)
  x.font='700 22px system-ui, sans-serif';x.fillStyle='#3a2050';x.fillText(v,230,y+39)})
 center('KONO Study Sanctuary',H-30,'600 16px system-ui, sans-serif','#8a6fa8')
 const blob=await new Promise<Blob|null>(r=>c.toBlob(r,'image/png'));if(!blob)return
 const file=new File([blob],'kono-card.png',{type:'image/png'})
 if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:'KONO'});return}catch{/* cancelled: fall through to download */}}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='kono-card.png';a.click();window.setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
