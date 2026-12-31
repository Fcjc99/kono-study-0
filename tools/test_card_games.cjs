// KONO Seven and KONO Last Card: the rules (store/sevenShells, store/lastCard), no browser.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),ts=require('typescript')
const load=file=>{const module={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.resolve(__dirname,'..',file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module,exports:module.exports});return module.exports}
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

const card=(face,hue='coral',id=500)=>({id,hue,face})
const table=(mine,on=card(5,'coral',400))=>{const g=L.newLast(5,seeded(3));return {...g,hands:[mine,...g.hands.slice(1)],stack:[on],hue:on.hue,turn:0}}
test('Last Card: 108 cards; seven each; the pile starts on a number; color or sign has to match, Rainbow always fits',()=>{
 assert.equal(L.cards().length,108)
 for(let k=0;k<50;k++){const g=L.newLast(5,seeded(k));assert.ok(g.hands.every(h=>h.length===7));assert.equal(typeof L.top(g).face,'number');assert.equal(g.pile.length,108-36)}
 const g=table([card(5,'sun',1),card(9,'coral',2),card(8,'leaf',3),{id:4,hue:null,face:'rainbow'}]);assert.deepEqual(plain(L.playable(g).map(c=>c.id)),[1,2,4])
 assert.equal(L.play(g,3,'sun',seeded(1)),g,'a card that doesn’t fit stays in your hand')
})
test('Last Card: Nap skips, U-turn turns round, +2 and Rainbow +4 give cards and skip, Rainbow picks the color',()=>{
 const rest=[card(1,'sun',90),card(2,'sun',91),card(3,'sun',92)],go=(c,hue='wave')=>L.play(table([c,...rest]),c.id,hue,seeded(1))
 assert.equal(go(card('nap')).turn,2);const u=go(card('turn'));assert.equal(u.dir,-1);assert.equal(u.turn,4)
 const two=go(card('two'));assert.equal(two.hands[1].length,9);assert.equal(two.turn,2)
 const four=go({id:500,hue:null,face:'four'});assert.equal(four.hands[1].length,11);assert.equal(four.hue,'wave');assert.equal(four.turn,2)
})
test('Last Card: forget to call your last card and you pick up two when your turn comes; call it and you don’t; going out wins what the others hold',()=>{
 let g=table([card(1,'coral',1),card(2,'sun',2)]);g=L.play(g,1,'sun',seeded(1));assert.equal(g.hands[0].length,1);assert.ok(L.canCall(g,0))
 const round=(g)=>{let n=0;while(g.turn!==0&&n++<20){g={...g,hands:g.hands.map((h,i)=>i===0?h:Array.from({length:6},(_,k)=>card(k,'leaf',1000+i*10+k)))};g=L.draw({...g,pile:[card(9,'leaf',2000+n),card(9,'sun',3000+n)]},seeded(1));if(g.drawn)g=L.keep(g,seeded(1))}return g}
 assert.equal(round(g).hands[0].length,3);assert.equal(round(g).last.what,'forgot');assert.equal(round(L.call(g,0)).hands[0].length,1)
 let w=table([card(7,'coral',1)]);w.hands=[w.hands[0],...[1,2,3,4].map(i=>[card(i,'sun',60+i),{id:70+i,hue:null,face:'four'}])];w=L.play(w,1,'sun',seeded(1));assert.equal(w.winner,0);assert.equal(L.points(w,0),1+2+3+4+200)
})
test('Last Card: thousands of turns with robots always finish, keep every card, and an ordinary player beats four easy robots more often than their share',()=>{
 let wins=0;const games=500
 for(let k=0;k<games;k++){
  const rng=seeded(k+77);let g=L.newLast(5,rng),steps=0
  while(g.winner===null){
   assert.ok(++steps<3000,'it ends')
   if(g.turn!==0)g=L.robotPlay(g,rng)
   else{
    if(L.canCall(g,0))g=L.call(g,0)
    // You: something that fits, in the color you hold most of; specials when the next one is nearly out.
    const can=L.playable(g),many=h=>g.hands[0].filter(c=>c.hue===h).length,best=[...L.HUES].sort((a,b)=>many(b)-many(a))[0]
    const pick=[...can].sort((a,b)=>(b.hue?many(b.hue)+(typeof b.face==='number'?0:1.5):-1)-(a.hue?many(a.hue)+(typeof a.face==='number'?0:1.5):-1))[0]
    g=pick?L.play(g,pick.id,best,rng):L.draw(g,rng)
   }
   assert.equal(g.pile.length+g.stack.length+g.hands.reduce((n,h)=>n+h.length,0),108,'no card lost')
  }
  if(g.winner===0)wins++
 }
 console.log('  you win '+Math.round(wins/games*100)+'% (a fair share is 20%)');assert.ok(wins/games>.27)
})
console.log(passed+'/'+passed+' card game checks passed.')
