import './break-games.css'
import './card-games.css'
import {lazy,Suspense,useEffect,useRef,useState} from 'react'
import BlockBlast from './BlockBlast'
import GameScreen,{type GameHandle,type GameResult} from './GameScreen'
import Meowdoku from './Meowdoku'
import Match3 from './Match3'
import FlowGame from './FlowGame'
import FlappyKono from './FlappyKono'
import PaperKono from './PaperKono'
import KonoStack from './KonoStack'
import {LADDER} from '../store/bloom'
// KONO Beat brings its charts (every song, three levels): loaded when it's opened.
const RhythmGame=lazy(()=>import('./RhythmGame'))
import BeatSummary from './BeatSummary'
// KONO Medal Cove is 3D (three.js): loaded when it's opened, or quietly ahead of time while the arcade is
// open (prefetchCove), so tapping it doesn't wait on the download.
const loadCove=()=>import('./MedalCoveGame')
const MedalCove=lazy(loadCove)
// KONO Teeter Tower brings its physics engine (matter-js) only when it's opened.
const KonoTeeter=lazy(()=>import('./KonoTeeter'))
const KonoBloom=lazy(()=>import('./KonoBloom'))
// The card games against four robots: each loads when it's opened.
const SevenGame=lazy(()=>import('./SevenGame'))
const LastCardGame=lazy(()=>import('./LastCardGame'))
const MahjongGame=lazy(()=>import('./MahjongGame'))
const MahjongTables=lazy(()=>import('./MahjongTables'))
const GolfGame=lazy(()=>import('./GolfGame'))
const TeeterModes=lazy(()=>import('./TeeterModes'))
const TeeterBoard=lazy(()=>import('./TeeterModes').then(m=>({default:m.TeeterBoard})))
let coveFetched=false
/** The arcade is open: a few seconds later, when the device is idle, fetch Medal Cove's 3D machine in the
 * background, unless the person has asked to save data or is on a slow connection. */
function prefetchCove(){
 if(coveFetched)return ()=>undefined
 const net=(navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}).connection
 if(net?.saveData||/(^|-)2g$/.test(net?.effectiveType??''))return ()=>undefined
 const go=()=>{if(coveFetched)return;coveFetched=true;void loadCove().catch(()=>{coveFetched=false})}
 const idle=(window as Window&{requestIdleCallback?:(f:()=>void,o?:{timeout:number})=>number}).requestIdleCallback
 const t=window.setTimeout(()=>idle?idle(go,{timeout:4000}):go(),3000)
 return ()=>window.clearTimeout(t)
}
import {flapMedal} from '../store/flappy'
import {readBlastFace} from '../store/blastFace'
import BlastFacePicker from './BlastFacePicker'
import GameCover from './GameCovers'
import {MODES,type ModeInfo} from '../store/lastCard'
import {deal,readBlastSave,writeBlastSave,type BlastSave,type Piece} from '../store/blockBlast'
import {meowLevel,newMeowPuzzle,type Puzzle} from '../store/meowdoku'
import {chosenSkin,dailyBest,dailySeed,puzzleLevel,saveDailyBest,saveSkin,saveTeeterLevel,skinItem,teeterLevel,teeterControl,saveTeeterControl,type TeeterControl,type SkinId,type TeeterHub,type TeeterMode} from '../store/teeter'
import type {TeeterPick} from './TeeterModes'
import {BOOSTERS,candyLevelNow,candyStarsKept,freshBoard,jellyFor,maker,saveCandyLevel,saveCandyStars,type Board,type Maker} from '../store/match3'
import type {ShopItem} from '../store/konoCoins'

/** KONO Town's arcade: KONO blast (the block puzzle), KONO Stack (build a tower), KONO Bloom (drop and grow), KONO Medal Cove (a medal pusher), Meowdoku (the cat puzzle), Gem blitz and Sweet swap
 * (match-3), KONO Flow (falling blocks), KONO Beat (the songs as a rhythm game), KONO Hop and KONO.io (claim the map, after Paper.io 2). Every
 * game plays full screen in KONO blast's look, and `onScore` can turn a score into coins (it returns what to
 * add to the result line). The same games are the break games offered when a focus session finishes
 * ("Take a short break"): the break lasts five minutes, and when it's over the games stop and KONO says it's
 * time for the next session. Best scores are kept on this device only. Loaded only when opened, so it never
 * adds to the app's startup. */
