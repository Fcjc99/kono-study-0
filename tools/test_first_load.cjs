// Budgets for what a first visit downloads before the Sanctuary shows (checks the production build in
// dist/client, so run after `npm run build`). Measured on a slow-4G phone when these were set:
// splash at 0.3s, Sanctuary at 2.2s, island picture at 2.9s, live island at 4.7s.
// Startup JS was raised from 170 KB to 220 KB (most players are on newer iPhones and Androids), then
// brought back to 200 KB once the declutter took it under 190 KB.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const ROOT=path.join(__dirname,'..'),CLIENT=path.join(ROOT,'dist','client')

if(!fs.existsSync(path.join(CLIENT,'index.html'))){console.error('No build in dist/client: run `npm run build` first.');process.exit(1)}
const html=fs.readFileSync(path.join(CLIENT,'index.html'),'utf8')
const gz=file=>zlib.gzipSync(fs.readFileSync(path.join(CLIENT,file)),{level:9}).length
const kb=n=>(n/1024).toFixed(1)+' KB'

let passed=0
const test=(name,fn)=>{fn();passed++;console.log('PASS',name)}

const scripts=[...html.matchAll(/<script type="module" crossorigin src="\/([^"]+)"/g)].map(m=>m[1])
const preloads=[...html.matchAll(/<link rel="modulepreload" crossorigin (fetchpriority="low" )?href="\/([^"]+)"/g)]
const startupJs=[...scripts,...preloads.filter(m=>!m[1]).map(m=>m[2])]
const signIn=preloads.filter(m=>m[1]).map(m=>m[2])
const sheets=[...html.matchAll(/<link rel="stylesheet" crossorigin href="\/([^"]+)"/g)].map(m=>m[1])

test('the startup scripts fit in 200 KB gzipped, and heavy tools (Phaser, PDF, OCR, picture export) aren’t among them',()=>{
 const total=startupJs.reduce((sum,f)=>sum+gz(f),0)
 console.log('  startup JS:',kb(total),'in',startupJs.length,'files')
 assert.ok(total<=200*1024,'startup JS is '+kb(total)+'; lazy-load what the Sanctuary doesn’t need (see src/lazyPanel.tsx)')
 for(const heavy of ['phaser','pdf','jspdf','html2canvas','tesseract','Stage0Scene','StudyPlanner','SanctuaryBuild-'])assert.ok(!startupJs.some(f=>f.includes(heavy)),heavy+' is in the startup download')
})

