// Life on the 3D island (src/store/islandLife.ts): the garden, fish, gathering and building rules, and reading what was kept.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),ts=require('typescript')
const store={},cache={},ls={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}}
const load=file=>{const full=path.join(__dirname,'..',file);if(cache[full])return cache[full].exports;const m=cache[full]={exports:{}}
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(full,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,{module:m,exports:m.exports,localStorage:ls,console,Date,Intl,URL,structuredClone,crypto,require:id=>id.startsWith('.')?load(path.relative(path.join(__dirname,'..'),path.resolve(path.dirname(full),id)).replace(/(\.tsx?)?$/,'.ts')):require(id)});return m.exports}
const L=load('src/store/islandLife.ts'),I=load('src/store/isle.ts'),same=(a,b,m)=>assert.deepEqual(JSON.parse(JSON.stringify(a)),b,m)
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
const copy=x=>JSON.parse(JSON.stringify(x)),both=(b,l,r)=>copy(I.mergeIsle(b,l,r))
test('two devices: what each gained or used counts, discoveries are kept, and either order says the same amounts',()=>{
 const b={...copy(L.emptyLife()),basket:{wood:10,stone:5},found:{'bug:polka':1,tune:4},fish:{'peach-koi':{n:1,best:30}}}
 const l={...copy(b),basket:{wood:7,stone:5,radish:3},found:{'bug:polka':2,tune:9},fish:{'peach-koi':{n:2,best:44}},day:'2026-07-10',gathered:['tree-1']},r={...copy(b),basket:{wood:14},found:{'bug:polka':1,'relic:key':1,tune:6},fish:{'peach-koi':{n:1,best:30},'old-mossback':{n:1,best:70}},day:'2026-07-10',gathered:['tree-2','letter']}
 for(const m of [both(b,l,r),both(b,r,l)]){same(Object.entries(m.basket).sort(),[['radish',3],['wood',11]]);same(Object.entries(m.found).sort(),[['bug:polka',2],['relic:key',1],['tune',9]]);same(m.fish['peach-koi'],{n:2,best:44});assert.equal(m.fish['old-mossback'].best,70);same([...m.gathered].sort(),['letter','tree-1','tree-2'])}
 same(both(b,l,undefined),l,'an older KONO dropping the island never empties it');same(both(b,undefined,r),r);assert.equal(I.mergeIsle(b,undefined,undefined),undefined);same(both(b,b,r),r);same(both(b,l,b),l);same(both(b,l,l),l,'the same change is not counted twice')
 const next=both(b,{...copy(l),day:'2026-07-11',gathered:['dig-0']},r);assert.equal(next.day,'2026-07-11');same(next.gathered,['dig-0'],'a new day starts afresh')
})
test('two devices, one garden: watering adds up, picked stays picked, and two plants in one bed both live',()=>{
 const P=(crop,base=0,...watered)=>({crop,base,watered}),bed=(...p)=>({...copy(L.emptyLife()),basket:{},plots:Array.from({length:12},(_,i)=>p[i]??null)}),b=bed(P('corn'))
 same(both(b,bed(P('corn',0,'d1')),bed(P('corn',0,'d2'))).plots[0],P('corn',0,'d1','d2'));assert.equal(both(b,bed(),bed(P('corn',0,'d1'))).plots[0],null);assert.equal(both(b,bed(P('corn',0,'d1')),bed()).plots[0],null)
 same(both(b,bed(P('radish',5)),bed(P('corn',0,'d1'))).plots[0],P('radish',5));same(both(b,bed(),bed(P('radish',5))).plots[0],P('radish',5))
 const two=both(bed(),bed(P('radish')),bed(P('tomato')));assert.deepEqual(two.plots.filter(Boolean).map(p=>p.crop).sort(),['radish','tomato']);assert.ok(two.plots.slice(6).every(p=>!p),'vegetables stay in the vegetable garden')
 const full=x=>bed(...Array.from({length:6},()=>P(x)));same(both(bed(),full('radish'),full('tomato')).basket,{tomato:6},'no room: straight to the basket')
})
test('two devices, building: everything built is kept, moves are kept, and what either took down stays down',()=>{
 const at=(id,x=0)=>({id,item:'fence',x,z:0,turn:0}),l=(...built)=>({...copy(L.emptyLife()),built}),ids=m=>m.built.map(q=>q.id).sort(),b=l(at('a'),at('b'))
 same(ids(both(b,l(at('a'),at('b'),at('c')),l(at('a'),at('b'),at('d')))),['a','b','c','d']);same(ids(both(b,l(at('a')),l(at('a'),at('b',9),at('d')))),['a','d']);const m=both(b,l(at('a',3),at('b')),l(at('a'),at('b',4)));same(m.built.map(q=>q.x).sort(),[3,4])
})
test('a thousand afternoons on two devices, now and then offline: they always end up the same, with nothing lost',()=>{
 let seed=5;const roll=n=>{seed=(seed*16807)%2147483647;return seed%n};let clash=0
 const wood=l=>(l.basket.wood??0)+l.built.reduce((a,q)=>a+L.BUILDS.find(k=>k.id===q.item).wood,0)
 for(let run=0;run<1000;run++){
  let cloud=copy(L.emptyLife()),got=0;const built=new Set(),down=new Set(),dev=[0,1].map(()=>({mine:copy(cloud),agreed:copy(cloud)}))
  const sync=d=>{cloud=both(d.agreed,d.mine,cloud);d.mine=copy(cloud);d.agreed=copy(cloud)}
  for(let i=0;i<40;i++){const who=roll(2),d=dev[who],k=roll(7),day='d'+Math.floor(i/9)
   if(k<2){const q=L.gather(d.mine,'tree-'+(who*5+roll(5)),'wood',2,day)/* each its own trees: the same tree shaken on both counts once */;if(q!==d.mine)got+=2;d.mine=q}
   else if(k===2){const id=run+'-'+i,q=L.build(d.mine,id,['fence','bench','signpost'][roll(3)],roll(9),roll(9));if(q!==d.mine)built.add(id);d.mine=q}
   else if(k===3&&d.mine.built.length&&dev.every(x=>I.sameIsle(x.mine,cloud))){const id=d.mine.built[roll(d.mine.built.length)].id;down.add(id);d.mine=L.unbuild(d.mine,id)}
   else if(k===4)d.mine=L.plant(d.mine,roll(12),['radish','corn','bell-red'][roll(3)],0)
   else if(k===5)d.mine=L.water(d.mine,roll(12),0,day)
   else sync(d)
  }
  sync(dev[0]);sync(dev[1]);sync(dev[0]);assert.ok(I.sameIsle(dev[0].mine,dev[1].mine),'both agree');same(dev[0].mine.built.map(q=>q.id).sort(),[...built].filter(id=>!down.has(id)).sort(),'every building')
  assert.ok(wood(dev[0].mine)>=3+got,'no wood lost');if(wood(dev[0].mine)>3+got)clash++
 }
 assert.ok(clash<500)
})
test('the plan as a whole: the island never holds up syncing, and comes back as it was saved',()=>{
 const model=load('src/store/model.ts'),{mergeData}=load('src/store/merge.ts'),care=load('src/store/konoCare.ts'),base=model.normalizeData(model.createFreshData()),pid=base.profiles[0].id
 const isle=(d,l)=>model.normalizeData({...copy(d),konoCare:{[pid]:{...copy(d.konoCare[pid]??{profileId:pid,log:[]}),isle:l}}}),w=n=>({...copy(L.emptyLife()),basket:{wood:n}})
 const first=mergeData(base,isle(base,w(5)),isle(base,w(4)));assert.equal(first.conflicts.length,0,'made on both devices');assert.equal(first.data.konoCare[pid].isle.basket.wood,6)
 const b=isle(base,w(5)),m=mergeData(b,isle(base,w(9)),isle(base,w(2)));assert.equal(m.conflicts.length,0);assert.equal(m.data.konoCare[pid].isle.basket.wood,6);assert.equal(mergeData(b,isle(base,w(9)),base).data.konoCare[pid].isle.basket.wood,9)
 const l=L.build(L.plant(L.emptyLife(),2,'pumpkin',4),'x','fence',1,1);same(isle(base,l).konoCare[pid].isle,copy(l));same(care.addCareEvent({profileId:pid,log:[],isle:copy(l)},pid,{id:'f',kind:'feed',at:'2026-09-27T12:00:00.000Z',taskId:'x'},new Date('2026-09-27T12:00:00Z')).isle,copy(l),'feeding KONO keeps the island')
 assert.equal(care.readCareState({log:[],isle:{v:9}},pid).isle,undefined);const odd=care.readCareState({log:[],isle:{v:1,plots:'x',basket:{'':4,wood:-2,'new-thing':3},built:[null,{id:'a',item:'b'}],fish:3}},pid).isle;same(odd.basket,{'new-thing':3},'something from a newer KONO is kept');same(odd.built,[{id:'a',item:'b',x:0,z:0,turn:0}])
})
test('presents between family: it leaves one basket, waits in the other’s mailbox, survives two devices, and opens once',()=>{
 const me={...copy(L.emptyLife()),basket:{radish:1}},r=copy(L.leave(me,undefined,'g1','Sam','radish'));same(r.mine.basket,{});assert.equal(r.theirs.post[0].from,'Sam');assert.equal(L.leave(r.mine,r.theirs,'g2','Sam','radish'),null,'nothing left to give')
 const them=copy(I.readIsle(r.theirs));same(them.post,r.theirs.post);const base=copy(L.emptyLife()),busy={...copy(base),basket:{wood:9,stone:2}},m=both(base,busy,them);assert.equal(m.post.length,1);assert.equal(m.basket.wood,9)
 const open=copy(L.openPost(L.readLife(m)));assert.equal(open.basket.radish,1);assert.equal(open.post,undefined);const after=both(m,open,m);assert.equal(after.post,undefined);assert.equal(both(m,open,{...copy(m),basket:{...m.basket,stone:3}}).post,undefined,'opened on one, gone on both');assert.equal(both(m,open,{...copy(m),post:[...m.post,{id:'g9',from:'Al',item:'corn',n:1}]}).post[0].id,'g9')
})
test('special days come round every month; the bottle, the balloon and scores give something once a day',()=>{
 for(let y=2026;y<2029;y++)for(let m=0;m<12;m++){const ids=new Set();for(let d=1;d<=28;d++){const e=L.dayOn(new Date(y,m,d));if(e)ids.add(e.id)}for(const id of ['derby','lanterns','harvest'])assert.ok(ids.has(id),y+'-'+m+' '+id)}
 assert.equal(L.dayOn(new Date(2026,11,31)).id,'fireworks');assert.equal(L.dayOn(new Date(2026,6,11)).id,'bugs');assert.equal(L.dayOn(new Date(2026,10,26)).id,'harvest');assert.ok(L.nextDay(new Date(2026,6,1)).inDays<=31)
 const b=L.bottleFor('d1');let l=L.receive(L.emptyLife(),'bottle',b.item,b.n,'d1');assert.equal(L.receive(l,'bottle',b.item,b.n,'d1'),l);for(let i=0;i<40;i++)for(const g of [L.bottleFor('x'+i),L.balloonFor('x'+i)])assert.ok(['wood','stone','stardust'].includes(g.item)||L.CROPS.some(c=>c.id===g.item))
 l=L.score(L.emptyLife(),'rope',12,10,'d1');assert.equal(l.found.rope,12);assert.equal(l.basket.stardust,1);l=L.score(l,'rope',11,10,'d1');assert.equal(l.found.rope,12);assert.equal(l.basket.stardust,1);assert.equal(both(L.emptyLife(),copy(l),{...copy(L.emptyLife()),found:{rope:30}}).found.rope,30)
 let all=L.emptyLife();assert.ok(L.hintFor(all,.99).length>10);for(const f of L.FISH)all=L.meet(all,f.id,5);for(const x of L.BUGS)all=L.note(all,'bug:'+x.id);for(const x of L.RELICS)all=L.note(all,'relic:'+x.id);assert.match(L.hintFor(all,.5),/full/)
})
test('KONO is never a statue: standing or walking it moves, with gentle motion too; only Still holds it still',()=>{
 const {Gait}=load('src/components/world3d/gait.ts'),V=()=>({x:0,y:0,z:0,set(x,y,z){Object.assign(this,{x,y,z})}}),part=()=>({position:V(),rotation:V(),scale:V(),visible:false})
 const spread=(o,walk)=>{const g=new Gait(),k={group:part(),body:part(),paws:[part(),part()],feet:[part(),part()],cup:part(),at:{x:0,z:0},yaw:0},seen={};for(let i=0,now=9000;i<600;i++,now+=33){g.push(.033,walk?1:0,0,o.still);g.pose(k,{now,dt:.033,ground:0,jump:0,glad:false,...o});if(i>30)for(const [n,v] of Object.entries({tilt:k.body.rotation.z,tall:k.body.scale.y,foot:k.feet[0].position.z,paw:k.paws[0].position.y}))(seen[n]??=[]).push(v)}return Object.fromEntries(Object.entries(seen).map(([n,v])=>[n,Math.max(...v)-Math.min(...v)]))}
 for(const calm of [false,true]){const idle=spread({still:false,calm},false),walk=spread({still:false,calm},true);assert.ok(idle.tilt>.1&&idle.tall>.04&&idle.paw>.02,'idle '+JSON.stringify(idle));assert.ok(walk.foot>.3&&walk.tilt>.1,'walking '+JSON.stringify(walk))}
 const held=spread({still:true},false);assert.ok(Object.values(held).every(v=>v<1e-9))
})
test('the bigger island: every place can be walked to from every other, and what was dry land before still is',()=>{
 const G=load('src/components/world3d/land.ts'),places={home:{x:0,z:1.5},door:{x:G.DOOR.x-.35,z:G.DOOR.z+.7},museum:G.HALL_DOOR,picnic:{x:G.REST.x+1.2,z:G.REST.z},wood:{x:G.WOOD.x+.2,z:G.WOOD.z+.5},oak:{x:G.OAK.x+.7,z:G.OAK.z+2.65},orchard:G.ORCHARD,beach:{x:G.SUN.x,z:G.SUN.z-1.3},lookout:{x:G.LOOKOUT.x,z:G.LOOKOUT.z+.75},back:{x:0,z:-11},jetty:{x:G.jx*(G.R*G.jr+3),z:G.jz*(G.R*G.jr+3)}}
 for(const [n,p] of Object.entries(places))assert.ok(G.dry(p),n+' is on dry land')
 // The pond is in the way, as it is in the world
 const open=(p,m)=>G.dry(p)&&Math.hypot(p.x-G.POND.x,p.z-G.POND.z)>1.7+m
 for(const [a,from] of Object.entries(places))for(const [b,to] of Object.entries(places)){if(a===b)continue
  const way=G.route(from,to,open);assert.ok(Math.hypot(way.at(-1).x-to.x,way.at(-1).z-to.z)<.01,a+' to '+b);let at=from
  for(const p of way){const n=Math.ceil(Math.hypot(p.x-at.x,p.z-at.z)/.15);for(let i=1;i<n;i++){const q={x:at.x+(p.x-at.x)*i/n,z:at.z+(p.z-at.z)*i/n};/* (brushing past a corner is fine: KONO slides along it) */assert.ok([[0,0],[.2,0],[-.2,0],[0,.2],[0,-.2]].some(([x,z])=>open({x:q.x+x,z:q.z+z},0)),a+' to '+b+' goes through something')};at=p}}
 // Somewhere that can't be reached (out at sea): as near as can be, never nowhere
 const sea=G.route(places.home,{x:-24,z:0},open);assert.ok(sea.length&&sea.length<20)
 // The first island was 11 across from its middle, with 1.35 of beach to stand on: all of that is still land, bar the hill's own bank
 for(let i=0;i<400;i++){const a=i/400*Math.PI*2,r=G.islandR(a,1)*(12.35*((i*7)%100)/100),p={x:Math.cos(a)*r,z:Math.sin(a)*r};assert.ok(G.ashore(p),'still land');assert.ok(G.heightAt(p)>=0,'still grass')}
 // The bridge joins up with the ground at both ends
 for(const d of [G.BRIDGE.from+.05,G.BRIDGE.to-.05])assert.ok(Math.abs(G.bridgeY({x:Math.cos(G.BRIDGE.a)*d,z:Math.sin(G.BRIDGE.a)*d}))<.15)
})
test('glimmers: each is found once, every fifth brings stardust, two devices keep both, and all of them can be reached',()=>{
 const G=load('src/components/world3d/land.ts');assert.equal(G.GLIMS.length,L.GLIMMERS);let l=L.emptyLife();const dust=()=>l.basket.stardust??0
 for(let i=0;i<L.GLIMMERS;i++){l=L.glimpse(l,i);assert.equal(L.glimmers(l).length,i+1);assert.equal(dust(),Math.floor((i+1)/5));assert.equal(L.glimpse(l,i),l,'only once')}
 assert.equal(L.glimpse(l,99),l);const a=L.glimpse(L.emptyLife(),2),b=L.glimpse(L.glimpse(L.emptyLife(),2),7);same(L.glimmers(L.readLife(I.mergeIsle(undefined,a,b))),[2,7])
 for(const [i,g] of G.GLIMS.entries()){assert.ok(G.dry(g),'glimmer '+i+' is on dry land');const end=G.route({x:0,z:1.5},g,p=>G.dry(p)).at(-1);assert.ok(Math.hypot(end.x-g.x,end.z-g.z)<.01);if(g.up>2)assert.ok(G.PADS.some(p=>Math.hypot(p.x-g.x,p.z-g.z)<.5),'a high one has a toadstool under it')}
 const r=L.score(L.emptyLife(),'run',L.RUN_PRIZE,L.RUN_PRIZE,'d1');assert.equal(r.found.run,L.RUN_PRIZE);assert.equal(r.basket.stardust,1);assert.equal(L.score(r,'run',3,L.RUN_PRIZE,'d1'),r,'a slower one changes nothing')
})
test('travellers: a different one most days, each asks for something possible, and is thanked once',()=>{
 const G=load('src/components/world3d/land.ts'),seen=new Set(),camps=new Set();let none=0
 for(let i=0;i<60;i++){const day=new Date(Date.UTC(2026,6,1+i)).toISOString().slice(0,10),t=L.travellerFor(day);same(t,JSON.parse(JSON.stringify(L.travellerFor(day))));if(!t){none++;assert.equal(L.helpTraveller(L.emptyLife(),day).found['guest:pip'],undefined);continue}
  seen.add(t.who.id);camps.add(t.camp);assert.ok(G.CAMPS[t.camp]&&G.dry(G.CAMPS[t.camp]));assert.ok(!L.isFlower(t.want));let l=L.emptyLife()
  if(t.who.does==='trade'){assert.equal(L.helpTraveller(l,day),l,'nothing to swap yet');l={...l,basket:{...l.basket,[t.want.id]:3}}}
  const h=L.helpTraveller(l,day);assert.equal(h.basket[t.who.gives.item],t.who.gives.n);assert.equal(h.found['guest:'+t.who.id],1);if(t.who.does==='trade')assert.equal(h.basket[t.want.id],1);assert.equal(L.helpTraveller(h,day),h,'once a day');same(L.readLife(JSON.parse(JSON.stringify(h))).found,JSON.parse(JSON.stringify(h.found)),'remembered')}
 assert.equal(seen.size,L.TRAVELLERS.length);assert.equal(camps.size,3);assert.ok(none>5&&none<25)
})
test('swimming: there is water off every shore and none on land, and somebody to meet down there at any time of year',()=>{
 const G=load('src/components/world3d/land.ts');for(let i=0;i<72;i++){const a=i/72*Math.PI*2,at=d=>({x:Math.cos(a)*(G.islandR(a)+d),z:Math.sin(a)*(G.islandR(a)+d)});assert.ok(!G.afloat(at(-2)));if(!G.onJetty(at(3))&&!G.onBridge(at(3))&&!G.dry(at(3)))assert.ok(G.afloat(at(3)))}
 assert.ok(!G.afloat(G.ISLET));assert.ok(!G.afloat({x:-60,z:0}),'not out of sight');for(let i=0;i<900;i++){const p={x:-30+(i%30)*2.1,z:-28+Math.floor(i/30)*2};assert.ok(!(G.afloat(p)&&G.dry(p)),'never both')}
 for(const night of [true,false])for(const winter of [true,false])assert.ok(L.canMeet('deep',night,winter).length>=5)
})
test('the stamp book: everything counts, each stamp is collected once, every few raise the level, and all of it is within reach',()=>{
 let l=L.emptyLife();assert.equal(L.islandLevel(l),1);assert.equal(L.stampsReady(l),0,'nothing given for nothing');assert.equal(L.collect(l,'fish'),l,'not earned yet')
 for(const f of L.FISH.filter(q=>q.where!=='deep').slice(0,3))l=L.meet(l,f.id,9);assert.equal(L.stampsReady(l),1);const one=L.collect(l,'fish');assert.equal(L.stampCount(one),1);assert.equal(one.basket.stardust,1);assert.equal(L.collect(one,'fish'),one,'once');assert.equal(L.stampCount(L.readLife(JSON.parse(JSON.stringify(one)))),1,'remembered')
 // The same stamp collected on two devices is one stamp
 assert.equal(L.stampCount(L.readLife(I.mergeIsle(l,one,L.collect(l,'fish')))),1)
 // An island where everything's been done
 let all=L.emptyLife();for(const f of L.FISH)all=L.meet(all,f.id,9);for(const [p,list] of [['bug:',L.BUGS],['relic:',L.RELICS],['dish:',L.DISHES],['wild:',L.WILD]])for(const q of list)all=L.note(all,p+q.id)
 for(let i=0;i<L.GLIMMERS;i++)all=L.glimpse(all,i);for(const c of L.CROPS)all=L.note(all,'bloom:'+c.id);all={...all,found:{...all.found,'guest:pip':20,'pal:cat':50,'pal:fox':50,'pal:duck':50,'pal:owl':50,run:30,sneak:12,rope:50},built:Array.from({length:30},(_,i)=>({id:'b'+i,item:'fence',x:0,z:0,turn:0}))}
 for(let k=0;k<3;k++)for(const s of L.STAMPS)all=L.collect(all,s.id);assert.equal(L.stampCount(all),L.STAMPS.length*3,'every stamp can be earned');assert.equal(L.islandLevel(all),L.LEVELS.length);assert.ok(L.STAMPS.every(s=>s.at[0]<s.at[1]&&s.at[1]<s.at[2]))
 const ride=L.BUILDS.find(b=>b.id==='carousel');assert.equal(L.canBuild({...L.emptyLife(),basket:{wood:99,stone:99,stardust:99}},ride),false,'only at its level');assert.equal(L.canBuild({...all,basket:{wood:99,stone:99,stardust:99}},ride),true)
})
test('friends grow closer a little each day, and a new heart brings stardust',()=>{
 let l=L.befriend(L.emptyLife(),'cat','hi','d1');assert.equal(l.found['pal:cat'],1);assert.equal(L.befriend(l,'cat','hi','d1'),l,'once a day');assert.equal(L.heartsOf(l,'cat'),1);l=L.befriend(l,'cat','gift','d1');assert.equal(L.heartsOf(l,'cat'),1);l=L.befriend(l,'cat','play','d1')
 assert.equal(L.heartsOf(l,'cat'),2);assert.equal(l.basket.stardust,1);for(let d=2;d<20;d++)l=L.befriend(L.befriend(l,'cat','hi','d'+d),'cat','play','d'+d);assert.equal(L.heartsOf(l,'cat'),5);assert.equal(L.heartsOf(l,'fox'),1);assert.equal(L.readLife(JSON.parse(JSON.stringify(l))).found['pal:cat'],l.found['pal:cat'])
})
test('the study tree: a star for each thing finished today, five at most, each picked once',()=>{
 let l=L.emptyLife();assert.equal(L.pickStar(l,0,'d1'),l,'nothing finished, nothing grown');l=L.pickStar(L.pickStar(l,2,'d1'),2,'d1');assert.equal(l.basket.stardust,2);assert.equal(L.pickStar(l,2,'d1'),l,'both picked');for(let i=0;i<9;i++)l=L.pickStar(l,30,'d1');assert.equal(l.basket.stardust,L.STUDY_STARS);assert.equal(L.starsPicked(l,'d1'),5)
 assert.equal(L.starsPicked(l,'d2'),0);assert.equal(L.pickStar(l,1,'d2').basket.stardust,6);const G=load('src/components/world3d/land.ts');assert.equal(G.heightAt(G.STUDY),G.PLATEAU_TOP)
 // A very busy day still fits in what's remembered
 let b=l;for(let i=0;i<78;i++)b=L.doneToday(b,'thing-'+i,'d1');assert.equal(L.starsPicked(L.readLife(JSON.parse(JSON.stringify(b))),'d1'),5)
})
console.log(n+'/'+n+' island life groups passed.')
