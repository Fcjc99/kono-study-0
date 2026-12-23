// KONO Trails (store/trails): the side-view world’s rules — walking, jumping, ropes, grumps, quests and levels.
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
const t=load('src/store/trails.ts'),half=()=>.5
const fresh=(at='meadow',xp=0)=>{const w=t.newWorld({xp,at,day:'d',done:[]},half);w.grumps=[];return w}
const run=(w,keys,secs,rng=half)=>{const out=[];for(let i=0;i<secs*120;i++)out.push(...t.step(w,{...t.NO_INPUT,...keys},1/120,rng));return out}

test('KONO walks both ways, stops at the edges, and jumps back down to the ground',()=>{
 const w=fresh(),x=w.hero.x
 run(w,{right:true},1);assert.ok(w.hero.x>x+150);assert.equal(w.hero.face,1)
 run(w,{left:true},4);assert.equal(w.hero.x,30);assert.equal(w.hero.face,-1)
 const out=run(w,{jump:true},.3);assert.equal(out.filter(e=>e.type==='jump').length,1,'holding jump is one jump');assert.ok(w.hero.y<t.GROUND-60)
 run(w,{},1);assert.equal(w.hero.y,t.GROUND);assert.equal(w.hero.on,0)
})
test('every platform on every trail can be reached from the ground by jumping, dropping or a rope',()=>{
 for(const tr of t.TRAILS){
  const seen=new Set([0]),up=640*640/(2*1750)-4
  for(let grew=true;grew;){grew=false
   for(const i of [...seen])for(const [j,q] of tr.plats.entries()){
    if(seen.has(j))continue
    const p=tr.plats[i],gap=Math.max(0,q.x-(p.x+p.w),p.x-(q.x+q.w)),rise=p.y-q.y
    const rope=tr.ropes.some(r=>r.top===q.y&&r.x>=q.x&&r.x<=q.x+q.w&&(r.bottom===p.y)&&r.x>=p.x&&r.x<=p.x+p.w)
    // Air time shrinks with the climb: how far KONO can cross while still above the far edge.
    const reach=rise>up?-1:235*(640+Math.sqrt(640*640-2*1750*rise))/1750*.8
    if(rope||gap<=reach){seen.add(j);grew=true}
   }}
  assert.equal(seen.size,tr.plats.length,tr.id+': can’t reach '+tr.plats.map((_,i)=>i).filter(i=>!seen.has(i)))
  for(const r of tr.ropes)for(const y of [r.top,r.bottom])assert.ok(tr.plats.some(p=>p.y===y&&r.x>=p.x&&r.x<=p.x+p.w),tr.id+' rope at '+r.x+' hangs from and ends on a platform')
  for(const g of tr.grumps)assert.ok(tr.plats[g.plat]&&t.GRUMPS[g.kind])
  assert.ok(tr.grumps.some(g=>g.kind===tr.quest.kind))
  for(const p of tr.portals){const there=t.trailOf(p.to);assert.ok(there.portals.some(b=>b.to===tr.id),'every portal has a way back');assert.ok(there.portals.every(b=>Math.abs(b.x-p.tx)>46),'KONO doesn’t land in another portal')}
 }
})
test('platforms catch KONO from above only, and ↓ with jump drops through (never through the ground)',()=>{
 const w=fresh(),p=t.TRAILS[0].plats[1]
 Object.assign(w.hero,{x:p.x+100});run(w,{jump:true},.2);run(w,{},1);assert.equal(w.hero.on,1,'up through it, then standing on it')
 run(w,{down:true,jump:true},.1);run(w,{},1);assert.equal(w.hero.on,0)
 w.hero.x=200;const out=[];for(let i=0;i<150;i++){t.step(w,{...t.NO_INPUT,down:i<12,jump:i<12},1/120,half);out.push(w.hero.y)}
 assert.ok(out.every(y=>y<=t.GROUND));assert.equal(w.hero.y,t.GROUND)
})
test('ropes: ↑ climbs to the top and stands there, ↓ climbs back down, and a jump lets go',()=>{
 const w=fresh(),r=t.TRAILS[0].ropes[0]
 w.hero.x=r.x+10;run(w,{up:true},.5);assert.equal(w.hero.rope,0);assert.equal(w.hero.x,r.x)
 run(w,{up:true},2);assert.equal(w.hero.y,r.top);assert.equal(w.hero.on,5)
 run(w,{down:true},2.5);assert.equal(w.hero.y,r.bottom);assert.equal(w.hero.on,0)
 run(w,{up:true},.5);run(w,{right:true,jump:true},.1);assert.equal(w.hero.rope,null);assert.ok(w.hero.x>r.x)
})
test('stars cheer up a grump: hits show, it pops into a treasure, pays EXP, and comes back later',()=>{
 const w=fresh();w.grumps=[{kind:'smudge',plat:0,x:w.hero.x+120,y:t.GROUND,dir:-1,pep:t.GRUMPS.smudge.pep,turn:99,hit:0,push:0,gone:0}]
 const out=run(w,{star:true},2)
 assert.ok(out.some(e=>e.type==='hit'));assert.equal(out.filter(e=>e.type==='cheer').length,1)
 assert.equal(w.xp,t.GRUMPS.smudge.xp);assert.ok(w.grumps[0].gone>0);assert.equal(w.drops.length,1)
 const got=run(w,{right:true},2);assert.ok(got.some(e=>e.type==='pick'));assert.ok(w.score>=2)
 run(w,{},10);assert.equal(w.grumps[0].gone,0);assert.equal(w.grumps[0].pep,t.GRUMPS.smudge.pep)
})
test('nobody is hurt: bumps cost pep, and out of pep KONO has a tea break and is fine again, losing nothing',()=>{
 const w=fresh('starry',200),xp=w.xp;w.hero.safe=0
 w.grumps=[{kind:'doze',plat:0,x:w.hero.x+20,y:t.GROUND,dir:1,pep:80,turn:99,hit:0,push:0,gone:0}]
 w.hero.pep=10
 const out=run(w,{},.2);assert.equal(out.filter(e=>e.type==='bump').length,1);assert.ok(out.some(e=>e.type==='tea'));assert.equal(w.hero.pep,0)
 w.grumps=[];const rest=run(w,{right:true},3);assert.ok(rest.some(e=>e.type==='rested'))
 assert.equal(w.hero.pep,t.maxPep(t.trailLevel(w.xp).lv));assert.equal(w.xp,xp)
})
test('quests: the friend asks, counts only the right grumps, thanks KONO once, and pays EXP',()=>{
 const w=fresh();w.hero.x=t.TRAILS[0].friend.x
 const q=t.TRAILS[0].quest
 assert.equal(t.nearby(w).kind,'friend');assert.equal(t.talk(w)[0].text,q.ask);assert.equal(w.quests.meadow,0)
 assert.match(t.talk(w)[0].text,/^0 of 5 Smudges/)
 w.quests.meadow=q.n;const before=w.xp,out=t.talk(w)
 assert.ok(out[0].done);assert.equal(w.xp,before+t.QUEST_XP);assert.equal(w.done.join(),'meadow');assert.ok(out.some(e=>e.type==='level'))
 assert.match(t.talk(w)[0].text,/Come back tomorrow/);assert.equal(w.xp,before+t.QUEST_XP,'paid once')
})
test('portals lead to the next trail with ↑, only standing at one',()=>{
 const w=fresh(),p=t.TRAILS[0].portals[0]
 run(w,{up:true},.1);assert.equal(w.at,'meadow')
 run(w,{},.1);w.hero.x=p.x;run(w,{up:true},.02);assert.equal(w.at,'blossom');assert.equal(w.hero.x,p.tx);assert.equal(w.grumps.length,t.trailOf('blossom').grumps.length)
})
test('trail levels rise steadily; what’s kept survives a round trip, quests come back each day, and nonsense starts fresh',()=>{
 assert.equal(JSON.stringify(t.trailLevel(0)),'{"lv":1,"have":0,"need":35}');assert.equal(t.trailLevel(35).lv,2);assert.equal(t.trailLevel(34).lv,1)
 const w=fresh('blossom',90);w.done=['blossom'];const raw=JSON.stringify(t.saveOf(w,'2026-12-23'))
 const same=t.readSave(raw,'2026-12-23');assert.equal([same.xp,same.at,same.done.join()].join(),'90,blossom,blossom')
 assert.equal(t.readSave(raw,'2026-12-24').done.length,0)
 for(const bad of [null,'','nope','null','{"xp":"lots","at":"moon","done":5}'])assert.equal(JSON.stringify(t.readSave(bad,'d')),'{"xp":0,"at":"meadow","day":"d","done":[]}')
})
test('an outing pays a few coins like any arcade round, never more than the cap',()=>{
 const c=load('src/store/konoCoins.ts');assert.equal(c.gameCoins('trails',0),0);assert.equal(c.gameCoins('trails',25),5);assert.equal(c.gameCoins('trails',9999),c.ROUND_MAX)
})
console.log(passed+' trails tests passed')
