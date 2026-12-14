// Cozy features (Stage B): decor perks, collection books, start helpers and the school-newsletter reader.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),ts=require('typescript')
const root=path.resolve(__dirname,'..'),cache=new Map(),{randomUUID}=require('node:crypto')
function load(relative){
 const file=path.resolve(root,relative)
 if(cache.has(file))return cache.get(file).exports
 const module={exports:{}};cache.set(file,module)
 const requireLocal=name=>name.endsWith('.css')?{}:name.startsWith('.')?load(path.resolve(path.dirname(file),name+(path.extname(name)?'':fs.existsSync(path.resolve(path.dirname(file),name+'.ts'))?'.ts':'.tsx'))):require(name)
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,{module,exports:module.exports,require:requireLocal,Date,Intl,Set,Map,Math,JSON,structuredClone,crypto:{randomUUID},console,window:{addEventListener(){},removeEventListener(){},dispatchEvent(){}},Event:class{}})
 return module.exports
}
let passed=0
const test=(name,fn)=>{fn();passed++;console.log('PASS '+name)}

test('decor that does something: a home, a pond and a study spot each turn on a kind perk, and taking one away just rests it',()=>{
 const p=load('src/store/decorPerks.ts')
 const none=p.decorPerks([]);assert.ok(none.every(x=>!x.active))
 const all=p.decorPerks([{id:'home-cottage',category:'homes'},{id:'pond-lily',category:'ponds'},{id:'study-desk',category:'study'}])
 assert.equal(all.filter(x=>x.active).map(x=>x.id).join(),'home,pond,study')
 const m=p.withPerks({full:40,rested:30,happy:40,asleep:false},all)
 assert.equal(m.rested,p.HOME_RESTED);assert.equal(m.happy,p.POND_HAPPY);assert.equal(m.full,40,'food is never a perk: KONO forages anyway')
 assert.equal(p.withPerks({rested:90,happy:90,asleep:false},all).rested,90,'never lowers anything')
 assert.equal(p.withPerks({rested:20,happy:40,asleep:true},all).rested,20,'a sleeping KONO is resting already')
})
test('collection books: the Visitor Book (friends, presents) and the Island Album (everything else), counted from what is kept',()=>{
 const a=load('src/store/konoAlbum.ts')
 const sections=a.albumSections({paints:new Set(),furniture:new Map(),today:'2026-10-01',outfits:new Set(['beanie']),found:new Map(),met:new Map([['otter',1]]),tried:new Set(),stickers:new Set(),presents:new Set(),gifts:new Set()})
 const books=a.albumBooks(sections)
 assert.equal(books.map(b=>b.title).join(),'Visitor Book,Island Album')
 assert.equal(books[0].sections.map(s=>s.id).join(),'friends,presents')
 assert.equal(books.flatMap(b=>b.sections).length,sections.length,'every page is in one book')
 assert.ok(a.albumCount(books[1].sections).owned>=1,'the beanie is in the Island Album')
})
test('school newsletter: table rows, tab-separated cells and numbered lists become event lines; a date at the start of a line is kept',()=>{
 const fh=load('src/store/familyHub.ts')
 const lines=fh.eventLinesFrom('IMPORTANT DATES\nOct 17 | Picture Day | 8:30 AM\n10/24\tHalloween parade\t2pm\n1. Book fair Mon 10/27\nThanks for reading!')
 assert.equal(lines.join(' ; '),'10/17 Picture Day 8:30 AM ; 10/24 Halloween parade 2pm ; Book fair 10/27')
})
test('family jar: one shared count of what the family finished this week, fresh each Monday, never per person',()=>{
 const j=load('src/store/familyJar.ts')
 const done=(id,day,pid='p1')=>({id,profileId:pid,done:true,completedAt:day+'T15:00:00',due:day})
 const tasks=[done('a','2026-09-28'),done('b','2026-09-30','kid1'),done('c','2026-09-27'),{id:'d',profileId:'p1',done:false,due:'2026-09-30'}]
 const r=j.familyJar({tasks},'2026-09-30')
 assert.equal(r.marbles,2,'Mon and Wed count; last Sunday and unfinished work don’t');assert.equal(r.full,false)
 assert.equal(j.familyJar({tasks:Array.from({length:15},(_,k)=>done('x'+k,'2026-09-29'))},'2026-09-30').full,true)
 assert.ok(!/[A-Z][a-z]+ did|most|least|winner/i.test(j.jarLine(r)),'no comparing')
})
test('island year: every season with its days and what it brings, the one on now first, then the soonest',()=>{
 const y=load('src/store/islandYear.ts').islandYear('2026-12-14')
 assert.equal(y[0].id,'winter');assert.equal(y[0].now,true);assert.match(y[0].brings,/stickers until Jan 6/)
 assert.equal(y[1].id,'valentine');assert.equal(y.filter(e=>e.now).length,1)
 assert.ok(y.every(e=>!/last chance|ends soon|hurry/i.test(e.label+e.brings)))
})
console.log(passed+' cozy checks passed.')
