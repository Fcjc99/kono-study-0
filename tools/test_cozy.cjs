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
test('the Lantern Isles: every animal can be met in a year, by day or before bedtime, and its picture is in the app',()=>{
 const w=load('src/store/lanternIsles.ts'),art=n=>fs.existsSync(path.resolve(root,'public/garden/isles/'+n+'.webp'))
 assert.equal(w.CRITTERS.length,24);assert.equal(new Set(w.CRITTERS.map(c=>c.id)).size,24)
 for(const c of w.CRITTERS){
  assert.ok(art(c.id),c.id);assert.ok(c.note.length>20&&c.note.length<110,c.note);assert.ok(w.clue(c)[0])
  const isle=w.isleOf(c.isle),drawn=new Set(w.CRITTERS.filter(x=>x!==c).map(x=>x.id));let met=false
  for(let m=1;m<=12&&!met;m++)for(const hour of ['day','evening'])if(w.whoIsOut(isle,drawn,'2026-'+String(m).padStart(2,'0')+'-10',hour).some(o=>o.critter.id===c.id))met=true
  assert.ok(met,c.id+' never comes out')
 }
 for(const i of w.ISLES){assert.ok(art(i.keeper.id));for(const m of i.materials)assert.ok(art('m-'+m));for(const s of [...i.materials])assert.ok(w.MATERIAL_NAMES[s])}
 for(const n of ['boat','page','journal','pencil','map','dig','lantern-lit','lantern-out'])assert.ok(art(n),n)
 assert.equal(w.hourOf(new Date(2026,4,5,23)),'late');assert.equal(w.hourOf(new Date(2026,4,5,17)),'evening');assert.equal(w.whoIsOut(w.ISLES[0],new Set(),'2026-05-05','late').length,0,'nobody has to stay up late')
})
test('the Lantern Isles: there is always room to stand, and nothing sits on top of anything else',()=>{
 const w=load('src/store/lanternIsles.ts'),far=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*.75)
 for(const i of w.ISLES){
  const all=[...i.land.map(p=>['land',p]),...i.picks.map(p=>['pick',p]),...i.digs.map(p=>['dig',p]),['lantern',i.lantern],['keeper',i.keeper.at]]
  for(let a=0;a<all.length;a++)for(let b=a+1;b<all.length;b++)assert.ok(far(all[a][1],all[b][1])>=.044,i.id+': '+JSON.stringify([all[a],all[b]]))
  for(const [k,p] of all)if(k!=='keeper'&&k!=='lantern')assert.ok(far(w.standAt(i,p),p)<.03,i.id+' '+k+' is out of reach '+JSON.stringify(p))
  const far_=w.standAt(i,{x:2,y:2});assert.ok(far_.x>0&&far_.x<1&&far_.y>0&&far_.y<1)
  for(let d=1;d<29;d++){const day='2026-02-'+String(d).padStart(2,'0'),out=w.whoIsOut(i,new Set(),day,'day'),spots=out.flatMap(o=>o.hops.map(h=>h.x+','+h.y));assert.equal(out.length,3);assert.equal(new Set(spots).size,spots.length,'two animals share a spot');assert.equal(w.picksToday(i,day).length,w.PICKS_A_DAY)}
 }
})
test('the Lantern Isles: lanterns open the next isle, a page a day in order, and only firsts are saved',()=>{
 const w=load('src/store/lanternIsles.ts'),finds=load('src/store/konoFinds.ts'),coins=load('src/store/konoCoins.ts'),care=load('src/store/konoCare.ts')
 const now=new Date(2026,4,5,12),day='2026-05-05',[beach,forest]=w.ISLES
 let log=[w.arriveEvent('beach',now)],p=w.progress(log)
 assert.ok(w.isOpen('beach',p.lit));assert.ok(!w.isOpen('forest',p.lit))
 assert.equal(w.sparks(beach,p,[{done:true,completedAt:new Date(2026,4,5,13).toISOString()},{done:true,completedAt:new Date(2026,4,4).toISOString()},{done:false}],log),1,'only what was finished since KONO came ashore')
 const needs=w.lanternNeeds(beach,p,{wood:9,shell:9},1);assert.ok(!w.ready(needs));assert.equal(needs[0].have,beach.needs.first)
 for(const c of ['crab','lobster','octopus'])log.push(w.sketchEvent(w.CRITTERS.find(x=>x.id===c),now))
 p=w.progress(log);assert.ok(w.ready(w.lanternNeeds(beach,p,{wood:4,shell:3},1)));assert.equal(w.spend({wood:4,shell:2},{wood:4,shell:3}),null);assert.equal(w.spend({wood:5},{wood:4}).wood,1)
 log.push(w.litEvent('beach',now));p=w.progress(log);assert.ok(w.isOpen('forest',p.lit));assert.ok(!w.isOpen('snow',p.lit))
 const first=w.pageToday(beach,p,day);assert.equal(first.n,1);assert.ok(beach.curios.some(c=>c.id===first.curio))
 log.push(w.pageEvent('beach',1,now));p=w.progress(log);assert.equal(w.pageToday(beach,p,day),null,'one page a day');assert.equal(w.pageToday(beach,p,'2026-05-06').n,2);assert.equal(w.pageToday(forest,p,day).n,1)
 // They never count as focus sessions, and pay nothing.
 assert.equal(finds.focusSessions(log),0);assert.equal(coins.coinBalance(0,log),coins.coinBalance(0,[]))
 // Saved in the same log as everything else, once each.
 let state;for(const e of [...log,...log])state=care.addCareEvent(state,'p',e,now);assert.equal(state.log.filter(e=>e.id.startsWith('isle-')).length,log.length)
 assert.equal(care.readCareState(JSON.parse(JSON.stringify(state)),'p').log.map(e=>e.id).join(),state.log.map(e=>e.id).join())
 const dug=w.buriedToday(beach,log,day);assert.ok(dug.find);log.push(w.lookEvent('beach',day,dug.find.id,now));assert.equal(w.buriedToday(beach,log,day),null)
 const all=[...log,...['shell','seaglass','pebble','feather'].map((id,i)=>({id:'land-beach-2026-04-0'+(i+1),kind:'find',at:now.toISOString(),item:id}))];assert.equal(w.buriedToday(beach,all,'2026-05-09'),null,'stops once every treasure is found, so the log stays small')
})
test('a very long care log never loses what KONO owns: only everyday entries are trimmed on reading',()=>{
 const care=load('src/store/konoCare.ts'),at=i=>new Date(Date.UTC(2026,0,1)+i*3_600_000).toISOString()
 const log=[{id:'hat',kind:'buy',at:at(0),item:'outfit:crown',n:660},...Array.from({length:700},(_,i)=>({id:'bond-'+i,kind:'bond',at:at(i+1)})),...Array.from({length:50},(_,i)=>({id:'pet-'+i,kind:'pet',at:at(i+800)}))]
 const read=care.readCareState({log},'p').log
 assert.ok(read.some(e=>e.id==='hat'),'the crown is still there');assert.equal(read.filter(e=>e.kind==='bond').length,700);assert.equal(read.filter(e=>e.kind==='pet').length,0)
})
test('drawings from the isles: smooth lines, a tap is a dot, and what’s kept on the device is read back safely',()=>{
 const d=load('src/components/isles/strokes.ts')
 assert.equal(d.strokePath([10,20]),'M10 20h.1');assert.equal(d.strokePath([0,0,10,0]),'M0 0L10 0');assert.match(d.strokePath([0,0,10,10,20,0]),/^M0 0Q10 10 15 5L20 0$/)
 assert.equal(Math.round(d.inkLength([{c:0,p:[0,0,30,40]},{c:1,p:[5,5]}])),54)
 assert.equal(JSON.stringify(d.readArt('nobody')),'{}','no storage here, and that is fine')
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
