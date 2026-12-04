// Your own Home page (src/store/homeLayout.ts): the widgets' order and which are hidden, kept as one line.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),ts=require('typescript')
const file=path.resolve(__dirname,'../src/store/homeLayout.ts'),mod={exports:{}}
vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module:mod,exports:mod.exports,Set})
const h=mod.exports
let passed=0
const test=(name,fn)=>{fn();passed++;console.log('PASS '+name)}
test('the default Today is short: the week strip, the family schedule, the schedule, to-dos and dinners show; the next 7 days, notes and the Focus card (Up next has Focus) start hidden',()=>{
 const l=h.readLayout('')
 assert.equal(l.order.slice(0,6).join(),'week,sanctuary,family,schedule,weekAhead,notes')
 assert.deepEqual([...l.hidden].sort(),['focus','notes','weekAhead']);assert.ok(h.isDefault(l))
 assert.equal(h.writeLayout(l),h.DEFAULT_LINE)
})
test('a saved order and hidden widgets come back as saved; unknown and repeated names are dropped',()=>{
 const l=h.readLayout('notes,-sanctuary,schedule,bogus,notes,week,family,weekAhead,todos,comingUp,focus')
 assert.equal(l.order.join(),'notes,sanctuary,schedule,week,family,weekAhead,todos,meals,comingUp,focus')
 assert.ok(l.hidden.has('sanctuary'));assert.equal(l.hidden.size,1)
 assert.equal(h.writeLayout(l),'notes,-sanctuary,schedule,week,family,weekAhead,todos,meals,comingUp,focus')
 assert.ok(!h.isDefault(l))
})
test('a widget the saved line doesn’t know yet joins after the one before it in the default order',()=>{
 const l=h.readLayout('schedule,sanctuary,week')
 assert.equal(l.order.join(),'schedule,weekAhead,notes,todos,meals,comingUp,focus,sanctuary,family,week','each new one follows the nearest one before it: the next 7 days after the schedule, the family schedule after Sanctuary')
})
test('Up next knows the free time before the next thing today and picks work that fits',()=>{
 const load=rel=>{const f=path.resolve(__dirname,'..',rel),m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module:m,exports:m.exports,require:n=>n==='./studyScheduler'?{addDays:(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)}}:require(n),Date,Set,Map});return m.exports}
 const u=load('src/store/upNext.ts')
 const ev=[{title:'Soccer',time:'16:00'},{title:'Dinner',time:'18:00'},{title:'All day'}]
 assert.equal(JSON.stringify(u.freeWindow(ev,'15:15')),JSON.stringify({minutes:45,until:{title:'Soccer',time:'16:00'}}))
 assert.equal(u.freeWindow(ev,'15:55'),null,'5 minutes is not worth planning around')
 assert.equal(u.freeWindow(ev,'19:00'),null,'nothing else today')
 assert.equal(u.freeWindow(ev,'09:00'),null,'more than 4 hours is a free afternoon, not a gap')
 const t=(id,due,m)=>({id,due,done:false,estimatedMinutes:m})
 const essay=t('essay','2026-10-01',90),sheet=t('sheet','2026-10-02',20),later=t('later','2026-10-09',10)
 const win={minutes:45,until:{title:'Soccer',time:'16:00'}}
 assert.equal(u.fitFirst([essay,sheet,later],'2026-10-01',essay,win).id,'sheet','the worksheet fits before soccer; the essay doesn’t')
 assert.equal(u.fitFirst([essay,later],'2026-10-01',essay,win).id,'essay','nothing due soon fits, so it stays')
 assert.equal(u.fitFirst([essay,sheet],'2026-10-01',essay,null).id,'essay','no gap, no change')
 assert.equal(u.taskMinutes({}),25)
})
console.log(passed+'/'+passed+' home layout checks passed.')