type Game='blast'|'meow'|'gems'|'candy'|'flap'|'paper'|'flow'|'beat'|'stack'|'teeter'|'bloom'|'cove'|'seven'|'last'|'mahjong'
export const BREAK_MINUTES=5
const GAMES:{id:Game;emoji:string;name:string;how:string;best:(n:number)=>string}[]=[
 {id:'blast',emoji:'🧱',name:'KONO blast',how:'Fit the pieces on the board; fill a row or column to clear it.',best:n=>'Best: '+n+' points'},
 {id:'meow',emoji:'🐱',name:'Meowdoku',how:'One cat in every row, column and color, and no two cats touching.',best:n=>'Best: level '+n},
 {id:'gems',emoji:'💎',name:'Gem blitz',how:'Swap gems to match 3 or more. One minute, as many points as you can!',best:n=>'Best: '+n+' points'},
 {id:'candy',emoji:'🍬',name:'Sweet swap',how:'Match candies to reach each level’s target in the moves you have.',best:n=>'Best: level '+n},
 {id:'flow',emoji:'🌌',name:'KONO Flow',how:'Turn and drop the falling shapes to fill rows of light. Fill the Flow meter to stop time and clear them all at once!',best:n=>'Best: '+n.toLocaleString()+' points'},
 {id:'beat',emoji:'🥁',name:'KONO Beat',how:'Tap the tiles as they reach the line, in time with the tune. Easy, Medium or Jeff tier!',best:n=>'Best: '+n.toLocaleString()},
 {id:'stack',emoji:'🏢',name:'KONO Stack',how:'Tap to set each sliding floor on KONO’s tower. Line them up: whatever hangs over breaks off.',best:n=>'Best: '+n+' floor'+(n===1?'':'s')},
 {id:'teeter',emoji:'🗼',name:'KONO Teeter Tower',how:'Stack blocks on a tiny floating island with real physics, and keep the tower standing. Classic, today’s tower, puzzles, a race or Cat drop.',best:n=>'Best: '+n+' row'+(n===1?'':'s')+' high'},
 {id:'cove',emoji:'🪙',name:'KONO Medal Cove',how:'Drop medals down KONO’s pin board and push the pile off the dock. Light all 5 lamps for the BIG BONUS and chase the JACKPOT!',best:n=>'Best: '+n+' medals'},
 {id:'bloom',emoji:'🌸',name:'KONO Bloom',how:'Drop fruit into KONO’s jar: two the same grow into the next one, all the way to the Rainbow Fruit. Stay under the dashed line!',best:n=>'Best: '+n.toLocaleString()+' points'},
 {id:'flap',emoji:'🐤',name:'KONO Hop',how:'Tap to hop KONO through the gaps in the pipes.',best:n=>'Best: '+n+' pipe'+(n===1?'':'s')},
 {id:'paper',emoji:'🟦',name:'KONO.io',how:'Leave your land, loop around and come home to claim it. Don’t let anyone cut your trail! Solo, or Blue against Red.',best:n=>'Best: '+n+'% of the map'},
 {id:'seven',emoji:'🐚',name:'KONO Seven',how:'You and four easygoing friends turn over shells for points. Stop before you get the same number twice! Seven different ones is a bonus.',best:n=>'Best: '+n+' points'},
 {id:'last',emoji:'🃏',name:'KONO Last Card',how:'Be first to play every card, against easygoing friends. Call “Last card!” when you’re nearly out. Ten ways to play!',best:n=>'Best: won with '+n+' points'},
 {id:'mahjong',emoji:'🀄',name:'KONO Mahjong',how:'Collect four sets and a pair before three easygoing friends do. Pong and Chow all you like: any four sets and a pair wins!',best:n=>'Best: '+n+' points'},
]
/** The arcade's shelves: what kind of game each one is. */
const GENRES:{id:string;label:string;games:Game[]}[]=[
 {id:'all',label:'All',games:[]},
 {id:'puzzle',label:'Puzzle',games:['blast','meow','gems','candy','flow','bloom']},
 {id:'cards',label:'Cards',games:['seven','last','mahjong']},
 {id:'action',label:'Action',games:['flap','paper','stack','teeter']},
 {id:'music',label:'Music',games:['beat']},
 {id:'lucky',label:'Lucky',games:['cove']},
]
const genreOf=(g:Game)=>GENRES.find(x=>x.id!=='all'&&x.games.includes(g))?.label??''
/** Today's pick: one game a day, the same for everyone that day. */
const pickOfDay=(day=new Date())=>GAMES[Math.floor((Date.UTC(day.getFullYear(),day.getMonth(),day.getDate())/86_400_000))%GAMES.length]
/** Trophies, from each game's best on this device: bronze, silver and gold at these bests. */
const TROPHIES:Record<Game,[number,number,number]>={blast:[300,1000,2500],meow:[5,15,30],gems:[1500,4000,8000],candy:[5,15,30],flow:[2000,8000,20000],beat:[300000,700000,950000],stack:[10,25,50],teeter:[8,15,25],cove:[60,150,300],bloom:[800,2500,6000],flap:[5,15,30],paper:[15,35,60],seven:[60,120,200],last:[50,110,180],mahjong:[10,40,80]}
const MEDALS=['🥉','🥈','🥇']
const trophyOf=(g:Game,best:number|null)=>best===null?-1:TROPHIES[g].reduce((lv,min,i)=>best>=min?i:lv,-1)
/** Today's challenge: a score to reach on today's pick, and how many days it was done in all (this device). */
const CHALLENGE:Record<Game,number>={blast:300,meow:3,gems:1500,candy:3,flow:1500,beat:400000,stack:10,teeter:8,cove:50,bloom:800,flap:5,paper:15,seven:60,last:50,mahjong:10}
const DAILY_KEY='kono-arcade-daily'
type Daily={day:string;streak:number}
const dayKey=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')
const readDaily=():Daily|null=>{try{const v=JSON.parse(localStorage.getItem(DAILY_KEY)??'null');return v&&typeof v.day==='string'&&Number.isFinite(v.streak)?v:null}catch{return null}}
/** The streak still counts today if the challenge was done today or yesterday. */
// A running total of challenge days, never reset by a day off (KONO's promises: no streak to lose).
// The saved field keeps its old name, `streak`.
const challengeDays=(d:Daily|null)=>d?d.streak:0
function markDaily():Daily{const old=readDaily(),today=dayKey();if(old?.day===today)return old;const next={day:today,streak:challengeDays(old)+1};try{localStorage.setItem(DAILY_KEY,JSON.stringify(next))}catch{/* not kept */}return next}
const LAST_KEY='kono-arcade-last'
const readLast=():Game|null=>{try{const v=localStorage.getItem(LAST_KEY);return GAMES.some(g=>g.id===v)?v as Game:null}catch{return null}}
const bestKey=(g:Game)=>'kono-break-best:'+g
function readBest(g:Game):number|null{try{const v=localStorage.getItem(bestKey(g));return v===null?null:Number(v)}catch{return null}}
/** Saves a score if it's a new best; returns whether it was. */
function saveBest(g:Game,score:number):boolean{
 const old=readBest(g),better=old===null||!Number.isFinite(old)||score>old
 if(better)try{localStorage.setItem(bestKey(g),String(score))}catch{/* storage unavailable */}
 return better
}
const clock=(ms:number)=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}

/** `startedAt` is when the break games were opened (the break runs BREAK_MINUTES from then). */
/** Games play full screen (GameScreen); Leave goes back to the list. KONO blast pays coins as lines clear
 * (`onBlastCoins`) and is saved as it goes, so Leave keeps it for next time. */
