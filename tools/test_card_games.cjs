// KONO Seven and KONO Last Card: the rules (store/sevenShells, store/lastCard), no browser.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),ts=require('typescript')
const cache=new Map(),load=file=>{if(cache.has(file))return cache.get(file);const module={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.resolve(__dirname,'..',file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module,exports:module.exports,require:n=>load(path.join(path.dirname(file),n)+'.ts')});cache.set(file,module.exports);return module.exports}
const S=load('src/store/sevenShells.ts'),L=load('src/store/lastCard.ts')
const seeded=n=>()=>{n=(n+0x6D2B79F5)|0;let t=Math.imul(n^(n>>>15),1|n);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}
let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS '+name)}
const num=(n,id=900+n)=>({id,k:'num',n})
/** A game about to turn these over, in this order. */
const pile=(...next)=>({...S.newSeven(5,200,seeded(1)),pile:next.reverse()})
const plain=x=>JSON.parse(JSON.stringify(x))

test('Seven: a number n is in the pile n times, 94 shells in all',()=>{
 const all=S.shells();assert.equal(all.length,94)
 for(let n=0;n<=12;n++)assert.equal(all.filter(c=>c.k==='num'&&c.n===n).length,Math.max(1,n))
 assert.equal(new Set(all.map(c=>c.id)).size,94)
})
test('Seven: a repeat is a bust worth nothing; a Life ring saves you once; Double doubles the numbers, not the + shells',()=>{
 let g=pile(num(5));g.seats[0].nums=[num(5,1)];g=S.turnOver(g,seeded(1));assert.equal(g.seats[0].state,'bust');assert.equal(S.worth(g.seats[0]),0);assert.equal(g.turn,1)
 g=pile(num(5));g.seats[0].nums=[num(5,1)];g.seats[0].ring={id:2,k:'ring'};g=S.turnOver(g,seeded(1));assert.equal(g.seats[0].state,'in');assert.equal(g.seats[0].ring,null);assert.equal(g.last.what,'saved')
 g=pile();g.seats[0].nums=[num(5,1),num(6,2)];g.seats[0].extras=[{id:3,k:'double'},{id:4,k:'plus',n:10}];assert.equal(S.worth(g.seats[0]),32)
})
test('Seven: seven different numbers end the round at once with the bonus, for everyone still in too',()=>{
 let g=pile(num(7));g.seats[0].nums=[1,2,3,4,5,6].map(n=>num(n,n));g.seats[1].nums=[num(9,20)]
 g=S.turnOver(g,seeded(1));assert.equal(g.done,'round');assert.equal(g.seats[0].total,28+15);assert.equal(g.seats[1].total,9)
 g=S.nextRound(g);assert.equal(g.round,2);assert.equal(g.turn,1);assert.equal(g.seats[0].nums.length,0);assert.equal(g.seats[0].total,43)
})
test('Seven: you can’t stop before turning one over; Low tide sends someone in; Three waves turns three, and what it turns up waits',()=>{
 let g=pile(num(3));assert.equal(S.stop(g),g)
 g=pile({id:1,k:'tide'});g.seats[2].nums=[num(8,2)];g=S.turnOver(g,seeded(1));assert.deepEqual(plain(S.todo(g)),{who:0,kind:'pick'});assert.deepEqual(plain(S.targets(g)),[0,1,2,3,4])
 g=S.give(g,2);assert.equal(g.seats[2].state,'tide');assert.equal(S.worth(g.seats[2]),8);assert.equal(g.turn,1)
 g=pile({id:1,k:'waves'},num(4),{id:2,k:'tide'},num(6),num(9));g=S.turnOver(g,seeded(1));g=S.give(g,3)
 for(let i=0;i<3;i++){assert.deepEqual(plain(S.todo(g)),{who:3,kind:'waves'});g=S.turnOver(g,seeded(1))}
 assert.deepEqual(plain(S.todo(g)),{who:3,kind:'pick'},'the Low tide it turned up is chosen after the waves')
 assert.equal(g.seats[3].nums.length,2);g=S.give(g,3);assert.equal(g.seats[3].state,'tide');assert.equal(g.turn,1,'then play carries on')
})
test('Seven: thousands of rounds with robots always finish, keep every shell, and an ordinary player beats four easy robots more often than their share',()=>{
 let wins=0;const games=400
 for(let k=0;k<games;k++){
  const rng=seeded(k+1);let g=S.newSeven(5,k%2?100:200,rng),steps=0
  while(g.done!=='game'){
   assert.ok(++steps<4000,'it ends')
   if(g.done==='round'){g=S.nextRound(g);continue}
   const {who,kind}=S.todo(g)
   // You: stop once the next shell is more likely than about one in four to repeat.
   g=who!==0?S.robotMove(g,rng):kind==='pick'?S.give(g,(g.pick.shell.k==='ring'?S.targets(g):S.targets(g).filter(i=>i!==0)).at(-1)??0):kind==='choose'&&S.canStop(g,0)&&S.risk(g,0)>.26?S.stop(g):S.turnOver(g,rng)
   assert.equal(g.pile.length+g.used.length+(g.pick?1:0)+g.later.length+g.seats.reduce((n,s)=>n+s.nums.length+s.extras.length+(s.ring?1:0)+(s.twin?1:0),0),94,'no shell lost')
  }
  if(S.places(g)[0]===0)wins++
 }
 console.log('  you win '+Math.round(wins/games*100)+'% (a fair share is 20%)');assert.ok(wins/games>.3)
})

