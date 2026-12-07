// Game schedules (store/gameSchedule): league, team, table, day-heading and email layouts; your team only; home/away; places; moved games.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),ts=require('typescript')
const root=path.resolve(__dirname,'..'),cache=new Map(),{randomUUID}=require('node:crypto')
function load(relative){
 const file=path.resolve(root,relative)
 if(cache.has(file))return cache.get(file).exports
 const module={exports:{}};cache.set(file,module)
 const requireLocal=name=>name.endsWith('.css')?{}:name.startsWith('.')?load(path.resolve(path.dirname(file),name+(path.extname(name)?'':fs.existsSync(path.resolve(path.dirname(file),name+'.ts'))?'.ts':'.tsx'))):require(name)
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,{module,exports:module.exports,require:requireLocal,Date,Intl,Set,Map,Math,JSON,structuredClone,TextEncoder,crypto:{randomUUID},console,window:{addEventListener(){},removeEventListener(){},dispatchEvent(){}},Event:class{}})
 return module.exports
}
const {readGames,planGames,saveGames,gameTitle}=load('src/store/gameSchedule.ts'),model=load('src/store/model.ts')
const plain=x=>JSON.parse(JSON.stringify(x))
const brief=r=>plain(r.games.map(g=>[g.date,g.time??'',g.home===undefined?'?':g.home?'H':'A',g.opponent,g.place]))
const today='2026-03-01'
const league=`Spring Soccer U10 Girls - The first team listed is the home team
Sat 4/11 9:00 AM Field 3 Tigers v Hawks
Sat 4/11 9:45 AM Field 3 Sharks v Comets
Sat 4/18 10:30 AM Field 1 Comets v Tigers
Sat 4/18 9:00 AM Field 2 Hawks v Sharks
Tue 4/21 6:00 PM Field 1 Tigers vs. Sharks
Sat 4/25 9:00 AM Riverside Park Hawks v Tigers`
// A league schedule: every team's games, so it asks whose team, then keeps only that team's.
let r=readGames(league,{today});assert.equal(r.needsTeam,true);assert.deepEqual(plain(r.teams).sort(),['Comets','Hawks','Sharks','Tigers']);assert.equal(r.games.length,0)
assert.deepEqual(brief(readGames(league,{today,team:'tigers'})),[['2026-04-11','09:00','H','Hawks','Field 3'],['2026-04-18','10:30','A','Comets','Field 1'],['2026-04-21','18:00','H','Sharks','Field 1'],['2026-04-25','09:00','A','Hawks','Riverside Park']])
// A team's own schedule: vs is home, @ and at are away, byes are skipped, places after "at" or in brackets.
assert.deepEqual(brief(readGames(`Varsity Basketball 2026
vs. Hanover — Tue 3/10 4:00pm
@ Wildcats  Thu 3/12 6:30 PM
Sat March 14 vs Rockets 10am at Lincoln Gym
BYE 3/17
3/19 7pm at Eagles (Eagle Arena)`,{today})),[['2026-03-10','16:00','H','Hanover',''],['2026-03-12','18:30','A','Wildcats',''],['2026-03-14','10:00','H','Rockets','Lincoln Gym'],['2026-03-19','19:00','A','Eagles','Eagle Arena']])
// A table copied a cell per line.
assert.deepEqual(brief(readGames('TEAM GAME SCHEDULE\nDATE\nTIME\nTEAM / OPPONENT\nHOME / AWAY\nTue, 9/8\n4:00 PM\nSilver Lake Regional HS\nAWAY\nThu, 9/10\n4:00 PM\nNorth Quincy High School\nHOME',{today:'2026-08-20'})),[['2026-09-08','16:00','A','Silver Lake Regional HS',''],['2026-09-10','16:00','H','North Quincy High School','']])
// A day heading with games under it; the field after a team stays the field.
assert.deepEqual(brief(readGames('Saturday, April 11\n9:00 Tigers v Hawks Field 2\n10:15 Sharks v Tigers Field 1\nSaturday, April 18\n9:00 Comets v Sharks Field 2\n11:30 Tigers @ Comets',{today,team:'Tigers'})),[['2026-04-11','09:00','H','Hawks','Field 2'],['2026-04-11','10:15','A','Sharks','Field 1'],['2026-04-18','11:30','A','Comets','']])
// A coach's email: "Game 1:", "at 8:30am", "(arrive early)" and other lines are left out.
assert.deepEqual(brief(readGames("Hi parents! Here's the updated schedule for the Lightning:\nGame 1: Saturday April 11 at 8:30am vs Thunder, Field 4 (arrive 30 min early)\nGame 2: Sunday April 12 at 1pm vs Storm, Field 2\nPractice is moved to Wednesday this week.",{today})),[['2026-04-11','08:30','H','Thunder','Field 4'],['2026-04-12','13:00','H','Storm','Field 2']])
// Day/month dates, and a date with its year.
assert.deepEqual(brief(readGames('11/4 10am vs Hawks\n2027-ish 5/1/2027 9am @ Owls',{today,order:'dmy'})).map(g=>g[0]),['2026-04-11','2027-01-05'])
// Saving: new games for the kid, titled vs/@, an hour long by default; the same game again is already there;
// a moved one (same opponent that day, new time) is updated, not doubled.
const d=model.createFreshData(),pid=d.activeProfileId
d.kids=[{id:'mia',profileId:pid,name:'Mia',color:'#7ca982'}]
const games=readGames(league,{today,team:'Tigers'}).games
let plans=planGames(d,pid,games,'mia');assert.ok(plans.every(p=>p.status==='new'))
let saved=saveGames(d,pid,plans,{sport:'Soccer',kidId:'mia',minutes:75})
const mine=saved.calendarEvents.filter(e=>e.kind==='sports')
assert.equal(mine.length,4);assert.deepEqual(plain(mine.map(e=>e.title)),['Soccer vs Hawks','Soccer @ Comets','Soccer vs Sharks','Soccer @ Hawks'])
assert.deepEqual(plain([mine[0].time,mine[0].endTime,mine[0].location,mine[0].kidId]),['09:00','10:15','Field 3','mia'])
assert.ok(planGames(saved,pid,games,'mia').every(p=>p.status==='same'))
// Another kid's games don't count as already there.
assert.ok(planGames(saved,pid,games,undefined).every(p=>p.status==='new'))
const moved=readGames(league.replace('Sat 4/18 10:30 AM Field 1 Comets v Tigers','Sat 4/18 1:00 PM Field 4 Comets v Tigers'),{today,team:'Tigers'}).games
plans=planGames(saved,pid,moved,'mia');assert.deepEqual(plain(plans.map(p=>p.status)),['same','moved','same','same']);assert.equal(plans[1].was,'10:30')
saved=saveGames(saved,pid,plans,{sport:'Soccer',kidId:'mia',minutes:60})
const comets=saved.calendarEvents.filter(e=>e.title==='Soccer @ Comets')
assert.equal(comets.length,1);assert.deepEqual(plain([comets[0].time,comets[0].endTime,comets[0].location]),['13:00','14:00','Field 4'])
assert.equal(gameTitle('',{opponent:'Owls',home:false}),'Game @ Owls')
// Not games: nothing.
assert.equal(readGames('Practice is moved to Wednesday.\nBring water!',{today}).games.length,0)
// KONO's AI reading a grid ("1 v 6" with a key of team names): its answer becomes plain lines the reader takes.
const ai=load('src/store/gameScheduleAi.ts')
const answer=JSON.stringify({games:[
 {date:'4/11',time:'9:00 AM',home:'Tigers',away:'Hawks',place:'Field 3'},
 {date:'4/11',time:'10:30 AM',home:'Sharks',away:'Comets',place:'Field 3'},
 {date:'4/18/2026',time:'9:00',home:'Comets',away:'Tigers',place:'Riverside Park (North)'},
 {date:'4/25',time:null,opponent:'Owls',homeOrAway:'away',place:null},
 {date:'someday',home:'X',away:'Y'},{date:'4/30',home:'Only one'},'junk']})
const parsed=ai.parseGames('```json\n'+answer+'\n```')
assert.equal(parsed.length,4)
const lines=ai.gameLines(parsed)
assert.equal(lines.split('\n')[0],'4/11 9:00 AM Tigers v Hawks (Field 3)')
assert.equal(lines.split('\n')[3],'4/25 @ Owls')
assert.deepEqual(brief(readGames(lines.split('\n').slice(0,3).join('\n'),{today,team:'Tigers'})),[['2026-04-11','09:00','H','Hawks','Field 3'],['2026-04-18','09:00','A','Comets','Riverside Park North']])
assert.throws(()=>ai.parseGames('not json'),/couldn’t read/)
assert.throws(()=>ai.parseGames('{"nope":1}'),/No games/)
assert.match(ai.gamePrompt('2026-03-01'),/team names[\s\S]*2026-03-01/)
console.log('game schedules: ok')