// (Loaded with the start card's pictures, so the arcade itself stays small.)
const ModeArt=lazy(()=>import('./ModeArt'))

export default function BreakGames({startedAt,onClose,arcade=false,rounds,sound=false,onScore,onBlastCoins,coins,teeter}:{startedAt:number;onClose?:()=>void;arcade?:boolean;rounds?:{left:number;of:number};sound?:boolean;onScore?:(game:Game,score:number)=>string|null;onBlastCoins?:(lines:number,streak:number)=>number|null;coins?:{balance:number;onBuy:(item:ShopItem)=>void};teeter?:TeeterHub}){
 const [game,setGame]=useState<Game|null>(null),[pieces,setPieces]=useState<Piece[]>([]),[blastSave,setBlastSave]=useState<BlastSave|null>(null)
 const [meow,setMeow]=useState<{level:number;puzzle:Puzzle}|null>(null),[match,setMatch]=useState<{maker:Maker;board:Board;level:number;jelly?:Set<number>}|null>(null)
 // KONO Seven: a quick game to 100, or the long one to 200.
 const [sevenGoal,setSevenGoal]=useState(100)
 const [mahHands,setMahHands]=useState(1)
 // KONO Last Card's mode, remembered on this device.
 const [lastMode,setLastMode]=useState<ModeInfo['id']>(()=>{try{const v=localStorage.getItem('kono-last-mode');return MODES.find(m=>m.id===v)?.id??'classic'}catch{return 'classic'}}),lastInfo=MODES.find(m=>m.id===lastMode)!
 const [boxes,setBoxes]=useState(()=>{try{return localStorage.getItem('kono-last-boxes')!=='0'}catch{return true}}),flipBoxes=()=>{setBoxes(!boxes);try{localStorage.setItem('kono-last-boxes',boxes?'0':'1')}catch{/* not kept */}}
 const pickMode=(id:ModeInfo['id'])=>{setLastMode(id);try{localStorage.setItem('kono-last-mode',id)}catch{/* not kept */}}
 const [paperMode,setPaperMode]=useState<'solo'|'team'>('solo')
 // KONO Teeter Tower: the classic climb, today's tower or the next puzzle level.
 const [teeterPick,setTeeterPick]=useState<TeeterPick>('classic')
 // Block skins: owned ones (from the family plan) and the one picked on this device.
 const [teeterSkin,setTeeterSkin]=useState<SkinId>(()=>chosenSkin(teeter?.skins??new Set<SkinId>(['pastel'])))
 const pickSkin=(id:SkinId)=>{saveSkin(id);setTeeterSkin(id)}
 // Falling (Tricky Towers style) or Hold & drop (Cat Stack style), remembered on this device.
 const [teeterCtl,setTeeterCtl]=useState<TeeterControl>(teeterControl)
 const pickControl=(c:TeeterControl)=>{saveTeeterControl(c);setTeeterCtl(c)}
 const buySkin=(id:SkinId)=>{const item=skinItem(id);if(!coins||coins.balance<item.price)return;coins.onBuy(item);pickSkin(id)}
 const teeterMode:TeeterMode=teeterPick==='cats'?{kind:'cats'}:teeterPick==='race'?{kind:'race'}:teeterPick==='daily'?{kind:'daily',seed:dailySeed()}:teeterPick==='puzzle'?{kind:'puzzle',level:teeterLevel()}:{kind:'classic'}
 // KONO blast's face blocks (a photo kept on this device), set on its start card.
 const [blastFace,setBlastFace]=useState(()=>readBlastFace())
 // The Sweet swap level picked on the map (the next one to beat, unless you pick one you've played).
 const [candyPick,setCandyPick]=useState<number|null>(null)
 const [daily,setDaily]=useState<Daily|null>(readDaily)
 const [genre,setGenre]=useState('all'),[last,setLast]=useState<Game|null>(readLast)
 const [ended,setEnded]=useState<GameResult|null>(null),[round,setRound]=useState(0),[started,setStarted]=useState(false)
 useEffect(()=>arcade?prefetchCove():undefined,[arcade])
 const handle=useRef<GameHandle>(null)
 const [now,setNow]=useState(startedAt)
 const [result,setResult]=useState<string|null>(null)
 useEffect(()=>{const t=window.setInterval(()=>setNow(Date.now()),1000);return ()=>window.clearInterval(t)},[])
 const left=startedAt+BREAK_MINUTES*60_000-now,over=!arcade&&left<=0
 // A finished round: its results card (in the game's screen), the best kept, and coins for it.
 // `coinScore` is what earns coins when it isn't the score kept as a best (Sweet swap keeps the level).
 const finish=(g:Game,score:number,line:string,{title='Nice game!',coinScore=score,scoreText,won=true,behind=false,detail}:{title?:string;coinScore?:number;scoreText?:string;won?:boolean;behind?:boolean;detail?:React.ReactNode}={})=>{
  const before=readBest(g),best=score>0&&saveBest(g,score),extra=g==='blast'?null:onScore?.(g,coinScore),info=GAMES.find(x=>x.id===g)!
  // Today's challenge, on today's pick (arcade only).
  const challenge=arcade&&g===pickOfDay().id&&score>=CHALLENGE[g]&&readDaily()?.day!==dayKey()?markDaily():null
  if(challenge)setDaily(challenge)
  const trophyUp=best&&trophyOf(g,score)>trophyOf(g,before)
  line=line+(challenge?' Today’s challenge done! 🌟 '+challenge.streak+' challenge'+(challenge.streak===1?'':'s')+' in all.':'')+(trophyUp?' New trophy: '+MEDALS[trophyOf(g,score)]+'!':'')
  setResult(line+(best?' New best! 🎉':'')+(extra?' '+extra:''))
  setEnded({emoji:info.emoji,title,line,score:scoreText??info.best(score).replace(/^Best: /,''),best:Boolean(best),coins:extra,won,behind,detail})
 }
 // Opening a game shows its start card; Start (and Restart, and Play again) begins a round: a fresh board
 // (KONO blast carries on a saved game unless `fresh`; Meowdoku and Sweet swap pick up at your level).
 const open=(g:Game)=>{setResult(null);setEnded(null);setStarted(false);setGame(g);if(arcade){setLast(g);try{localStorage.setItem(LAST_KEY,g)}catch{/* not kept */}}}
 const begin=(g:Game,fresh=false)=>{
  setEnded(null);setRound(n=>n+1);setStarted(true)
  if(g==='blast'){if(fresh)writeBlastSave(null);setPieces(deal(Math.random));setBlastSave(fresh?null:readBlastSave())}
  if(g==='meow'){const level=meowLevel();setMeow({level,puzzle:newMeowPuzzle(level)})}
  if(g==='gems'||g==='candy'){const mk=maker(g,Math.random),level=g==='candy'?candyPick??candyLevelNow():1;setMatch({maker:mk,board:freshBoard(mk),level,jelly:g==='candy'?jellyFor(level,Math.random):undefined})}
  setGame(g)
 }
 // The 3D machine couldn't start (no WebGL, say) and the player chose Leave: no score and no coins.
 const failed=(g:Game)=>()=>finish(g,0,'The 3D medal machine couldn’t start on this device or browser.',{title:'Machine unavailable',coinScore:0,scoreText:'—',won:false})
 const info=GAMES.find(g=>g.id===game)
 const playing=over?null:game==='blast'?<BlockBlast key={round} ref={handle} face={blastFace} start={pieces} saved={blastSave} best={readBest('blast')} sound={sound} onCoins={onBlastCoins} onEnd={n=>finish('blast',n,'KONO blast: '+n+' point'+(n===1?'':'s')+'! 🧱')}/>
 :game==='meow'&&meow?<Meowdoku key={round} ref={handle} level={meow.level} puzzle={meow.puzzle} sound={sound} onEnd={(level,seconds,solved,extra)=>solved?finish('meow',level,'Solved in '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+(extra?.best?' — a new best for '+meow.puzzle.n+' × '+meow.puzzle.n+'!':'.')+(extra?.hints?' ('+extra.hints+' hint'+(extra.hints===1?'':'s')+')':'')+' Next up: level '+(level+1)+'.',{title:'Purr-fect!',coinScore:meow.puzzle.n,scoreText:'Level '+level}):finish('meow',0,(extra?.lives===0?'Three wrong cats. ':'')+'This one stays at level '+level+'. Play again for a new puzzle.',{title:extra?.lives===0?'Out of hearts 💔':'Puzzle skipped',coinScore:0,scoreText:'Level '+level,won:false})}/>
  :game==='flap'?<FlappyKono key={round} ref={handle} best={readBest('flap')} sound={sound} onEnd={n=>{const medal=flapMedal(n);finish('flap',n,(medal?medal.emoji+' '+medal.name+' medal! ':'')+'KONO flew through '+n+' pipe'+(n===1?'':'s')+'.',{title:medal?medal.name+' medal!':n>0?'Nice flying!':'Bonk!',scoreText:n+' pipe'+(n===1?'':'s'),won:n>0})}}/>
  :game==='stack'?<KonoStack key={round} ref={handle} best={readBest('stack')} sound={sound} onEnd={(n,perfects)=>finish('stack',n,'KONO’s tower is '+n+' floor'+(n===1?'':'s')+' tall'+(perfects?', with '+perfects+' Perfect'+(perfects===1?'':'s'):'')+'. 🏢',{title:n>=50?'Sky-high!':n>=20?'What a tower!':n>0?'Nice building!':'Missed the base',coinScore:n,scoreText:n+' floor'+(n===1?'':'s'),won:n>0,behind:true})}/>
  :game==='teeter'?<Suspense fallback={<p role="status">Building the island…</p>}><KonoTeeter key={round} ref={handle} best={readBest('teeter')} sound={sound} mode={teeterMode} skin={teeterSkin} control={teeterCtl} onEnd={r=>{
   const shot=r.snapshot&&r.blocks>0?<img className="teeter-shot" src={r.snapshot} alt={'Your tower, '+r.height+' row'+(r.height===1?'':'s')+' high'}/>:undefined
   const perf=r.perfects?' '+r.perfects+' Perfect'+(r.perfects===1?'':'s')+'!':'',rows=(n:number)=>n+' row'+(n===1?'':'s')
   if(teeterMode.kind==='puzzle'){const lv=teeterMode.level,g=puzzleLevel(lv);if(r.won)saveTeeterLevel(lv+1)
    finish('teeter',r.height,r.won?'You reached the flag at row '+g.goal+' with '+r.blocks+' block'+(r.blocks===1?'':'s')+'.'+perf+' Level '+(lv+1)+' is next. 🚩':'The flag was at row '+g.goal+' and your tower reached '+rows(r.height)+'. Try the level again!',{title:r.won?'Level '+lv+' complete!':'So close!',coinScore:r.won?g.goal+lv:Math.floor(r.height/2),scoreText:'Level '+lv,won:r.won,detail:shot});return}
   if(teeterMode.kind==='cats'){const ft=r.height+(r.height===1?' foot':' feet');finish('teeter',r.height,'Your cat tower stood '+ft+' high, from '+r.blocks+' cat'+(r.blocks===1?'':'s')+'. 🐱',{title:r.height>=30?'Cats in the stars!':r.height>=15?'Purr-fect tower!':r.height>=5?'Meow-velous!':'Cat-astrophe!',coinScore:r.height+Math.floor(r.perfects/2),scoreText:ft,won:r.height>0,detail:r.snapshot&&r.blocks>0?<img className="teeter-shot" src={r.snapshot} alt={'Your cat tower, '+ft+' high'}/>:undefined});return}
   if(teeterMode.kind==='race'){finish('teeter',r.height,r.won?'You reached the finish line before Rival KONO, from '+r.blocks+' block'+(r.blocks===1?'':'s')+'.'+perf+' 🏁':'Rival KONO got to the finish first; your tower reached '+rows(r.height)+'. Have another go!',{title:r.won?'You beat Rival KONO!':'Rival KONO won this time',coinScore:r.won?r.height+10:Math.floor(r.height/2),scoreText:rows(r.height),won:r.won,detail:shot});return}
   if(teeterMode.kind==='daily'){const better=saveDailyBest(r.height,teeterMode.seed)
    // On the family board: your best today (it replaces your earlier one only if it's higher).
    let board=teeter?.board
    if(teeter&&r.blocks>0){teeter.onDaily(teeterMode.seed,r.height);const mine=board?.find(b=>b.me);board=[...(board??[]).filter(b=>!b.me),{...(mine??{name:'You'}),me:true,height:Math.max(mine?.height??0,r.height)}].sort((a,b)=>b.height-a.height)}
    finish('teeter',r.height,'Today’s tower stood '+rows(r.height)+' high'+(better?', your best today!':' (your best today: '+dailyBest(teeterMode.seed)+').')+perf+' 📅',{title:better&&r.height>0?'Today’s best!':r.height>=10?'What a tower!':'Timber!',coinScore:r.height+Math.floor(r.perfects/2),scoreText:rows(r.height),won:r.height>0,detail:<>{shot}{board&&<Suspense fallback={null}><TeeterBoard rows={board}/></Suspense>}</>});return}
   finish('teeter',r.height,'KONO’s tower stood '+rows(r.height)+' high, from '+r.blocks+' block'+(r.blocks===1?'':'s')+'.'+perf+' 🗼',{title:r.height>=30?'Starry heights!':r.height>=20?'Sky high!':r.height>=10?'What a tower!':'Timber!',coinScore:r.height+Math.floor(r.perfects/2),won:r.height>0,detail:shot})
  }}/></Suspense>
  :game==='cove'?<Suspense fallback={<p role="status">Setting up the cove…</p>}><MedalCove key={round} onFail={failed('cove')} ref={handle} best={readBest('cove')} sound={sound} onEnd={(n,jps,practice)=>practice?finish('cove',0,'A practice round (with sample medals): '+n+' medals in hand. Practice rounds don’t earn coins or set a best. 🪙',{title:'Practice round',coinScore:0,scoreText:n+' practice medals',won:true}):finish('cove',n,(jps?'🎉 '+jps+' jackpot'+(jps===1?'':'s')+'! ':'')+'You finished with '+n+' medal'+(n===1?'':'s')+'. 🪙',{title:jps?'JACKPOT!':n>=100?'Big haul!':n>0?'Nice pushing!':'All pushed out',scoreText:n+' medals',won:n>0})}/></Suspense>
  :game==='bloom'?<Suspense fallback={<p role="status">Filling the jar…</p>}><KonoBloom key={round} ref={handle} best={readBest('bloom')} sound={sound} onEnd={(n,biggest)=>finish('bloom',n,'You grew up to '+LADDER[biggest].emoji+' '+LADDER[biggest].name+'. 🍓',{title:biggest>=10?'A Rainbow Fruit!':biggest>=7?'What a fruit bowl!':'Juicy!',scoreText:n.toLocaleString()+' points',won:n>0})}/></Suspense>
  :game==='seven'?<Suspense fallback={<p role="status">Shuffling the shells…</p>}><SevenGame key={round} ref={handle} goal={sevenGoal} sound={sound} onEnd={r=>{
   const won=r.finished&&r.place===1,th=['1st','2nd','3rd','4th','5th'][r.place-1]
   finish('seven',r.score,won?'You beat all four friends in '+r.rounds+' round'+(r.rounds===1?'':'s')+'. 🐚':r.finished?'You came '+th+' of 5. '+r.table[0].name+' got there first this time.':'You stopped in round '+r.rounds+', in '+th+' place.',{title:won?'You win!':r.finished?(r.place<=3?'Good game!':'Robots win this time'):'Game stopped',coinScore:r.score+(won?80:0),scoreText:r.score+' points',won,detail:<ol className="card-standings" aria-label="Final scores">{r.table.map(x=><li key={x.name} className={x.name==='You'?'is-you':undefined}><span>{x.name}</span><b>{x.total}</b></li>)}</ol>})}}/></Suspense>
  :game==='mahjong'?<Suspense fallback={<p role="status">Building the wall…</p>}><MahjongGame key={round} ref={handle} hands={mahHands} sound={sound} onEnd={r=>{
   const won=r.finished&&r.place===1&&r.score>0
   finish('mahjong',r.score,won?'Mahjong! You finished with the most points. 🀄':!r.finished?'You stopped early.':r.table[0].total?r.table[0].name+' finished with the most points this time.':'The wall ran out, so nobody won.',{title:won?'You win!':r.finished?'Good game!':'Game stopped',coinScore:won?35:r.finished?10:0,scoreText:r.score+' points',won,detail:<ol className="card-standings" aria-label="Final scores">{r.table.map(x=><li key={x.name} className={x.name==='You'?'is-you':undefined}><span>{x.name}</span><b>{x.total}</b></li>)}</ol>})}}/></Suspense>
  :game==='last'&&lastMode==='golf'?<Suspense fallback={<p role="status">Mowing the green…</p>}><GolfGame key={round} ref={handle} sound={sound} onEnd={r=>{
   const won=r.finished&&r.place===1,th=['1st','2nd','3rd','4th','5th'][r.place-1]
   // A low score is good here, so a win counts by how far ahead of the field it was.
   const ahead=won?Math.max(20,Math.round(r.table.slice(1).reduce((n,x)=>n+x.total,0)-r.score)):0
   finish('last',ahead,won?'You had the lowest score of all five. ⛳':r.finished?'You came '+th+' of 5. '+r.table[0].name+' had the lowest score.':'You stopped in '+th+' place.',{title:won?'You win!':r.finished?(r.place<=3?'Good round!':'Robots win this time'):'Game stopped',coinScore:won?35:r.finished?10:0,scoreText:r.score+' points',won,detail:<ol className="card-standings" aria-label="Final scores">{r.table.map(x=><li key={x.name} className={x.name==='You'?'is-you':undefined}><span>{x.name}</span><b>{x.total}</b></li>)}</ol>})}}/></Suspense>
  :game==='last'?<Suspense fallback={<p role="status">Dealing the cards…</p>}><LastCardGame key={round} ref={handle} boxes={boxes} mode={lastMode as Exclude<ModeInfo['id'],'golf'>} sound={sound} onEnd={r=>finish('last',r.score,r.won?(lastMode==='team'?'You and Dot played every card first. 🤝':'You were first to play every card. '+lastInfo.emoji):r.winner?r.winner+' got there first. You had '+r.left+' card'+(r.left===1?'':'s')+' left.':'You stopped with '+r.left+' card'+(r.left===1?'':'s')+' left.',{title:r.won?'You win!':r.winner?'So close!':'Game stopped',coinScore:r.won?35:r.winner?10:0,scoreText:r.won?r.score+' points':r.left+' card'+(r.left===1?'':'s')+' left',won:r.won})}/></Suspense>
  :game==='flow'?<FlowGame key={round} ref={handle} sound={sound} onEnd={r=>{
   // Sprint is about time (its best is kept in the game); the others about points.
   const t=Math.floor(r.time/60000)+':'+(r.time/1000%60).toFixed(2).padStart(5,'0')
   if(r.mode==='sprint')finish('flow',0,r.done?(r.best?'A new best Sprint! ':'')+r.lines+' lines in '+t+'. 🌌':'Sprint stopped at '+r.lines+' of 40 lines.',{title:r.done?'Sprint done!':'Game over',coinScore:r.done?r.score:Math.round(r.score/2),scoreText:r.done?t:r.lines+' lines',won:r.done})
   else finish('flow',r.mode==='marathon'?r.score:0,(r.best?'A new best '+(r.mode==='ultra'?'Ultra':r.mode==='zen'?'Zen':'Marathon')+'! ':'')+r.lines+' line'+(r.lines===1?'':'s')+', level '+r.level+'. 🌌',{title:r.mode==='ultra'?(r.done?'Time’s up!':'Game over'):r.mode==='zen'?'Nice and calm':'Game over',coinScore:r.score,scoreText:r.score.toLocaleString()+' points'})
  }}/>
  :game==='beat'?<Suspense fallback={<p role="status">Loading the songs…</p>}><RhythmGame key={round} ref={handle} onLeave={()=>{setGame(null);setEnded(null);setStarted(false)}} onEnd={r=>{
   // Coins follow how well it went, more for harder levels; the best kept is the score.
   const mult=r.level==='jeff'?1.8:r.level==='medium'?1.4:1,lvl=r.level==='jeff'?'Jeff tier':r.level==='medium'?'Medium':'Easy',t=r.tally
   if(r.warmup){finish('beat',0,r.title+' warm-up: '+t.perfect+' perfect, '+t.great+' great, '+t.good+' good, '+t.miss+' missed'+(t.early+t.late?' ('+t.early+' early, '+t.late+' late)':'')+'. Warm-ups don’t count; play the whole song when you’re ready.',{title:'Warm-up done',coinScore:0,scoreText:r.score.toLocaleString(),won:true,detail:<BeatSummary r={r} onNext={()=>begin('beat',true)}/>});return}
   finish('beat',r.failed?0:r.score,r.title+' ('+lvl+'): '+t.perfect+' perfect, '+t.great+' great, '+t.good+' good, '+t.miss+' missed'+(t.early+t.late?' ('+t.early+' early, '+t.late+' late)':'')+'. Best combo '+t.best+'.'+(r.ended?' Ended early: play to the end to clear the song.':r.failed?(r.classic?' Classic: stopped at tile '+r.tiles+' of '+r.of+'.':' Clear the gauge to finish the song!'):' 🥁'),{title:r.ended?'Ended early':r.clear==='fail'?(r.classic?'Classic: '+r.tiles+' tiles':'Song failed'):r.clear==='all'?'All perfect! 🌟':r.clear==='full'?'Full combo! ✨':'Song clear!',coinScore:Math.round(r.acc/100*(r.failed?10:30)*mult),scoreText:r.score.toLocaleString(),won:!r.failed,detail:<BeatSummary r={r} onNext={()=>begin('beat',true)}/>})
  }}/></Suspense>
  :game==='paper'?<PaperKono key={round} ref={handle} mode={paperMode} sound={sound} onEnd={r=>r.team?finish('paper',0,'Blue '+r.team.blue+'% · Red '+r.team.red+'%'+(r.kills?'. You cut '+r.kills+' trail'+(r.kills===1?'':'s'):'')+'.',{title:r.team.won?'Blue wins! 🏆':r.team.blue===r.team.red?'A tie!':'Red wins this time',coinScore:(r.team.won?25:10)+r.kills*5,scoreText:'Team battle',won:r.team.won}):finish('paper',r.share,'You claimed '+r.share+'% of the map'+(r.kills?' and cut '+r.kills+' trail'+(r.kills===1?'':'s'):'')+'. Rank #'+r.rank+'.',{title:r.rank===1?'Top of the map!':'Nice run!',coinScore:Math.round(r.share+r.kills*5),scoreText:r.share+'%',won:r.share>1})}/>
  :(game==='gems'||game==='candy')&&match?<Match3 key={round} ref={handle} mode={game} level={match.level} start={match} sound={sound} boosters={game==='candy'&&coins?{balance:coins.balance,buy:id=>{const b=BOOSTERS[id];if(coins.balance<b.price)return false;coins.onBuy({key:'booster:'+id,kind:'booster',id,name:b.name,price:b.price,emoji:b.emoji});return true}}:undefined} onEnd={(score,won,stars)=>{
   if(game==='candy'){if(won){saveCandyLevel(match.level+1);saveCandyStars(match.level,stars)};setCandyPick(null);finish('candy',won?match.level:match.level-1,won?'★'.repeat(stars)+'☆'.repeat(3-stars)+' · '+score.toLocaleString()+' points!':'So close! '+score+' points. Try the level again.',{title:won?'Level '+match.level+' complete!':'Out of moves',coinScore:won?score:Math.round(score/2),scoreText:score+' points',won})}
   else finish('gems',score,'One minute of gem swapping!',{title:'Time’s up!'})
  }}/>
  :null
 const kept=readBlastSave()
 return <section className={'break-games'+(arcade?' is-arcade':'')} aria-label={arcade?'Arcade':'Break games with KONO'}>
  {!arcade&&<header><strong>🎮 Break time with KONO</strong><span role="timer" aria-label="Break time left">{over?'Break’s over':'Break: '+clock(left)}</span>{onClose&&<button type="button" onClick={onClose}>Close</button>}</header>}
  {over?<p className="break-over" role="status">That was a nice reset! KONO’s ready for the next session when you are. 📚</p>
  :<>{result&&<p className="break-result" role="status">{result}</p>}{arcade?<ArcadeLobby daily={daily} rounds={rounds} genre={genre} onGenre={setGenre} last={last} kept={kept?.score??null} onOpen={open}/>:<div className="break-game-list">{GAMES.map(g=>{const best=readBest(g.id);return <button type="button" key={g.id} onClick={()=>open(g.id)}><GameCover game={g.id}/><strong>{g.name}</strong><small>{g.id==='blast'&&kept?'Carry on your game ('+kept.score+' points so far)':g.id==='meow'&&meowLevel()>1?'Level '+meowLevel()+' is next':g.id==='candy'&&candyLevelNow()>1?'Level '+candyLevelNow()+' is next':g.how}</small>{best!==null&&<small className="break-best">{g.best(best)}</small>}</button>})}</div>}</>}
  {game&&!over&&info&&<GameScreen title={info.emoji+' '+info.name} tone="blast" game={game} sound={sound} result={ended}
   intro={{emoji:info.emoji,art:<GameCover game={game}/>,name:info.name,how:info.how,best:readBest(game)!==null?info.best(readBest(game)!):null,...(game==='blast'?{...(kept?{start:'Continue ('+kept.score+' points)',alt:{label:'New game',onClick:()=>begin('blast',true)}}:{}),extra:<BlastFacePicker onChange={setBlastFace}/>}:game==='meow'?{start:'Start level '+meowLevel()}:game==='candy'?{start:'Start level '+(candyPick??candyLevelNow()),extra:<CandyMap pick={candyPick??candyLevelNow()} onPick={setCandyPick}/>}:game==='last'?{start:'Play '+lastInfo.name,extra:<div className="mode-pick"><div role="group" aria-label="Ways to play">{MODES.map(m=><button type="button" key={m.id} aria-pressed={m.id===lastMode} onClick={()=>pickMode(m.id)}><i aria-hidden="true"><Suspense fallback={null}><ModeArt id={m.id}/></Suspense></i>{m.name}</button>)}<button type="button" className="box-switch" aria-pressed={boxes&&lastMode!=='golf'} disabled={lastMode==='golf'} onClick={flipBoxes}><i aria-hidden="true"><Suspense fallback={null}><ModeArt id="box"/></Suspense></i><span>Surprise boxes<small>{lastMode==='golf'?'Not in Mini Golf':boxes?'On: open one for a power':'Off'}</small></span></button></div><p>{lastInfo.how}</p></div>}:game==='mahjong'?{extra:<div className="mah-start"><div className="goal-pick" role="group" aria-label="How long">{[1,4].map(n=><button type="button" key={n} aria-pressed={mahHands===n} onClick={()=>setMahHands(n)}>{n===1?'Quick: one hand':'Long: four hands'}</button>)}</div><Suspense fallback={null}><MahjongTables/></Suspense></div>}:game==='seven'?{extra:<div className="goal-pick" role="group" aria-label="How long">{[100,200].map(n=><button type="button" key={n} aria-pressed={sevenGoal===n} onClick={()=>setSevenGoal(n)}>{n===100?'Quick: first to 100':'Long: first to 200'}</button>)}</div>}:game==='teeter'?{start:teeterPick==='cats'?'Start Cat drop':teeterPick==='race'?'Start the race':teeterPick==='daily'?'Play today’s tower':teeterPick==='puzzle'?'Start level '+teeterLevel():'Start',extra:<Suspense fallback={null}><TeeterModes pick={teeterPick} onPick={setTeeterPick} control={teeterCtl} onControl={pickControl} board={teeter?.board} skins={{owned:teeter?.skins??new Set<SkinId>(['pastel']),chosen:teeterSkin,onChoose:pickSkin,balance:coins?.balance,onBuy:teeter&&coins?buySkin:undefined}}/></Suspense>}:game==='paper'?{start:'Solo',alt:{label:'Team battle',onClick:()=>{setPaperMode('team');begin('paper')}}}:{})}}
   started={started||game==='beat'} onStart={()=>{if(game==='paper')setPaperMode('solo');begin(game)}} onEscape={()=>handle.current?.pause?.()??false} onRestart={game==='beat'?undefined:()=>begin(game,true)} onEnd={game==='beat'?undefined:()=>handle.current?.end()}
   onAgain={()=>begin(game,true)} onLeave={()=>{setGame(null);setEnded(null);setStarted(false)}}>
   {!arcade&&<p className="game-screen-timer" role="timer">{'Break: '+clock(left)}</p>}
   {playing}
  </GameScreen>}
 </section>
}