const card=(face,hue='coral',id=500,more={})=>({id,hue,face,...more})
const table=(mode,mine,on=card(5,'coral',400),more={})=>{const g=L.newLast(mode,seeded(3));return {...g,ask:null,hands:[mine,...g.hands.slice(1).map(h=>h.map(c=>({...c,hue:'leaf',face:3})))],stack:[on],hue:on.hue??'coral',turn:0,...more}}
const REST=[card(1,'sun',90),card(2,'sun',91),card(3,'sun',92)]
const go=(mode,c,pick={},more={},r=1)=>L.play(table(mode,[c,...REST],undefined,more),c.id,{hue:'wave',...pick},seeded(r))
const size=h=>h.length
test('Last Card: 108 cards; seven each; the pile starts on a number; color or sign has to match, Rainbow always fits',()=>{
 assert.equal(L.cards().length,108)
 for(let k=0;k<50;k++){const g=L.newLast('classic',seeded(k));assert.ok(g.hands.every(h=>h.length===7));assert.equal(typeof L.top(g).face,'number');assert.equal(g.pile.length,108-36)}
 const g=table('classic',[card(5,'sun',1),card(9,'coral',2),card(8,'leaf',3),{id:4,hue:null,face:'rainbow'}]);assert.deepEqual(plain(L.playable(g).map(c=>c.id)),[1,2,4])
 assert.equal(L.play(g,3,{hue:'sun'},seeded(1)),g,'a card that doesn’t fit stays in your hand')
})
test('Last Card: Nap skips, U-turn turns round, +2 and Rainbow +4 give cards and skip, Rainbow picks the color',()=>{
 assert.equal(go('classic',card('nap')).turn,2);const u=go('classic',card('turn'));assert.equal(u.dir,-1);assert.equal(u.turn,4)
 const two=go('classic',card('two'));assert.equal(size(two.hands[1]),9);assert.equal(two.turn,2);assert.match(two.told,/^You played Coral \+2\. Beep picks up 2 cards\.$/)
 const four=go('classic',card('four',null));assert.equal(size(four.hands[1]),11);assert.equal(four.hue,'wave');assert.equal(four.turn,2)
})
test('Last Card: forget to call your last card and you pick up two when your turn comes; call it and you don’t; going out wins what the others hold',()=>{
 let g=table('classic',[card(1,'coral',1),card(2,'sun',2)]);g=L.play(g,1,{},seeded(1));assert.equal(g.hands[0].length,1);assert.ok(L.canCall(g,0))
 const round=g=>{let n=0;while(g.turn!==0&&n++<20){g=L.draw({...g,pile:[card(9,'sun',3000+n*2),card(8,'wave',3001+n*2),card(9,'wave',2000+n)]},seeded(1));if(g.drawn)g=L.keep(g,seeded(1))}return g}
 assert.equal(round(g).hands[0].length,3);assert.equal(round(g).last.what,'forgot');assert.equal(round(L.call(g,0)).hands[0].length,1)
 let w=table('classic',[card(7,'coral',1)]);w.hands=[w.hands[0],...[1,2,3,4].map(i=>[card(i,'sun',60+i),{id:70+i,hue:null,face:'four'}])];w=L.play(w,1,{},seeded(1));assert.equal(w.winner,0);assert.equal(L.points(w,0),1+2+3+4+200)
})
test('Party: tied players pick up together; everyone points; the heap is matched or taken; a twin card jumps in',()=>{
 const tied=go('party',card('link',null),{to:1,to2:3});assert.deepEqual(plain(tied.link),[1,3]);assert.equal(tied.hue,'wave')
 const two=go('party',card('two'),{},{link:[1,3]});assert.equal(size(two.hands[1]),9);assert.equal(size(two.hands[3]),9);assert.equal(size(two.hands[2]),7)
 const point=go('party',card('point',null),{to:2},{link:[1,3]});assert.equal(point.link,null);assert.equal(point.hands.reduce((n,h)=>n+h.length,0),3+28+5,'five fingers, five cards')
 let bot=table('party',REST);bot={...bot,turn:1,hands:[REST,[card('point',null,700),card(1,'sun',701)],...bot.hands.slice(2)],called:[false,true,false,false,false]};bot=L.play(bot,700,{hue:'sun',to:2},seeded(1));assert.equal(bot.ask.kind,'point');assert.equal(L.playable(bot).length,0)
 bot=L.answer(bot,{to:1},seeded(1));assert.equal(bot.ask,null);assert.equal(bot.turn,2)
 let heap=go('party',card('heap',null));assert.ok(heap.heap.length>=1);const n=heap.heap.length,had=size(heap.hands[1]);heap=L.draw(heap,seeded(1));assert.equal(heap.heap,null);assert.equal(size(heap.hands[1]),had+n)
 const twin=table('party',[card(5,'coral',1),...REST],undefined,{turn:3});assert.equal(L.jumpers(twin,0).length,1);assert.equal(L.play(twin,1,{},seeded(1),0).turn,1,'play carries on from you')
 assert.equal(L.jumpers({...twin,mode:'classic'},0).length,0)
})
test('Teams: four players; you both have to finish; a passing card trades; Partner’s Go jumps across; Team +2 hits both of them',()=>{
 const start=L.newLast('team',seeded(4));assert.equal(start.hands.length,4);assert.equal(start.ask.kind,'give');const mine=start.hands[0][0],after=L.answer(start,{give:mine.id},seeded(4));assert.ok(after.hands[2].some(c=>c.id===mine.id));assert.ok(after.hands.every(h=>h.length===7));assert.equal(after.turn,0)
 const t=(c,more)=>go('team',c,{},more)
 assert.equal(t(card('mate',null),{}).turn,3,'your partner has nothing in wave: you pick up two, and it goes on after them');assert.equal(size(t(card('mate',null),{}).hands[0]),5)
 const fine=L.play({...table('team',[card('mate',null),...REST])},500,{hue:'leaf'},seeded(1));assert.equal(fine.turn,2)
 const pair=t(card('pair2',null),{});assert.deepEqual(plain(pair.hands.map(size)),[3,9,7,9]);assert.equal(pair.turn,2)
 let one=table('team',[card(5,'coral',1)]);one=L.play(one,1,{},seeded(1));assert.equal(one.winner,null);assert.equal(one.gone[0],true);one={...one,turn:2,hands:[[],one.hands[1],[card(5,'leaf',7)],one.hands[3]],called:[false,false,true,false]};assert.equal(L.play(one,7,{},seeded(1)).winner,2)
 const swap=t(card(5,'coral',500,{pass:true}),{});assert.equal(swap.ask.kind,'give');const done=L.answer(swap,{give:90},seeded(1));assert.ok(done.hands[2].some(c=>c.id===90));assert.equal(size(done.hands[0]),3);assert.equal(done.turn,1)
})
test('Bubble Pop: numbers add up, a burst makes you pick up the sum, a lucky bubble leaves one card, and the bubbles go back',()=>{
 const g=table('pop',[card(9,'wave',1),...REST],undefined,{bubbles:['burst2',3,1]})
 let s=L.draw(g,seeded(1));assert.deepEqual(plain(s.shown),[1]);assert.equal(size(s.hands[0]),4);assert.equal(s.turn,1)
 s=L.draw({...s,turn:0},seeded(1));s=L.draw({...s,turn:0},seeded(1));assert.equal(size(s.hands[0]),4+1+3+2);assert.equal(s.bubbles.length,3);assert.equal(s.shown.length,0)
 const lucky=L.draw({...g,bubbles:['lucky']},seeded(1));assert.equal(size(lucky.hands[0]),1);assert.equal(lucky.called[0],true)
 const two=go('pop',card('two'),{},{bubbles:[4,'burst1',2]});assert.equal(size(two.hands[1]),7+3);assert.equal(two.turn,2)
})
test('Storm: pick-ups pile onto each other, 7 swaps, 0 passes them on, Nap for all plays again, 25 cards is out, and drawing goes on until something fits',()=>{
 let g=go('storm',card('two'));assert.deepEqual(plain(g.owed),{n:2,min:2});assert.equal(g.turn,1);assert.equal(size(g.hands[1]),7)
 g={...g,hands:[g.hands[0],[card('four','sun',800),...g.hands[1]],...g.hands.slice(2)]};assert.deepEqual(plain(L.playable(g).map(c=>c.id)),[800]);g=L.play(g,800,{},seeded(1));assert.deepEqual(plain(g.owed),{n:6,min:4});g=L.draw(g,seeded(1));assert.equal(size(g.hands[2]),13);assert.equal(g.owed,null);assert.equal(g.turn,3)
 const seven=go('storm',card(7),{to:3});assert.equal(size(seven.hands[0]),7);assert.equal(size(seven.hands[3]),3)
 const zero=go('storm',card(0));assert.equal(size(zero.hands[1]),3);assert.equal(size(zero.hands[0]),7)
 assert.equal(go('storm',card('napall')).turn,0)
 const lots=table('storm',Array.from({length:22},(_,i)=>card(3,'sun',600+i)),undefined,{owed:{n:4,min:4}}),out=L.draw(lots,seeded(1));assert.equal(out.gone[0],true);assert.notEqual(out.winner,null);assert.notEqual(out.winner,0)
 const dig=L.draw(table('storm',REST,undefined,{pile:[card(8,'coral',1),card(8,'leaf',2),card(9,'wave',3)]}),seeded(1));assert.equal(dig.drawn.id,1);assert.equal(size(dig.hands[0]),6);assert.equal(L.keep(dig,seeded(1)),dig,'it has to go down')
 const wheel=table('storm',REST,undefined,{turn:4});wheel.hands[4]=[card('roulette',null,900),...wheel.hands[4]];const asked=L.play(wheel,900,{},seeded(1));assert.equal(asked.ask.kind,'roulette');const spun=L.answer(asked,{hue:'sun'},seeded(1));assert.equal(spun.hue,'sun');assert.equal(spun.hands[0].at(-1).hue,'sun');assert.equal(spun.turn,1)
})
test('All Rainbows: everything fits; Double Nap, Pick on +2 and Swap Hands',()=>{
 const g=L.newLast('wild',seeded(2));assert.equal(g.pile.length+36,112);assert.equal(L.playable(g).length,7)
 assert.equal(go('wild',card('nap2',null)).turn,3);const t=go('wild',card('target',null),{to:3});assert.equal(size(t.hands[3]),9);assert.equal(t.turn,1);assert.equal(size(go('wild',card('swap',null),{to:2}).hands[0]),7)
})
test('Flip Side: 112 cards with a night side; Flip turns every card over and back; +1, +5 and Color Hunt',()=>{
 const g=L.newLast('flip',seeded(6));assert.equal(g.pile.length+36,112);const all=x=>[...x.hands.flat(),...x.pile,...x.stack]
 const c={...g.stack[0],id:9999,hue:'coral',face:'flip',other:{hue:'sun',face:4},dark:false},f=L.play({...g,hue:'coral',hands:[[c,...g.hands[0]],...g.hands.slice(1)]},9999,{},seeded(1));assert.equal(f.dark,true);assert.ok(all(f).every(x=>x.dark));assert.equal(f.hue,'sun');assert.match(f.told,/night side! Now it’s Ember/)
 assert.equal(size(go('flip',card('one')).hands[1]),8);assert.equal(size(go('flip',card('five')).hands[1]),12)
 const hunt=go('flip',card('until',null),{hue:'wave'},{pile:[card(1,'sun',1),card(2,'wave',2),card(3,'leaf',3),card(4,'sun',4)]});assert.equal(size(hunt.hands[1]),10);assert.equal(hunt.turn,2)
})
test('Card Cannon: it often does nothing and sometimes a lot; Fire goes on until it does; Clear-out takes the whole color; Swap Hands',()=>{
 const shots=Array.from({length:4000},(_,i)=>L.blast(seeded(i)));assert.ok(shots.filter(x=>!x).length>1900);assert.ok(Math.max(...shots)>=6);const mean=shots.reduce((a,b)=>a+b)/4000;assert.ok(mean>.8&&mean<1.7,'about one card a press: '+mean)
 for(let k=0;k<30;k++)assert.ok(size(go('cannon',card('fire',null),{},{},k).hands[1])>7)
 const d=L.play(table('cannon',[card('dump','coral',1),card(3,'coral',2),card(4,'coral',3),...REST]),1,{},seeded(1));assert.equal(size(d.hands[0]),3);assert.equal(L.top(d).face,'dump')
})
test('Lantern Grab: a sign takes its lantern from anyone, each keeps off its own kind of card, and all four leave you one card',()=>{
 const deck=L.cards('grab');for(let k=0;k<4;k++)assert.equal(deck.filter(c=>c.lamp===k).length,8)
 let g=go('grab',card(4,'coral',500,{lamp:2}));assert.deepEqual(plain(g.lamps),[-1,-1,0,-1]);assert.equal(go('grab',card(4,'coral',500,{lamp:2}),{},{lamps:[1,1,3,1]}).lamps[2],0,'taken from whoever has it')
 const faces=['one','two','four','nap'];faces.forEach((f,k)=>{const c=card(f,f==='four'?null:'coral'),held=[-1,-1,-1,-1];held[k]=1;const a=go('grab',c,{},{lamps:held});assert.equal(size(a.hands[1]),7,f+' is kept off');assert.equal(a.turn,1);assert.match(a.told,/Lantern keeps it off/);assert.notEqual(go('grab',c).turn,1)})
 g=go('grab',card(4,'coral',500,{lamp:2}),{},{lamps:[0,0,-1,0]});assert.equal(size(g.hands[0]),1);assert.deepEqual(plain(g.lamps),[-1,-1,-1,-1]);assert.ok(L.canCall(g,0));assert.deepEqual(plain(go('grab',card('grab2')).lamps).filter(x=>x===0).length,2)
})
test('Lantern Grab: you choose which lanterns to take, when there’s a choice',()=>{
 const g=table('grab',[card('grab2'),...REST]),c=g.hands[0][0];assert.equal(L.needs(g,c).lamps,2);assert.deepEqual(plain(L.play(g,c.id,{lamps:[3,1]},seeded(1)).lamps),[-1,0,-1,0]);assert.equal(L.needs({...g,lamps:[0,0,1,2]},c).lamps,0)
 const r=table('grab',[card('grab1',null),...REST],undefined,{lamps:[-1,2,-1,-1]}),one=r.hands[0][0];assert.equal(L.needs(r,one).lamps,1);assert.deepEqual(plain(L.play(r,one.id,{hue:'sun',lamps:[1]},seeded(1)).lamps),[-1,0,-1,-1],'even from someone else')
})
test('Surprise boxes: closed until opened, one power a turn, and each does what it says; three cards played bring another',()=>{
 const give=(kind,more={})=>{const g=L.newLast('classic',seeded(3),true);return {...table('classic',[card(4,'coral',500),...REST]),powers:{...g.powers,boxes:[[{id:1,kind,open:false}],[],[],[],[]]},...more}},use=(kind,more)=>{const g=give(kind,more);assert.equal(L.spendPower(g,0,1,seeded(1)),g,'a closed box can’t be used');return L.spendPower(L.openBox(g,0,1),0,1,seeded(1))}
 const fresh=L.newLast('classic',seeded(3),true);assert.ok(fresh.powers.boxes.every(b=>b.length===1&&!b[0].open));assert.equal(L.newLast('classic',seeded(3)).powers,undefined)
 let g=use('tidy');assert.equal(size(g.hands[0]),2);assert.equal(g.turn,0,'it’s still your turn');assert.equal(g.powers.boxes[0].length,0);assert.ok(!L.canUse(g,0,'snow'),'one a turn')
 g=use('gift');assert.equal(size(g.hands[0]),3);assert.equal(g.hands.slice(1).flat().length,29);assert.equal(use('paint').hue,'sun')
 g=L.play(use('snow'),500,{},seeded(1));assert.equal(g.turn,2);assert.match(g.told,/snowed in/);g=L.play(use('again'),500,{},seeded(1));assert.equal(g.turn,0);assert.match(g.told,/Encore/)
 g={...use('umbrella'),turn:4};g.hands=[g.hands[0],...g.hands.slice(1,4),[card('two','coral',700),...g.hands[4]]];const dry=L.play(g,700,{},seeded(1),4);assert.equal(size(dry.hands[0]),4);assert.ok(!dry.powers.umbrella[0]);assert.match(dry.told,/umbrella keeps/)
 let c=give('snow');c.powers.boxes[0]=[];for(let k=0;k<3;k++)c=L.play({...c,turn:0,hands:[[card(5,'coral',600+k),...REST],...c.hands.slice(1)],hue:'coral'},600+k,{},seeded(k));assert.equal(c.powers.boxes[0].length,1)
})
for(const [mode,boxes] of ['classic','party','team','pop','storm','wild','flip','cannon','grab'].flatMap(m=>[[m,false],[m,true]]))test('Every game of '+mode+(boxes?' with surprise boxes':'')+' finishes, keeps every card, never leaves anyone stuck, and you win at least your share against easy robots',()=>{
 let wins=0,turns=0;const games=boxes?150:250
 for(let k=0;k<games;k++){
  const rng=seeded(k+77);let g=L.newLast(mode,rng,boxes),steps=0;const total=x=>x.pile.length+x.stack.length+(x.heap?.length??0)+x.hands.reduce((n,h)=>n+h.length,0),had=total(g)
  while(g.winner===null){
   assert.ok(++steps<4000,'it ends');const before=g
   const many=h=>g.hands[0].filter(c=>c.hue===h).length,best=[...L.HUES].sort((a,b)=>many(b)-many(a))[0],foe=L.others(g,0).filter(i=>i!==L.partner(g,0)).sort((a,b)=>size(g.hands[a])-size(g.hands[b]))[0]
   if(g.ask)g=L.answer(g,g.ask.kind==='give'?{give:g.hands[0][0].id}:g.ask.kind==='point'?{to:foe}:{hue:best},rng)
   else if(g.turn!==0){assert.ok(!g.gone[g.turn],'nobody who’s out gets a turn');g=L.robotPlay(g,rng)}
   else{
    if(L.canCall(g,0))g=L.call(g,0)
    const box=g.powers?.boxes[0].find(b=>L.canUse(g,0,b.kind));if(box)g=L.spendPower(L.openBox(g,0,box.id),0,box.id,rng)
    const can=L.playable(g),worth=c=>c.face==='swap'||(mode==='storm'&&(c.face===7||c.face===0))?(size(g.hands[foe])<size(g.hands[0])?20:-9):c.hue?many(c.hue)+(typeof c.face==='number'?0:1.5):-1
    const pick=[...can].sort((a,b)=>worth(b)-worth(a))[0];g=pick?L.play(g,pick.id,{hue:best,to:foe,to2:L.others(g,foe).find(i=>i!==0)},rng):L.draw(g,rng)
   }
   assert.notEqual(g,before,'every step does something');assert.equal(total(g),had,'no card lost');assert.ok(g.told.length>0)
   assert.equal(new Set([...g.pile,...g.stack,...(g.heap??[]),...g.hands.flat()].map(c=>c.id)).size,had)
  }
  turns+=steps;if(g.winner===0||g.winner===L.partner(g,0))wins++
 }
 const share=mode==='team'?.5:.2;console.log('  '+mode+': you win '+Math.round(wins/games*100)+'% (a fair share is '+share*100+'%), about '+Math.round(turns/games)+' turns a game');assert.ok(wins/games>=share)
})
test('Mini Golf: matching columns clear, the hole ends when someone has nothing face down, lowest wins; every game finishes with every card',()=>{
 const G=load('src/store/cardGolf.ts');assert.equal(G.golfCards().length,100)
 const p=(face,hue,up=true,id=0)=>({card:{id,hue,face},up});let g=G.newGolf(5,3,seeded(1));g={...g,grids:[[p(9,'sun',true,1),p(3,'leaf',false,2),p(4,'wave',false,3),p(2,'leaf',false,4),p(5,'sun',false,5),p(6,'coral',false,6)],...g.grids.slice(1)],stack:[{id:7,hue:'sun',face:1}]}
 let h=G.swapIn(G.lift(g,true,seeded(1)),3);assert.equal(h.grids[0][0],null);assert.equal(h.grids[0][3],null);assert.equal(h.turn,1);assert.equal(G.top,undefined)
 const held=G.lift(g,false,seeded(1));assert.equal(G.lift(held,true,seeded(1)),held);assert.equal(G.turnUp(held,0),held,'only a face-down one');assert.equal(G.turnUp(held,1).grids[0][1].up,true)
 let wins=0;for(let k=0;k<200;k++){const rng=seeded(k+5);let s=G.newGolf(5,3,rng),steps=0
  while(s.done!=='game'){assert.ok(++steps<3000);if(s.done){s=G.nextHole(s,rng);continue}
   if(s.turn===0){const grid=s.grids[0],open=s.stack.at(-1),spots=grid.flatMap((x,i)=>x?[i]:[]),fit=c=>spots.find(i=>{const o=grid[(i+3)%6];return o?.up&&G.goes(o.card,c)})
    if(!s.held)s=G.lift(s,fit(open)!==undefined||G.golfWorth(open)<=2,rng);else{const c=s.held.card,m=fit(c),down=spots.filter(i=>!grid[i].up);s=m!==undefined?G.swapIn(s,m):G.golfWorth(c)<=4||s.held.open?G.swapIn(s,down[0]):G.turnUp(s,down[0])}}
   else s=G.robotGolf(s,rng)
   assert.equal(s.pile.length+s.stack.length+(s.held?1:0)+s.grids.flat().filter(Boolean).length,100)}
  if(G.golfPlaces(s)[0]===0)wins++}
 console.log('  golf: you win '+Math.round(wins/2)+'% (a fair share is 20%)');assert.ok(wins/200>.2)
})
console.log(passed+'/'+passed+' card game checks passed.')
