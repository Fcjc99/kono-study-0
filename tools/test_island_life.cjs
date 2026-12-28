// Life on the 3D island (src/store/islandLife.ts): the garden, fish, gathering and building rules, and reading what was kept.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),ts=require('typescript')
const store={};const module_={exports:{}}
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,'../src/store/islandLife.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module:module_,exports:module_.exports,localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v}},JSON,Math,Object,Array,Number,Set})
const L=module_.exports,same=(a,b,m)=>assert.deepEqual(JSON.parse(JSON.stringify(a)),b,m)
let n=0;const test=(name,fn)=>{fn();n++;console.log('PASS',name)}
test('a crop grows by a watering a day and by things finished in the planner, and never wilts',()=>{
 let l=L.plant(L.emptyLife(),0,'strawberry',10);assert.equal(L.plotState(l.plots[0],10,'d1').grown,0)
 l=L.water(l,0,10,'d1');assert.equal(L.plotState(l.plots[0],10,'d1').grown,1);assert.equal(L.water(l,0,10,'d1'),l,'once a day')
 assert.equal(L.plotState(l.plots[0],11,'d1').grown,2,'finishing something helps');assert.equal(L.pick(l,0,11,'d1'),l,'not ripe yet')
 assert.equal(L.plotState(l.plots[0],10,'a year on').grown,1,'nothing is lost for being away')
 const s=L.plotState(l.plots[0],50,'d2');assert.equal(s.ready,true);assert.equal(s.thirsty,false);assert.equal(s.grown,3)
 l=L.pick(l,0,50,'d2');assert.equal(l.plots[0],null);assert.equal(l.basket.strawberry,4)
 assert.equal(L.plotState(L.plant(l,0,'radish',50).plots[0],3,'d').grown,0,'a lower count never shrinks a plant')
})
test('a plot that is taken, or that is not there, is left alone',()=>{const l=L.plant(L.emptyLife(),1,'radish',0);assert.equal(L.plant(l,1,'pumpkin',0),l);assert.equal(L.plant(l,99,'pumpkin',0),l)})
test('every tree and rock gives once a day',()=>{
 let l=L.gather(L.emptyLife(),'tree-1','wood',2,'d1');assert.equal(l.basket.wood,5);assert.equal(L.gather(l,'tree-1','wood',2,'d1'),l)
 l=L.gather(l,'rock-1','stone',1,'d1');same(l.gathered,['tree-1','rock-1']);l=L.gather(l,'tree-1','wood',2,'d2');assert.equal(l.basket.wood,7);same(l.gathered,['tree-1'])
})
test('building uses wood and stone, and taking it down gives all of it back',()=>{
 let l={...L.emptyLife(),basket:{wood:4,stone:6}};l=L.build(l,'a','well',1,2);same(l.basket,{});assert.equal(l.built.length,1)
 assert.equal(L.build(l,'b','fence',0,0),l,'nothing to build with');l=L.unbuild(l,'a');same(l.basket,{wood:4,stone:6});assert.equal(l.built.length,0)
 assert.ok(L.BUILDS.every(b=>b.wood+b.stone>0));assert.ok(L.BUILDS.some(b=>L.canBuild(L.emptyLife(),b)),'a new island can build something at once')
})
test('fish: only who could be there bites, at every hour and season, within its size',()=>{
 for(const where of ['sea','pond'])for(const night of [true,false])for(const winter of [true,false]){
  const can=L.canMeet(where,night,winter);assert.ok(can.length>=3,where+' always has company')
  for(let i=0;i<200;i++){const {fish,cm}=L.biteOf(where,night,winter,{},i/200,(i*37%200)/200);assert.ok(can.includes(fish));assert.ok(cm>=fish.cm[0]&&cm<=fish.cm[1])}}
 assert.ok(L.FISH.every(f=>[true,false].some(a=>[true,false].some(b=>L.canMeet(f.where,a,b).includes(f)))),'every fish can be met')
 assert.equal(new Set(L.FISH.map(f=>f.id)).size,L.FISH.length)
 let l=L.meet(L.emptyLife(),'peach-koi',30);l=L.meet(l,'peach-koi',25);same(l.fish['peach-koi'],{n:2,best:30})
})
test('bugs, buried things, cooking, letters and wishes',()=>{
 for(const night of [true,false])for(const winter of [true,false])assert.ok(L.bugsOut(night,winter).length>=2,'something is always about')
 let l=L.emptyLife();const seen=new Set();for(let i=0;i<L.RELICS.length;i++){const r=L.digUp(l,(i*7%12)/12);assert.ok(!seen.has(r.id),'new things first');seen.add(r.id);l=L.note(l,'relic:'+r.id)}
 assert.ok(L.digUp(l,.99),'and then any of them again')
 assert.ok(L.DISHES.every(d=>Object.keys(d.uses).every(k=>L.CROPS.some(c=>c.id===k))))
 l={...l,basket:{tomato:3}};const soup=L.DISHES.find(d=>d.id==='tomato-soup');l=L.cook(l,soup);same(l.basket,{tomato:1});assert.equal(l.found['dish:tomato-soup'],1);assert.equal(L.cook(l,soup),l,'not enough left')
 same(L.letterFor('2026-01-01','cat'),JSON.parse(JSON.stringify(L.letterFor('2026-01-01','cat'))));l=L.doneToday(l,'letter','d1');assert.equal(L.doneToday(l,'letter','d1'),l);assert.ok(!L.gatheredFrom(l,'d2').has('letter'))
 l={...l,basket:{wood:2,stone:2}};const lamp=L.BUILDS.find(b=>b.id==='star-lamp');assert.equal(L.canBuild(l,lamp),false);for(let i=0;i<3;i++)l=L.wish(l);assert.equal(L.canBuild(l,lamp),true);l=L.unbuild(L.build(l,'s','star-lamp',0,0),'s');same(l.basket,{wood:2,stone:2,stardust:3})
 const back=L.readLife(JSON.parse(JSON.stringify(l)));same(back.found,JSON.parse(JSON.stringify(l.found)))
})
test('what was kept comes back; anything broken or unknown is dropped, not fatal',()=>{
 const l=L.build(L.plant(L.emptyLife(),2,'pumpkin',4),'x','fence',1,1);L.saveLife('p1',l);same(L.loadLife('p1'),JSON.parse(JSON.stringify(l)));same(L.loadLife('p2'),JSON.parse(JSON.stringify(L.emptyLife())),'each plan has its own')
 store['kono-isle:bad']='{oops';same(L.loadLife('bad'),JSON.parse(JSON.stringify(L.emptyLife())))
 const r=L.readLife({v:1,plots:[{crop:'gold',base:0,watered:[]}],basket:{wood:-4,stone:'x',radish:2.7,junk:9},fish:{nobody:{n:1,best:1}},built:[{id:'q',item:'castle',x:0,z:0},null]});same(r.basket,{radish:2});assert.equal(r.plots[0],null);same(r.fish,{});same(r.built,[])
})
test('two puffbells side by side make a new colour, which can then be planted; flowers and vegetables keep to their own beds',()=>{
 const F=L.VEG;let l=L.emptyLife();assert.equal(L.plant(l,0,'bell-red',0),l);assert.equal(L.plant(l,F,'radish',0),l);assert.equal(L.plant(l,F,'bell-orange',0),l,'not found yet')
 l=L.plant(L.plant(l,F,'bell-red',0),F+1,'bell-yellow',0);l=L.pick(l,F,9,'d');assert.equal(l.basket['bell-red'],2);assert.equal(l.basket['bell-orange'],1);assert.equal(L.plant(l,F,'bell-orange',0).plots[F].crop,'bell-orange')
 l=L.pick(l,F+1,9,'d');assert.equal(l.basket['bell-orange'],1,'nothing beside it, nothing new')
 let far=L.plant(L.plant(L.emptyLife(),F,'bell-red',0),F+2,'bell-yellow',0);far=L.pick(far,F,9,'d');assert.equal(far.basket['bell-orange'],undefined,'too far apart')
 // Every colour can be reached from the four to start with
 const have=new Set(L.CROPS.filter(c=>c.color!==undefined&&!c.from).map(c=>c.id));for(let i=0;i<4;i++)for(const c of L.CROPS)if(c.from&&c.from.every(f=>have.has(f)))have.add(c.id)
 assert.equal(have.size,L.CROPS.filter(c=>c.color!==undefined).length);same(L.besides(F),[F+1,F+3]);assert.ok(!L.besides(3).includes(F))
})
test('wild friends move in when everything they want is close together, and give something once a day',()=>{
 const at=(item,x,z,i)=>({id:item+i,item,x,z,turn:0})
 for(const w of L.WILD){
  assert.ok(Object.keys(w.wants).every(k=>L.BUILDS.some(b=>b.id===k)),w.id);if('item' in w.gives)assert.ok(['wood','stone','stardust'].includes(w.gives.item)||L.CROPS.some(c=>c.id===w.gives.item),w.id)
  const all=Object.entries(w.wants).flatMap(([k,n])=>Array.from({length:n},(_,i)=>at(k,i*.8,0,i)));assert.ok(L.wildHere(all,true).some(h=>h.wild.id===w.id),w.id+' comes')
  assert.ok(!L.wildHere(all.slice(1),true).some(h=>h.wild.id===w.id),w.id+' wants all of it');assert.equal(L.wildHere(all,false).some(h=>h.wild.id===w.id),w.when!=='night')
  assert.ok(!L.wildHere(all.map((b,i)=>({...b,x:i*9})),true).some(h=>h.wild.id===w.id),w.id+' wants it close together')
 }
 const twig=L.WILD.find(w=>w.id==='twiglet'),moss=L.WILD.find(w=>w.id==='mossbun');let l=L.hello(L.emptyLife(),twig,0,'d1');assert.equal(l.basket.wood,6);assert.equal(l.found['wild:twiglet'],1);assert.equal(L.hello(l,twig,0,'d1'),l);assert.equal(L.hello(l,twig,0,'d2').basket.wood,9)
 for(const i of [0,1,2])l=L.plant(l,i,'pumpkin',0);l=L.hello(l,moss,0,'d1');assert.equal(l.plots.filter(p=>p&&p.watered.length).length,2)
})
test('the longest tune is kept, and five notes earns stardust once a day',()=>{let l=L.playTune(L.emptyLife(),3,'d1');assert.equal(l.found.tune,3);assert.equal(l.basket.stardust,undefined);l=L.playTune(l,5,'d1');assert.equal(l.basket.stardust,1);l=L.playTune(l,6,'d1');assert.equal(l.basket.stardust,1);assert.equal(l.found.tune,6);l=L.playTune(l,2,'d2');assert.equal(l.found.tune,6);assert.equal(L.playTune(l,5,'d2').basket.stardust,2);assert.equal(L.readLife(JSON.parse(JSON.stringify(l))).found.tune,6)})
test('a sprinkler waters the beds near it once a day',()=>{
 let l=L.plant(L.plant(L.emptyLife(),0,'pumpkin',0),L.VEG,'bell-red',0);l={...l,built:[{id:'s',item:'sprinkler',x:L.GARDEN.x-2.2,z:L.GARDEN.z,turn:0}]};l=L.sprinkle(l,0,'d1');same(l.plots[0].watered,['d1']);same(l.plots[L.VEG].watered,[]);same(L.sprinkle(l,0,'d1'),JSON.parse(JSON.stringify(l)))
})
test('a garden kept before the flower bed was dug still opens, with room for flowers',()=>{const r=L.readLife({v:1,plots:[{crop:'radish',base:0,watered:[]},null,null,null,null,null],basket:{},fish:{},found:{},built:[],day:'',gathered:[]});assert.equal(r.plots.length,L.PLOTS);assert.equal(r.plots[0].crop,'radish');assert.equal(r.plots[8],null)})
console.log(n+'/'+n+' island life groups passed.')