/** Sweet swap's level map: a winding path of levels, the ones you've beaten with their stars, the next one
 * glowing, and a few locked ahead. Tap any you've reached to play it (replaying keeps your place). */
const ROW=58,X=(n:number)=>[50,72,82,68,46,26,16,30][n%8]
function CandyMap({pick,onPick}:{pick:number;onPick:(n:number)=>void}){
 const now=candyLevelNow(),stars=candyStarsKept(),last=Math.max(now+3,8),levels=Array.from({length:last},(_,i)=>last-i)
 // Opens scrolled to the next level (the newest are at the top, the first at the bottom).
 const list=useRef<HTMLOListElement>(null)
 useEffect(()=>{const el=list.current,next=el?.querySelector<HTMLElement>('.is-next')?.closest('li');if(el&&next)el.scrollTop=next.offsetTop-el.clientHeight/2+next.offsetHeight/2},[])
 return <ol ref={list} className="candy-map" aria-label="Level map">
  {/* The path winding through the levels, behind them. */}
  <svg className="candy-map-path" viewBox={'0 0 100 '+levels.length*ROW} preserveAspectRatio="none" aria-hidden="true" style={{height:levels.length*ROW}}><polyline points={levels.map((n,i)=>X(n)+','+(i*ROW+ROW/2)).join(' ')}/></svg>
  {levels.map(n=>{const open=n<=now,s=stars[n]??0
   return <li key={n} style={{'--x':X(n)+'%'} as React.CSSProperties}>
    <button type="button" disabled={!open} aria-pressed={n===pick} aria-label={'Level '+n+(open?(s?', '+s+' star'+(s===1?'':'s'):n===now?', next':''):', locked')} className={(n===pick?'is-picked ':'')+(n===now?'is-next ':'')+(open?'':'is-locked')} onClick={()=>onPick(n)}>
     <b>{open?n:'🔒'}</b>{open&&n<now&&<small aria-hidden="true">{'★'.repeat(s)+'☆'.repeat(3-s)}</small>}
    </button>
   </li>})}
 </ol>
}

