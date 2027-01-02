// What KONO's tables sound and look like (store/tableCues, tableSounds): whole games are played, and everything that
// happens in them has to be heard and seen, in time, from the right seat. No browser: audio is a stand-in.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),ts=require('typescript')
const root=path.resolve(__dirname,'..','src'),cache=new Map(),made={nodes:0},param=()=>({value:0,setValueAtTime(v,t){assert.ok(Number.isFinite(v)&&Number.isFinite(t))},linearRampToValueAtTime(v,t){assert.ok(Number.isFinite(v)&&Number.isFinite(t))},exponentialRampToValueAtTime(v,t){assert.ok(v>0&&Number.isFinite(t),'an exponential ramp has to end above nothing')},setTargetAtTime(){},cancelScheduledValues(){}})
const node=()=>{made.nodes++;return new Proxy({frequency:param(),gain:param(),Q:param(),detune:param(),pan:param(),threshold:param(),ratio:param(),delayTime:param(),connect:x=>x,start(t){assert.ok(t>=0)},stop(){}},{get:(o,k)=>o[k],set:(o,k,v)=>{o[k]=v;return true}})}
class Ctx{constructor(){this.currentTime=(Ctx.now+=10);this.sampleRate=100;this.state='running';this.destination={}}createBuffer(){return {getChannelData:()=>new Float32Array(100)}}}
Ctx.now=0;for(const k of ['DynamicsCompressor','Gain','Delay','BiquadFilter','BufferSource','Oscillator','Convolver','StereoPanner'])Ctx.prototype['create'+k]=node
const load=file=>{if(cache.has(file))return cache.get(file);const m={exports:{}};cache.set(file,m.exports);vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{module:m,exports:m.exports,AudioContext:Ctx,window:{setTimeout,clearTimeout,setInterval:()=>0,clearInterval(){}},localStorage:{getItem:()=>null,setItem(){}},require:x=>load(path.join(path.dirname(file),x)+'.ts')});cache.set(file,m.exports);return m.exports}
const C=load('store/tableCues.ts'),L=load('store/lastCard.ts'),S=load('store/sevenShells.ts'),G=load('store/cardGolf.ts'),M=load('store/mahjong.ts'),T=load('tableSounds.ts'),P=load('tableSamples.ts'),called=new Set()
const seeded=n=>()=>{n=(n+0x6D2B79F5)|0;let t=Math.imul(n^(n>>>15),1|n);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}
let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS '+name)}
const SOUNDS=new Set(T.TABLE_SOUNDS),heard=new Set(),seen=new Set(),words=new Set()
const chats=new Set()
const check=(q,seats,where)=>{
 /* (mahjong friends have words of their own) */const t=where.startsWith('mahjong')?null:C.chatter(q,chats.size);if(t){chats.add(t.text);assert.ok(t.seat>0&&t.seat<seats&&t.at>=0&&t.at<5200&&t.text.length<14,where+': '+JSON.stringify(t))}
 for(const b of q.beats){assert.ok(SOUNDS.has(b.s),where+': '+b.s);heard.add(b.s);if(b.s==='call-out'){assert.ok(P.CALLS.includes(b.call));called.add(b.bot+b.call)}assert.ok((b.at??0)>=0&&(b.at??0)<5200,where+' '+b.s+' comes in time');if(b.seat!==undefined)assert.ok(b.seat>=-1&&b.seat<=4,where+' seat '+b.seat)}
 for(const p of q.pows){seen.add(p.k);assert.ok(Number.isInteger(p.seat)&&p.seat>=-1&&p.seat<seats,where+': '+p.k+' at '+p.seat);assert.ok((p.at??0)>=0&&(p.at??0)<3200,where+' '+JSON.stringify(p))}
 assert.ok(q.beats.length<32&&q.pows.length<32,where+' isn’t a racket');if(q.word){words.add(q.word.text.replace(/\d+/,'N'));assert.ok(q.word.text.length<=18&&!/undefined|NaN/.test(q.word.text),where+': '+q.word.text)}
}
test('Every sound can be played, at every level and seat, and nothing is played with Sounds off',()=>{
 for(const s of T.TABLE_SOUNDS)for(const [seat,level] of [[0,0],[2,5],[4,25],[-1,1]]){const was=made.nodes;T.tableSound(s,true,{seat,level,bot:Math.max(1,seat)});assert.ok(made.nodes>was||seat!==0,s)}
 const was=made.nodes;for(const s of T.TABLE_SOUNDS)T.tableSound(s,false);assert.equal(made.nodes,was)
})
test('Every recorded sound and call is there, is allowed in the build, and says where it comes from',()=>{
 const pub=path.resolve(root,'..','public'),allowed=new Set(JSON.parse(fs.readFileSync(path.join(__dirname,'public-allowlist.json'),'utf8'))),need=new Set([...Object.values(P.SAMPLES).flatMap(l=>l.flatMap(p=>p.files)),...[0,1,3,4].flatMap(b=>P.CALLS.map(c=>P.voiceFile(b,c)))].map(n=>'/audio/table/'+n+'.mp3'))
 for(const f of need){assert.ok(fs.existsSync(path.join(pub,f)),f);assert.ok(allowed.has(f),f+' is not allowed in the build')}
 const size=[...need].reduce((n,f)=>n+fs.statSync(path.join(pub,f)).size,0);assert.ok(size<620*1024,Math.round(size/1024)+' KB of table sounds')
 for(const f of fs.readdirSync(path.join(pub,'audio/table')))assert.ok(need.has('/audio/table/'+f),f+' is never played')
 for(const k of Object.keys(P.SAMPLES))assert.ok(SOUNDS.has(k),k);const t=fs.readFileSync(path.join(pub,'licenses/table-sounds.txt'),'utf8');assert.match(t,/CC0 1\.0/);assert.match(t,/HTS Voice "Mei"/)
})
test('KONO Last Card, every mode: each card, pick-up and power is heard and seen',()=>{
 for(const mode of ['classic','party','team','pop','storm','wild','flip','cannon','grab'])for(let k=0;k<25;k++){
  const rng=seeded(k+9);let g=L.newLast(mode,rng,true),steps=0
  while(g.winner===null&&++steps<1500){
   const old=g;if(g.ask)g=L.answer(g,g.ask.kind==='give'?{give:g.hands[0][0].id}:g.ask.kind==='point'?{to:L.others(g,0)[0]}:{hue:'sun'},rng);else{const b=g.turn===0&&g.powers.boxes[0].find(x=>L.canUse(g,0,x.kind));g=b?L.spendPower(L.openBox(g,0,b.id),0,b.id,rng):L.robotPlay(g,rng)}
   const q=C.lastCue(old,g);check(q,g.hands.length,mode+' “'+g.told+'”')
   if(g.last!==old.last)assert.ok(q.beats.length>0,mode+': silence after “'+g.told+'”')
   if(g.winner!==null)assert.match(q.word.text,/wins?!$/)
   // Whoever picks up two or more, it's said how many (unless the cards came by a swap or went in a clear-out)
   const up=g.hands[0].length-old.hands[0].length;if(up>=4&&!/hands?\b|lanterns/.test(g.told))assert.ok(q.beats.some(b=>b.s==='gather'&&b.seat===0),mode+' “'+g.told+'”')
  }
 }
 for(const w of ['Night side!','Boom! +N','Pop! +N','Swap!','+N coming!','Blocked!','Grab!','Umbrella!','Snowball!','You nap!','All four!'])assert.ok(words.has(w),w)
})
test('KONO Seven, Mini Golf and KONO Mahjong: whole games, heard and seen',()=>{
 const said=new Set();for(let k=0;k<25;k++){
  const rng=seeded(k+1);let g=S.newSeven(5,100,rng);for(let i=0;g.done!=='game'&&i<3000;i++){const old=g,j=S.todo(g);g=g.done==='round'?S.nextRound(g):j.kind==='waves'?S.turnOver(g,rng):S.robotMove(g,rng);const q=C.sevenCue(old,g);check(q,5,'seven');assert.ok(q.beats.length,'seven is silent after '+g.last.what)}
  let f=G.newGolf(5,3,rng);for(let i=0;f.done!=='game'&&i<3000;i++){const old=f;f=f.done?G.nextHole(f,rng):G.robotGolf(f,rng);const q=C.golfCue(old,f);check(q,5,'golf');assert.ok(q.beats.length,'golf: '+f.told)}
  let m=M.newMahjong(4,rng);for(let i=0;!m.over&&i<3000;i++){const old=m;m=m.phase==='done'?M.nextHand(m,rng):m.phase==='claim'?M.settle(m,{kind:'pass'},rng):m.turn===0?(m.phase==='draw'?M.drawTile(m):M.own(m,0).win?M.winOwn(m):M.letGo(m,M.bestLets(m.hands[0],0,M.shown(m))[0])):M.robotTurn(m,rng);check(C.mahjongCue(old,m),4,'mahjong “'+m.told+'”');const s=C.mahjongTalk(old,m);if(s){assert.ok(s.seat>0&&s.seat<4);said.add(s.text)}}
 }
 for(const t of ['Hey!','Oh no!'])assert.ok(chats.has(t),t);assert.ok(chats.size>5,[...chats].join())
 for(const w of ['Repeat!','Saved!','Seven shells!','Column cleared!','Tsumo!','Ron!','Pong!','Chow!','One tile away!','Lotus!','Winter!'])assert.ok(words.has(w),w)
 for(const b of [0,1,3,4])for(const c of ['tsumo','ron'])assert.ok(called.has(b+c)||b+c==='0ron',b+' never calls '+c)/* (here you pass on every tile offered) */;for(const b of [1,3,4])assert.ok(called.has(b+'pong'));assert.ok(called.has('0ready'))
 for(const t of ['Lucky you!','How pretty!','One tile to go…','Well played!','Thank you!'])assert.ok(said.has(t),t+' is never said')
 for(const k of ['throw','slap','bolt','boom','bubble','burst','ripple','splash','stars','sleep','shock','open','snow'])assert.ok(seen.has(k),k+' is never seen')
 // (Your way of throwing has a sound of its own: components/tableFeel.)
 const TL=load('components/throwLook.ts');for(const t of TL.THROWS){const k=TL.THROW_SOUND[t.id];assert.ok(k||t.id==='stars',t.id);if(k){assert.ok(SOUNDS.has(k),k);heard.add(k)}}heard.add('slam')
 const never=[...SOUNDS].filter(s=>!heard.has(s)&&!['hello','nope','deal'].includes(s));assert.deepEqual(never,[],'never heard')
})
console.log(passed+'/'+passed+' table sound and motion checks passed.')
