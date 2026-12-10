// Coach messages (store/scheduleChanges): cancelled and moved practices and games, matched by day, practice or game, sport, opponent, time and kid; anything unclear is left for you.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),ts=require('typescript')
const root=path.resolve(__dirname,'..'),cache=new Map(),{randomUUID}=require('node:crypto')
function load(relative){
 const file=path.resolve(root,relative)
 if(cache.has(file))return cache.get(file).exports
 const module={exports:{}};cache.set(file,module)
 const requireLocal=name=>name.endsWith('.css')?{}:name.startsWith('.')?load(path.resolve(path.dirname(file),name+(path.extname(name)?'':fs.existsSync(path.resolve(path.dirname(file),name+'.ts'))?'.ts':'.tsx'))):require(name)
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,{module,exports:module.exports,require:requireLocal,Date,Intl,Set,Map,Math,JSON,structuredClone,TextEncoder,crypto:{randomUUID},console,window:{addEventListener(){},removeEventListener(){},dispatchEvent(){}},Event:class{}})
 return module.exports
}
const {readChanges,applyChanges}=load('src/store/scheduleChanges.ts'),model=load('src/store/model.ts')
const plain=x=>JSON.parse(JSON.stringify(x))
const today='2026-12-07' // a Monday
const d=model.createFreshData(),pid=d.activeProfileId
d.kids=[{id:'mia',profileId:pid,name:'Mia',color:'#7ca982'},{id:'leo',profileId:pid,name:'Leo',color:'#d9908c'}]
const ev=(id,date,time,endTime,title,kidId,extra={})=>({id,profileId:pid,date,time,endTime,title,kind:'sports',notes:'',kidId,...extra})
d.calendarEvents=[
 ev('p-tue','2026-12-08','16:00','17:30','Soccer practice','mia'),
 ev('p-thu','2026-12-10','16:00','17:30','Soccer practice','mia'),
 ev('g-sat','2026-12-12','09:00','10:00','Soccer vs Hawks','mia',{location:'Field 3'}),
 ev('piano-tue','2026-12-08','17:00','17:45','Piano lesson','leo',{kind:'lesson'}),
 ev('b-tue','2026-12-08','18:00','19:00','Basketball practice','leo'),
 ev('old','2026-12-01','16:00','17:30','Soccer practice','mia'),
]
const read=(text,kid)=>readChanges(d,pid,text,today,kid)
const brief=r=>plain(r.changes.map(c=>[c.kind,c.event.id,c.to??null]))
// Cancelled: the day and "practice" pick it out; a kid's name or the sport narrows it.
assert.deepEqual(brief(read('Hi all, practice is cancelled Tuesday due to the field conditions.','mia')),[['cancel','p-tue',null]])
assert.deepEqual(brief(read('No soccer practice tomorrow!')),[['cancel','p-tue',null]])
assert.deepEqual(brief(read('Leo: basketball practice Tuesday is cancelled')),[['cancel','b-tue',null]])
assert.deepEqual(brief(read('No practice 12/10')),[['cancel','p-thu',null]])
// Moved: a new day, time and field; the length stays the same.
assert.deepEqual(brief(read("Saturday's game vs Hawks moved to Sunday at 11am, Field 2.")),[['move','g-sat',{date:'2026-12-13',time:'11:00',endTime:'12:00',place:'Field 2'}]])
assert.deepEqual(brief(read('Thursday practice now starts at 5:30')),[['move','p-thu',{time:'17:30',endTime:'19:00'}]])
assert.deepEqual(brief(read('Tuesday practice will be at Lincoln Park instead.','mia')),[['move','p-tue',{place:'Lincoln Park'}]])
// Several lines in one message; a greeting and other news are left alone.
const r=read('Hi parents!\nPractice Tuesday is cancelled.\nThursday practice moved to 5pm.\nPlease bring water bottles.','mia')
assert.deepEqual(brief(r),[['cancel','p-tue',null],['move','p-thu',{time:'17:00',endTime:'18:30'}]]);assert.equal(r.unmatched.length,0)
// Not sure which, or nothing that day: listed as unmatched, never guessed.
assert.deepEqual(plain(read('Practice is cancelled').unmatched),['Practice is cancelled'])
assert.equal(read('Wednesday practice cancelled','mia').changes.length,0)
assert.equal(read('Tuesday is cancelled').changes.length,0,'three things on Tuesday: too many to guess')
// Apply: the cancelled one comes off, the moved one moves.
const next=applyChanges(d,read('Practice Tuesday is cancelled. Thursday practice moved to 5pm.','mia').changes)
assert.equal(next.calendarEvents.some(e=>e.id==='p-tue'),false)
assert.deepEqual(plain(['time','endTime'].map(k=>next.calendarEvents.find(e=>e.id==='p-thu')[k])),['17:00','18:30'])
assert.equal(next.calendarEvents.length,d.calendarEvents.length-1)
console.log('coach messages: ok')
