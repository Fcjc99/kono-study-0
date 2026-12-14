// KONO as a pet (src/store/konoPet.ts): growing up, path, traits, needs, the daily checklist and the diary; baths and care games in the care log.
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
const {bondPoints,bondLevel,giftsAt,bondLine,GIFTS,MAX_HEARTS}=load('src/store/konoBond.ts')
const j=x=>JSON.parse(JSON.stringify(x))
const pet=load('src/store/konoPet.ts')
const {addCareEvent,careMeters,readCareState}=load('src/store/konoCare.ts')
const at=(h,day='2026-09-30')=>new Date(day+'T'+String(h).padStart(2,'0')+':00:00')
const round=(date,n=1)=>({id:'game-'+date.toISOString().slice(0,10)+'-'+n,kind:'coin',at:date.toISOString(),item:'game:pop',n:3})
const ev=(kind,date,extra={})=>({id:kind+'-'+date.getTime()+'-'+(extra.item??''),kind,at:date.toISOString(),...extra})

test('growing up: Baby to Grown-up by bond points, only ever forward, with progress to the next stage',()=>{
 assert.equal(pet.growth(0).stage.id,'baby');assert.equal(pet.growth(14).stage.id,'baby');assert.equal(pet.growth(15).stage.id,'little')
 assert.equal(pet.growth(220).stage.id,'grown');assert.equal(pet.growth(220).next,null);assert.equal(pet.growth(220).progress,1)
 const g=pet.growth(30);assert.equal(g.stage.id,'little');assert.equal(g.next.id,'kid');assert.ok(Math.abs(g.progress-.5)<1e-9);assert.equal(g.toNext,15)
 let last=0;for(let p=0;p<400;p+=3){const i=pet.STAGES.indexOf(pet.growth(p).stage);assert.ok(i>=last);last=i}
 for(const s of pet.STAGES)assert.ok(s.scale>0&&s.scale<=1)
})
test('the path follows what you do most: work, play, food, cuddles and baths, or dressing up',()=>{
 const t=at(12),many=(kind,n,extra={})=>Array.from({length:n},(_,i)=>ev(kind,new Date(t.getTime()+i*60000),extra))
 assert.equal(pet.konoPath([],10),'scholar')
 assert.equal(pet.konoPath(Array.from({length:6},(_,i)=>round(t,i)),2),'sporty','rounds in the Arcade')
 assert.equal(pet.konoPath(many('feed',12),2),'foodie')
 assert.equal(pet.konoPath([...many('pet',6),...many('bath',4)],2),'cuddly')
 assert.equal(pet.konoPath(many('wear',5,{item:'bow'}),2),'artsy')
})
test('traits: two different ones, the same for a profile every time',()=>{
 for(const id of ['a','b','profile-123','x'.repeat(40)]){const [a,b]=pet.traits(id);assert.notEqual(a.id,b.id);assert.deepEqual(j(pet.traits(id).map(t=>t.id)),[a.id,b.id])}
})
test('clean: fresh after a bath, a little messier each hour, never below 15; no bath yet starts the day fairly clean',()=>{
 const bath=ev('bath',at(10))
 assert.equal(pet.cleanliness([bath],at(10)),100)
 assert.equal(pet.cleanliness([bath],at(14)),80)
 assert.equal(pet.cleanliness([bath],at(23,'2026-10-01')),15)
 assert.equal(pet.cleanliness([],at(6)),80);assert.ok(pet.cleanliness([],at(18))<50)
})
test('needs: hungry, sleepy at bedtime, messy, wants a cuddle, wants to play; none while asleep or back from a trip; at most three',()=>{
 const low={full:30,rested:30,happy:30,asleep:false,away:false}
 const n=pet.needs(low,30,[],at(20),true).map(x=>x.id)
 assert.deepEqual(j(n),['hungry','sleepy','messy'])
 assert.deepEqual(j(pet.needs({...low,asleep:true},30,[],at(23),false)),[])
 assert.deepEqual(j(pet.needs({...low,away:true},30,[],at(16),false)),[])
 const fine={full:80,rested:80,happy:80,asleep:false,away:false}
 assert.deepEqual(j(pet.needs(fine,90,[],at(10),false)),[],'nothing in the morning')
 assert.deepEqual(j(pet.needs(fine,90,[],at(16),false).map(x=>x.id)),['bored'],'no game yet by the afternoon')
 assert.deepEqual(j(pet.needs(fine,90,[round(at(15))],at(16),false)),[],'a round in the Arcade counts as playing')
})
test('the day: six things (a round in the Arcade is playing together), done from today’s log and finished work; the bonus and the seashell once a day by fixed IDs',()=>{
 const now=at(17),log=[ev('feed',at(9)),ev('pet',at(10)),ev('bath',at(11)),round(at(12)),{id:pet.shellId('2026-09-30'),kind:'coin',at:at(13).toISOString(),item:'shell',n:4}]
 const tasks=[{done:true,completedAt:at(14).toISOString()}]
 const d=pet.daily(log,tasks,now);assert.equal(d.done,6);assert.equal(d.all,true);assert.equal(d.claimed,false);assert.equal(d.shell,true)
 assert.equal(pet.daily(log,tasks,at(9,'2026-10-01')).done,0,'a new day starts empty')
 const yesterdayWork=pet.daily(log,[{done:true,completedAt:at(14,'2026-09-29').toISOString()}],now);assert.equal(yesterdayWork.items.find(i=>i.id==='work').done,false)
 const c=pet.shellCoins('p','2026-09-30');assert.ok(c>=3&&c<=8);assert.equal(pet.shellCoins('p','2026-09-30'),c)
})
test('baths go in the care log once every half hour; a bath and a round in the Arcade make KONO happier; an old “game” entry is dropped',()=>{
 let s=addCareEvent(undefined,'p',ev('bath',at(10)),at(10))
 const later=new Date(at(10).getTime()+10*60000)
 s=addCareEvent(s,'p',ev('bath',later),later)
 assert.equal(s.log.filter(e=>e.kind==='bath').length,1)
 assert.ok(s.log.some(e=>e.kind==='bond'),'a bath marks a day KONO was cared for')
 const before=careMeters([],[],at(12)),bathed=careMeters(s.log,[],at(12)),fed=[ev('feed',at(10,'2026-09-30'))],played=careMeters([...fed,round(at(11))],[],at(12))
 assert.ok(bathed.happy>before.happy);assert.ok(played.happy>before.happy);assert.ok(played.full<careMeters(fed,[],at(12)).full,'playing makes KONO a little hungrier')
 assert.equal(readCareState({log:[...s.log,{id:'g',kind:'game',at:at(12).toISOString(),item:'fruit'}]},'p').log.some(e=>e.kind==='game'),false)
})
test('the diary: a page per day with something in it, newest first, in KONO’s words',()=>{
 const log=[ev('feed',at(9),{item:'cookie'}),ev('bath',at(11)),round(at(12),1),round(at(13),2),round(at(14),3),ev('feed',at(10,'2026-09-28'),{item:'peach'})]
 const tasks=[{done:true,completedAt:at(14).toISOString()},{done:true,completedAt:at(15).toISOString()},{done:true,completedAt:at(16).toISOString()}]
 const pages=pet.diary(log,tasks,at(18),'Alice','p')
 assert.deepEqual(j(pages.map(p=>p.day)),['2026-09-30','2026-09-28'])
 const text=pages[0].lines.join(' ')
 assert.match(text,/Alice finished 3 things today\. Wow!/);assert.match(text,/I ate a cookie/);assert.match(text,/Bubble bath!/);assert.match(text,/We played 3 rounds in the Arcade/)
 assert.match(pages[1].lines.join(' '),/I ate a peach/)
 assert.deepEqual(j(pet.diary([],[],at(18),'Alice','p')),[])
})
test('profile: the birthday is the first day cared for; the top snack is the one eaten most',()=>{
 const log=[ev('bond',at(9,'2026-09-02')),ev('feed',at(9),{item:'cookie'}),ev('feed',at(10),{item:'cookie'}),ev('feed',at(11),{item:'peach'})]
 assert.equal(pet.birthday(log),'2026-09-02');assert.equal(pet.birthday([]),null)
 assert.equal(pet.topSnack(log).id,'cookie');assert.equal(pet.topSnack([]),null)
})
test('evolving: no form before Teen; Teen is Sprout (cared for most days), Spark (lots of Arcade) or Scruff; Grown-up follows the path, Golden with every snack tried; saved once and never changes',()=>{
 const now=at(12),days=n=>Array.from({length:n},(_,i)=>({id:'bond-2026-09-'+String(i+1).padStart(2,'0'),kind:'bond',at:at(9,'2026-09-'+String(i+1).padStart(2,'0')).toISOString()}))
 assert.equal(pet.konoForm('kid',days(20),'scholar',now).form,null)
 assert.equal(pet.konoForm('kid',days(20),'scholar',now).save,null)
 let r=pet.konoForm('teen',days(14),'scholar',now);assert.equal(r.form.id,'sprout');assert.equal(r.save.item,'teen:sprout');assert.equal(r.save.id,'evolve-teen')
 assert.equal(pet.konoForm('teen',Array.from({length:10},(_,i)=>round(at(10),i)),'scholar',now).form.id,'spark')
 assert.equal(pet.konoForm('teen',days(3),'scholar',now).form.id,'scruff')
 // Saved: the form stays even when the log changes later.
 const saved=[r.save];r=pet.konoForm('teen',[...saved,...days(1)],'scholar',now);assert.equal(r.form.id,'sprout');assert.equal(r.save,null)
 // Grown-up: the adult form from the path, the teen one still in the book.
 const grown=pet.konoForm('grown',saved,'sporty',now);assert.equal(grown.form.id,'dash');assert.equal(grown.teen.id,'sprout');assert.equal(grown.save.item,'adult:dash')
 const tasted=pet.FORMS.length&&load('src/store/konoCare.ts').ALL_TREATS.map(t=>({id:'taste-'+t.id,kind:'taste',at:at(9).toISOString(),item:t.id}))
 assert.equal(pet.konoForm('grown',[...saved,...tasted],'sporty',now).form.id,'golden')
 for(const path of Object.keys(pet.PATHS))assert.ok(pet.FORMS.some(f=>f.id===pet.konoForm('grown',saved,path,now).form.id&&f.phase==='adult'))
 assert.deepEqual(j(pet.FORMS.filter(f=>f.phase==='teen').map(f=>f.id)),['sprout','spark','scruff'])
 // Every form has its art in every pose (tools/draw_kono_forms.py).
 for(const f of pet.FORMS)for(const pose of ['idle','happy','excited','sleep','walk-left-01','walk-up-01','fishing','pond'])assert.ok(fs.existsSync(path.join(root,'public/garden/kono/colors',f.id,pose+'.webp')),f.id+'/'+pose)
})
test('an “evolve” entry is kept for good and read back; a made-up one is dropped',()=>{
 let s=addCareEvent(undefined,'p',{id:'evolve-teen',kind:'evolve',at:at(9,'2026-06-01').toISOString(),item:'teen:spark'},at(9,'2026-06-01'))
 s=addCareEvent(s,'p',{id:'evolve-teen',kind:'evolve',at:at(9,'2026-06-02').toISOString(),item:'teen:sprout'},at(9,'2026-06-02'))
 assert.deepEqual(j(s.log.filter(e=>e.kind==='evolve').map(e=>e.item)),['teen:spark'],'once')
 s=addCareEvent(s,'p',ev('pet',at(10)),at(10))
 assert.ok(s.log.some(e=>e.kind==='evolve'),'still there months later')
 const read=readCareState({log:[...s.log,{id:'x',kind:'evolve',at:at(9).toISOString(),item:'adult:<script>'}]},'p')
 assert.deepEqual(j(read.log.filter(e=>e.kind==='evolve').map(e=>e.item)),['teen:spark'])
})
test('generations: a grown-up graduates a week after evolving; the new KONO starts from the bond points then, keeps one trait from its parent, and has its own forms; the family tree remembers',()=>{
 const now=at(12),adultAt=at(12,'2026-09-20')
 let log=[{id:'evolve-teen',kind:'evolve',at:at(9,'2026-09-01').toISOString(),item:'teen:sprout'},{id:'evolve-adult',kind:'evolve',at:adultAt.toISOString(),item:'adult:sage'}]
 assert.equal(pet.generation(log).gen,1);assert.equal(pet.generation(log).base,0)
 assert.equal(pet.canGraduate(log,1,at(12,'2026-09-25')),false,'not before a week');assert.equal(pet.canGraduate(log,1,now),true)
 const g=pet.graduateEvent(log,240,now);assert.equal(g.id,'gen-1');assert.equal(g.item,'sage');assert.equal(g.note,'sprout');assert.equal(g.n,240)
 log=[...log,g]
 assert.deepEqual(j(pet.generation(log)),{gen:2,base:240})
 assert.equal(pet.konoForm('kid',log,'sporty',now,2).form,null,'the new KONO starts over')
 const r=pet.konoForm('grown',log,'sporty',now,2);assert.equal(r.adult.id,'dash');assert.equal(r.save.id,'evolve-teen-g2')
 assert.equal(pet.konoForm('grown',log,'sporty',now,1).adult.id,'sage','the first KONO’s forms stay its own')
 const a=pet.ancestors(log);assert.equal(a.length,1);assert.equal(a[0].form.id,'sage');assert.equal(a[0].teen.id,'sprout')
 assert.equal(pet.birthday(log),'2026-09-30','the new KONO’s birthday is the day it hatched')
 const [p1,p2]=pet.traits('p',1),[c1,c2]=pet.traits('p',2);assert.equal(c1.id,p2.id,'one trait from its parent');assert.notEqual(c2.id,c1.id)
 assert.equal(pet.graduateEvent([],100,now),null,'only a grown-up can graduate')
 const read=readCareState({log:[...log,{id:'gen-x',kind:'gen',at:now.toISOString(),item:'sage',n:1},{id:'gen-2',kind:'gen',at:now.toISOString(),item:'sage'}]},'p')
 assert.equal(read.log.filter(e=>e.kind==='gen').length,1,'malformed graduations are dropped')
 let st=addCareEvent(undefined,'p',g,now);st=addCareEvent(st,'p',{...g,n:5},now);assert.equal(st.log.filter(e=>e.kind==='gen').length,1)
})
test('petpets: one can join from the Kid stage; the latest choice is the one with KONO; each has art',()=>{
 assert.equal(pet.canHavePetpet('little'),false);assert.equal(pet.canHavePetpet('kid'),true);assert.equal(pet.canHavePetpet('grown'),true)
 assert.equal(pet.petpetNow([]),null)
 const log=[{id:'pp1',kind:'petpet',at:at(9).toISOString(),item:'crab'},{id:'pp2',kind:'petpet',at:at(10).toISOString(),item:'glim'}]
 assert.equal(pet.petpetNow(log).name,'Glim')
 for(const p of pet.PETPETS)assert.ok(fs.existsSync(path.join(root,'public/garden/petpets',p.id+'.webp')),p.id)
 assert.equal(readCareState({log:[...log,{id:'pp3',kind:'petpet',at:at(11).toISOString(),item:'<b>'}]},'p').log.filter(e=>e.kind==='petpet').length,2)
})
test('while you were away: a story after four hours or more, from KONO’s traits and petpet, the same for the same visit',()=>{
 const ts=pet.traits('p'),now=at(15)
 assert.equal(pet.awayStory(3.9,ts,null,now,'x'),null)
 const a=pet.awayStory(5,ts,{name:'Pip'},now,'visit-1');assert.match(a,/^👋 You’re back! While you were away, KONO/);assert.equal(pet.awayStory(5,ts,{name:'Pip'},now,'visit-1'),a)
 const many=new Set(Array.from({length:40},(_,i)=>pet.awayStory(6,ts,{name:'Pip'},now,'v'+i)));
 assert.equal(pet.awayWaiting({snacks:0,shell:false}),'');assert.equal(pet.awayWaiting({snacks:2,gift:'Mom',shell:true}),' Waiting for you: 2 snacks in the tray, a gift from Mom and a seashell on the beach.');assert.equal(pet.awayWaiting({snacks:1,shell:false}),' Waiting for you: a snack in the tray.');assert.ok(many.size>=4,'stories vary');assert.ok([...many].some(x=>/with Pip/.test(x)))
})
test('the KONO Times: a headline and stories from the last seven days, and what the family’s KONOs did',()=>{
 const now=at(18),log=[ev('feed',at(9)),ev('feed',at(10,'2026-09-28')),ev('bath',at(11)),round(at(12),1),{id:'shell-2026-09-29',kind:'coin',at:at(9,'2026-09-29').toISOString(),n:4},ev('feed',at(9,'2026-09-10'))]
 const tasks=[{done:true,completedAt:at(14).toISOString()},{done:true,completedAt:at(15).toISOString()},{done:true,completedAt:at(9,'2026-09-27').toISOString()}]
 const t=pet.konoTimes(log,tasks,now,[{name:'Emma',log:[ev('feed',at(9)),round(at(10),1),{id:'evolve-teen',kind:'evolve',at:at(8).toISOString(),item:'teen:spark'}]},{name:'Leo',log:[]}])
 assert.match(t.week,/^Week of /);assert.equal(t.headline,'✅ 3 things finished this week')
 const text=t.stories.join(' ');assert.match(text,/busiest day was Wednesday, with 2 things/);assert.match(text,/KONO ate 2 snacks/);assert.match(text,/1 bubble bath/);assert.match(text,/1 round played/);assert.match(text,/1 seashell/)
 assert.deepEqual(j(t.family),['Emma’s KONO (Spark) ate 1 snack and played 1 round in the Arcade.'])
 assert.equal(pet.konoTimes([],[],now,[]).headline,'🌴 A quiet week on the island')
 assert.match(pet.konoTimes([{id:'evolve-adult',kind:'evolve',at:at(9).toISOString(),item:'adult:mochi'}],[],now,[]).headline,/evolves into Mochi/)
})
test('things to do on the island: once a day each (fish, shake the tree, dig for the seashell); fishing makes KONO happier; fruit is a gift from the tree',()=>{
 const day='2026-09-30',empty=pet.islandDone([],day)
 assert.deepEqual(j(empty),{fish:false,fruit:false,dig:false})
 const log=[{id:pet.fishId(day),kind:'coin',at:at(10).toISOString(),item:'fish',n:3},{id:pet.fruitId(day),kind:'gift',at:at(11).toISOString(),item:'peach',from:'The cherry tree'},{id:pet.shellId(day),kind:'coin',at:at(12).toISOString(),item:'shell',n:4}]
 assert.deepEqual(j(pet.islandDone(log,day)),{fish:true,fruit:true,dig:true})
 assert.deepEqual(j(pet.islandDone(log,'2026-10-01')),{fish:false,fruit:false,dig:false},'a new day, all again')
 const n=pet.fishCoins('p',day);assert.ok(n>=2&&n<=6);assert.equal(pet.fishCoins('p',day),n)
 assert.ok(['peach','strawberry'].includes(pet.fruitOf('p',day).id))
 assert.ok(careMeters([log[0]],[],at(12)).happy>careMeters([],[],at(12)).happy,'fishing together makes KONO happier')
 assert.match(pet.diary(log,[],at(18),'Alice','p')[0].lines.join(' '),/We went fishing off the bridge/)
 const {pantry}=load('src/store/konoCare.ts');assert.equal(pantry([],log,at(13)).length,1,'the fruit waits in the snack tray')
})
console.log(passed+' KONO pet checks passed.')
