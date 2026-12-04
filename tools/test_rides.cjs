// Rides (store/rides): a day's drives, clashes for one driver, drivers used before, a series, the ask text, the feed.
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
const {ridesOn,rideClashes,knownDrivers,seriesFrom,askText}=load('src/store/rides.ts'),model=load('src/store/model.ts'),{buildIcs}=load('src/store/icsExport.ts')
const d=model.createFreshData(),pid=d.activeProfileId,day='2026-12-08'
d.kids=[{id:'mia',profileId:pid,name:'Mia',color:'#7ca982'},{id:'leo',profileId:pid,name:'Leo',color:'#d9908c'},{id:'ava',profileId:pid,name:'Ava',color:'#88a'}]
const ev=(id,time,endTime,extra={})=>({id,profileId:pid,date:day,time,endTime,title:id,kind:'other',notes:'',...extra})
d.calendarEvents=[
 ev('Soccer','16:00','17:30',{kidId:'mia',location:'Riverside Park',travelMinutes:20,recurringId:'r1'}),
 ev('Dance','16:15','17:15',{kidId:'ava',location:'Studio One'}),
 ev('Piano','18:00','18:45',{kidId:'leo',location:'Ms Lee',driver:'Dad'}),
 ev('Swim','18:30','19:15',{kidId:'leo',location:'Ms Lee',driver:'Dad'}),
 ev('Book club','19:00','20:00'),
 ev('Old','15:00','16:00',{kidId:'mia',done:true}),
 ev('Allday',undefined,undefined,{kidId:'mia'}),
 {...ev('Soccer','16:00','17:30',{kidId:'mia',location:'Riverside Park',recurringId:'r1'}),id:'Soccer2',date:'2026-12-15'},
 {...ev('Soccer','16:00','17:30',{kidId:'mia',location:'Riverside Park',recurringId:'r1'}),id:'Soccer0',date:'2026-12-01',driver:'Grandma'},
]
const r=ridesOn(d,pid,day)
// Only timed, open events with a kid; earliest first; leave-by from travel time.
assert.deepEqual([...r.map(x=>x.event.id)].map(x=>Array.isArray(x)?[...x]:x),['Soccer','Dance','Piano','Swim'])
assert.equal(r[0].leave,'15:40');assert.equal(r[1].leave,undefined)
// Soccer 4:00 and Dance 4:15 at different places with nobody driving: two drivers needed.
let c=rideClashes(r);assert.deepEqual([...c.map(x=>[x.a.event.id,x.b.event.id,x.leg])].map(x=>Array.isArray(x)?[...x]:x),[['Soccer','Dance','drop-off']])
// Same place (Piano then Swim at Ms Lee) isn't a clash; different drivers aren't either.
r[1].driver='Mom';assert.equal(rideClashes(r).length,0)
// Two pickups close together at different places, same driver, is.
const p=[{...r[0],driver:'Mom',start:'15:00',end:'17:00'},{...r[1],driver:'mom',start:'16:00',end:'17:10'}]
assert.deepEqual([...rideClashes(p).map(x=>x.leg)].map(x=>Array.isArray(x)?[...x]:x),['pickup'])
// Travel time widens the window.
const t=[{...r[0],driver:'',start:'16:00',event:{...r[0].event,travelMinutes:45}},{...r[1],driver:'',start:'16:40',end:undefined}]
assert.equal(rideClashes(t).length,1);assert.equal(rideClashes(t,30).length,1);t[0].event.travelMinutes=0;assert.equal(rideClashes(t).length,0)
// Drivers people have used, most recent first, not me.
assert.deepEqual([...knownDrivers(d,pid,'dad')].map(x=>Array.isArray(x)?[...x]:x),['Grandma'])
assert.deepEqual([...knownDrivers(d,pid,'Jen')].map(x=>Array.isArray(x)?[...x]:x),['Dad','Grandma'])
// Every week: this one and later ones of the series, not earlier ones.
assert.deepEqual([...seriesFrom(d,r[0].event).sort()].map(x=>Array.isArray(x)?[...x]:x),['Soccer','Soccer2'])
assert.deepEqual([...seriesFrom(d,r[1].event)].map(x=>Array.isArray(x)?[...x]:x),['Dance'])
// The text to send.
const msg=askText(r[0],'Mia','Jen')
assert.match(msg,/^Hi! Could you take Mia to Soccer on .*8.* at 4 PM \(Riverside Park\)\? Thank you! — Jen$/)
assert.doesNotMatch(askText({...r[1],start:'16:15',place:''},'Ava',''),/\(|—/)
// The calendar feed tells a subscribed partner who's going, who drives and when to leave.
d.calendarEvents[0].driver='Dad'
const ics=buildIcs(d,pid,{subscribe:true}).replace(/\r\n /g,'')
assert.match(ics,/SUMMARY:Soccer · 🚗 Dad/)
assert.match(ics,/DESCRIPTION:For Mia · Driving: Dad · Leave by 15:40/)
assert.doesNotMatch(ics,/SUMMARY:Book club ·/)
console.log('rides: ok')