/** The arcade's lobby (KONO Town › Arcade and the world map's): a marquee with today's coin rounds as tokens,
 * today's pick, shelves by kind, and a cabinet for each game with its best score. Only the cabinets carry a
 * game's name, so each game has one button to open it. */
function ArcadeLobby({daily,rounds,genre,onGenre,last,kept,onOpen}:{daily:Daily|null;rounds?:{left:number;of:number};genre:string;onGenre:(g:string)=>void;last:Game|null;kept:number|null;onOpen:(g:Game)=>void}){
 const pick=pickOfDay(),shelf=GENRES.find(g=>g.id===genre)??GENRES[0]
 const shown=GAMES.filter(g=>shelf.id==='all'||shelf.games.includes(g.id))
 const note=(g:Game)=>g==='blast'&&kept!==null?'Carry on your game ('+kept+' points so far)':g==='meow'&&meowLevel()>1?'Level '+meowLevel()+' is next':g==='candy'&&candyLevelNow()>1?'Level '+candyLevelNow()+' is next':null
 return <div className="arcade-lobby">
  <header className="arcade-marquee">
   <span className="arcade-sign" aria-hidden="true"><b>KONO</b> ARCADE</span>
   {rounds&&<span className="arcade-tokens" role="img" aria-label={rounds.left+' of '+rounds.of+' coin rounds left today'}>{Array.from({length:rounds.of},(_,i)=><i key={i} className={i<rounds.left?'is-on':''}/>)}<small aria-hidden="true">{rounds.left?<><strong>{rounds.left} of {rounds.of}</strong> coin rounds left</>:'Just for fun now'}</small></span>}
  </header>
  <section className="arcade-pick" aria-label="Today’s pick">
   <span className="arcade-pick-art" aria-hidden="true"><GameCover game={pick.id}/></span>
   <div><small>Today’s pick</small><strong>{pick.emoji} {pick.name}</strong><p>{pick.how}</p><span className={'arcade-challenge'+(daily?.day===dayKey()?' is-done':'')}>{daily?.day===dayKey()?'✓ Today’s challenge done':'🎯 Challenge: reach '+pick.best(CHALLENGE[pick.id]).replace(/^Best: /,'')}{challengeDays(daily)>0&&<b> · 🌟 {challengeDays(daily)} in all</b>}</span><button type="button" className="arcade-pick-play" aria-label="Play today’s pick" onClick={()=>onOpen(pick.id)}>▶ Play</button></div>
  </section>
  <section className="arcade-trophies" aria-label="Trophy shelf" tabIndex={0}><small>Trophies <b>{GAMES.reduce((n,g)=>n+trophyOf(g.id,readBest(g.id))+1,0)}/{GAMES.length*3}</b></small><ul>{GAMES.map(g=>{const t=trophyOf(g.id,readBest(g.id));return <li key={g.id} className={t<0?'is-empty':''} title={g.name+': '+(t<0?'no trophy yet (bronze at '+g.best(TROPHIES[g.id][0]).replace(/^Best: /,'')+')':['Bronze','Silver','Gold'][t]+(t<2?' (next at '+g.best(TROPHIES[g.id][t+1]).replace(/^Best: /,'')+')':''))} aria-label={g.name+': '+(t<0?'no trophy yet':['bronze','silver','gold'][t]+' trophy')}><span aria-hidden="true">{t<0?g.emoji:MEDALS[t]}</span></li>})}</ul></section>
  <div className="arcade-shelves" role="group" aria-label="Kinds of games">{GENRES.map(g=><button type="button" key={g.id} aria-pressed={genre===g.id} onClick={()=>onGenre(g.id)}>{g.label}</button>)}</div>
  <div className="break-game-list arcade-cabinets">{shown.map(g=>{const best=readBest(g.id),n=note(g.id);return <button type="button" key={g.id} className={(g.id===pick.id?'is-pick':'')+(g.id===last?' is-last':'')} onClick={()=>onOpen(g.id)}>
   <span className="arcade-screen"><GameCover game={g.id}/>{g.id===pick.id&&<em className="arcade-badge">Today</em>}{g.id===last&&g.id!==pick.id&&<em className="arcade-badge is-last">Last played</em>}</span>
   <strong>{g.name}</strong><span className="arcade-genre">{genreOf(g.id)}</span>
   {n?<small className="arcade-next">{n}</small>:<><span className="sr-only">{g.how}</span>{best!==null?<small className="break-best">{trophyOf(g.id,best)>=0?MEDALS[trophyOf(g.id,best)]:'🏆'} {g.best(best)}</small>:<small className="arcade-new">Not played yet</small>}</>}
  </button>})}</div>
 </div>
}
