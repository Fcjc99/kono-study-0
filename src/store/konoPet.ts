import {ALL_TREATS,arcadeRound,localDay,type CareEvent,type KonoMeters} from './konoCare'

/** KONO as a pet (KONO's corner › Care, Today, Diary and Profile): how big KONO has grown, what it's growing
 * into, its personality, what it needs right now, the day's little checklist, and a diary written in KONO's
 * voice. All of it is worked out from what's already kept (the care log, finished work and the bond), so
 * nothing new is stored except the care log's own entries (a 'bath', and the day's coins). Playing together
 * happens in the Arcade: any round there counts (store/konoCare › arcadeRound).
 *
 * Kind by design, like the rest of KONO's care: KONO only ever grows, a need is a gentle nudge (never a
 * punishment), and missing a day costs nothing. */

const HOUR=3_600_000,DAY=24*HOUR
const hash=(text:string)=>{let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
const time=(iso:string|undefined)=>{const t=iso?Date.parse(iso):NaN;return Number.isFinite(t)?t:NaN}
const dayOf=(iso:string)=>localDay(new Date(iso))

/* ── Growing up ───────────────────────────────────────────────────────────────────────────────────────── */

export type StageId='baby'|'little'|'kid'|'teen'|'grown'
export type Stage={id:StageId;name:string;icon:string;at:number;scale:number;note:string}
/** The stages, by bond points (store/konoBond: things finished, days cared for, wishes, finds, visits). */
export const STAGES:Stage[]=[
 {id:'baby',name:'Baby',icon:'🍼',at:0,scale:.74,note:'Tiny, sleepy and very curious.'},
 {id:'little',name:'Little one',icon:'🧸',at:15,scale:.82,note:'Toddling around the island.'},
 {id:'kid',name:'Kid',icon:'🎒',at:45,scale:.9,note:'Full of questions and ready to play.'},
 {id:'teen',name:'Teen',icon:'🎧',at:110,scale:.96,note:'Finding out who it wants to be.'},
 {id:'grown',name:'Grown-up',icon:'⭐',at:220,scale:1,note:'All grown up, and still your best friend.'},
]
export type Growth={stage:Stage;next:Stage|null;progress:number;toNext:number}
export function growth(points:number):Growth{
 const i=STAGES.reduce((n,s,k)=>points>=s.at?k:n,0),stage=STAGES[i],next=STAGES[i+1]??null
 const progress=next?Math.max(0,Math.min(1,(points-stage.at)/(next.at-stage.at))):1
 return {stage,next,progress,toNext:next?Math.max(0,next.at-points):0}
}
export const grewLine=(s:Stage)=>s.icon+' KONO grew up! It’s a '+s.name.toLowerCase()+' now. '+s.note

/** What KONO is growing into, from what you do together most (the last month): studying, playing, eating,
 * cuddles and baths, or dressing up and decorating. Shown from Kid on; a Grown-up KONO takes its name. */
export type PathId='scholar'|'sporty'|'foodie'|'cuddly'|'artsy'
export const PATHS:Record<PathId,{name:string;icon:string;note:string}>={
 scholar:{name:'Scholar',icon:'📚',note:'loves learning with you'},
 sporty:{name:'Sporty',icon:'⚽',note:'never stops playing'},
 foodie:{name:'Foodie',icon:'🍰',note:'dreams about snacks'},
 cuddly:{name:'Cuddly',icon:'💞',note:'lives for hugs and bubbles'},
 artsy:{name:'Artsy',icon:'🎨',note:'loves looking good'},
}
export function konoPath(log:CareEvent[],finishedThisMonth:number):PathId{
 const n=(f:(e:CareEvent)=>boolean)=>log.filter(f).length
 const score:Record<PathId,number>={
  scholar:finishedThisMonth*1.2,
  sporty:n(e=>e.kind==='play'||arcadeRound(e))*2,
  foodie:n(e=>e.kind==='feed')*1.1,
  cuddly:n(e=>e.kind==='pet'||e.kind==='bath')*1.6,
  artsy:n(e=>e.kind==='wear'||e.kind==='paint'||(e.kind==='buy'&&!e.item?.startsWith('food:')))*3,
 }
 return (Object.keys(score) as PathId[]).reduce((a,b)=>score[b]>score[a]?b:a,'scholar')
}

/* ── Personality ──────────────────────────────────────────────────────────────────────────────────────── */

export type Trait={id:string;name:string;icon:string;likes:string}
export const TRAITS:Trait[]=[
 {id:'curious',name:'Curious',icon:'🔍',likes:'poking around the beach'},
 {id:'sleepy',name:'Sleepy',icon:'😪',likes:'long naps in the sun'},
 {id:'giggly',name:'Giggly',icon:'😆',likes:'being tickled'},
 {id:'brave',name:'Brave',icon:'🦁',likes:'climbing the tallest rock'},
 {id:'dreamy',name:'Dreamy',icon:'☁️',likes:'watching the clouds'},
 {id:'tidy',name:'Tidy',icon:'✨',likes:'bubble baths'},
 {id:'snacky',name:'Snacky',icon:'🍪',likes:'a midnight cookie'},
 {id:'chatty',name:'Chatty',icon:'💬',likes:'telling you about its day'},
]
/** Two traits, the same on every device (from the plan's profile). */
export function traits(profileId:string,gen=1):[Trait,Trait]{
 const a=hash('trait:'+profileId)%TRAITS.length
 let b=hash('trait2:'+profileId)%(TRAITS.length-1);if(b>=a)b++
 if(gen<=1)return [TRAITS[a],TRAITS[b]]
 // A new generation keeps one trait from its parent (the parent's second, so each KONO passes one on) and gets a new one.
 const parent=traits(profileId,gen-1)[1]
 const others=TRAITS.filter(t=>t.id!==parent.id),c=others[hash('trait:'+profileId+':g'+gen)%others.length]
 return [parent,c]
}

/* ── Needs ────────────────────────────────────────────────────────────────────────────────────────────── */

/** How clean KONO is: fresh after a bath, a little messier every hour (about 5 an hour), never below 15. With
 * no bath in the log yet, KONO starts the day fairly clean. */
export function cleanliness(log:CareEvent[],now:Date):number{
 const last=Math.max(-Infinity,...log.filter(e=>e.kind==='bath').map(e=>time(e.at)))
 const morning=new Date(now.getTime());morning.setHours(6,0,0,0)
 const from=Number.isFinite(last)&&last>now.getTime()-3*DAY?{at:last,v:100}:{at:Math.min(now.getTime(),morning.getTime()),v:80}
 return Math.round(Math.max(15,Math.min(100,from.v-5*Math.max(0,now.getTime()-from.at)/HOUR)))
}
export type Need={id:'hungry'|'sleepy'|'messy'|'lonely'|'bored';icon:string;label:string;hint:string}
/** What KONO would like right now, most pressing first (at most three). */
export function needs(m:KonoMeters,clean:number,log:CareEvent[],now:Date,canTuck:boolean):Need[]{
 if(m.asleep||m.away)return []
 const today=localDay(now),played=log.some(e=>(e.kind==='play'||arcadeRound(e))&&dayOf(e.at)===today)
 const out:Need[]=[]
 if(m.full<40)out.push({id:'hungry',icon:'🍙',label:'Peckish',hint:'A snack would be nice'})
 if(canTuck&&m.rested<45)out.push({id:'sleepy',icon:'🥱',label:'Sleepy',hint:'Tuck KONO in for the night'})
 if(clean<45)out.push({id:'messy',icon:'🫧',label:'Bath time?',hint:'Give KONO a bubble bath'})
 if(m.happy<45)out.push({id:'lonely',icon:'🤗',label:'Wants a cuddle',hint:'Rub KONO to pet it'})
 if(!played&&now.getHours()>=15)out.push({id:'bored',icon:'⚽',label:'Wants to play',hint:'Throw the ball, or play in the Arcade'})
 return out.slice(0,3)
}

/* ── KONO's daily ─────────────────────────────────────────────────────────────────────────────────────── */

export type DailyItem={id:string;icon:string;label:string;done:boolean}
export const DAILY_BONUS=20
export const dailyBonusId=(day:string)=>'daily-'+day
export const shellId=(day:string)=>'shell-'+day
/** The day's seashell: a few coins KONO finds on the beach, once a day. */
export const shellCoins=(profileId:string,day:string)=>3+hash('shell:'+profileId+day)%6
type Done={done:boolean;completedAt?:string}
export function daily(log:CareEvent[],tasks:Done[],now:Date):{items:DailyItem[];done:number;all:boolean;claimed:boolean;shell:boolean}{
 const today=localDay(now),on=(f:(e:CareEvent)=>boolean)=>log.some(e=>f(e)&&dayOf(e.at)===today)
 const items:DailyItem[]=[
  {id:'feed',icon:'🍙',label:'Feed KONO',done:on(e=>e.kind==='feed')},
  {id:'pet',icon:'🤗',label:'Give KONO a cuddle',done:on(e=>e.kind==='pet')},
  {id:'bath',icon:'🫧',label:'Bubble bath',done:on(e=>e.kind==='bath')},
  {id:'game',icon:'🎮',label:'Play in the Arcade together',done:on(arcadeRound)},
  {id:'work',icon:'✅',label:'Finish one thing',done:tasks.some(t=>t.done&&!!t.completedAt&&dayOf(t.completedAt)===today)},
  {id:'shell',icon:'🐚',label:'Look for a seashell',done:log.some(e=>e.id===shellId(today))},
 ]
 const done=items.filter(i=>i.done).length
 return {items,done,all:done===items.length,claimed:log.some(e=>e.id===dailyBonusId(today)),shell:log.some(e=>e.id===shellId(today))}
}

/* ── The diary ────────────────────────────────────────────────────────────────────────────────────────── */

export type DiaryDay={day:string;lines:string[];mood:string}
const list=(xs:string[])=>xs.length<2?xs.join(''):xs.slice(0,-1).join(', ')+' and '+xs.at(-1)
/** Up to a week of diary pages, newest first, written as KONO. `name` is what KONO calls you. */
export function diary(log:CareEvent[],tasks:Done[],now:Date,name:string,profileId:string,days=7):DiaryDay[]{
 const [t1]=traits(profileId),out:DiaryDay[]=[]
 for(let i=0;i<days;i++){
  const d=new Date(now.getTime()-i*DAY),day=localDay(d),of=log.filter(e=>dayOf(e.at)===day)
  const finished=tasks.filter(t=>t.done&&t.completedAt&&dayOf(t.completedAt)===day).length
  const lines:string[]=[]
  const ate=of.filter(e=>e.kind==='feed').map(e=>ALL_TREATS.find(t=>t.id===e.item)).filter(Boolean).map(t=>t!.name)
  if(finished)lines.push(name+' finished '+(finished===1?'something':finished+' things')+' today'+(finished>=3?'. Wow! I’m so proud.':'. Yay!'))
  if(ate.length)lines.push('I ate '+list([...new Set(ate)].map(n=>(n==='boba tea'?'':'a ')+n))+'. '+(ate.length>=3?'So full!':'Yum!'))
  if(of.some(e=>e.kind==='bath'))lines.push('Bubble bath! I’m squeaky clean now.')
  const rounds=of.filter(arcadeRound).length
  if(rounds)lines.push(rounds>=3?'We played '+rounds+' rounds in the Arcade. I didn’t want to stop!':'We played in the Arcade together.')
  else if(of.some(e=>e.kind==='play'))lines.push('We played fetch and I didn’t want to stop.')
  if(of.filter(e=>e.kind==='pet').length>=2)lines.push('Lots of cuddles today. ♡')
  const gift=of.find(e=>e.kind==='gift');if(gift)lines.push((gift.from||'My family')+' sent me a snack!')
  if(of.some(e=>e.kind==='wish'))lines.push('My wish came true!')
  if(of.some(e=>e.kind==='find'))lines.push('I found something shiny.')
  if(of.some(e=>e.id===fishId(day)))lines.push('We went fishing off the bridge and caught a little fish!')
  if(of.some(e=>e.id===shellId(day)))lines.push('I found a seashell on the beach.')
  const bought=of.filter(e=>e.kind==='buy'&&!e.item?.startsWith('food:')).length;if(bought)lines.push('We went shopping in KONO Town!')
  if(of.some(e=>e.kind==='sleep'&&new Date(e.at).getHours()<=22))lines.push('Tucked in early. Sweet dreams!')
  if(!lines.length)continue
  if(lines.length>=3)lines.push('I still love '+t1.likes+', but today was even better.')
  out.push({day,lines,mood:lines.length>=4?'🥰':lines.length>=2?'😊':'🙂'})
 }
 return out
}

/* ── Profile ──────────────────────────────────────────────────────────────────────────────────────────── */

/** KONO's birthday: the first day it was cared for (days cared for are kept for good). */
export function birthday(log:CareEvent[]):string|null{
 const hatched=generations(log).at(-1)
 if(hatched)return dayOf(hatched.at)
 const days=log.filter(e=>e.kind==='bond'||e.kind==='feed'||e.kind==='pet').map(e=>dayOf(e.at)).sort()
 return days[0]??null
}
/** The snack KONO has eaten most (the last month). */
export function topSnack(log:CareEvent[]){
 const counts=new Map<string,number>();for(const e of log)if(e.kind==='feed'&&e.item)counts.set(e.item,(counts.get(e.item)??0)+1)
 const best=[...counts].sort((a,b)=>b[1]-a[1])[0]
 return best?ALL_TREATS.find(t=>t.id===best[0])??null:null
}

/* ── Evolving ─────────────────────────────────────────────────────────────────────────────────────────── */

/** KONO's forms: at Teen it turns into one of three, from how the Kid days went; at Grown-up into one of six,
 * from what it's growing into (and a golden one, rarely). Each has its own art in every pose
 * (tools/draw_kono_forms.py, into public/garden/kono/colors/<id>, laid out like the paint shop's colors), so it
 * shows on the island too. A paint from the shop still goes on top, like dressing up. */
export type FormId='sprout'|'spark'|'scruff'|'sage'|'dash'|'mochi'|'puff'|'prism'|'golden'
export type Form={id:FormId;phase:'teen'|'adult';name:string;icon:string;note:string;how:string;rare?:boolean}
export const FORMS:Form[]=[
 {id:'sprout',phase:'teen',name:'Sprout',icon:'🌱',note:'Mint-green and thriving, with a leaf on top.',how:'Cared for most days as a kid'},
 {id:'spark',phase:'teen',name:'Spark',icon:'⚡',note:'Sunny and bouncy, with a lightning tuft.',how:'Played a lot in the Arcade as a kid'},
 {id:'scruff',phase:'teen',name:'Scruff',icon:'🌀',note:'A free spirit with stormy, scruffy fur.',how:'Went its own way as a kid'},
 {id:'sage',phase:'adult',name:'Sage',icon:'📚',note:'Lavender, wise, with reading glasses on its head.',how:'Grew up a Scholar'},
 {id:'dash',phase:'adult',name:'Dash',icon:'⚽',note:'Coral and quick, with racing stripes.',how:'Grew up Sporty'},
 {id:'mochi',phase:'adult',name:'Mochi',icon:'🍡',note:'Peachy and round, with a cherry on top.',how:'Grew up a Foodie'},
 {id:'puff',phase:'adult',name:'Puff',icon:'☁️',note:'Cloud-soft, with a heart on its tummy.',how:'Grew up Cuddly'},
 {id:'prism',phase:'adult',name:'Prism',icon:'🎨',note:'Teal and splashed with paint.',how:'Grew up Artsy'},
 {id:'golden',phase:'adult',name:'Golden',icon:'✨',note:'Shining gold. Very rare.',how:'Grew up having tried every snack',rare:true},
]
const ADULT_FOR:Record<PathId,FormId>={scholar:'sage',sporty:'dash',foodie:'mochi',cuddly:'puff',artsy:'prism'}
/** One entry per phase per generation: 'evolve-teen' for the first KONO, 'evolve-teen-g2' for the next. */
export const evolveEventId=(phase:'teen'|'adult',gen=1)=>'evolve-'+phase+(gen>1?'-g'+gen:'')
const formById=(id:string|undefined)=>FORMS.find(f=>f.id===id)??null
/** The form KONO turns into for a phase, from the log as it is now. Teen: cared for on 12 or more of the last
 * 30 days is Sprout, else 10 or more rounds in the Arcade is Spark, else Scruff. Grown-up: every snack tried is
 * Golden, else the form of its path. */
export function formFor(phase:'teen'|'adult',log:CareEvent[],path:PathId,now:Date):Form{
 const since=now.getTime()-30*DAY,recent=log.filter(e=>time(e.at)>=since)
 if(phase==='teen'){
  const days=new Set(recent.filter(e=>e.kind==='bond').map(e=>e.id)).size,rounds=recent.filter(arcadeRound).length
  return formById(days>=12?'sprout':rounds>=10?'spark':'scruff')!
 }
 const tried=new Set(log.filter(e=>e.kind==='taste'&&e.item).map(e=>e.item))
 return formById(ALL_TREATS.every(t=>tried.has(t.id))?'golden':ADULT_FOR[path])!
}
/** KONO's form now (none before Teen) and, if it has just reached a phase without its form saved yet, the
 * entry that saves it (so the form never changes after the day it evolved). */
export function konoForm(stage:StageId,log:CareEvent[],path:PathId,now:Date,gen=1):{form:Form|null;teen:Form|null;adult:Form|null;save:CareEvent|null}{
 const saved=(phase:'teen'|'adult')=>formById(log.find(e=>e.kind==='evolve'&&e.id===evolveEventId(phase,gen))?.item?.split(':')[1])
 const reached=(phase:'teen'|'adult')=>phase==='teen'?stage==='teen'||stage==='grown':stage==='grown'
 let save:CareEvent|null=null
 const pick=(phase:'teen'|'adult')=>{
  if(!reached(phase))return null
  const was=saved(phase);if(was)return was
  const f=formFor(phase,log,path,now);save??={id:evolveEventId(phase,gen),kind:'evolve',at:now.toISOString(),item:phase+':'+f.id};return f
 }
 const teen=pick('teen'),adult=pick('adult')
 return {form:adult??teen,teen,adult,save}
}
export const evolveLine=(f:Form)=>'✨ KONO is evolving… it’s '+(f.rare?'a rare ':'')+f.name+'! '+f.icon+' '+f.note

/* ── Generations ──────────────────────────────────────────────────────────────────────────────────────── */

/** A grown-up KONO can graduate: it sets off to explore the world (it's never gone: it's in KONO's family
 * tree) and leaves an egg, which hatches into a new baby KONO with one of its parent's traits. Each graduation
 * is a 'gen' entry in the care log, kept for good: `item` the form it graduated as, `note` its teen form, `n`
 * the bond points then (the new KONO grows from there; the bond hearts with you keep counting from everything). */
export type Ancestor={gen:number;at:string;form:Form|null;teen:Form|null}
export const genEventId=(gen:number)=>'gen-'+gen
export function generations(log:CareEvent[]):(CareEvent&{gen:number})[]{
 return log.filter(e=>e.kind==='gen'&&/^gen-\d+$/.test(e.id)).map(e=>({...e,gen:Number(e.id.slice(4))})).sort((a,b)=>a.gen-b.gen)
}
/** Which KONO this is (1 for the first), and the bond points it started from. */
export function generation(log:CareEvent[]):{gen:number;base:number}{
 const past=generations(log),last=past.at(-1)
 return {gen:(last?.gen??0)+1,base:Math.max(0,last?.n??0)}
}
export const ancestors=(log:CareEvent[]):Ancestor[]=>generations(log).map(e=>({gen:e.gen,at:e.at,form:formById(e.item),teen:formById(e.note)}))
/** A grown-up graduates once it has been grown up for a week (so there's time to enjoy it). */
export const GRADUATE_AFTER_DAYS=7
export function canGraduate(log:CareEvent[],gen:number,now:Date):boolean{
 const adult=log.find(e=>e.kind==='evolve'&&e.id===evolveEventId('adult',gen))
 return !!adult&&now.getTime()-time(adult.at)>=GRADUATE_AFTER_DAYS*DAY
}
export function graduateEvent(log:CareEvent[],points:number,now:Date):CareEvent|null{
 const {gen}=generation(log)
 const adult=log.find(e=>e.kind==='evolve'&&e.id===evolveEventId('adult',gen)),teen=log.find(e=>e.kind==='evolve'&&e.id===evolveEventId('teen',gen))
 if(!adult)return null
 return {id:genEventId(gen),kind:'gen',at:now.toISOString(),item:adult.item!.split(':')[1],n:Math.max(0,Math.round(points)),...(teen?{note:teen.item!.split(':')[1]}:{})}
}
export const graduateLine=(f:Form|null,gen:number)=>'🎓 '+(f?f.name:'KONO')+' is off to explore the world! It left you an egg… and out hatches KONO, generation '+(gen+1)+'! 🥚'

/* ── Petpets ──────────────────────────────────────────────────────────────────────────────────────────── */

/** KONO's petpet: a tiny companion that joins once KONO is a Kid (drawn by tools/draw_kono_forms.py into
 * public/garden/petpets). One at a time; the latest 'petpet' entry is the one with KONO. */
export type PetpetId='crab'|'sprig'|'nimbus'|'glim'
export const PETPETS:{id:PetpetId;name:string;kind:string;note:string;taps:string[]}[]=[
 {id:'crab',name:'Pip',kind:'crab',note:'A beach crab who loves shiny shells.',taps:['Pip clicks its claws happily! 🦀','Pip does a little sideways dance.','Pip hands KONO a tiny pebble.']},
 {id:'sprig',name:'Sprig',kind:'sproutling',note:'A sprout who grows when you study.',taps:['Sprig’s leaves wiggle! 🌱','Sprig stretches toward the sun.','Sprig hums a leafy tune.']},
 {id:'nimbus',name:'Nimbus',kind:'cloudlet',note:'A small cloud who rains on hot days.',taps:['Nimbus puffs up proudly! ☁️','Nimbus sprinkles a tiny rainbow.','Nimbus floats a little higher.']},
 {id:'glim',name:'Glim',kind:'firefly',note:'A firefly who lights up at night.',taps:['Glim blinks hello! ✨','Glim draws a heart in the air.','Glim glows extra bright.']},
]
export const petpetSrc=(id:PetpetId)=>'/garden/petpets/'+id+'.webp'
export function petpetNow(log:CareEvent[]){
 const last=log.filter(e=>e.kind==='petpet').sort((a,b)=>a.at.localeCompare(b.at)).at(-1)
 return PETPETS.find(p=>p.id===last?.item)??null
}
/** A petpet can join from the Kid stage on. */
export const canHavePetpet=(stage:StageId)=>stage==='kid'||stage==='teen'||stage==='grown'

/* ── While you were away ──────────────────────────────────────────────────────────────────────────────── */

/** What KONO got up to while you were away (four hours or more, but not a long trip; see konoCare's AWAY_DAYS):
 * a little story, picked from its traits, its petpet and the time of day, the same on every device for the same
 * visit. Told once when you come back. */
export const AWAY_STORY_HOURS=4
export function awayStory(hours:number,ts:[Trait,Trait],petpet:{name:string}|null,now:Date,seed:string):string|null{
 if(hours<AWAY_STORY_HOURS)return null
 const with_=petpet?' with '+petpet.name:''
 const h=now.getHours(),morning=h<12,evening=h>=18
 const byTrait:Record<string,string>={
  curious:'KONO poked around the tide pools'+with_+' and found a shell shaped like a star.',
  sleepy:'KONO napped in the sunniest spot on the island'+with_+'. Twice.',
  giggly:'KONO tried to make the koi laugh'+with_+'. KONO thinks it worked.',
  brave:'KONO climbed the tallest rock'+with_+' and waved at the clouds.',
  dreamy:'KONO watched the clouds'+with_+' and named every one of them.',
  tidy:'KONO swept the whole island'+with_+'. It’s sparkling.',
  snacky:'KONO sniffed out where the snacks are kept'+with_+'. Just looking. Probably.',
  chatty:'KONO practiced telling you about its day'+with_+'. It has a lot to say!',
 }
 const general=[
  'KONO rearranged the pebbles by the pond'+with_+' into a heart.',
  'KONO made a sandcastle'+with_+' and it only fell over once.',
  'KONO counted the fish in the pond'+with_+'. It got to eleven.',
  (morning?'KONO watched the sunrise':evening?'KONO watched the sunset':'KONO sunbathed on the dock')+with_+'.',
 ]
 const options=[byTrait[ts[0].id],byTrait[ts[1].id],...general].filter(Boolean)
 return '👋 You’re back! While you were away, '+options[hash('away:'+seed)%options.length].replace(/^KONO/,'KONO')
}

/** What's waiting when you come back (the cozy "while you were away" opening): only nice things, never
 * a list of chores. Empty when nothing is waiting. */
export function awayWaiting({snacks,gift,shell}:{snacks:number;gift?:string|null;shell:boolean}):string{
 const bits=[snacks?(snacks===1?'a snack':snacks+' snacks')+' in the tray':'',gift?'a gift from '+gift:'',shell?'a seashell on the beach':''].filter(Boolean)
 if(!bits.length)return ''
 const list=bits.length===1?bits[0]:bits.slice(0,-1).join(', ')+' and '+bits[bits.length-1]
 return ' Waiting for you: '+list+'.'
}

/* ── The KONO Times ───────────────────────────────────────────────────────────────────────────────────── */

/** A weekly paper about the last seven days: a headline, a few stories from your KONO's week, and what the
 * family's other KONOs did (their care logs are in the same plan). */
export type TimesFriend={name:string;log:CareEvent[]}
export type KonoTimes={week:string;headline:string;stories:string[];family:string[]}
export function konoTimes(log:CareEvent[],tasks:Done[],now:Date,family:TimesFriend[]):KonoTimes{
 const since=now.getTime()-7*DAY,week=log.filter(e=>time(e.at)>=since)
 const count=(f:(e:CareEvent)=>boolean,l=week)=>l.filter(f).length
 const finished=tasks.filter(t=>t.done&&t.completedAt&&time(t.completedAt)>=since)
 const snacks=count(e=>e.kind==='feed'),baths=count(e=>e.kind==='bath'),rounds=count(arcadeRound),shells=count(e=>e.id.startsWith('shell-'))
 const evolved=week.find(e=>e.kind==='evolve'),graduated=week.find(e=>e.kind==='gen')
 const byDay=new Map<string,number>();for(const t of finished)byDay.set(dayOf(t.completedAt!),(byDay.get(dayOf(t.completedAt!))??0)+1)
 const best=[...byDay].sort((a,b)=>b[1]-a[1])[0]
 const headline=graduated?'🎓 A KONO graduates! A new egg hatches on the island'
  :evolved?'✨ KONO evolves into '+(FORMS.find(f=>f.id===evolved.item?.split(':')[1])?.name??'something new')+'!'
  :finished.length>=10?'📚 Record week! '+finished.length+' things finished'
  :snacks>=7?'🍙 KONO eats its way through the week'
  :rounds>=5?'🎮 Arcade fever on the island'
  :finished.length?'✅ '+finished.length+' thing'+(finished.length===1?'':'s')+' finished this week'
  :''
 const stories=[
  finished.length?(best&&best[1]>1?'The busiest day was '+new Date(best[0]+'T12:00:00').toLocaleDateString(undefined,{weekday:'long'})+', with '+best[1]+' things done.':finished.length+' thing'+(finished.length===1?'':'s')+' finished this week.'):'',
  snacks?'KONO ate '+snacks+' snack'+(snacks===1?'':'s')+'.':'',
  baths?baths+' bubble bath'+(baths===1?'':'s')+'. Squeaky clean.':'',
  rounds?rounds+' round'+(rounds===1?'':'s')+' played in the Arcade.':'',
  shells?shells+' seashell'+(shells===1?'':'s')+' found on the beach.':'',
 ].filter(Boolean)
 const lead=headline||(stories.length?'🌴 A cozy week on the island':'🌴 A quiet week on the island')
 const familyLines=family.map(f=>{
  const w=f.log.filter(e=>time(e.at)>=since),fed=count(e=>e.kind==='feed',w),played=count(arcadeRound,w)
  const form=FORMS.find(x=>x.id===f.log.filter(e=>e.kind==='evolve').sort((a,b)=>a.at.localeCompare(b.at)).at(-1)?.item?.split(':')[1])
  const who=f.name+'’s KONO'+(form?' ('+form.name+')':'')
  return fed||played?who+(fed?' ate '+fed+' snack'+(fed===1?'':'s'):'')+(fed&&played?' and':'')+(played?' played '+played+' round'+(played===1?'':'s')+' in the Arcade':'')+'.':''
 }).filter(Boolean)
 const start=new Date(since+DAY)
 return {week:'Week of '+start.toLocaleDateString(undefined,{month:'short',day:'numeric'}),headline:lead,stories,family:familyLines}
}

/* ── Things to do on the island ───────────────────────────────────────────────────────────────────────── */

/** Once a day each, KONO goes and does something with you on the island: fishes from the bridge (a few coins,
 * and a happier KONO), shakes the cherry tree (a fruit for the snack tray, as a 'gift' from the tree), or digs
 * in the garden (the day's seashell). Fixed IDs per day, so two devices agree. */
export type IslandActivity='fish'|'fruit'|'dig'
export const ISLAND_ACTIVITIES:{id:IslandActivity;icon:string;label:string;done:string}[]=[
 {id:'fish',icon:'🎣',label:'Fish',done:'Fished today'},
 {id:'fruit',icon:'🍑',label:'Shake the tree',done:'Fruit picked today'},
 {id:'dig',icon:'✨',label:'Dig',done:'Dug today'},
]
export const fishId=(day:string)=>'fish-'+day
export const fruitId=(day:string)=>'fruit-'+day
export const fishCoins=(profileId:string,day:string)=>2+hash('fish:'+profileId+day)%5
const FRUIT=['peach','strawberry'] as const
export const fruitOf=(profileId:string,day:string)=>ALL_TREATS.find(t=>t.id===FRUIT[hash('fruit:'+profileId+day)%FRUIT.length])!
export function islandDone(log:CareEvent[],day:string):Record<IslandActivity,boolean>{
 return {fish:log.some(e=>e.id===fishId(day)),fruit:log.some(e=>e.id===fruitId(day)),dig:log.some(e=>e.id===shellId(day))}
}