test('the stylesheet fits in 85 KB gzipped and imports nothing from other sites (Google Fonts would block the first paint)',()=>{
 assert.equal(sheets.length,1)
 const size=gz(sheets[0]),css=fs.readFileSync(path.join(CLIENT,sheets[0]),'utf8')
 console.log('  startup CSS:',kb(size))
 assert.ok(size<=85*1024,'startup CSS is '+kb(size))
 assert.ok(!/@import\s+url\(\s*['"]?https?:/i.test(css),'the CSS @imports another site; load it from src/main.tsx instead')
})

// The startup CSS grew by stacking overrides (!important and :not(#x) boosters to win specificity fights). These
// numbers may only go down: lower them when a cleanup removes some, never raise them.
const MAX_IMPORTANT=2869,MAX_ID_BOOSTERS=773
test('the startup CSS adds no new !important or :not(#x) specificity boosters (the cleanup ratchet)',()=>{
 const css=fs.readFileSync(path.join(CLIENT,sheets[0]),'utf8'),important=(css.match(/!important/g)||[]).length,boosters=(css.match(/:not\(#/g)||[]).length
 console.log('  startup CSS: '+important+' !important, '+boosters+' :not(#x) boosters')
 assert.ok(important<=MAX_IMPORTANT,important+' !important in the startup CSS (limit '+MAX_IMPORTANT+'): use a design token or a cleaner selector instead')
 assert.ok(boosters<=MAX_ID_BOOSTERS,boosters+' :not(#x) boosters in the startup CSS (limit '+MAX_ID_BOOSTERS+')')
})

test('a splash is in the page itself and the stylesheet comes after it, so something shows before any download finishes',()=>{
 const root=html.indexOf('<div id="root">'),sheet=html.indexOf('<link rel="stylesheet"')
 assert.ok(root>0&&sheet>root,'the stylesheet should come after #root')
 // …after #root closes, not inside it: React replaces #root's contents, which would drop the sheet.
 // (vite.config.ts finds the splash's end at its first </div>, so the splash itself has no <div>.)
 assert.equal((html.slice(root,sheet).match(/<div/g)??[]).length,1,'the splash has a <div> inside, so the stylesheet landed inside #root')
 assert.match(html.slice(root,sheet),/Opening your study plan/)
 assert.ok(!html.slice(0,html.indexOf('</head>')).includes('rel="stylesheet"'),'a stylesheet in <head> holds back the splash')
})

test('the sign-in code downloads alongside the main script (low priority), not after it',()=>{
 assert.equal(signIn.length,1)
 assert.match(signIn[0],/supabaseRemote-/)
 const size=gz(signIn[0])
 console.log('  sign-in:',kb(size))
 assert.ok(size<=65*1024,'sign-in code is '+kb(size))
})

test('every KONO pose the empty states use is in the build',()=>{
 const src=fs.readFileSync(path.join(ROOT,'src','components','KonoEmpty.tsx'),'utf8')
 const poses=src.match(/pose\?:([^;]+);/)[1].match(/'([a-z]+)'/g).map(x=>x.slice(1,-1))
 assert.ok(poses.includes('sit'))
 for(const pose of poses)assert.ok(fs.existsSync(path.join(CLIENT,'garden','kono',pose+'.webp')),pose+'.webp missing from the build (tools/public-allowlist.json)')
})
test('the island shows a small picture first (the full one and Phaser load behind it)',()=>{
 const card=fs.readFileSync(path.join(ROOT,'src','components','GardenCard.tsx'),'utf8')
 assert.match(card,/-poster\.webp/)
 // The seasonal islands (Halloween, winter, spring, end of semester) have their own pictures too.
 for(const folder of ['','halloween-v2','winter','spring','semester'])for(const phase of ['morning','afternoon','evening','night']){
  const file=path.join(CLIENT,'garden','terrace-23.0',folder,phase+'-poster.webp')
  assert.ok(fs.existsSync(file),(folder?folder+' ':'')+phase+' poster missing from the build (tools/public-allowlist.json)')
  assert.ok(fs.statSync(file).size<=60*1024,(folder?folder+' ':'')+phase+' poster is '+kb(fs.statSync(file).size))
  if(folder)assert.ok(fs.existsSync(path.join(CLIENT,'garden','terrace-23.0',folder,phase+'.webp')),folder+' '+phase+' map missing from the build')
 }
})

test('offline: the service worker precaches the sign-in code and the island, and matches cached files whatever their Vary header',()=>{
 const sw=fs.readFileSync(path.join(CLIENT,'sw.js'),'utf8')
 const list=JSON.parse(sw.match(/const PRECACHE=(\[.*\])/)[1])
 for(const name of ['supabaseRemote-','Stage0Scene-','phaser'])assert.ok(list.some(f=>f.includes(name)),name+' is not precached')
 for(const file of [...startupJs,...sheets])assert.ok(list.includes('/'+file),file+' is not precached')
 assert.ok(!/caches\.match\((?![^)]*ignoreVary:true)[^)]*\)/.test(sw),'every cache lookup needs ignoreVary')
 // Opening the app never waits on a slow network for ever: after 3.5 s the saved page opens.
 assert.match(sw,/request\.mode==='navigate'[\s\S]*Promise\.race\(\[net,new Promise\(resolve=>setTimeout\(resolve,3500,null\)\)\]\)/,'a slow network falls back to the saved page')
})

test('the opening animation is in the page, before #root, and the site\'s security policy allows its one inline script by hash',()=>{
 const splash=html.indexOf('id="kono-splash"'),root=html.indexOf('<div id="root">')
 assert.ok(splash>0&&splash<root,'the splash should come before #root')
 const inline=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1])
 assert.equal(inline.length,1)
 const hash="'sha256-"+require('node:crypto').createHash('sha256').update(inline[0]).digest('base64')+"'"
 const csp=JSON.parse(fs.readFileSync(path.join(ROOT,'vercel.json'),'utf8')).headers.flatMap(h=>h.headers).find(h=>h.key==='Content-Security-Policy').value
 assert.ok(csp.includes(hash),'index.html\'s inline script changed: put '+hash+' in vercel.json\'s script-src (replacing the old hash)')
 // …and the pictures it shows are in the build.
 for(const m of html.matchAll(/\/landing\/[\w-]+\.webp/g))assert.ok(fs.existsSync(path.join(CLIENT,m[0])),m[0]+' missing from the build (tools/public-allowlist.json)')
})

test('one game\'s stylesheet never restyles every game\'s screen (a bare .game-screen-body outside break-games.css stretched all the start cards)',()=>{
 const dir=path.join(ROOT,'src','components')
 for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.css')&&f!=='break-games.css')){
  const css=fs.readFileSync(path.join(dir,f),'utf8').replace(/\/\*[\s\S]*?\*\//g,'')
  for(const m of css.matchAll(/\.game-screen-body(?![-\w])(?!:has\()(?!>)/g))assert.fail(f+' styles .game-screen-body for every game; scope it with :has(>.your-game)')
 }
})

console.log(`${passed}/10 first-load groups passed.`)
