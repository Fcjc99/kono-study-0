import {useCallback,useEffect,useRef,useState} from 'react'
import {mergeIsle,NEW_ISLE,sameIsle,type Isle} from '../../store/isle'
import {loadAgreed,loadLife,readLife,saveAgreed,saveLife,type IslandLife} from '../../store/islandLife'

/** Sends the island to the account: given what the account has right now, says what it should have. */
export type SendIsle=(next:(now:Isle|undefined)=>Isle)=>Promise<boolean>
const SEND_AFTER=4000,one=(base:Isle|undefined,mine:Isle,theirs:Isle|undefined)=>readLife(mergeIsle(base,mine,theirs)??mine)

/** The island's life, on this device at once and with the account a few seconds later. This device keeps its own
 * copy and what it and the account last agreed on, so changes made on two devices, or offline, are put together
 * (store/isle › mergeIsle), and an older version of KONO that drops the account's copy loses nothing. */
export function useIsle(plan:string,account:Isle|undefined,send:SendIsle,/** Someone else's: only looked at, never kept or changed here */visiting=false){
 const [life,setLife]=useState<IslandLife>(()=>visiting?readLife(account??NEW_ISLE):one(loadAgreed(plan),loadLife(plan),account))
 const newest=useRef(life),agreed=useRef<Isle|undefined>(undefined),there=useRef(false),sender=useRef(send),opened=useRef(account)
 // Agreed is kept as this version of KONO understands it, so things a newer one added are left alone, not "used up"
 const known=useCallback((a:Isle|undefined)=>a&&readLife(a),[])
 useEffect(()=>{sender.current=send},[send])
 const keep=useCallback(()=>{if(!visiting)saveLife(plan,newest.current)},[plan,visiting])
 // What was agreed is only written down once the account really has it: closing KONO halfway through a save must
 // leave this device's copy looking newer, never the account's
 const settle=useCallback((a:Isle|undefined)=>{if(visiting)return;keep();saveAgreed(plan,a)},[keep,plan,visiting])
 const change=useCallback((f:(l:IslandLife)=>IslandLife)=>{if(visiting)return newest.current;const next=f(newest.current);if(next!==newest.current){newest.current=next;setLife(next);keep()}return next},[keep,visiting])
 const push=useCallback(()=>{
  if(visiting)return
  const mine=newest.current,was=agreed.current;if(sameIsle(mine,was??NEW_ISLE)&&(there.current||!was))return
  agreed.current=mine;there.current=true
  void sender.current(now=>mergeIsle(was,mine,now)??mine).then(ok=>{if(agreed.current!==mine)return;if(ok)settle(mine);else{agreed.current=was;there.current=false}})
 },[settle,visiting])
 // It opens as the two put together, so that is where they start from (or, with no account copy, where they last were)
 useEffect(()=>{agreed.current=known(opened.current)??loadAgreed(plan);settle(agreed.current)},[known,plan,settle])
 // What came from another device while the island is open
 useEffect(()=>{
  there.current=!!account
  const theirs=known(account);if(!theirs||sameIsle(theirs,agreed.current))return
  const t=window.setTimeout(()=>{const next=one(agreed.current,newest.current,theirs);agreed.current=theirs;if(!sameIsle(next,newest.current)){newest.current=next;setLife(next)}settle(theirs)},0)
  return ()=>window.clearTimeout(t)
 },[account,known,settle])
 useEffect(()=>{const t=window.setTimeout(push,SEND_AFTER);return ()=>window.clearTimeout(t)},[life,push])
 useEffect(()=>{const away=()=>{if(document.hidden)push()};document.addEventListener('visibilitychange',away);return ()=>{document.removeEventListener('visibilitychange',away);push()}},[push])
 return {life,newest,change}
}
