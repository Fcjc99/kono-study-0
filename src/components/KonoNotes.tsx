import KonoArt from './KonoArt'
import {MOODS,noteText,type KonoNote,type Mood,type NudgeItem,type Test} from '../store/konoNotes'

/** The short notes under KONO's card: a snack from family, KONO's question or nudge (store/konoNotes), what
 * you're saving up for, and a hint when KONO is hungry with no snack. Loaded on its own after the card, so it
 * costs the startup download nothing. */
export default function KonoNotes({gift,treat,note,saving,coins,hint,onTest,onNudge,onShop}:{
 gift:{from?:string;note?:string}|null
 treat:{name:string;emoji:string}|null
 note:KonoNote|null
 saving:{name:string;price:number}|null
 coins:number
 hint:boolean
 onTest:(test:Test,mood:Mood)=>void
 onNudge:(start:boolean,item?:NudgeItem)=>void
 onShop:()=>void
}){
 const have=Math.max(0,coins)
 return <div className="kono-bar-notes kt-notes">
  {gift&&<div className="kono-note is-gift" role="status"><KonoArt e="🎁"/> {gift.from||'Your family'} sent KONO {treat?(treat.name==='boba tea'?'':'a ')+treat.name:'a snack'}{treat&&<> <KonoArt e={treat.emoji}/></>}{gift.note?': “'+gift.note+'”':''}</div>}
  {note&&<div className={'kono-note is-'+note.kind} role="status">{noteText(note)}
   {note.kind==='ask'&&<span className="kono-note-choices" role="group" aria-label={'How did '+note.test.title+' go?'}>{MOODS.map(m=><button type="button" key={m.mood} aria-label={m.label} title={m.label} onClick={()=>onTest(note.test,m.mood)}>{m.emoji}</button>)}</span>}
   {note.kind==='nudge'&&<span className="kono-note-choices"><button type="button" onClick={()=>onNudge(true,note.item)}>Start</button><button type="button" onClick={()=>onNudge(false)}>Not now</button></span>}
  </div>}
  {saving&&<div className={'kono-goal'+(coins>=saving.price?' is-ready':'')}>{coins>=saving.price
   ?<>🎉 You have enough for the {saving.name}!<span className="kono-note-choices"><button type="button" onClick={onShop}>Go shopping</button></span></>
   :<>🎯 Saving for the {saving.name} <span className="kono-goal-bar" role="img" aria-label={have+' of '+saving.price+' coins'}><i style={{width:Math.min(100,Math.round(have/saving.price*100))+'%'}}/></span><small>{have}/{saving.price}</small></>}</div>}
  {hint&&<div className="kono-care-hint"><KonoArt e="🍙"/> Finish something to earn KONO a snack</div>}
 </div>
}
