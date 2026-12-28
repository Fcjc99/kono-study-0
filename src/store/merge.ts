import { applyTaskCompletionChange, syncCurrentTaskCompletion } from '../game/progression/progressionEngine'
import { normalizeData, type AppData } from './model'
import { mergeIsle } from './isle'

type Json=undefined|null|string|number|boolean|Json[]|{[key:string]:Json}
export type MergeConflict={path:string;base:unknown;local:unknown;remote:unknown}
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)
const record=(v:Json):v is {[key:string]:Json}=>!!v&&typeof v==='object'&&!Array.isArray(v)
const identified=(v:Json[]):boolean=>v.every(x=>record(x)&&typeof x.id==='string')
const plain=(v:Json[]):boolean=>v.every(x=>x===null||typeof x!=='object')
const listy=(v:Json):boolean=>v===undefined||(Array.isArray(v)&&plain(v))

/** A full-snapshot three-way merge. Absence is deletion only relative to this exact base. */
export function mergeData(base:AppData,local:AppData,remote:AppData):{data:AppData;conflicts:MergeConflict[]} {
 const conflicts:MergeConflict[]=[]
 function merge(b:Json,l:Json,r:Json,path:string):Json {
  if(equal(l,r))return l
  if(equal(l,b))return r
  if(equal(r,b))return l
  // Lists of plain values (the dates a class was marked done or skipped, who an item is for, photo IDs)
  // are sets: what either device added is kept, and what either removed is gone.
  // A list that's gone on one side (a tag list saved as nothing once one person is left) is an empty list.
  if(listy(b)&&listy(l)&&listy(r)&&[b,l,r].some(Array.isArray)){
   const bl=(b??[]) as Json[],ll=(l??[]) as Json[],rl=(r??[]) as Json[]
   const key=(x:Json)=>JSON.stringify(x),had=new Set(bl.map(key)),dropped=new Set([...bl.filter(x=>!ll.some(y=>key(y)===key(x))),...bl.filter(x=>!rl.some(y=>key(y)===key(x)))].map(key))
   const out:Json[]=[],seen=new Set<string>()
   for(const x of [...ll,...rl]){const k=key(x);if(seen.has(k)||(had.has(k)&&dropped.has(k)))continue;seen.add(k);out.push(x)}
   return out
  }
  // A preference changed on both devices (or first set on both): this device's choice. Preferences aren't
  // worth pausing sync over.
  if(path.startsWith('/settings/')&&!record(b)&&!record(l)&&!record(r))return l
  // Concurrent creation and edit/delete are conflicts, never silent resurrection.
  if(b===undefined||l===undefined||r===undefined){conflicts.push({path,base:b,local:l,remote:r});return l}
  if(Array.isArray(b)&&Array.isArray(l)&&Array.isArray(r)&&identified(b)&&identified(l)&&identified(r)){
   const index=(items:Json[])=>new Map(items.map(x=>[(x as {[key:string]:Json}).id as string,x]))
   const bm=index(b),lm=index(l),rm=index(r),out:Json[]=[]
   for(const key of new Set([...lm.keys(),...rm.keys(),...bm.keys()])){
    const value=merge(bm.get(key),lm.get(key),rm.get(key),`${path}/${key}`);if(value!==undefined)out.push(value)
   }
   return out
  }
  if(record(b)&&record(l)&&record(r)){
   const out:{[key:string]:Json}={}
   for(const key of new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])){
    const value=merge(b[key],l[key],r[key],`${path}/${key}`);if(value!==undefined)out[key]=value
   }
   return out
  }
  conflicts.push({path,base:b,local:l,remote:r});return l
 }
 const clone=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json
 // Who an item is for is one list while merging (one person is saved as just kidId), so one device adding
 // a kid while another removes one merges person by person; kidId follows the merged list afterwards.
 const people=(v:Json,expand:boolean):void=>{
  if(Array.isArray(v)){for(const x of v)people(x,expand);return}
  if(!record(v))return
  if(expand&&typeof v.kidId==='string'&&!Array.isArray(v.kidIds))v.kidIds=[v.kidId]
  if(!expand&&Array.isArray(v.kidIds)){if(v.kidIds.length)v.kidId=v.kidIds[0];else{delete v.kidId;delete v.kidIds}}
  for(const x of Object.values(v))people(x,expand)
 }
 const b=clone(base) as {[key:string]:Json},l=clone(local) as {[key:string]:Json},r=clone(remote) as {[key:string]:Json}
 people(b,true);people(l,true);people(r,true)
 // Navigation never travels between devices. Progress needs ledger-aware merging.
 delete b.activeProfileId;delete l.activeProfileId;delete r.activeProfileId
 delete b.sanctuaryProgress;delete l.sanctuaryProgress;delete r.sanctuaryProgress
 // The 3D island has its own way of becoming one, which never ends in a conflict (store/isle).
 for(const side of [b,l,r])if(record(side.konoCare))for(const care of Object.values(side.konoCare))if(record(care))delete care.isle
 const merged=merge(b,l,r,'');people(merged,false)
 const raw=merged as unknown as AppData
 raw.activeProfileId=local.activeProfileId
 raw.sanctuaryProgress={}
 for(const [pid,care] of Object.entries(raw.konoCare??{})){const isle=mergeIsle(base.konoCare?.[pid]?.isle,local.konoCare?.[pid]?.isle,remote.konoCare?.[pid]?.isle);if(isle)care.isle=isle}
 const profileSlice=(doc:AppData,pid:string)=>({profile:doc.profiles.find(p=>p.id===pid),tasks:doc.tasks.filter(t=>t.profileId===pid),progress:doc.sanctuaryProgress[pid]})
 for(const profile of raw.profiles){
  const pid=profile.id,bp=base.profiles.find(p=>p.id===pid),lp=local.profiles.find(p=>p.id===pid),rp=remote.profiles.find(p=>p.id===pid)
  const original=base.sanctuaryProgress[pid],left=local.sanctuaryProgress[pid],right=remote.sanctuaryProgress[pid]
  const localReset=bp&&lp?.progressEpoch!==bp.progressEpoch,remoteReset=bp&&rp?.progressEpoch!==bp.progressEpoch
  if(!equal(profileSlice(local,pid),profileSlice(remote,pid))&&((localReset&&!equal(profileSlice(base,pid),profileSlice(remote,pid)))||(remoteReset&&!equal(profileSlice(base,pid),profileSlice(local,pid))))){
   conflicts.push({path:`/profiles/${pid}/reset`,base:profileSlice(base,pid),local:profileSlice(local,pid),remote:profileSlice(remote,pid)})
   raw.sanctuaryProgress[pid]=left??right;continue
  }
  if(equal(left,right)||equal(right,original)||!right){raw.sanctuaryProgress[pid]=left;continue}
  if(equal(left,original)||!left||!original){raw.sanctuaryProgress[pid]=right;continue}
  let merged=original
  const newIds=[...new Set([...left.creditedTaskIds,...right.creditedTaskIds])].filter(x=>!original.creditedTaskIds.includes(x))
  for(const taskId of newIds){
   const task=raw.tasks.find(t=>t.id===taskId&&t.profileId===pid)??local.tasks.find(t=>t.id===taskId&&t.profileId===pid)??remote.tasks.find(t=>t.id===taskId&&t.profileId===pid)
   if(!task){conflicts.push({path:`/sanctuaryProgress/${pid}/${taskId}`,base:original,local:left,remote:right});continue}
   const completedAt=task.completedAt??(left.creditedTaskIds.includes(taskId)?left.lastTaskCompletedAt:right.lastTaskCompletedAt)??undefined
   const subject=raw.subjects.find(s=>s.id===task.subjectId&&s.profileId===pid)
   merged=applyTaskCompletionChange(merged,{task:{...task,subjectKey:subject?.name??task.subjectId},completed:true,completedAt})
  }
  raw.sanctuaryProgress[pid]=syncCurrentTaskCompletion(merged,raw.tasks,[left.updatedAt,right.updatedAt].sort().at(-1))
 }
 // Do not partially publish a conflict, even if other fields could merge.
 if(conflicts.length)return {data:local,conflicts}
 try{return {data:normalizeData(raw),conflicts:[]}}catch(error){return {data:local,conflicts:[{path:'/references',base:null,local:error instanceof Error?error.message:'Invalid merged references',remote:null}]}}
}
