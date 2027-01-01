// KONO Mahjong: the rules (store/mahjong), no browser.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),ts=require('typescript')
const cache=new Map(),load=file=>{if(cache.has(file))return cache.get(file);const module={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.resolve(__dirname,'..',file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module,exports:module.exports,require:n=>load(path.join(path.dirname(file),n)+'.ts')});cache.set(file,module.exports);return module.exports}
const M=load('src/store/mahjong.ts'),plain=x=>JSON.parse(JSON.stringify(x))
const seeded=n=>()=>{n=(n+0x6D2B79F5)|0;let t=Math.imul(n^(n>>>15),1|n);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}
let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS '+name)}
/** '123d 555b EE rr' to tiles: d dots, b bamboo, c characters; ESWN winds; r g w dragons. */
const T=text=>{const used=new Array(34).fill(0),out=[];for(const g of text.split(' ')){const s='dbc'.indexOf(g.at(-1));if(s>=0&&/^\d/.test(g))for(const d of g.slice(0,-1)){const k=s*9+Number(d)-1;out.push(k*4+used[k]++)}else for(const h of g){const k=27+'ESWNrgw'.indexOf(h);out.push(k*4+used[k]++)}}return out}
const table=(mine,more={})=>{const g=M.newMahjong(1,seeded(2)),used=new Set(mine),free=Array.from({length:136},(_,i)=>i).filter(t=>!used.has(t)).map((t,i)=>[i*37%101,t]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);return {...g,flowers:[[],[],[],[]],hands:[mine,...[1,2,3].map(()=>free.splice(0,13))],wall:free,...more}}

