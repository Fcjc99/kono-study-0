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
test('friends on the island: never empty, met friends and the visitor come by, two different favors a day, each done once and never carried over',()=>{
 const f=load('src/store/islandFriends.ts'),day='2026-05-04',visit=(id,d)=>({id:'visit-'+d,kind:'visit',at:d+'T12:00:00.000Z',item:id})
 assert.equal(f.residents([],day,null).map(x=>x.id).join(),'cat,duck','a new island has two neighbors')
 const log=[visit('fox','2026-04-01'),visit('owl','2026-04-09'),visit('frog','2026-04-20'),visit('bunny','2026-04-27')]
 const here=f.residents(log,day,'bunny');assert.equal(here.length,3);assert.equal(here[0].id,'bunny','today’s visitor first');assert.equal(new Set(here.map(x=>x.id)).size,3)
 assert.equal(f.residents(log,day,'bunny').map(x=>x.id).join(),here.map(x=>x.id).join(),'every device agrees')
 for(let d=1;d<=28;d++){const today='2026-06-'+String(d).padStart(2,'0'),a=f.favorFor(here,here[0].id,log,today),b=f.favorFor(here,here[1].id,log,today);assert.ok(a&&b&&a.kind!==b.kind&&a.n>=3&&a.n<=5);assert.equal(f.favorFor(here,here[2].id,log,today),null,'only two ask')}
 const done=[...log,f.favorEvent('bunny',f.keepsakeFor('bunny',new Map(),day),day,new Date(day+'T15:00:00'))]
 assert.equal(f.favorFor(here,'bunny',done,day),null);assert.ok(f.favorFor(here,'bunny',done,'2026-05-05'))
 const winter=[...Array(9)].map((_,i)=>f.favorFor(here,here[0].id,log,'2026-12-1'+i)).find(x=>x.kind==='catch');assert.equal(winter.thing,'snowflake')
})
test('keepsakes: two from every friend, a new one first, kept as finds that never count as focus sessions or shop stock, and worth a little',()=>{
 const f=load('src/store/islandFriends.ts'),n=load('src/store/konoFinds.ts'),c=load('src/store/konoCoins.ts'),b=load('src/store/konoBond.ts'),s=load('src/store/konoShops.ts'),{FRIENDS}=load('src/store/konoFriends.ts')
 for(const friend of FRIENDS){
  const theirs=n.FINDS.filter(x=>x.friend===friend.id);assert.equal(theirs.length,2,friend.id)
  for(const k of theirs)assert.ok(fs.existsSync(path.join(root,'public',n.findSrc(k.id))),k.id+' has art')
  const first=f.keepsakeFor(friend.id,new Map(),'d'),second=f.keepsakeFor(friend.id,new Map([[first.id,1]]),'d');assert.notEqual(first.id,second.id)
  assert.equal(f.keepsakeFor(friend.id,new Map(theirs.map(k=>[k.id,1])),'d').friend,friend.id,'after both, one of theirs again')
 }
 assert.equal(new Set(n.FINDS.map(x=>x.id)).size,n.FINDS.length)
 const e=f.favorEvent('cat',f.keepsakeFor('cat',new Map(),'2026-05-04'),'2026-05-04',new Date('2026-05-04T15:00:00'))
 assert.equal(n.foundCounts([e]).get(e.item),1);assert.equal(n.focusSessions([e]),0)
 // A favor is a kindness, not a job: no coins, just the keepsake and the friendship.
 assert.equal(c.coinBalance(0,[e]),0);assert.equal(c.coinBalance(0,[{...e,id:'x'}]),c.PER_FIND)
 assert.equal(b.bondPoints(0,[e]),1);assert.equal(b.bondPoints(0,[{...e,id:'x'}]),2)
 for(let d=10;d<30;d++)assert.ok(s.treasureStock(new Map(),'2026-05-'+d).every(x=>!n.FINDS.find(y=>y.id===x.id).friend),'never sold')
 for(let r=0;r<1;r+=.01)assert.ok(!n.findFor(60,r,new Map(),'2026-05-04').friend,'never from a focus session')
})
test('painted icons: every little picture KONO’s card, corner and shops can show is in the app',()=>{
 const files=['src/components/KonoCorner.tsx','src/components/KonoPetPanels.tsx','src/components/KonoNotes.tsx','src/Workspace.tsx'],icons=new Set()
 for(const f of files)for(const m of fs.readFileSync(path.resolve(root,f),'utf8').matchAll(/<KonoArt e="([^"]+)"/g))icons.add(m[1])
 for(const f of ['src/store/konoPet.ts','src/store/konoCare.ts'])for(const m of fs.readFileSync(path.resolve(root,f),'utf8').matchAll(/icon:'([^']+)'/g))if(m[1]!=='🎣')icons.add(m[1])
 for(const e of ['👋','💗','✋','🎁','🐾','☀️','💳','🍙','💤','💛','🏅','🎀','🏪','🏠','🧳',load('src/store/konoCoins.ts').COIN_ICON,...load('src/store/konoCare.ts').ALL_TREATS.map(t=>t.emoji)])icons.add(e)
 assert.ok(icons.size>40)
 for(const e of icons)assert.ok(fs.existsSync(path.resolve(root,'public/garden/icons/'+e.codePointAt(0).toString(16)+'.webp')),e)
})
test('friends’ stories: every friend has a voice and five parts, one part per favor, in order, and it all waits kindly after that',()=>{
 const v=load('src/store/friendStories.ts'),{FRIENDS}=load('src/store/konoFriends.ts')
 assert.equal(Object.keys(v.VOICES).sort().join(),FRIENDS.map(f=>f.id).sort().join())
 for(const f of FRIENDS){const x=v.VOICES[f.id];assert.equal(x.story.length,v.HEARTS);assert.equal(x.chats.length,3);for(const line of x.chats)assert.ok(line.length<=80,line);assert.equal(v.chapter(f.id,1),x.story[0]);assert.equal(v.chapter(f.id,5),x.story[4]);assert.equal(v.chapter(f.id,6),null)}
 const e=(d,f)=>({id:'errand-2026-05-0'+d+'-'+f,kind:'find',at:'x',item:'yarn'})
 assert.equal(v.favorsFor([e(1,'cat'),e(2,'cat'),e(2,'cat'),e(2,'duck'),{id:'q',kind:'find',at:'x',item:'yarn'}],'cat'),2)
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
