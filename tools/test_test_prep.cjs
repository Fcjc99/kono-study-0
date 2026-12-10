// Getting ready for a test (store/testPrep): spaced review days, steps from what the class has, free time, saving and replacing.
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
const P=load('src/store/testPrep.ts'),model=load('src/store/model.ts')
const plain=x=>JSON.parse(JSON.stringify(x))
// Spaced days: a week, 5, 3, 2 and 1 day before; a test in 4 days or less gets every day left; never the test day.
assert.deepEqual(plain(P.prepDays('2026-12-09','2026-12-18')),['2026-12-11','2026-12-13','2026-12-15','2026-12-16','2026-12-17'])
assert.deepEqual(plain(P.prepDays('2026-12-09','2026-12-11')),['2026-12-09','2026-12-10'])
assert.deepEqual(plain(P.prepDays('2026-12-09','2026-12-09')),[])
// Steps: with nothing to study from, make flashcards first; with a set, cards, then the practice test, then the missed cards.
const none={sets:[],decks:[],notes:2,cardsDue:0}
assert.deepEqual(plain(P.prepSteps(3,none).map(s=>s.kind)),['make','notes','missed'])
const deck={id:'d1',profileId:'p',title:'Cells',cards:[]},set={id:'s1',profileId:'p',subjectId:'bio',title:'Cells set',createdAt:'',flashcardDeckId:'d1',practiceTest:{questions:[{id:'q',type:'mcq',prompt:'?',choices:['a','b'],correctIndex:0}]}}
const have={sets:[set],decks:[deck],notes:0,cardsDue:3}
assert.deepEqual(plain(P.prepSteps(5,have).map(s=>s.kind)),['cards','cards','cards','practice','missed'])
assert.equal(P.prepSteps(5,have)[3].label,'Practice test: Cells set')
assert.deepEqual(plain(P.prepSteps(1,have).map(s=>s.kind)),['practice'])
// A plan in free time around what's on the calendar, linked to the test; saving replaces sessions still ahead.
const d=model.createFreshData(),pid=d.activeProfileId
d.subjects=[{id:'bio',profileId:pid,name:'Biology',color:'#7c7'}]
d.kquizSets=[{...set,profileId:pid}];d.flashcardDecks=[{...deck,profileId:pid}]
const exam={id:'ex',profileId:pid,subjectId:'bio',title:'Bio midterm',due:'2026-12-18',notes:'',done:false}
d.exams=[exam]
d.calendarEvents=[{id:'busy',profileId:pid,date:'2026-12-11',time:'15:30',endTime:'17:30',title:'Practice',kind:'sports',notes:''}]
const plan=P.planPrep(d,pid,exam,'2026-12-09','16:00')
assert.deepEqual(plain(plan.map(s=>[s.date,s.start,s.end,s.step.kind])),[['2026-12-11','17:40','18:10','cards'],['2026-12-13','10:00','10:30','cards'],['2026-12-15','15:30','16:00','cards'],['2026-12-16','15:30','16:15','practice'],['2026-12-17','15:30','16:00','missed']])
let saved=P.applyPrep(d,pid,exam,plan,'2026-12-09')
const mine=saved.calendarEvents.filter(e=>e.planFor==='exam:ex')
assert.equal(mine.length,5);assert.deepEqual(plain([mine[0].title,mine[0].kind,mine[0].subjectId,mine[0].notes]),['Review: Bio midterm','study','bio','Flashcards: Cells'])
assert.equal(P.plannedPrep(saved,pid,exam,'2026-12-09').length,5)
// Planning again replaces the ones ahead (an unticked one isn't added).
const again=P.planPrep(saved,pid,exam,'2026-12-09','16:00');again[0].include=false
saved=P.applyPrep(saved,pid,exam,again,'2026-12-09')
assert.equal(saved.calendarEvents.filter(e=>e.planFor==='exam:ex').length,4)
assert.ok(saved.calendarEvents.some(e=>e.id==='busy'))
console.log('test prep: ok')