test('A win is four sets and a pair, however mixed, or seven pairs; called sets count',()=>{
 for(const h of ['123d 456d 789b 111c EE','111d 222d 333d EEE rr','123d 123d 123d 99c www','11d 22d 33b 44b 55c EE rr'])assert.ok(M.wins(T(h),0),h)
 for(const h of ['123d 456d 789b 112c EE','89d 1b 456d 789b 111c EE','ESW NNN rrr ggg ww'])assert.ok(!M.wins(T(h),0),h)
 assert.ok(M.wins(T('123d EE'),3));assert.ok(M.wins(T('EE'),4));assert.ok(!M.wins(T('ES'),4))
})
test('How far a hand is from ready, what it waits for, and which tile to let go',()=>{
 assert.equal(M.distance(T('123d 456d 789b 111c E'),0),0);assert.equal(M.distance(T('123d 456d 789b 111c EE'),0),-1);assert.equal(M.distance(T('123d 456d 78b 111c E S'),0),1)
 assert.deepEqual(plain(M.waits(T('123d 456d 78b 111c EE'),0)),[14,17]);assert.deepEqual(plain(M.waits(T('EE 55d'),3)),[4,27])
 assert.equal(M.kindName(M.kindOf(M.bestLets(T('123d 456d 78b 111c EE S'),0)[0])),'South Wind')
 for(let k=0;k<60;k++){const g=M.newMahjong(1,seeded(k));for(const h of g.hands){const d=M.distance(h,0);assert.ok(d>=0&&d<=6);const w=M.waits(h,0);assert.equal(d===0,w.length>0)}}
})
test('What earns more points is listed as it counts, and a friend one tile away is marked',()=>{
 const how=fs.readFileSync(path.resolve(__dirname,'../src/components/HowTo.tsx'),'utf8'),rules=fs.readFileSync(path.resolve(__dirname,'../src/store/mahjong.ts'),'utf8')
 const told=Object.fromEntries([...how.match(/const MORE[^\n]*/)[0].matchAll(/\['([^']+)',(\d+)/g)].map(m=>[m[1],Number(m[2])])),real=Object.fromEntries([...rules.matchAll(/name:'([^']+)',points:(\d+)/g)].map(m=>[m[1],Number(m[2])]))
 for(const [n,p] of Object.entries(real))if(!/^(Winning hand|All four )/.test(n))assert.equal(told[n],p,n)
 assert.equal(told['All four flowers or seasons'],real['All four seasons']);assert.equal(told['Each flower'],M.bonuses(T('EE'),[],false,{flowers:[136]}).find(b=>b.name==='A flower').points)
 const g=table(T('123d 456d 789b 111c E'));g.hands[2]=T('123d 456d 789b 222c S');const near=plain(M.nearly(g));assert.equal(near[0],false);assert.equal(near[2],true);assert.ok(!plain(M.nearly({...g,phase:'done'})).includes(true))
})
test('What a hand has so far: its finished sets, a pair, and the rest',()=>{
 const a=M.sortOut(T('123d 555b 78c EE w'));assert.equal(a.sets.length,2);assert.equal(a.pair.length,2);assert.equal(a.rest.length,3)
 for(let k=0;k<80;k++){const h=M.newMahjong(1,seeded(k)).hands[0],s=M.sortOut(h);assert.deepEqual(plain([...s.sets.flat(),...s.pair,...s.rest]).sort((x,y)=>x-y),plain(h),'every tile once')}
 assert.equal(M.sortOut(T('123d 456d 789b 111c EE')).sets.length,4)
})
test('Pong from anyone, Chow only from the player before you, Kong takes another tile, and none of them stop you winning',()=>{
 const mine=T('55d 34b EE 123c 789c w'),from=(by,tile)=>({...table(mine),phase:'claim',last:{tile,by},ponds:[0,1,2,3].map(i=>i===by?[tile]:[])})
 const five=T('555d')[2],b5=T('5b')[0]
 let g=from(2,five);g.hands=g.hands.map((h,i)=>i?h.map((_,j)=>108+j%28).slice(0,0).concat(T('19d 19b 19c ESWNrg')).slice(0,13):h);assert.equal(M.claims(g,0).pong,true);g=M.settle(g,{kind:'pong'},seeded(1));assert.equal(g.melds[0].length,1);assert.equal(g.turn,0);assert.equal(g.phase,'let');assert.equal(g.hands[0].length,11);assert.equal(g.ponds[2].length,0);assert.match(g.told,/^Pong! You take Dot’s 5 Dots\./)
 assert.equal(M.claims(from(2,b5),0).chows.length,0);const c=from(3,b5);assert.equal(M.claims(c,0).chows.length,1)
 // An open hand finishes on a discard.
 const open={...table(T('55d 34b')),phase:'claim',last:{tile:b5,by:1},ponds:[[],[b5],[],[]]};open.melds=[[0,1,2].map(i=>({kind:'pong',tiles:T('EEE SSS WWW').slice(i*3,i*3+3),from:1})),[],[],[]];assert.equal(M.claims(open,0).win,true);const won=M.settle(open,{kind:'win'},seeded(1));assert.equal(won.win.who,0);assert.equal(won.win.from,1);assert.ok(won.totals[0]>=10);assert.equal(won.over,true)
 const k={...table(T('555d 34b EE 123c 789c')),phase:'claim',last:{tile:T('5555d')[3],by:1},ponds:[[],[T('5555d')[3]],[],[]]};assert.equal(M.claims(k,0).kong,true);const kk=M.settle(k,{kind:'kong'},seeded(1));assert.equal(kk.melds[0][0].tiles.length,4);assert.equal(kk.hands[0].length,11);assert.equal(kk.phase,'let')
 const h={...table(T('5555d 34b EE 123c 789c')),phase:'let',drawn:16};assert.deepEqual(plain(M.own(h,0).kongs),[4]);const hh=M.kongOwn(h,4);assert.equal(hh.melds[0][0].hidden,true);assert.equal(hh.hands[0].length,11)
})
test('Points: a plain hand is 10, and special ones add to it',()=>{
 const p=(t,m=[],own=false)=>M.bonuses(T(t),m,own).map(b=>b.name)
 assert.deepEqual(plain(p('123d 456d 789b 111c EE')),['Winning hand','Nothing called']);assert.ok(p('111d 222d 333d 555d 99d').includes('All one suit'));assert.ok(p('111d 222b 333c EEE rr').includes('All Pongs'));assert.ok(p('123d 456d 789d rrr EE').includes('Red Dragon Pong'))
 assert.equal(M.bonuses(T('123d 456d 789b EE'),[{kind:'chow',tiles:T('123c'),from:3}],false).reduce((n,b)=>n+b.points,0),10)
})
test('Flowers and seasons go beside the hand for a few points, and another tile is taken',()=>{
 const g={...table(T('55d 34b EE 123c 789c w')),phase:'draw'};g.wall=[20,138];const a=M.drawTile(g);assert.equal(a.phase,'draw');assert.equal(a.turn,0);assert.deepEqual(plain(a.flowers[0]),[138]);assert.equal(a.hands[0].length,13);assert.match(a.told,/Sunflower/)
 const b=M.drawTile(a);assert.equal(b.phase,'let');assert.equal(b.drawn,20);assert.equal(M.kindName(M.kindOf(143)),'Winter')
 const p=x=>plain(M.bonuses(T('123d 456d 789b EE'),[{kind:'chow',tiles:T('123c'),from:3}],false,x)).slice(1);assert.deepEqual(p({flowers:[137]}),[{name:'A flower',points:2}]);assert.deepEqual(p({flowers:[140,141,142,143],last:true}).map(b=>b.points),[10,8,10])
})
test('Whole games finish with every tile accounted for, and an ordinary player wins more hands than their share',()=>{
 let mine=0,drawn=0,all=0,turns=0;const t0=Date.now()
 for(let k=0;k<120;k++){
  const rng=seeded(k+9);let g=M.newMahjong(1,rng),steps=0
  while(g.phase!=='done'){
   assert.ok(++steps<900);const before=g
   if(g.phase==='claim'){const c=M.claims(g,0),h=g.hands[0],m=g.melds[0].length,d=M.distance(h,m),k2=M.kindOf(g.last.tile),pair=h.filter(t=>M.kindOf(t)===k2).slice(0,2),chow=c.chows.find(x=>M.distance(h.filter(t=>!x.includes(t)),m+1)<d);g=M.settle(g,c.win?{kind:'win'}:c.pong&&M.distance(h.filter(t=>!pair.includes(t)),m+1)<d?{kind:'pong'}:chow?{kind:'chow',with:chow}:{kind:'pass'},rng)}
   else if(g.turn!==0)g=M.robotTurn(g,rng)
   else if(g.phase==='draw')g=M.drawTile(g)
   else g=M.own(g,0).win?M.winOwn(g):M.letGo(g,M.bestLets(g.hands[0],g.melds[0].length,[])[0])
   assert.notEqual(g,before);const tiles=[...g.wall,...g.hands.flat(),...g.ponds.flat(),...g.melds.flat().flatMap(m=>m.tiles),...g.flowers.flat()];assert.equal(tiles.length,144);assert.equal(new Set(tiles).size,144);assert.ok(!g.hands.flat().some(M.isFlower),'no flower is ever in a hand')
   if(g.phase!=='done')g.hands.forEach((h,i)=>assert.equal(h.length+g.melds[i].length*3,g.phase==='let'&&g.turn===i?14:13))
  }
  all++;turns+=steps;if(!g.win)drawn++;else{if(g.win.who===0)mine++;assert.ok(M.wins(g.hands[g.win.who],g.melds[g.win.who].length))}
 }
 console.log('  you win '+Math.round(mine/all*100)+'% of hands (a fair share is 25%), '+Math.round(drawn/all*100)+'% nobody wins, '+Math.round(turns/all)+' steps a hand, '+(Date.now()-t0)+' ms');assert.ok(mine/all>.3)
})
console.log(passed+'/'+passed+' mahjong checks passed.')
