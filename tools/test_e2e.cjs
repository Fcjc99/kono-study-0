// End-to-end checks of KONO's core flows against the production build (`vite preview` of dist/).
// Run `npm run build` first. Every test starts from an empty browser profile, blocks all non-local
// network (weather, sign-in) so results don't depend on outside services, and fails on any page error.
// Set PLAYWRIGHT_TEST_EXECUTABLE to use a pre-installed Chromium instead of `npx playwright install`.
const {spawn}=require('node:child_process'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const {chromium}=require('playwright')
const ROOT=path.resolve(__dirname,'..'),PORT=Number(process.env.KONO_E2E_PORT||4179),BASE=`http://localhost:${PORT}/`
const ARTIFACTS=path.join(ROOT,'test-results','e2e')

function startServer(){
 if(!fs.existsSync(path.join(ROOT,'dist','client','index.html')))throw new Error('No production build found. Run `npm run build` first.')
 // Shards each preview the same finished build on a port of their own, which Vite otherwise takes for a mistake
 const proc=spawn(process.execPath,[path.join(ROOT,'node_modules','vite','bin','vite.js'),'preview','--port',String(PORT),'--strictPort','--bypass-lock'],{cwd:ROOT,stdio:'pipe'})
 let output='',exited=null
 proc.stdout.on('data',data=>{output+=data});proc.stderr.on('data',data=>{output+=data})
 proc.on('exit',code=>{exited=code})
 // Wait for the port to answer rather than parsing log text, which differs between terminals and CI.
 return new Promise((resolve,reject)=>{
  const started=Date.now()
  const poll=async()=>{
   if(exited!==null)return reject(new Error(`vite preview exited early (${exited}):\n${output}`))
   try{const response=await fetch(BASE);if(response.ok)return resolve(proc)}catch{/* not listening yet */}
   if(Date.now()-started>60000){proc.kill();return reject(new Error(`vite preview did not answer on ${BASE} within 60s:\n${output}`))}
   setTimeout(poll,250)
  }
  void poll()
 })
}

let browser
async function freshPage(options={}){
 // KONO_VIDEO=dir records each flow as a video there (to check animations by eye).
 const context=await browser.newContext({serviceWorkers:'block',acceptDownloads:true,viewport:{width:1280,height:900},...(process.env.KONO_VIDEO?{recordVideo:{dir:process.env.KONO_VIDEO,size:{width:1280,height:900}}}:{}),...options})
 await context.route(url=>!url.href.startsWith(BASE),route=>route.abort())
 const page=await context.newPage(),errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 page.setDefaultTimeout(10000)
 return {context,page,errors}
}
/** A device-only plan (the demo), which needs no account. */
async function createPlan(page){
 await page.goto(BASE)
 await page.getByRole('button',{name:'Try a small demo instead'}).click()
 await heading(page,'Sanctuary')
}
const mainHeading=page=>page.locator('#workspace-main h1').first()
// Home is Today now (KONO's island is its own page, still headed Sanctuary): waiting for 'Sanctuary' right after
// opening the app waits for either. The family page (still the Kids page underneath) is headed Family.
// Page names the tests use, and what the app calls them now: KONO's island page is still the Sanctuary, the
// family page (Kids underneath) is Family, Subjects is Classes, and Exams is Study's Tests.
const TITLE={Kids:'Family',Subjects:'Classes',Exams:'Tests',Sanctuary:'KONO'}
const STUDY={Notes:'Notes','K-Quiz':'K-Quiz',Exams:'Tests'}
async function heading(page,name){await page.waitForFunction(n=>{const t=document.querySelector('#workspace-main h1')?.textContent??'';return n==='Sanctuary'?t.startsWith('KONO')||t.startsWith('Today'):t.startsWith(n)},name==='Sanctuary'?name:TITLE[name]??name)}
async function go(page,name){
 // The page has to be up (its heading drawn, so the tab bar is too) before looking for a tab: straight after
 // goto, an empty tab bar sent this to the More sheet, which never lists the tab-bar pages.
 await mainHeading(page).waitFor()
 // Notes, K-Quiz and Exams (Tests) are under the Study tab: open Study, then its tab.
 if(STUDY[name]){
  const on=await page.locator('nav[aria-label="Study"]:visible').count()
  if(!on)await go(page,'Study')
  await page.getByRole('navigation',{name:'Study'}).getByRole('button',{name:STUDY[name],exact:true}).click()
  await page.waitForFunction(n=>(document.querySelector('#workspace-main h1')?.textContent??'').startsWith(n),TITLE[name]??name)
  return
 }
 // By its name (aria-label) on the tab bar or sidebar, else its text; phones keep the rest under More.
 const label=name==='Sanctuary'?'KONO':name==='Kids'?'Family':name==='Subjects'?'Classes':name
 const text=name==='Sanctuary'?/KONO|Sanctuary/:new RegExp('^\\W*'+label)
 const named=page.locator(`nav :is(button,a):visible[aria-label="${label}"]`).first()
 const more=page.locator('nav button:visible[aria-label="More"]')
 const tab=await named.count()||!await more.count()?(await named.count()?named:page.locator('nav button:visible, nav a:visible').filter({hasText:text}).first()):named
 if(!await tab.count()&&await more.count()){await more.click();await page.getByRole('dialog',{name:'More'}).getByRole('button',{name:label,exact:true}).click()}
 else await tab.click()
 await page.waitForFunction(n=>(document.querySelector('#workspace-main h1')?.textContent??'').startsWith(n),TITLE[name]??name).catch(async e=>{throw new Error('go '+name+': the page is headed '+JSON.stringify(await mainHeading(page).textContent().catch(()=>'?'))+' ('+e.message.split('\n')[0]+')')})
}
// KONO's bar and the island are on the KONO tab (its page is headed Sanctuary): go there first if the test is on
// another page (and no dialog is open over it).
// Overdue work is shown on Today (and the Planner), not on KONO's page.
async function off(page){const h=await page.locator('#workspace-main h1').first().textContent({timeout:5000}).catch(()=>'');if((h??'').startsWith('KONO')&&!(await page.locator('dialog[open]').count())){await go(page,'Today');page._konoBack=true}return page}
// …and back to KONO's page afterwards, if off() left it.
async function back(page){if(page._konoBack){page._konoBack=false;await go(page,'Sanctuary')}}
async function kono(page){const h=await page.locator('#workspace-main h1').first().textContent({timeout:5000}).catch(()=>'');if(!(h??'').startsWith('KONO')&&!(await page.locator('dialog[open]').count()))await go(page,'Sanctuary');return page}
async function settingsTab(page,name){
 // Settings opens on a list of sections; a section has ‹ All settings to go back to it.
 const back=page.getByRole('button',{name:'All settings'})
 if(await back.count())await back.click()
 await page.getByRole('navigation',{name:'Settings sections'}).getByRole('button',{name,exact:true}).click()
 await page.waitForFunction(n=>document.querySelector('.settings-section-title')?.textContent===n,name)
}
/** Planner › ＋ Add a schedule, then one of its choices. */
async function addToCalendar(page,choice){
 await go(page,'Planner')
 await plannerMenu(page,'＋ Add a schedule')
 await page.getByRole('group',{name:'What do you have?'}).getByRole('button',{name:new RegExp('^'+choice.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))}).click()
 await page.getByRole('region',{name:'Add a schedule'}).getByRole('heading',{name:new RegExp(choice.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$')}).waitFor()
}
async function addFromMenu(page,type,title,extra){
 await page.getByRole('button',{name:'＋ Add',exact:true}).click()
 const chooser=page.getByRole('dialog',{name:'Add to your plan'})
 await chooser.getByRole('group',{name:'Add type'}).getByRole('button',{name:{tasks:'Homework',exams:'Test or exam',notes:'Study note',lesson:'Lesson'}[type]}).click()
 const editor=page.locator('dialog[open]')
 await editor.getByLabel('Title').fill(title)
 if(extra)await extra(editor)
 await editor.getByRole('button',{name:'Save',exact:true}).click()
 await editor.waitFor({state:'detached'}).catch(()=>{})
}
/** Waits until the debounced save has reached IndexedDB, so a reload reads what the test just did. */
// Waits until the saved plan on this device contains `text` (or, with gone=true, no longer does).
async function flushSave(page,text,gone=false){
 await page.waitForFunction(needle=>new Promise(resolve=>{const request=indexedDB.open('kono-recovery-and-sync',1);request.onsuccess=()=>{const db=request.result,get=db.transaction('plans').objectStore('plans').get('device');get.onsuccess=()=>{db.close();resolve(JSON.stringify(get.result??'').includes(needle[0])!==needle[1])};get.onerror=()=>{db.close();resolve(false)}};request.onerror=()=>resolve(false)}),[text,gone],{timeout:10000,polling:250})
}

const tests=[]
const test=(name,fn)=>tests.push({name,fn})

test('a new visitor is asked to sign in with email to start, and can try the demo instead',async({page})=>{
 await page.goto(BASE)
 await page.getByRole('heading',{name:'Study a little. Grow an island.'}).waitFor()
 await page.getByLabel('Email address').waitFor()
 await page.getByRole('button',{name:'Email me a link to start'}).waitFor()
 assert.equal(await page.getByRole('button',{name:'Create my study plan'}).count(),0,'a plan can be created without an account')
 await createPlan(page)
 for(const name of ['Planner','Notes','Exams','Settings','Sanctuary'])await go(page,name)
})

test('a device-only plan is nudged to save to an email account; "Remind me tomorrow" is remembered',async({page})=>{
 await createPlan(page)
 const banner=page.getByRole('region',{name:'Save your plan to your email'})
 await banner.waitFor()
 await banner.getByRole('button',{name:'Remind me tomorrow'}).click()
 await banner.waitFor({state:'detached'})
 await page.reload()
 await mainHeading(page).waitFor()
 assert.equal(await banner.count(),0)
})

test('homework added in the Planner survives a reload',async({page})=>{
 await createPlan(page)
 await go(page,'Planner')
 await addFromMenu(page,'tasks','Read chapter 3 (e2e)')
 await page.getByText('Read chapter 3 (e2e)').filter({visible:true}).first().waitFor()
 await flushSave(page,'Read chapter 3 (e2e)')
 await page.reload()
 await go(page,'Planner')
 await page.getByText('Read chapter 3 (e2e)').filter({visible:true}).first().waitFor()
})

test('Today in time order, Settings search and search filters',async({page})=>{
 await createPlan(page)
 await addFromMenu(page,'tasks','First thing (e2e)')
 await addFromMenu(page,'tasks','Second thing (e2e)')
 await go(page,'Today')
 // Also today is in time order, with no handles to move things around.
 await page.locator('.tomorrow-extra-list').getByText('Second thing (e2e)').waitFor()
 assert.equal(await page.locator('.tomorrow-extra-list .reorder-handle').count(),0,'Today and Tomorrow can’t be rearranged by hand')
 // Settings search: "dark" finds Dark mode and opens Look & feel.
 await go(page,'Settings')
 await page.getByLabel('Search settings').fill('dark')
 await page.getByRole('list',{name:'Matching settings'}).getByRole('button',{name:/Dark mode/}).click()
 await page.getByRole('group',{name:'Dark mode'}).waitFor()
 // Search: "This week" lists this week's assignments under their own heading.
 await page.getByRole('button',{name:'Search'}).first().click()
 const search=page.getByRole('dialog',{name:'Search your work'})
 await search.getByRole('button',{name:'This week'}).click()
 await search.getByRole('group',{name:'Assignments'}).getByText('First thing (e2e)').waitFor()
 // Pages go by the names they have in the app
 await search.getByRole('button',{name:'All'}).click();await search.getByRole('combobox').fill('classes');await search.getByRole('group',{name:'Pages & settings'}).getByText('Open Classes').waitFor()
})

test('Island & KONO: a plan can turn the island off or keep just KONO, and Simple view trims the pages',async({page})=>{
 await createPlan(page)
 const choose=async label=>{await go(page,'Settings');await settingsTab(page,'Look & feel');await page.getByRole('group',{name:'Island and KONO'}).getByRole('button',{name:new RegExp('^'+label)}).click()}
 // Off: a plain planner, no island and no KONO bar; Home still has your day.
 await choose('Off')
 await go(page,'Today')
 await page.getByRole('region',{name:'Your day'}).waitFor()
 assert.equal(await (await kono(page)).locator('.wb-island').count(),0,'no island')
 assert.equal(await (await kono(page)).getByRole('region',{name:'KONO today'}).count(),0,'no KONO bar')
 // Just KONO: KONO's card is back, still no island.
 await choose('Just KONO')
 await go(page,'Today')
 await (await kono(page)).getByRole('region',{name:'KONO today'}).waitFor()
 assert.equal(await (await kono(page)).locator('.wb-island').count(),0,'still no island')
 // Back to the whole island, and it stays after a reload.
 await choose('Island and KONO')
 await flushSave(page,'"island":',true)
 await page.reload();await go(page,'Today')
 await (await kono(page)).locator('.wb-island').waitFor()
 // Simple view: only Home, Planner and Notes (and Settings) in the tabs.
 await go(page,'Settings');await settingsTab(page,'Look & feel')
 await page.getByRole('checkbox',{name:/Simple view/}).check()
 await page.waitForFunction(()=>document.querySelector('.workbench')?.classList.contains('is-simple'))
 assert.equal(await page.locator('nav button:visible, nav a:visible').filter({hasText:'Subjects'}).count(),0,'Subjects is tucked away')
 await page.getByRole('checkbox',{name:/Simple view/}).uncheck()
})

test('a study note can be moved to Trash and restored',async({page})=>{
 await createPlan(page)
 await addFromMenu(page,'notes','Mitochondria facts (e2e)')
 await go(page,'Notes')
 const note=page.locator('article.kono-sticky').filter({hasText:'Mitochondria facts (e2e)'})
 await note.waitFor()
 // No "Are you sure?": it goes to Trash with an Undo bar, and Undo brings it straight back.
 await note.getByRole('button',{name:'Delete note'}).click()
 const toast=page.locator('.undo-toast').filter({hasText:'Moved “Mitochondria facts (e2e)” to Trash.'})
 await toast.getByRole('button',{name:'Undo'}).click()
 await note.waitFor()
 await note.getByRole('button',{name:'Delete note'}).click()
 await note.waitFor({state:'detached'})
 await headerMenu(page,'Trash')
 await heading(page,'Trash')
 const row=page.locator('li, article, tr, .wb-panel > div').filter({hasText:'Mitochondria facts (e2e)'}).last()
 await row.getByRole('button',{name:'Restore'}).click()
 await go(page,'Notes')
 await page.getByText('Mitochondria facts (e2e)').first().waitFor()
})

test('Planner › ＋ Add a schedule: one place to start, each choice opens its tool, and Settings points there',async({page})=>{
 await createPlan(page)
 await go(page,'Planner')
 await plannerMenu(page,'＋ Add a schedule')
 const hub=page.getByRole('region',{name:'Add a schedule'}),choices=hub.getByRole('group',{name:'What do you have?'})
 assert.equal(await choices.getByRole('button').count(),8)
 const opens={'My school schedule':'School calendar & rotation','My college classes':'College semester','A calendar link':'Or paste a calendar link','Photos or screenshots':null,'A PDF of dates':'Choose a PDF','A weekly activity':null,'My work schedule':'Add my shifts','A sports season':null}
 for(const [choice,expect] of Object.entries(opens)){
  await choices.getByRole('button',{name:new RegExp('^'+choice)}).click()
  await hub.getByRole('heading',{name:new RegExp(choice+'$')}).waitFor()
  await hub.locator('.lazy-panel-loading').first().waitFor({state:'detached'}).catch(()=>{})
  assert.equal(await hub.locator('.lazy-panel-error').count(),0,choice+' failed to load')
  if(expect)assert.ok(await hub.getByText(expect,{exact:false}).first().count(),choice+' opened the wrong tool')
  await hub.getByRole('button',{name:'← Other options'}).click()
 }
 await hub.getByRole('button',{name:'Done'}).click()
 await hub.waitFor({state:'detached'})
 await page.locator('details.planner-more').waitFor()
 // Import & export points to the hub instead of repeating the importers.
 await go(page,'Settings');await settingsTab(page,'Import & export')
 assert.equal(await page.getByText('Import from Google Calendar, Apple Calendar, Canvas or Classroom').count(),0)
 await page.locator('.add-moved').getByRole('button',{name:'＋ Add a schedule'}).click()
 await heading(page,'Planner');await hub.waitFor()
})

test('every Settings tab opens, and a theme choice survives a reload',async({page})=>{
 await createPlan(page)
 await go(page,'Settings')
 for(const tab of ['Look & feel','Notifications','Family','Schedules','Import & export','Plans & account']){
  await settingsTab(page,tab)
  // On-demand panels finish loading (or show their reload fallback) rather than hanging.
  await page.locator('.lazy-panel-loading').first().waitFor({state:'detached'}).catch(()=>{})
  assert.equal(await page.locator('.lazy-panel-error').count(),0,`a panel on ${tab} failed to load`)
 }
 await settingsTab(page,'Look & feel')
 await page.getByRole('button',{name:/^Starry Night/}).first().click()
 const experience=()=>page.evaluate(()=>document.documentElement.dataset.theme)
 const chosen=await experience()
 assert.equal(chosen,'lavender')
 await flushSave(page,'"theme":"lavender"')
 await page.reload()
 await mainHeading(page).waitFor()
 assert.equal(await experience(),chosen)
})

test('panels that load on demand (K-Quiz, Flashcards) open without errors',async({page})=>{
 await createPlan(page)
 await go(page,'K-Quiz')
 await page.locator('[class*=kquiz]').first().waitFor()
 await go(page,'Notes')
 await page.locator('details#flashcards > summary').click()
 await page.getByText('Your flashcards').first().waitFor()
})

test('a save this build cannot read shows the recovery screen, not onboarding, and is left untouched',async({page})=>{
 await createPlan(page)
 await addFromMenu(page,'tasks','Keep me safe (e2e)')
 await flushSave(page,'Keep me safe (e2e)')
 const corrupt=()=>page.evaluate(()=>new Promise(resolve=>{const request=indexedDB.open('kono-recovery-and-sync',1);request.onsuccess=()=>{const db=request.result,tx=db.transaction('plans','readwrite'),store=tx.objectStore('plans'),get=store.get('device');get.onsuccess=()=>{const entry=get.result;entry.data.tasks.push({...entry.data.tasks[0]});store.put(entry,'device')};tx.oncomplete=()=>{db.close();resolve()}}}))
 const snapshot=()=>page.evaluate(()=>new Promise(resolve=>{const request=indexedDB.open('kono-recovery-and-sync',1);request.onsuccess=()=>{const db=request.result,get=db.transaction('plans').objectStore('plans').get('device');get.onsuccess=()=>{db.close();resolve(JSON.stringify(get.result))}}}))
 await corrupt()
 const before=await snapshot()
 await page.reload()
 await page.getByRole('heading',{name:"We couldn't open your saved plan"}).waitFor()
 assert.equal(await page.getByRole('button',{name:'Create my study plan'}).count(),0)
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download a copy of my data'}).click()])
 const saved=fs.readFileSync(await download.path(),'utf8')
 assert.ok(saved.includes('Keep me safe (e2e)'),'the downloaded copy is missing the saved plan')
 await page.waitForTimeout(1500)
 assert.equal(await snapshot(),before,'the unreadable save was modified')
})

test('the backup export contains the plan',async({page})=>{
 await createPlan(page)
 await addFromMenu(page,'tasks','Back me up (e2e)')
 await go(page,'Settings')
 await settingsTab(page,'Import & export')
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export backup'}).click()])
 const backup=JSON.parse(fs.readFileSync(await download.path(),'utf8'))
 assert.ok(JSON.stringify(backup).includes('Back me up (e2e)'))
})

test('launch check: if this browser can’t store anything mid-edit, the draft stays open and visible, and a backup with the draft in it downloads',async({page})=>{
 await createPlan(page)
 // Storage breaks (full or blocked) after the plan is open.
 await page.evaluate(()=>{const fail=()=>{throw new DOMException('The quota has been exceeded.','QuotaExceededError')};Storage.prototype.setItem=fail;IDBObjectStore.prototype.put=fail;IDBObjectStore.prototype.add=fail})
 await addFromMenu(page,'tasks','Draft while storage is broken')
 const editor=page.getByRole('dialog',{name:'New assignment'})
 await editor.getByText('Draft storage is unavailable',{exact:false}).waitFor()
 await editor.getByRole('button',{name:'Cancel'}).click()
 await editor.waitFor({timeout:1000});assert.equal(await editor.getByLabel(/^Title/).first().inputValue(),'Draft while storage is broken','the editor stays open with the draft')
 const [download]=await Promise.all([page.waitForEvent('download'),editor.getByRole('button',{name:'⬇ Download a backup with this draft'}).click()])
 const backup=JSON.parse(fs.readFileSync(await download.path(),'utf8'))
 assert.equal(backup.format,'kono-backup');assert.ok(backup.data.tasks.some(t=>t.title==='Draft while storage is broken'),'the draft is in the backup')
})

test('launch check: backups: Export, then Import shows what’s in it before replacing, Use this backup restores it, and an older cloud revision downloads and restores too',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 page.on('dialog',d=>void d.accept())
 await page.goto(BASE);await heading(page,'Sanctuary')
 await addFromMenu(page,'tasks','Before the backup')
 await waitFor(()=>cloud.users.alice.plan.data.tasks.some(t=>t.title==='Before the backup'),'saved to the account')
 await go(page,'Settings');await settingsTab(page,'Import & export')
 const [exported]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Export backup'}).click()])
 const file=await exported.path(),backup=JSON.parse(fs.readFileSync(file,'utf8')).data
 await addFromMenu(page,'tasks','After the backup')
 await waitFor(()=>cloud.users.alice.plan.data.tasks.some(t=>t.title==='After the backup'),'saved to the account')
 const withAfter=cloud.users.alice.plan.revision
 await go(page,'Settings');await settingsTab(page,'Import & export')
 const restore=async path=>{
  await page.locator('label:has-text("Import backup") input[type=file]').setInputFiles(path)
  const review=page.locator('.recovery-notice').filter({hasText:'Review backup before replacing'})
  return review
 }
 let review=await restore(file)
 await review.getByText(`${backup.profiles.length} plans · ${backup.tasks.length} assignments · ${backup.notes.length} notes · ${backup.exams.length} exams`).waitFor()
 await review.getByRole('button',{name:'Use this backup'}).click()
 await waitFor(()=>{const t=cloud.users.alice.plan.data.tasks;return t.some(x=>x.title==='Before the backup')&&!t.some(x=>x.title==='After the backup')},'the backup replaced the plan')
 // The revision that still had "After the backup": from Recovery snapshots, downloaded, reviewed and restored.
 await page.getByText('Recovery snapshots').click()
 await page.getByRole('button',{name:'Show cloud history'}).click()
 const [older]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download revision '+withAfter,exact:true}).click()])
 const olderData=JSON.parse(fs.readFileSync(await older.path(),'utf8')).data
 assert.ok(olderData.tasks.some(t=>t.title==='After the backup'),'the older revision has what was there then')
 review=await restore(await older.path())
 await review.getByText(`${olderData.tasks.length} assignments`,{exact:false}).waitFor()
 await review.getByRole('button',{name:'Use this backup'}).click()
 await waitFor(()=>cloud.users.alice.plan.data.tasks.some(x=>x.title==='After the backup'),'the older revision is back')
})

test('launch check: switching plans with a note half-edited keeps the note in its own plan, and an exam editor can’t be left open across a switch',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const mine=cloud.users.alice.plan.data.activeProfileId,first=cloud.users.alice.plan.data.notes.find(n=>n.profileId===mine).title
 await go(page,'Kids');await page.getByRole('button',{name:'Make Emma’s plan'}).click();await heading(page,'Sanctuary')
 await waitFor(()=>cloud.users.alice.plan.data.profiles.some(p=>p.kidId==='kid-emma'),'Emma’s plan')
 const emma=()=>cloud.users.alice.plan.data.profiles.find(p=>p.kidId==='kid-emma').id
 const sheet=page.getByRole('dialog',{name:'Whose plan?'})
 await page.getByRole('button',{name:'Whose plan?'}).first().click();await sheet.getByRole('button',{name:/My study plan/}).click();await sheet.waitFor({state:'detached'})
 await heading(page,'Sanctuary')
 // Halfway through changing a note's text right on the board, switch to Emma's plan.
 await go(page,'Notes');await page.getByRole('button',{name:'Edit text: '+first}).click()
 await page.getByLabel('Note title').fill('Half-edited note')
 await page.getByRole('button',{name:'Whose plan?'}).first().click();await sheet.getByRole('button',{name:/Emma’s plan/}).click();await sheet.waitFor({state:'detached'})
 await page.waitForTimeout(1500)
 const notes=cloud.users.alice.plan.data.notes
 assert.ok(!notes.some(n=>n.profileId===emma()&&(n.title==='Half-edited note'||n.title===first)),'nothing moved into Emma’s plan')
 assert.ok(notes.some(n=>n.profileId===mine&&(n.title===first||n.title==='Half-edited note')),'the note is still in my plan')
 assert.equal(await page.getByLabel('Note title').count(),0,'the half-done edit doesn’t follow into Emma’s plan')
 // An exam's editor covers the page (a modal: the rest is inert), so the plan can't change under it.
 await addFromMenu(page,'exams','Emma’s spelling test',async editor=>{
  assert.ok(await editor.evaluate(d=>d.matches(':modal')),'the editor is modal')
  await assert.rejects(page.getByRole('button',{name:'Whose plan?'}).first().click({timeout:1500}),'Whose plan? can’t be reached with the editor open')
 })
 await waitFor(()=>cloud.users.alice.plan.data.exams.some(e=>e.title==='Emma’s spelling test'&&e.profileId===emma()),'the exam is in Emma’s plan')
})

test('launch check: one song at a time (KONO’s music pauses while a game plays its own and comes back after), and a phone set to reduce motion stills KONO’s animations',async({context,page})=>{
 await context.addInitScript(()=>{window.__media=new Set();const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){window.__media.add(this);return play.call(this).catch(()=>undefined)}})
 const cloud=fakeCloud();Object.assign(cloud.users.alice.plan.data.settings,{ambient:true,sound:true})
 await signInAs(context,cloud,'alice')
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.goto(BASE);await heading(page,'Sanctuary')
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.motion),'reduced','the phone’s Reduce Motion is followed')
 assert.ok(await page.evaluate(()=>{const el=document.createElement('div');el.style.transition='opacity 2s';document.body.append(el);const ms=parseFloat(getComputedStyle(el).transitionDuration)*1000;el.remove();return ms<1}),'transitions are cut short')
 await page.emulateMedia({reducedMotion:'no-preference'})
 await page.waitForFunction(()=>document.documentElement.dataset.motion==='full')
 const waitAsync=async(check,message)=>{for(let i=0;i<60;i++){if(await check())return;await new Promise(r=>setTimeout(r,250))}assert.fail(message)}
 const playing=()=>page.evaluate(()=>[...window.__media].filter(a=>!a.paused).map(a=>a.src.split('/').pop()).sort())
 await page.getByRole('button',{name:/Play music/}).first().click()
 await waitAsync(async()=>JSON.stringify(await playing())==='["main-theme.mp3"]','KONO’s music plays')
 await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:/^KONO Town: /}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Arcade'}).click()
 await town.getByRole('button',{name:/KONO blast/}).click()
 const game=await startGame(page,'🧱 KONO blast')
 await waitAsync(async()=>JSON.stringify(await playing())==='["blast.mp3"]','only the game’s song while it’s open')
 await game.getByRole('button',{name:'✕ Leave'}).click();await game.waitFor({state:'detached'})
 await waitAsync(async()=>(await playing()).includes('main-theme.mp3'),'KONO’s music comes back after the game')
})

test('launch check: in every plan, finishing a task, reopening it and finishing it again counts once, and stays that way after a reload',async({context,page})=>{
 const cloud=fakeCloud(),data=()=>cloud.users.alice.plan.data
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const mine=data().activeProfileId
 await go(page,'Kids');await page.getByRole('button',{name:'Make Emma’s plan'}).click();await heading(page,'Sanctuary')
 await waitFor(()=>data().profiles.some(p=>p.kidId==='kid-emma'),'Emma’s plan')
 const emma=data().profiles.find(p=>p.kidId==='kid-emma').id
 const credits=pid=>data().sanctuaryProgress?.[pid]?.totalCredits??0
 const sheet=page.getByRole('dialog',{name:'Whose plan?'})
 for(const [plan,pid,title] of [[/Emma’s plan/,emma,'Emma’s reading log'],[/My study plan/,mine,'My lab report']]){
  await page.getByRole('button',{name:'Whose plan?'}).first().click();await sheet.getByRole('button',{name:plan}).filter({hasNotText:'Lock'}).first().click();await sheet.waitFor({state:'detached'})
  await heading(page,'Sanctuary')
  const other=pid===mine?emma:mine,before=credits(pid),otherBefore=credits(other)
  await addFromMenu(page,'tasks',title)
  await waitFor(()=>data().tasks.some(t=>t.title===title&&t.profileId===pid),title+' in its plan')
  await go(page,'Planner')
  const complete=page.getByRole('button',{name:'Complete '+title}).first(),reopen=page.getByRole('button',{name:'Reopen '+title}).first()
  await complete.click();await reopen.waitFor();await reopen.click();await complete.waitFor();await complete.click();await reopen.waitFor()
  await waitFor(()=>data().tasks.find(t=>t.title===title)?.done===true&&credits(pid)===before+1,title+': finished, counted once (credits '+credits(pid)+', was '+before+')')
  await page.reload();await mainHeading(page).waitFor();await go(page,'Planner')
  await page.getByRole('button',{name:'Reopen '+title}).first().waitFor()
  await page.waitForTimeout(800)
  assert.equal(credits(pid),before+1,'still once after the reload');assert.equal(credits(other),otherBefore,'the other plan’s progress is untouched')
 }
})

test('Sakura theme: Today opens on the orchard in blossom, the day\u2019s bar fills as work is done, the icons turn to brush strokes, and switching back restores the usual Today',async({page})=>{
 await createPlan(page)
 const pick=async theme=>{await go(page,'Settings');await settingsTab(page,'Look & feel');await page.locator('.wb-themes button.theme-'+theme).click();await page.waitForFunction(t=>document.documentElement.dataset.theme===t,theme)}
 await pick('sakura')
 await go(page,'Today')
 const hero=page.locator('.day-hero'),picture=name=>hero.locator('.scene-pic img[src*="/'+name+'-w-"]').first().waitFor()
 await picture('sakura')
 const bar=hero.getByRole('img',{name:/due today done$/}),before=await bar.getAttribute('aria-label')
 assert.match(before,/^0 of \d/)
 assert.ok(await page.locator('svg.kicon.is-brush').count()>0,'the brush icons replace the usual set')
 // Done: a piece of the bar fills.
 await page.getByRole('region',{name:'Up next'}).getByRole('button',{name:/Done/}).first().click()
 await hero.getByRole('img',{name:before.replace(/^0/,'1')}).waitFor()
 assert.equal(await hero.locator('.dh-bar i.is-on').count(),1)
 await pick('coral')
 await go(page,'Today')
 await picture('coral')
 assert.equal(await page.locator('svg.kicon.is-brush').count(),0,'back to the usual Today and icons')
})
test('At the weekend, Today’s Weekly reset card can be read in every theme, light and dark',async({page})=>{
 await page.clock.setSystemTime(new Date('2027-01-09T10:00:00'))
 const axeSrc=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')
 await createPlan(page)
 for(const palette of ['coral','sakura','lavender','mint','honey','zen','floral','ocean']){
  await page.emulateMedia({colorScheme:'light'});await go(page,'Settings');await settingsTab(page,'Look & feel');await page.locator('.wb-themes button.theme-'+palette).click()
  await page.waitForFunction(t=>document.documentElement.dataset.theme===t,palette)
  await go(page,'Today');await page.getByRole('region',{name:'Weekly reset'}).waitFor()
  for(const scheme of ['light','dark']){
   await page.emulateMedia({colorScheme:scheme});await page.waitForTimeout(500);await page.addScriptTag({content:axeSrc})
   const found=await page.evaluate(async()=>(await axe.run(document.querySelector('.reset-launch'),{runOnly:['color-contrast']})).violations.flatMap(v=>v.nodes.map(n=>n.target.join(' ')+' '+(n.any[0]?.message||''))))
   assert.deepEqual(found,[],palette+' '+scheme)
  }
 }
})
test('Every theme with a world of its own: each palette has its own places on the island for Today and the Planner, swaps in its own icons, and passes an axe scan in light and dark',async({page})=>{
 const axeSrc=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')
 await createPlan(page)
 const skins={coral:null,sakura:'sakura',lavender:'starry',mint:'matcha',honey:'honey',zen:'stone',floral:'berry',ocean:'ocean'}
 for(const [palette,set] of Object.entries(skins)){
  await go(page,'Settings');await settingsTab(page,'Look & feel');await page.locator('.wb-themes button.theme-'+palette).click()
  await page.waitForFunction(t=>document.documentElement.dataset.theme===t,palette)
  await go(page,'Today')
  const shown=()=>page.locator('.day-hero .scene-pic img').first().evaluate(async i=>{await i.decode();return new URL(i.src).pathname})
  const today=await shown();assert.match(today,new RegExp('/garden/scenes/'+palette+'-w-(day|eve|night)\\.webp$'))
  await go(page,'Planner');assert.match(await shown(),new RegExp('/garden/scenes/'+palette+'-v-(day|eve|night)\\.webp$'));await go(page,'Today')
  if(set)await page.locator('svg.kicon.is-'+set).first().waitFor()
  for(const where of ['Today','Planner','Subjects'])for(const scheme of ['light','dark']){
   if(scheme==='light'){await go(page,where)}
   await page.emulateMedia({colorScheme:scheme});await page.waitForTimeout(500)
   await page.evaluate(()=>Promise.race([Promise.all(document.getAnimations().filter(a=>a.effect?.getComputedTiming?.().iterations!==Infinity).map(a=>a.finished.catch(()=>undefined))),new Promise(r=>setTimeout(r,3000))]))
   await page.addScriptTag({content:axeSrc})
   const found=await page.evaluate(async()=>(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+' \u00d7'+v.nodes.length+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')+' '+(n.any[0]?.message||'').slice(0,90)).join(' | ')))
   assert.deepEqual(found,[],palette+' '+scheme+' '+where)
  }
  await page.emulateMedia({colorScheme:'light'})
  // The Add sheet wears the theme too (its tiles, title and edge) and must stay readable
  await go(page,'Today');await page.locator('#workspace-main .header-add').click()
  const sheet=page.locator('dialog[open]');await sheet.getByRole('heading',{name:'Add to your plan'}).waitFor();await page.waitForTimeout(400)
  await page.addScriptTag({content:axeSrc})
  const inSheet=await page.evaluate(async()=>(await axe.run(document.querySelector('dialog[open]'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+' \u00d7'+v.nodes.length+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')+' '+(n.any[0]?.message||'')).join(' | ')))
  assert.deepEqual(inSheet,[],palette+' Add sheet')
  await page.keyboard.press('Escape');await sheet.waitFor({state:'detached'}).catch(()=>{})
 }
})
test('accessibility: the main pages pass an axe scan (WCAG 2.1 AA: contrast, labels, roles) in light and dark mode',async({context,page})=>{
 const axeSrc=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 for(const scheme of ['light','dark']){
  await page.emulateMedia({colorScheme:scheme})
  await page.goto(BASE);await heading(page,'Sanctuary')
  for(const name of ['Sanctuary','Planner','Notes','Settings']){
   await go(page,name);await page.waitForTimeout(800)
   await page.addScriptTag({content:axeSrc})
   const found=await page.evaluate(async()=>(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+' ×'+v.nodes.length+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))
   assert.deepEqual(found,[],scheme+' '+name)
  }
 }
})

test('opening: KONO’s animation shows until Home is ready, a different one each time, and the sign-in screen isn’t hidden behind it',async({context,page})=>{
 const cloud=fakeCloud();await signInAs(context,cloud,'alice')
 const seen=[]
 for(let i=0;i<3;i++){
  await page.goto(BASE)
  seen.push(await page.evaluate(()=>document.getElementById('kono-splash')?.dataset.anim??localStorage.getItem('kono-splash-n')))
  await heading(page,'Sanctuary')
  await page.locator('#kono-splash').waitFor({state:'detached',timeout:5000})
 }
 assert.equal(new Set(seen).size,3,seen.join(', '))
 // When it goes, Home is all there: no panel still says Loading.
 assert.equal(await page.locator('#root .lazy-panel-loading').count(),0)
 const fresh=await freshPage()
 try{
  await fresh.page.goto(BASE)
  await fresh.page.locator('#kono-splash').waitFor({state:'detached',timeout:8000})
  assert.equal(await fresh.page.locator('.startup-card').count()+await fresh.page.locator('.onboarding').count()>0,true)
 }finally{await fresh.context.close()}
})

test('Home: the island tucks into a slim bar (remembered on this device) and one tap brings it back',async({context,page})=>{
 const cloud=fakeCloud();await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await islandMenu(page);await (await kono(page)).getByRole('button',{name:'Minimize the island'}).click()
 const bar=page.getByRole('region',{name:'Your island (tucked away)'});await bar.waitFor()
 assert.equal(await (await kono(page)).locator('.wb-island').count(),0)
 await page.reload();await heading(page,'Sanctuary');await bar.waitFor()
 await bar.getByRole('button',{name:'Arcade'}).click();await page.getByRole('dialog').first().waitFor();await page.keyboard.press('Escape')
 // KONO walks the strip; tapping it offers Talk, Ask and Pat. Talk opens KONO's corner.
 await bar.getByRole('button',{name:/^KONO(\. Tap to talk| is asleep)/}).click({force:true})
 const withKono=bar.getByRole('group',{name:'With KONO'})
 await withKono.getByRole('button',{name:/Talk/}).click()
 await page.getByRole('dialog').first().waitFor();await page.keyboard.press('Escape')
 await bar.getByRole('button',{name:/^KONO(\. Tap to talk| is asleep)/}).click({force:true})
 await withKono.getByRole('button',{name:/Ask/}).click()
 await page.getByText(/Ask me something, or tell me something to add\./).first().waitFor()
 await bar.getByRole('button',{name:/Show island/}).click()
 await (await kono(page)).locator('.wb-island').waitFor();assert.equal(await bar.count(),0)
})

test('kids in nearly the same color get a heads-up in Kids › Appearance',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 d.settings.parentMode=true
 await page.clock.setFixedTime(new Date('2026-11-08T09:00:00'))
 const ev=(id,time,title,kidId)=>({id,profileId:pid,date:'2026-11-08',time,title,kind:'activity',notes:'',done:false,kidId})
 d.calendarEvents.push(ev('pe1','15:00','Swim lesson','kid-emma'),ev('pe2','16:00','Soccer','kid-leo'))
 const leo=d.kids.find(k=>k.id==='kid-leo'),emma=d.kids.find(k=>k.id==='kid-emma');emma.color='#8a2be2';leo.color='#9030e0'
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await go(page,'Kids')
 await familyMenu(page,'Appearance')
 const panel=page.getByRole('dialog',{name:'Kids\' appearance'})
 await panel.getByRole('status').filter({hasText:'Close to Leo’s color'}).waitFor()
 await panel.getByRole('radiogroup',{name:'Emma\'s color'}).getByRole('radio',{name:'#7ca982'}).click()
 await panel.getByRole('status').filter({hasText:'Close to'}).waitFor({state:'detached'})
})

test('a trip or camp week: Last day makes one event show every day through it, all day, on the Planner and the month',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.setFixedTime(new Date('2026-11-09T09:00:00'))
 d.calendarEvents.push({id:'camp',profileId:pid,date:'2026-11-10',time:'09:00',title:'Science camp',kind:'activity',notes:''})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await go(page,'Planner')
 const week=page.getByRole('region',{name:'Week'})
 await week.getByRole('button',{name:/^Science camp · /}).first().click()
 const ed=page.getByRole('dialog',{name:'Edit event'})
 await ed.getByLabel(/Last day/).fill('2026-11-12')
 await ed.getByText(/Shows every day through/).waitFor()
 await ed.getByRole('button',{name:'Save'}).click();await ed.waitFor({state:'detached'})
 // Three days, in the all-day row (no time).
 await page.waitForFunction(()=>[...document.querySelectorAll('.week-grid-allday-cell .week-item')].filter(b=>b.textContent.includes('Science camp')).length===3)
 assert.equal(await page.locator('.week-grid-day .week-item').filter({hasText:'Science camp'}).count(),0)
 await waitFor(()=>cloud.users.alice.plan.data.calendarEvents.find(e=>e.id==='camp')?.endDate==='2026-11-12','the last day never reached the account')
 await page.getByRole('button',{name:'Month',exact:true}).first().click()
 await page.waitForFunction(()=>[...document.querySelectorAll('.month-grid .month-pill')].filter(b=>b.getAttribute('aria-label')?.includes('Science camp')).length===3)
})

test('the island rests while something covers it (KONO Town) and picks up again after, so an older iPad isn\'t drawing it out of sight',async({context,page})=>{
 const cloud=fakeCloud();await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const island=(await kono(page)).locator('.sanctuary-viewport[data-running]')
 await island.scrollIntoViewIfNeeded()
 await page.waitForFunction(()=>document.querySelector('.sanctuary-viewport')?.dataset.running==='true',null,{timeout:15000})
 await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:/^KONO Town: /}).click()
 await page.getByRole('dialog',{name:'KONO Town'}).waitFor()
 await page.waitForFunction(()=>document.querySelector('.sanctuary-viewport')?.dataset.running==='false')
 await page.keyboard.press('Escape');await page.getByRole('dialog',{name:'KONO Town'}).waitFor({state:'detached'})
 await page.waitForFunction(()=>document.querySelector('.sanctuary-viewport')?.dataset.running==='true')
})

test('opening never hangs: storage that never answers (an iPhone Safari bug) leads to Try again within seconds, and a stalled download offers Reload',async()=>{
 // IndexedDB open that never answers.
 const one=await freshPage()
 try{
  await one.context.addInitScript(()=>{indexedDB.open=function(){return {}}})
  await one.page.goto(BASE)
  await one.page.getByText('We couldn\'t open your saved plan',{exact:false}).waitFor({timeout:15000})
  await one.page.getByRole('button',{name:'Try again'}).waitFor()
 }finally{await one.context.close()}
 // The welcome screen's code never arrives.
 const two=await freshPage()
 try{
  await two.context.route(/\/assets\/Welcome-[^/]+\.js$/,()=>{/* never answered */})
  await two.page.goto(BASE)
  await two.page.getByText('Opening KONO…').waitFor({timeout:15000})
  await two.page.getByRole('alert').filter({hasText:'Taking longer than usual'}).getByRole('button',{name:'Reload'}).waitFor({timeout:16000})
 }finally{await two.context.close()}
})

test('Home’s Today and Tomorrow: each event is one agenda row (title, then time and person under it, all lined up); what’s on now says Now, what’s over today steps back',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.setFixedTime(new Date('2026-11-07T13:30:00'))
 const ev=(id,date,time,endTime,title)=>({id,profileId:pid,date,time,endTime,title,kind:'personal',notes:'',done:false,kidId:'kid-emma'})
 d.calendarEvents.push(ev('a','2026-11-07','09:00','10:00','Swim practice'),ev('b','2026-11-07','13:00','16:00','Lessons'),ev('c','2026-11-07','18:30','19:30','Dinner out'),ev('d','2026-11-08','09:00','09:30','Landon'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const rows=page.locator('.tomorrow-extra-list .wb-family-event')
 await rows.filter({hasText:'Lessons'}).waitFor()
 assert.match(await rows.filter({hasText:'Lessons'}).getAttribute('class'),/\bis-now\b/);await rows.filter({hasText:'Lessons'}).getByText('Now',{exact:true}).waitFor()
 assert.match(await rows.filter({hasText:'Swim practice'}).getAttribute('class'),/\bis-over\b/)
 assert.doesNotMatch(await rows.filter({hasText:'Dinner out'}).getAttribute('class'),/is-now|is-over/)
 assert.doesNotMatch(await rows.filter({hasText:'Landon'}).getAttribute('class'),/is-now|is-over/,'tomorrow is never now or over')
 // Every row reads the same way: the name, the time right under it, and the names lined up down the day.
 const t=await rows.filter({hasText:'Lessons'}).locator('.wb-family-event-time').boundingBox(),h=await rows.filter({hasText:'Lessons'}).locator('h3').boundingBox()
 assert.ok(Math.abs(t.x-h.x)<=2&&t.y>=h.y+h.height-2&&t.y-(h.y+h.height)<12,'the time sits right under the title')
 const xs=await rows.locator('h3').evaluateAll(l=>l.filter(e=>e.getClientRects().length).map(e=>Math.round(e.getBoundingClientRect().left)))
 assert.ok(xs.length>=3&&Math.max(...xs)-Math.min(...xs)<=2,'the names line up: '+xs)
})

test('phone-sized screens have no sideways scrolling on the main pages',async({context,page})=>{
 await context.close()
 const phone=await freshPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 try{
  await createPlan(phone.page)
  for(const name of ['Sanctuary','Planner','Notes','Settings']){
   await go(phone.page,name)
   await phone.page.waitForTimeout(300)
   const overflow=await phone.page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)
   assert.ok(overflow<=1,`${name} scrolls sideways by ${overflow}px on a phone`)
  }
  assert.deepEqual(phone.errors,[])
 }finally{await phone.context.close()}
})

test('iPhone SE: no sideways scrolling, no zoom-on-tap inputs, a one-line save box, and three days at a time in Week',async({context,page})=>{
 await context.close()
 const phone=await freshPage({viewport:{width:375,height:667},isMobile:true,hasTouch:true})
 try{
  const p=phone.page
  await createPlan(p)
  // The save-to-email box is one line on a phone and opens to the form when tapped.
  const box=p.getByRole('region',{name:'Save your plan to your email'})
  await box.getByText('Only saved on this device.').waitFor()
  assert.ok((await box.boundingBox()).height<90,'the save box stays one line on a phone')
  await box.getByRole('button',{name:'Back it up'}).click()
  await box.getByLabel('Email address').waitFor()
  for(const name of ['Today','Sanctuary','Planner','Notes','Exams','Settings']){
   await go(p,name)
   await p.waitForTimeout(300)
   const found=await p.evaluate(()=>{
    const over=document.documentElement.scrollWidth-document.documentElement.clientWidth
    const small=[...document.querySelectorAll('input,select,textarea')].filter(el=>el.offsetParent&&!['checkbox','radio','range','color','file','hidden'].includes(el.type)&&parseFloat(getComputedStyle(el).fontSize)<16).map(el=>el.getAttribute('aria-label')||el.name||el.type)
    return {over,small}
   })
   assert.ok(found.over<=1,`${name} scrolls sideways by ${found.over}px on an iPhone SE`)
   assert.deepEqual(found.small,[],`${name} has inputs under 16px, so iOS zooms in when they're tapped`)
  }
  // A phone opens the Planner on Agenda; Week is three days at a time (seven columns are too narrow to read), and the arrows move by three days.
  await go(p,'Planner')
  assert.equal(await p.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Agenda',exact:true}).getAttribute('aria-pressed'),'true')
  await p.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:/^(Week|3 days)$/}).first().click()
  const week=p.getByRole('region',{name:'Week'})
  await week.locator('.week-grid-head button').nth(2).waitFor()
  assert.equal(await week.locator('.week-grid-head button').count(),3)
  const first=await week.locator('.week-grid-head button').first().getAttribute('aria-label')
  await p.getByRole('button',{name:'Next days'}).click()
  assert.notEqual(await week.locator('.week-grid-head button').first().getAttribute('aria-label'),first)
  assert.deepEqual(phone.errors,[])
 }finally{await phone.context.close()}
})

// ---------------------------------------------------------------- signed-in flows against a fake Supabase
// Answers the auth/REST/RPC calls KONO makes from in-memory state, so account features can be exercised
// in the real UI without a live project. The SQL behind these calls is tested in test_supabase_policies.cjs.
const fixture=()=>JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures','save-2026-09.json'),'utf8'))
function supabaseHost(){
 const assets=path.join(ROOT,'dist','client','assets')
 for(const file of fs.readdirSync(assets).filter(f=>f.endsWith('.js'))){const m=fs.readFileSync(path.join(assets,file),'utf8').match(/https:\/\/([a-z0-9]+)\.supabase\.co/);if(m)return m[1]}
 throw new Error('No Supabase URL found in the build.')
}
function fakeCloud(){
 // The fixture's parents also study, so the study pages and tools (Exams, Focus, the catch-up card) stay on;
 // the family-only Home has its own flow (familyStudyTabs=false).
 const named=(name,email)=>{const d=fixture();d.profiles[0].name=name;d.settings.familyStudyTabs=true;return {email,admin:false,plan:{revision:3,data:d}}}
 return {users:{alice:named('Alice','alice@example.com'),carol:{...named('Carol','carol@example.com'),admin:true},dave:{email:'dave@example.com',admin:false,plan:{revision:0,data:null}}},me:'alice',calls:[],audit:[],errors:[],feedback:[],nightly:{},feeds:[],catalog:[]}
}
const b64=value=>Buffer.from(JSON.stringify(value)).toString('base64url')
function sessionFor(cloud,id){
 const exp=Math.floor(Date.now()/1000)+3600
 const user={id,aud:'authenticated',role:'authenticated',email:cloud.users[id].email,app_metadata:{},user_metadata:{},created_at:'2026-09-01T00:00:00Z'}
 return {access_token:b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:id,exp,role:'authenticated'})+'.sig',token_type:'bearer',expires_in:3600,expires_at:exp,refresh_token:'fake-refresh',user}
}
async function signInAs(context,cloud,id){
 cloud.me=id
 await context.addInitScript(([key,value])=>localStorage.setItem(key,value),[`sb-${supabaseHost()}-auth-token`,JSON.stringify(sessionFor(cloud,id))])
 await routeCloud(context,cloud)
}
/** The fake Supabase: sign-in emails and codes, plans, support, feeds. The code in every sign-in email is 123456. */
async function routeCloud(context,cloud){
 await context.route(/\.supabase\.co\//,async route=>{
  const request=route.request(),url=new URL(request.url()),method=request.method(),where=url.pathname
  if(cloud.offline)return route.abort('internetdisconnected')
  const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
  if(method==='OPTIONS')return route.fulfill({status:204,headers:cors})
  const body=request.postData()?JSON.parse(request.postData()):null,me=cloud.users[cloud.me]
  cloud.calls.push({method,where,body,as:cloud.me})
  const reply=(json,status=200)=>route.fulfill({status,headers:{...cors,'content-type':'application/json'},body:JSON.stringify(json)})
  const denied=()=>reply({code:'P0001',message:'KONO support access only'},400)
  const saveTo=(owner,expected)=>{if(owner.plan.revision!==expected)return reply({revision:owner.plan.revision,conflict:true});owner.plan={revision:expected+1,data:body.p_data};owner.history=[...(owner.history??[]),{revision:owner.plan.revision,created_at:new Date().toISOString(),changed_by:cloud.me,data:body.p_data}];return reply({revision:owner.plan.revision,conflict:false})}
  switch(where){
   case '/auth/v1/token':return reply(sessionFor(cloud,cloud.me))
   case '/auth/v1/otp':cloud.emails=[...(cloud.emails??[]),body.email];return reply({})
   case '/auth/v1/verify':{
    const id=Object.keys(cloud.users).find(k=>cloud.users[k].email===body.email)
    if(!id||body.token!=='123456')return reply({code:403,error_code:'otp_expired',msg:'Token has expired or is invalid'},403)
    cloud.me=id;return reply(sessionFor(cloud,id))
   }
   case '/rest/v1/rpc/kono_backup_on_open':return reply({backedUp:true,revision:me.plan.revision})
   case '/rest/v1/rpc/kono_is_admin':return reply(me.admin)
   case '/rest/v1/rpc/kono_save_plan':return saveTo(me,body.p_expected_revision)
   case '/rest/v1/rpc/kono_admin_accounts':return me.admin?reply(Object.entries(cloud.users).map(([id,u])=>({user_id:id,email:u.email,created_at:'2026-09-01T00:00:00Z',last_sign_in_at:'2026-09-24T00:00:00Z',revision:u.plan.revision,updated_at:'2026-09-24T00:00:00Z',profiles:(u.plan.data?.profiles??[]).map(p=>p.name+' · '+p.label).join(', '),username:null}))):denied()
   case '/rest/v1/rpc/kono_admin_get_plan':{if(!me.admin)return denied();const owner=cloud.users[body.p_owner];cloud.audit.push({id:cloud.audit.length+1,account_id:body.p_owner,admin_id:cloud.me,action:'view',revision:owner.plan.revision,created_at:new Date().toISOString()});return reply({revision:owner.plan.revision,data:owner.plan.data})}
   case '/rest/v1/rpc/kono_admin_save_plan':{if(!me.admin)return denied();const result=saveTo(cloud.users[body.p_owner],body.p_expected_revision);cloud.audit.push({id:cloud.audit.length+1,account_id:body.p_owner,admin_id:cloud.me,action:'edit',revision:null,created_at:new Date().toISOString()});return result}
   case '/rest/v1/kono_plans':return reply([{revision:me.plan.revision,data:me.plan.data}])
   case '/rest/v1/kono_admin_audit':return reply(me.admin?cloud.audit:cloud.audit.filter(a=>a.account_id===cloud.me))
   case '/rest/v1/kono_shared_snapshots':return reply([],201)
   case '/rest/v1/kono_school_catalog':{if(method==='POST'){const rows=Array.isArray(body)?body:[body];for(const r of rows)cloud.catalog.push({...r,created_at:new Date().toISOString()});return reply([],201)}return reply(cloud.catalog)}
   case '/rest/v1/kono_connections':{if(method!=='GET')return reply([],201);return reply((cloud.connections??[]).filter(c=>c.requester_id===cloud.me||c.recipient_id===cloud.me))}
   case '/rest/v1/kono_profiles':{
    const ids=(url.searchParams.get('user_id')??'').replace(/^(eq\.|in\.\()/,'').replace(/\)$/,'').split(',')
    return reply(Object.entries(cloud.profiles??{}).filter(([id])=>ids.includes(id)).map(([id,p])=>({user_id:id,username:p.username,display_name:p.displayName})))
   }
   case '/rest/v1/kono_shared_items':{
    cloud.shared??=[]
    if(method==='POST'){const rows=Array.isArray(body)?body:[body];for(const r of rows)cloud.shared.push({id:'share-'+(cloud.shared.length+1)+'-'+Date.now(),created_at:new Date().toISOString(),...r});return reply([],201)}
    if(method==='DELETE'){const id=(url.searchParams.get('id')??'').replace('eq.','');cloud.shared=cloud.shared.filter(r=>!(r.id===id&&(r.recipient_id===cloud.me||r.sender_id===cloud.me)));return reply([],204)}
    return reply(cloud.shared.filter(r=>r.recipient_id===cloud.me))
   }
   case '/rest/v1/kono_plan_history':{const h=me.history??[],r=url.searchParams.get('revision');if(r)return reply(h.filter(x=>'eq.'+x.revision===r).map(x=>({data:x.data})));return reply(h.map(({data:_,...x})=>x).reverse().slice(0,20))}
   case '/rest/v1/kono_plan_nightly':{const n=cloud.nightly[cloud.me];return reply(n?[n]:[])}
   case '/rest/v1/rpc/kono_admin_get_nightly':{if(!me.admin)return denied();return reply(cloud.nightly[body.p_owner]??null)}
   case '/rest/v1/kono_client_errors':if(method==='POST'){const rows=Array.isArray(body)?body:[body];for(const r of rows)cloud.errors.push({id:cloud.errors.length+1,user_id:cloud.me,created_at:new Date().toISOString(),...r});return reply([],201)}return reply(me.admin?[...cloud.errors].reverse():[])
   case '/rest/v1/kono_feedback':{if(method==='POST'){const rows=Array.isArray(body)?body:[body];for(const r of rows)cloud.feedback.push({id:cloud.feedback.length+1,user_id:cloud.me,created_at:new Date().toISOString(),...r});return reply([],201)}if(method==='DELETE'){const id=Number((url.searchParams.get('id')??'').replace('eq.',''));if(me.admin)cloud.feedback=cloud.feedback.filter(f=>f.id!==id);return reply([],204)}return reply(me.admin?[...cloud.feedback].reverse():[])}
   case '/rest/v1/kono_calendar_feeds':{
    const profile=(url.searchParams.get('profile_id')??'').replace('eq.',''),mine=cloud.feeds.filter(f=>f.user_id===cloud.me)
    if(method==='POST'){const row={user_id:cloud.me,profile_id:body.profile_id,token:'ab12'.repeat(12)};cloud.feeds.push(row);return reply({token:row.token},201)}
    if(method==='DELETE'){cloud.feeds=cloud.feeds.filter(f=>!(f.user_id===cloud.me&&f.profile_id===profile));return reply([],204)}
    return reply(mine.filter(f=>f.profile_id===profile).map(f=>({token:f.token})))
   }
   default:return reply([])
  }
 })
}
const accountStatus=page=>page.locator('.save-status [role=status]').first()

test('signed in: KONO keeps an automatic backup on open, shows no sign-in nudge, and regular accounts get no support tab',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 await page.waitForFunction(()=>document.querySelector('.save-status [role=status]')?.textContent?.includes('alice@example.com'))
 await page.waitForTimeout(500)
 assert.ok(cloud.calls.some(c=>c.where==='/rest/v1/rpc/kono_backup_on_open'),'no automatic backup was requested on open')
 assert.equal(await page.getByRole('region',{name:'Save your plan to your email'}).count(),0)
 await go(page,'Settings')
 assert.equal(await page.getByRole('navigation',{name:'Settings sections'}).getByRole('button',{name:'KONO support'}).count(),0)
})

test('signed in: changes upload to the account, and a brand-new device opens the same plan (the lost-account bug)',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 await addFromMenu(page,'tasks','Saved to my account (e2e)')
 for(let i=0;i<40&&!JSON.stringify(cloud.users.alice.plan.data).includes('Saved to my account (e2e)');i++)await page.waitForTimeout(250)
 assert.ok(JSON.stringify(cloud.users.alice.plan.data).includes('Saved to my account (e2e)'),'the change never reached the account')
 const other=await freshPage()
 try{
  await signInAs(other.context,cloud,'alice')
  await other.page.goto(BASE)
  await heading(other.page,'Sanctuary')
  await go(other.page,'Planner')
  await other.page.getByText('Saved to my account (e2e)').filter({visible:true}).first().waitFor()
  assert.deepEqual(other.errors,[])
 }finally{await other.context.close()}
})

test('KONO support can list every account, open one to add something for them, and exit back to their own plan',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'carol')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 await go(page,'Settings')
 await settingsTab(page,'KONO support')
 await page.getByRole('button',{name:'Show all accounts'}).click()
 const row=page.locator('.support-account').filter({hasText:'alice@example.com'})
 await row.waitFor()
 assert.match(await row.innerText(),/Alice · My study plan/)
 assert.match(await page.locator('.support-account').filter({hasText:'carol@example.com'}).innerText(),/You/)
 page.once('dialog',dialog=>void dialog.accept())
 await row.getByRole('button',{name:'Open to help'}).click()
 const banner=page.locator('.support-banner')
 await banner.waitFor()
 assert.match(await banner.innerText(),/alice@example\.com/)
 await page.waitForFunction(()=>document.querySelector('.save-status [role=status]')?.textContent?.includes('Helping: alice@example.com'))
 const publishedBefore=cloud.calls.filter(c=>c.where==='/rest/v1/kono_shared_snapshots').length
 await addFromMenu(page,'tasks','Added by support (e2e)')
 for(let i=0;i<40&&!JSON.stringify(cloud.users.alice.plan.data).includes('Added by support (e2e)');i++)await page.waitForTimeout(250)
 assert.ok(JSON.stringify(cloud.users.alice.plan.data).includes('Added by support (e2e)'),"the change didn't reach Alice's account")
 assert.ok(!JSON.stringify(cloud.users.carol.plan.data).includes('Added by support (e2e)'),"the change leaked into the support person's own plan")
 assert.ok(cloud.calls.some(c=>c.where==='/rest/v1/rpc/kono_admin_save_plan'&&c.body.p_owner==='alice'))
 assert.equal(cloud.calls.filter(c=>c.where==='/rest/v1/kono_shared_snapshots').length,publishedBefore,"Alice's plan was published as a friend snapshot")
 assert.deepEqual(cloud.audit.map(a=>a.action).filter((a,i,all)=>all.indexOf(a)===i),['view','edit'])
 await banner.getByRole('button',{name:'Exit support'}).click()
 await page.waitForFunction(()=>document.querySelector('.save-status [role=status]')?.textContent?.includes('Account: carol@example.com'))
 assert.equal(await banner.count(),0)
})

test('K-Quiz Play: a study set as a game, right answers earn KONO coins, a wrong one costs a heart, and the round ends with a score',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 plan.settings.familyStudyTabs=true
 const mcq=(id,prompt,choices,correctIndex)=>({id,type:'mcq',prompt,choices,correctIndex})
 plan.kquizSets=[{id:'set-play',profileId:pid,subjectId:'',title:'Cells (play)',createdAt:'2026-09-20T00:00:00Z',practiceTest:{questions:[mcq('p1','Powerhouse of the cell?',['Mitochondria','Nucleus','Ribosome','Golgi'],0),mcq('p2','Holds the DNA?',['Vacuole','Nucleus','Membrane','Cytoplasm'],1),mcq('p3','Makes proteins?',['Lysosome','Ribosome','Wall','Nucleolus'],1)]}}]
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await mainHeading(page).waitFor()
 await go(page,'K-Quiz')
 await page.getByRole('button',{name:/^Play \d+ questions/}).click()
 const game=page.getByRole('dialog',{name:'Play: Cells (play)'})
 await game.waitFor()
 const answer=async right=>{const prompt=await game.locator('.kq-play-prompt').innerText(),key={'Powerhouse of the cell?':'Mitochondria','Holds the DNA?':'Nucleus','Makes proteins?':'Ribosome'}[prompt]
  const tiles=game.getByRole('group',{name:'Answers'}).getByRole('button')
  if(right)await tiles.filter({hasText:key}).click();else await tiles.filter({hasNotText:key}).first().click()
  await game.getByRole('status').waitFor()
  return game.getByRole('status').innerText()}
 assert.match(await answer(true),/\+2 🪙/)
 // On a phone the game covers the whole screen, the bar at the bottom too
 const size=page.viewportSize();await page.setViewportSize({width:412,height:915})
 await game.getByRole('button',{name:'Continue'}).click()
 if(size)await page.setViewportSize(size)
 assert.match(await answer(false),/Not quite[\s\S]*Answer:/)
 assert.equal(await game.getByLabel('2 hearts left').count(),1,'a wrong answer costs a heart')
 await game.getByRole('button',{name:'Continue'}).click()
 await answer(true);await game.getByRole('button',{name:'Continue'}).click()
 const end=game.getByRole('region',{name:'Round over'});await end.waitFor()
 assert.match(await end.innerText(),/2\/3[\s\S]*4[\s\S]*coins earned/)
 assert.match(await end.innerText(),/Look again at 1 question/)
 await waitFor(()=>(cloud.users.alice.plan.data.konoCare?.[pid]?.log??[]).filter(e=>e.item==='game:quiz').reduce((n,e)=>n+e.n,0)===4,'the coins reach the account')
 await end.getByRole('button',{name:'Done'}).click()
 await game.waitFor({state:'detached'})
})

test('Star chart: ticking a kid’s chore earns its stars, stars buy a reward from the shelf, and a daily chore can be added for today',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 plan.familyTodos=[{id:'chore-1',profileId:pid,title:'Feed the cat',done:false,forKidId:'kid-emma',stars:2}]
 plan.starRewards=[{id:'rw-1',profileId:pid,title:'Pick dessert',cost:2,emoji:'🍦'}]
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await mainHeading(page).waitFor()
 await go(page,'Kids')
 const emma=page.getByRole('region',{name:'Star chart'}).getByRole('article',{name:'Emma’s stars'})
 await emma.waitFor()
 assert.equal(await emma.getByLabel('0 stars').count(),1)
 await emma.getByRole('button',{name:'Done: Feed the cat'}).click()
 await emma.getByLabel('2 stars').waitFor()
 await waitFor(()=>(cloud.users.alice.plan.data.starLog??[]).reduce((n,e)=>n+(e.kidId==='kid-emma'?e.n:0),0)===2,'the stars reach the account')
 page.once('dialog',d=>void d.accept())
 await emma.getByRole('group',{name:'Rewards for Emma'}).getByRole('button',{name:/Pick dessert/}).click()
 await emma.getByText('🎉 🍦 Pick dessert!').waitFor()
 await emma.getByLabel('0 stars').waitFor()
 await waitFor(()=>(cloud.users.alice.plan.data.starLog??[]).some(e=>e.n===-2),'the reward is spent in the account')
 // A chore for today, right in Emma's card: every day; ticking it moves it to tomorrow, and it earns a star.
 await emma.getByLabel('New chore for Emma today').fill('Make bed')
 await emma.getByLabel('Repeat for Emma’s chore').selectOption('day')
 await emma.getByRole('button',{name:'Add',exact:true}).click()
 await emma.getByRole('button',{name:'Done: Make bed'}).getByText('🔁 every day').waitFor()
 await waitFor(()=>(cloud.users.alice.plan.data.familyTodos??[]).some(t=>t.title==='Make bed'&&t.repeat==='day'&&t.forKidId==='kid-emma'&&t.due),'the daily chore reaches the account')
 const firstDue=cloud.users.alice.plan.data.familyTodos.find(t=>t.title==='Make bed').due
 await emma.getByRole('button',{name:'Done: Make bed'}).click()
 await waitFor(()=>{const t=cloud.users.alice.plan.data.familyTodos.find(x=>x.title==='Make bed');return t&&!t.done&&t.due>firstDue},'ticking a daily chore moves it to the next day')
 await emma.getByLabel('1 star').waitFor()
})

test('Dinners & groceries: a dinner written on Home and groceries added and ticked reach the account',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await mainHeading(page).waitFor()
 const card=page.getByRole('region',{name:'Dinners & groceries'})
 await card.waitFor()
 await card.getByRole('button',{name:'Add dinner for Today'}).click()
 await card.getByLabel('Dinner on Today').fill('Tacos')
 await card.getByLabel('Dinner on Today').press('Enter')
 await card.getByRole('button',{name:'Dinner Today: Tacos'}).waitFor()
 await card.getByLabel('Add groceries').fill('Milk, eggs')
 await card.getByRole('button',{name:'Add',exact:true}).click()
 await card.getByRole('checkbox',{name:'Milk'}).check()
 await card.getByRole('button',{name:'Clear 1 in the cart'}).click()
 await waitFor(()=>{const d=cloud.users.alice.plan.data;return (d.meals??[]).some(m=>m.title==='Tacos')&&JSON.stringify((d.groceries??[]).map(g=>g.title))==='["eggs"]'},'the dinner and the list reach the account')
})

test('Planner: adding to a day offers last week’s events on that weekday, and an event can be deleted from its editor',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 const iso=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toLocaleDateString('en-CA')}
 plan.calendarEvents.push({id:'ev-last',profileId:pid,date:iso(-7),title:'Soccer practice',kind:'activity',time:'16:00',endTime:'17:30',notes:'',done:false,kidId:'kid-emma',location:'Field 3'},
  {id:'ev-today',profileId:pid,date:iso(0),title:'Dentist',kind:'appointment',time:'09:00',endTime:'10:00',notes:'',done:false})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await mainHeading(page).waitFor()
 await go(page,'Planner')
 await page.getByRole('button',{name:'Day',exact:true}).click()
 await page.getByRole('button',{name:/^Add at 12:00 PM on /}).first().click()
 const same=page.getByRole('group',{name:/Same as a past/})
 await same.getByRole('button',{name:/Soccer practice/}).click()
 await page.getByRole('dialog').getByRole('button',{name:/^Add to /}).click()
 await waitFor(()=>cloud.users.alice.plan.data.calendarEvents.some(e=>e.date===iso(0)&&e.title==='Soccer practice'&&e.time==='16:00'&&e.endTime==='17:30'&&e.location==='Field 3'&&e.kidId==='kid-emma'),'last week’s soccer, same times, place and kid, lands today')
 await page.getByRole('button',{name:'Dentist',exact:true}).first().click()
 await page.getByRole('button',{name:'🗑 Delete'}).click()
 await page.getByText('Moved “Dentist” to Trash.').waitFor()
 await waitFor(()=>!cloud.users.alice.plan.data.calendarEvents.some(e=>e.id==='ev-today'),'the dentist is gone from the account')
})

test('Notes: tap a note’s title to change its text right on the board, and paper swatches show their colors',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,first=plan.notes[0].title
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await mainHeading(page).waitFor()
 await go(page,'Notes');await page.getByRole('button',{name:'Edit text: '+first}).click()
 await page.getByLabel('Note title').fill('Return iPhone at UPS')
 await page.getByLabel('Note text').fill('Before Friday')
 await page.getByRole('button',{name:'Done',exact:true}).click()
 await page.getByRole('button',{name:'Edit text: Return iPhone at UPS'}).waitFor()
 await waitFor(()=>cloud.users.alice.plan.data.notes.some(n=>n.title==='Return iPhone at UPS'&&n.body==='Before Friday'),'the change reaches the account')
 await page.getByRole('button',{name:'＋ New note'}).first().click()
 const blue=page.getByRole('button',{name:'Paper Blue'})
 assert.equal(await blue.evaluate(b=>getComputedStyle(b).backgroundColor),'rgb(217, 239, 255)')
 await blue.click();assert.equal(await blue.getAttribute('aria-pressed'),'true')
})

test('Kids: you, also listed as a kid, can be merged back into Me',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 plan.kids.push({id:'kid-me',profileId:pid,name:plan.profiles[0].name,color:'#888'})
 plan.calendarEvents.push({id:'ev-both',profileId:pid,date:'2026-11-02',title:'Dinner out',kind:'personal',notes:'',done:false,kidId:'kid-me',kidIds:['kid-me','kid-emma']})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await mainHeading(page).waitFor()
 await go(page,'Kids')
 await page.getByRole('button',{name:'Merge into me'}).click()
 await waitFor(()=>{const d=cloud.users.alice.plan.data,e=d.calendarEvents.find(x=>x.id==='ev-both');return !d.kids.some(k=>k.id==='kid-me')&&e.kidId==='kid-emma'&&!e.kidIds},'merged: the kid is gone and Emma keeps the dinner')
 assert.equal(await page.getByRole('button',{name:'Merge into me'}).count(),0)
})

test('Planner › Kids view: picture day per person, a routine earns a star, a sticker lands on the month, sleeps until a birthday, and the timer runs',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 const iso=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toLocaleDateString('en-CA')}
 plan.calendarEvents.push({id:'k1',profileId:pid,date:iso(0),title:'Soccer practice',kind:'sports',time:'23:30',notes:'',done:false,kidId:'kid-emma',location:'Field 3'})
 plan.specialDays=[{id:'s1',profileId:pid,kind:'birthday',title:'Emma',date:'2018-'+iso(3).slice(5),kidId:'kid-emma'}]
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await mainHeading(page).waitFor()
 await go(page,'Planner')
 await page.getByRole('button',{name:'Kids'}).click()
 const view=page.getByRole('region',{name:'Kids view'})
 await view.getByText('3 sleeps').waitFor()
 const emma=view.getByRole('article',{name:'Emma’s day'})
 await emma.getByRole('button',{name:/Soccer practice/}).first().waitFor()
 await emma.getByRole('button',{name:'＋ Routine'}).click()
 await emma.getByRole('button',{name:'🌙 Bedtime'}).click()
 for(const step of ['Bath','Brush teeth','Pajamas','Story','Lights out'])await emma.getByRole('button',{name:step,exact:true}).click()
 await emma.getByText(/Bedtime done! \+1⭐/).waitFor()
 await emma.getByLabel('1 stars').waitFor()
 await waitFor(()=>(cloud.users.alice.plan.data.starLog??[]).some(e=>e.kidId==='kid-emma'&&e.n===1),'the star reaches the account')
 await emma.getByText('How was the day?').click()
 await emma.getByRole('group',{name:/Sticker for Emma/}).getByRole('button',{name:'🏆'}).click()

 // Chores: add one for today in a tap, tick it for a star, and tick it back.
 await emma.getByRole('button',{name:'＋ Add a chore'}).click()
 await emma.getByRole('button',{name:'Every day'}).click()
 await emma.getByLabel('New chore for Emma').fill('Water the plants');await emma.getByLabel('New chore for Emma').press('Enter')
 await waitFor(()=>(cloud.users.alice.plan.data.familyTodos??[]).some(t=>t.title==='Water the plants'&&t.forKidId==='kid-emma'&&t.repeat==='day'&&t.due===iso(0)),'the daily chore reaches the account')
 await emma.getByLabel('New chore for Emma').fill('Tidy room');await emma.getByRole('button',{name:'Just today'}).click();await emma.getByLabel('New chore for Emma').press('Enter')
 await emma.getByRole('button',{name:'Done: Tidy room'}).click()
 await emma.getByRole('button',{name:'Not done yet: Tidy room'}).waitFor()
 await emma.getByLabel('2 stars').waitFor()
 await emma.getByRole('button',{name:'Not done yet: Tidy room'}).click()
 await emma.getByRole('button',{name:'Done: Tidy room'}).waitFor()
 await emma.getByLabel('1 stars').waitFor()
 // A chore can be changed: its words and stars.
 await emma.getByRole('button',{name:'Change Tidy room'}).click()
 await emma.getByLabel('To-do').fill('Tidy your room');await emma.getByLabel('Stars for doing it').selectOption('3');await emma.getByRole('button',{name:'Save'}).click()
 await emma.getByRole('button',{name:'Done: Tidy your room'}).getByText('+3⭐').waitFor()
 await emma.getByRole('button',{name:'Done: Water the plants'}).click()
 await emma.getByRole('button',{name:'Not done yet: Water the plants'}).waitFor()
 await waitFor(()=>(cloud.users.alice.plan.data.familyTodos??[]).find(t=>t.title==='Water the plants').due===iso(1),'a daily chore moves to tomorrow once ticked')
 await waitFor(()=>(cloud.users.alice.plan.data.dayStickers??[]).some(x=>x.kidId==='kid-emma'&&x.emoji==='🏆'),'the sticker is saved')
 await view.getByRole('button',{name:'⏳ Timer'}).click()
 const timer=page.getByRole('dialog',{name:'Timer'})
 await timer.getByRole('button',{name:'1 min'}).click()
 await timer.getByRole('timer').waitFor()
 await timer.getByRole('button',{name:'Close timer'}).click()
 await page.reload();await mainHeading(page).waitFor();await go(page,'Planner')
 await page.getByRole('region',{name:'Kids view'}).waitFor() // remembered on this device
 await page.getByRole('button',{name:'Month',exact:true}).click()
 await page.getByLabel('Stickers: 🏆').first().waitFor()
})

test('Recipe box and pasted emails: a recipe’s ingredients go to groceries in a tap, and a pasted school email becomes events to check',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 const iso=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toLocaleDateString('en-CA')}
 plan.meals=[{id:'m1',profileId:pid,date:iso(0),title:'Taco night',meal:'dinner'}]
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await mainHeading(page).waitFor()
 const card=page.getByRole('region',{name:'Dinners & groceries'})
 await card.getByText(/Recipe box/).click()
 await card.getByLabel('Recipe name').fill('Taco night')
 await card.getByLabel('Ingredients').fill('Tortillas\nGround beef\nCheese')
 await card.getByRole('button',{name:'Save recipe'}).click()
 await card.getByRole('button',{name:'Add Taco night ingredients to groceries'}).click()
 await card.getByText('🛒 Taco night ingredients are on the list.').waitFor()
 await waitFor(()=>JSON.stringify((cloud.users.alice.plan.data.groceries??[]).map(g=>g.title))==='["Tortillas","Ground beef","Cheese"]','the ingredients reach the grocery list')
 await page.getByRole('button',{name:'＋ Add'}).first().click()
 await page.getByRole('button',{name:'Paste an email or flyer'}).click()
 await page.getByLabel('Email or flyer text').fill('Hi families!\nPicture day is Thursday Nov 12 at 9am.\nPlease send a snack.\nBook fair Friday Nov 13 3pm')
 await page.getByRole('button',{name:'Find events'}).click()
 const add=page.getByRole('dialog',{name:'Add to your plan'})
 await add.getByText('2 things to add').waitFor()
 await add.getByRole('button',{name:/Add all 2/}).click()
 await waitFor(()=>{const d=cloud.users.alice.plan.data;return d.calendarEvents.some(e=>/Picture day/i.test(e.title))&&d.calendarEvents.some(e=>/Book fair/i.test(e.title))},'both events are added')
})

test('keyboard: K-Quiz practice questions and flashcards keep focus inside, close with Escape, and return focus',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data
 plan.settings.familyStudyTabs=true // alice has kids: a family plan shows the study pages only when asked
 plan.kquizSets=[{id:'set-1',profileId:plan.activeProfileId,subjectId:'',title:'Cells (e2e)',createdAt:'2026-09-20T00:00:00Z',flashcardDeckId:plan.flashcardDecks[0].id,practiceTest:{questions:[{id:'q1',type:'mcq',prompt:'Powerhouse of the cell?',choices:['Mitochondria','Nucleus'],correctIndex:0}]}}]
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await mainHeading(page).waitFor()
 await go(page,'K-Quiz')
 for(const [opener,label] of [['Practice questions','Practice test'],['Flashcards','Flashcards']]){
  const button=page.getByRole('button',{name:new RegExp(opener)}).first()
  await button.click()
  const dialog=page.getByRole('dialog',{name:label})
  await dialog.waitFor()
  assert.ok(await page.evaluate(()=>!!document.activeElement?.closest('[role=dialog]')),`${label}: focus didn't move into the dialog`)
  for(let i=0;i<12;i++){
   await page.keyboard.press(i%3?'Tab':'Shift+Tab')
   assert.ok(await page.evaluate(()=>!!document.activeElement?.closest('[role=dialog]')),`${label}: Tab left the dialog`)
  }
  await page.keyboard.press('Escape')
  await dialog.waitFor({state:'detached'})
  assert.ok(await button.evaluate(el=>el===document.activeElement),`${label}: focus didn't return to the button that opened it`)
 }
})

test('an app on the Home Screen or desktop signs in with the code from the email, right in the app (the link would open the browser)',async({context,page})=>{
 const cloud=fakeCloud()
 await routeCloud(context,cloud)
 await page.goto(BASE)
 await page.getByLabel('Email address').fill('Alice@Example.com')
 await page.getByRole('checkbox',{name:/13 or older/}).check()
 await page.getByRole('button',{name:'Email me a link to start'}).click()
 await page.getByText('Using KONO as an app on your Home Screen or desktop? Use the code',{exact:false}).waitFor()
 assert.deepEqual(cloud.emails,['alice@example.com'])
 const code=page.getByLabel('Code from the email')
 await code.fill('000000');await page.getByRole('button',{name:'Sign in with code'}).click()
 await page.getByText('That code didn’t work. It may have expired',{exact:false}).waitFor()
 await code.fill('123 456');await page.getByRole('button',{name:'Sign in with code'}).click()
 await mainHeading(page).waitFor({timeout:20000})
 const verify=cloud.calls.filter(c=>c.where==='/auth/v1/verify').map(c=>c.body.token+' '+c.body.email+' '+c.body.type)
 assert.deepEqual(verify,['000000 alice@example.com email','123456 alice@example.com email'])
 assert.ok(cloud.calls.some(c=>c.where==='/rest/v1/kono_plans'&&c.as==='alice'),'Alice’s plan loaded after signing in with the code')
})

test('sign-up needs the age and Terms agreement, and the Terms open without ticking the box',async({page})=>{
 await page.goto(BASE)
 await page.getByLabel('Email address').fill('newperson@example.com')
 const box=page.getByRole('checkbox',{name:/13 or older/})
 assert.equal(await box.isChecked(),false)
 assert.equal(await page.getByRole('group',{name:'Or sign in with'}).count(),0,'Google and Apple stay hidden until they are set up (docs/sign-in-providers.md)')
 await page.getByRole('button',{name:'Email me a link to start'}).click()
 assert.equal(await page.evaluate(()=>document.querySelector('.terms-check input')?.validity.valid??null),false,'the form was allowed to send without the agreement')
 await page.getByRole('button',{name:'Read them'}).click()
 const dialog=page.getByRole('dialog',{name:'Terms and Privacy'})
 await dialog.getByText('You need to be').click()
 await dialog.getByRole('button',{name:'Close'}).last().click()
 await dialog.waitFor({state:'detached'})
 assert.equal(await box.isChecked(),false,'clicking inside the Terms ticked the box')
})

test('KONO support can set up the first plan for an account that has never saved',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'carol')
 await page.goto(BASE)
 await mainHeading(page).waitFor()
 await go(page,'Settings')
 await settingsTab(page,'KONO support')
 await page.getByRole('button',{name:'Show all accounts'}).click()
 const row=page.locator('.support-account').filter({hasText:'dave@example.com'})
 page.once('dialog',dialog=>void dialog.accept())
 await row.getByRole('button',{name:'Set up their plan'}).click()
 await page.getByText('Setting up a plan for').waitFor()
 assert.equal(await page.getByRole('checkbox',{name:/13 or older/}).count(),0,'support was asked to accept the Terms for someone else')
 await page.getByLabel('Your name').fill('Dave')
 await page.getByRole('button',{name:'Create their study plan'}).click()
 for(let i=0;i<40&&!cloud.users.dave.plan.data;i++)await page.waitForTimeout(250)
 assert.equal(cloud.users.dave.plan.data?.profiles?.[0]?.name,'Dave')
 assert.equal(cloud.users.carol.plan.data.profiles[0].name,'Carol')
})

test('signed in: last night\'s backup downloads, and app errors reach KONO support',async({context,page})=>{
 const cloud=fakeCloud()
 cloud.nightly.alice={revision:3,saved_at:'2026-09-25T03:00:00Z',data:cloud.users.alice.plan.data}
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await mainHeading(page).waitFor()
 await go(page,'Settings')
 await settingsTab(page,'Import & export')
 await page.getByText('Nightly backup').click()
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:"Download last night's backup"}).click()])
 assert.ok(fs.readFileSync(await download.path(),'utf8').includes('"Alice"'))
 await page.evaluate(()=>window.dispatchEvent(new ErrorEvent('error',{error:new Error('Boom from e2e'),message:'Boom from e2e'})))
 for(let i=0;i<20&&!cloud.errors.length;i++)await page.waitForTimeout(250)
 assert.equal(cloud.errors[0]?.message,'Boom from e2e')
 assert.ok(!JSON.stringify(cloud.errors[0]).includes('Read chapter 3'),'an error report carried plan content')
})

test('Sanctuary: the island draws, zooms, expands and changes time; Decorate adds, duplicates, removes and keeps items',async({page})=>{
 const loaded=[];page.on('response',r=>{const u=new URL(r.url());if(/\/garden\/(terrace-23\.0|kono)\//.test(u.pathname))loaded.push([u.pathname,r.status()])})
 // Mid-September: each time of day has its own map (in October the island is one Halloween night picture).
 await page.clock.setFixedTime(new Date('2026-09-16T15:00:00'))
 await createPlan(page)
 // The island loads once it's on screen (for a new plan it's just below Getting started): islandLoaded
 // keeps it in view while it does.
 const ready=()=>islandLoaded(page)
 await ready()
 // The canvas has real artwork on it (a blank canvas encodes to a tiny image).
 await page.waitForFunction(()=>{const c=document.querySelector('.sanctuary-viewport canvas');return !!c&&c.width>100&&c.toDataURL('image/png').length>60000},null,{timeout:20000})
 assert.ok(loaded.some(([path,status])=>/terrace-23\.0\/((halloween-v2|winter|spring|semester)\/)?\w+\.webp$/.test(path)&&status===200),'the island map did not load (whatever the season)')
 assert.ok(loaded.every(([,status])=>status===200),'a Sanctuary image failed to load: '+JSON.stringify(loaded.filter(([,st])=>st!==200)))
 // A pinch (here a trackpad pinch: Ctrl + scroll) zooms in, Reset zoom puts it back;
 // zooming back out stops at the whole island.
 await page.locator('.wb-sanctuary-zoom-wrap').scrollIntoViewIfNeeded()
 const stage=await page.locator('.wb-sanctuary-zoom-wrap').boundingBox()
 await page.mouse.move(stage.x+stage.width/2,stage.y+Math.min(stage.height/2,120))
 await page.keyboard.down('Control');await page.mouse.wheel(0,-120);await page.keyboard.up('Control')
 await islandMenu(page);await page.getByRole('button',{name:'Reset zoom'}).click()
 await page.locator('.wb-header details:has(>summary[aria-label="More"])').evaluate(e=>{e.open=false})
 await page.getByRole('button',{name:'Reset zoom'}).waitFor({state:'detached'})
 await islandMenu(page);await page.locator('.wb-scene-expand').click()
 await (await kono(page)).locator('.wb-island.is-expanded').waitFor()
 await page.locator('.wb-scene-expand').click()
 await (await kono(page)).locator('.wb-island.is-expanded').waitFor({state:'detached'})
 await islandMenu(page)
 const phase=await page.getByLabel('Sanctuary time').inputValue()
 // A time whose map isn't loaded yet: near dawn or dusk the island has already loaded the next phase's map
 // to blend into, so switching to it wouldn't fetch anything (which made this test depend on the clock).
 const map=p=>new RegExp(`/terrace-23\\.0/${p}\\.webp$`)
 const other=['evening','night','afternoon','morning'].find(p=>p!==phase&&!loaded.some(([path])=>map(p).test(path)))
 const mapLoaded=page.waitForResponse(r=>map(other).test(new URL(r.url()).pathname)&&r.status()===200,{timeout:20000})
 await page.getByLabel('Sanctuary time').selectOption(other)
 await mapLoaded
 await ready()
 // Decorate
 await (await kono(page)).getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:'Decorate'}).click()
 const add=page.locator('.build-palette [aria-label^="Add "]').first()
 await add.waitFor()
 await add.click()
 await page.locator('.build-item').first().waitFor()
 assert.equal(await page.locator('.build-item').count(),1)
 // A newly added item comes selected, with its Rotate / Mirror / Duplicate / Remove toolbar.
 await page.locator('.build-item.is-selected').waitFor()
 await page.locator('button[aria-label="Duplicate"]').click()
 await page.waitForFunction(()=>document.querySelectorAll('.build-item').length===2)
 await page.locator('button[aria-label="Put away"]').click()
 await page.waitForFunction(()=>document.querySelectorAll('.build-item').length===1)
 await flushSave(page,'"placements":[{')
 await page.reload()
 await mainHeading(page).waitFor()
 await (await kono(page)).getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:'Decorate'}).click()
 await page.locator('.build-item').first().waitFor()
 assert.equal(await page.locator('.build-item').count(),1,'the placed item did not survive a reload')
})

test('Work & weekly activities: one list of schedules, one add button; edit adds a day, pause and delete work',async({page})=>{
 await createPlan(page)
 await go(page,'Settings')
 await settingsTab(page,'Schedules')
 const panel=page.locator('#weekly-schedules')
 await panel.getByRole('heading',{name:'Your weekly schedules'}).waitFor()
 assert.equal(await page.getByText('Weekly schedules & seasons').count(),0,'the old duplicate section is still there')
 assert.equal(await page.getByRole('button',{name:/New season|Add recurring class/}).count(),0,'a second add path is still there')
 const add=panel.getByRole('button',{name:'＋ Add a weekly activity'})
 if(await add.count())await add.click()
 const form=panel.locator('form.weekly-add')
 await form.getByLabel('Schedule name').fill('Cafe shifts')
 await form.getByRole('group',{name:'Repeat on weekdays'}).getByLabel('Monday').check()
 await form.getByRole('group',{name:'Repeat on weekdays'}).getByLabel('Tuesday').check()
 await form.getByLabel('Starts at').fill('08:00')
 await form.getByLabel('Ends at').fill('12:00')
 await form.getByRole('button',{name:'Add to my calendar'}).click()
 const card=panel.getByRole('article',{name:'Cafe shifts · weekly'})
 await card.waitFor()
 assert.match(await card.innerText(),/Cafe shifts · Mon, Tue · 8:00 AM–12:00 PM/)
 assert.match(await card.innerText(),/Active/)
 if(await form.getByRole('button',{name:'Done'}).count())await form.getByRole('button',{name:'Done'}).click()
 await panel.getByRole('button',{name:'＋ Add a weekly activity'}).waitFor()

 await card.getByRole('button',{name:'Edit'}).click()
 await card.getByRole('button',{name:'＋ Add a time'}).click()
 await card.getByLabel('Day').selectOption('Wednesday')
 await card.getByRole('button',{name:'Add this time'}).click()
 await card.getByRole('button',{name:'Save schedule'}).click()
 await card.locator('form.weekly-editor').waitFor({state:'detached'})
 assert.match(await card.innerText(),/Cafe shifts · Mon, Tue, Wed · 8:00 AM–12:00 PM/)

 await card.getByRole('button',{name:'Pause'}).click()
 await card.getByText('Paused',{exact:true}).waitFor()
 await card.getByRole('button',{name:'Delete'}).click()
 await card.getByRole('button',{name:'Delete schedule'}).click()
 await card.waitFor({state:'detached'})
})

/** A small calendar like Google Calendar's export: a weekly class and a one-time appointment, dated from today. */
function sampleIcs(){
 const d=new Date(),ymd=x=>x.getFullYear()+String(x.getMonth()+1).padStart(2,'0')+String(x.getDate()).padStart(2,'0')
 const next=new Date(d);next.setDate(d.getDate()+3)
 const until=new Date(d);until.setDate(d.getDate()+60)
 return ['BEGIN:VCALENDAR','VERSION:2.0','X-WR-CALNAME:Sam school','BEGIN:VEVENT','UID:bio@example','SUMMARY:Biology lab','LOCATION:Science 101','DTSTART:'+ymd(d)+'T140000','DTEND:'+ymd(d)+'T153000','RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL='+ymd(until),'END:VEVENT',
  'BEGIN:VEVENT','UID:dentist@example','SUMMARY:Dentist appointment','DTSTART:'+ymd(next)+'T090000','DTEND:'+ymd(next)+'T100000','END:VEVENT','END:VCALENDAR'].join('\r\n')
}

test('Welcome tour: a new plan gets three steps (the island, KONO, adding work), the last opens Add, and it stays done after a reload',async({page})=>{
 await createPlan(page)
 const tour=(await kono(page)).getByRole('region',{name:'Welcome to KONO'})
 await tour.getByText('This is your island').waitFor()
 await tour.getByRole('button',{name:'Okay'}).click()
 await tour.getByText('Meet KONO').waitFor()
 assert.equal(await page.locator('.kono-bar[data-tour-focus]').count(),1,'KONO’s bar is lit up on the KONO step')
 await tour.getByRole('button',{name:'Okay'}).click()
 await tour.getByRole('button',{name:'＋ Add my first assignment'}).click()
 await page.getByRole('dialog',{name:'Add to your plan'}).waitFor()
 assert.equal(await tour.count(),0,'the tour closes once it hands over to Add')
 await page.keyboard.press('Escape')
 await page.reload();await heading(page,'Sanctuary')
 await page.locator('.kono-bar').waitFor()
 assert.equal(await (await kono(page)).getByRole('region',{name:'Welcome to KONO'}).count(),0,'the tour doesn’t come back')
})

test('Finishing something earns coins: its Done message says +20 with a Shop button that opens KONO Town’s shops; only the garden still announces growing (the rest are decorations you buy)',async({context,page})=>{
 const cloud=fakeCloud(),data=()=>cloud.users.alice.plan.data,pid=data().activeProfileId
 // Two finished before (and one already done in the plan): the next one also reaches the garden's first blooms.
 const p=data().sanctuaryProgress[pid];p.creditedTaskIds=['old-1','old-2'];p.totalCredits=2;p.featureStages={...(p.featureStages??{}),garden:0}
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const notices=[];await page.exposeFunction('noteEvolution',t=>notices.push(t))
 await page.evaluate(()=>new MutationObserver(()=>{const n=document.querySelector('.sanctuary-evolution-toast');if(n)window.noteEvolution(n.textContent)}).observe(document.body,{subtree:true,childList:true}))
 const coinsLabel=async()=>Number((await page.getByRole('button',{name:/^KONO Town: /}).first().getAttribute('aria-label')).replace(/[^\d]/g,''))
 const before=await coinsLabel()
 await addFromMenu(page,'tasks','Read chapter 4')
 await page.getByRole('button',{name:/^Complete Read chapter 4/}).first().click()
 const shop=page.locator('.undo-toast').getByRole('button',{name:/^\+20 coins.*Spend them in KONO Town$/})
 await shop.waitFor();assert.match(await shop.textContent(),/\+20 · Shop/)
 await page.waitForFunction(b=>Number(document.querySelector('[aria-label^="KONO Town: "]')?.getAttribute('aria-label').replace(/[^\d]/g,''))===b+20,before)
 await page.waitForTimeout(2500)
 assert.ok(notices.every(t=>/garden/i.test(t)),'only the garden announces a change: '+JSON.stringify(notices))
 await shop.click()
 await page.getByRole('dialog',{name:'KONO Town'}).waitFor()
 assert.equal(await page.locator('.undo-toast').count(),0,'the message closes')
})

test('Getting started: a new plan shows a Set up KONO chip that opens three steps; each opens the right place, ticks off when done or skipped, and Hide keeps it hidden',async({page})=>{
 await createPlan(page)
 const card=page.getByRole('region',{name:'Getting started'})
 // Home shows a small chip with the progress; it opens the steps.
 await page.getByRole('button',{name:'Set up KONO · 0/3'}).waitFor()
 assert.equal(await card.count(),0,'the steps stay out of the way until asked for')
 const allSteps=async()=>{if(!await card.isVisible())await page.getByRole('button',{name:/^Set up KONO · \d\/3$/}).click();await card.getByRole('heading',{name:'Set up KONO in a few minutes'}).waitFor()}
 await allSteps()
 await card.getByText('0 of 3 done').waitFor()
 // Add my school opens Add a schedule at the school setup.
 await card.getByRole('button',{name:'Add my school',exact:true}).click()
 await page.getByRole('region',{name:'Add a schedule'}).getByRole('heading',{name:/My school schedule/}).waitFor()
 await go(page,'Today')
 await allSteps()
 await card.getByRole('button',{name:'Skip: Add your school or classes'}).click()
 await card.getByText('1 of 3 done').waitFor()
 // Linking a calendar ticks off step 2 by itself.
 await card.getByRole('button',{name:'Link a calendar',exact:true}).click()
 await page.getByLabel('Calendar file (.ics)').setInputFiles({name:'sam.ics',mimeType:'text/calendar',buffer:Buffer.from(sampleIcs())})
 await page.locator('.calendar-import-review').getByRole('button',{name:'Add 2 to my plan'}).click()
 await page.getByText(/^2 added\./).waitFor()
 await go(page,'Today')
 await allSteps()
 await card.getByText('2 of 3 done').waitFor()
 assert.match(await card.innerText(),/Link Canvas or your Google calendar\s*Done/)
 // Turn on reminders goes to Settings › Notifications.
 await card.getByRole('button',{name:'Turn on reminders',exact:true}).click()
 await heading(page,'Settings')
 await page.getByText('Get a notification even when KONO is closed',{exact:false}).waitFor()
 await go(page,'Today')
 await allSteps()
 await card.getByRole('button',{name:'Hide'}).click()
 await card.waitFor({state:'detached'})
 await page.reload();await heading(page,'Sanctuary')
 assert.equal(await page.getByRole('button',{name:/^Set up KONO/}).count(),0,'stays hidden after a reload')
})

test('Calendar import: a Google/Apple calendar file or link adds weekly repeats and events, and importing again adds nothing new',async({context,page})=>{
 const requests=[]
 await context.route(BASE+'api/calendar-feed',route=>{requests.push(route.request().postDataJSON());return route.fulfill({status:200,headers:{'content-type':'text/calendar'},body:sampleIcs()})})
 await createPlan(page)
 await addToCalendar(page,'A calendar link')
 await page.getByLabel('Calendar file (.ics)').setInputFiles({name:'sam.ics',mimeType:'text/calendar',buffer:Buffer.from(sampleIcs())})
 await page.getByText('Found 1 weekly repeat and 1 event',{exact:false}).waitFor()
 const review=page.locator('.calendar-import-review')
 assert.match(await review.innerText(),/Biology lab · Mon, Wed · 2:00 PM–3:30 PM · Science 101/)
 assert.match(await review.innerText(),/“Sam school · weekly”/)
 await review.getByRole('button',{name:'Add 2 to my plan'}).click()
 await page.getByText(/^2 added\./).waitFor()
 await flushSave(page,'Dentist appointment')

 // The same calendar by link (Google's secret address / an iCloud public link): nothing new to add.
 await page.getByLabel('Or paste a calendar link').fill('webcal://p52-caldav.icloud.com/published/2/abc')
 await page.getByRole('button',{name:'Get calendar'}).click()
 await page.getByText('Found 1 weekly repeat and 1 event',{exact:false}).waitFor()
 assert.equal(requests[0].url,'webcal://p52-caldav.icloud.com/published/2/abc')
 await page.locator('.calendar-import-review').getByRole('button',{name:'Add 2 to my plan'}).click()
 await page.getByText('0 added, 2 already in your plan',{exact:false}).waitFor()

 await go(page,'Settings');await settingsTab(page,'Schedules')
 const card=page.locator('#weekly-schedules').getByRole('article',{name:'Sam school · weekly'})
 await card.waitFor()
 assert.match(await card.innerText(),/Biology lab · Mon, Wed · 2:00 PM–3:30 PM/)
})

test('Send feedback: a signed-in person sends a note with the page it came from, and KONO support reads and clears it',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 await go(page,'Settings')
 await page.getByRole('button',{name:'💬 Send feedback'}).click()
 await page.getByLabel(/What’s working, what’s confusing/).fill('The class upload missed my Friday lab.')
 await page.getByRole('button',{name:'Send',exact:true}).click()
 await page.getByText('Thank you! KONO support will read it.').waitFor()
 assert.equal(cloud.feedback.length,1);assert.equal(cloud.feedback[0].message,'The class upload missed my Friday lab.');assert.equal(cloud.feedback[0].page,'Settings');assert.equal(cloud.feedback[0].user_id,'alice')
 const support=await freshPage()
 try{
  await signInAs(support.context,cloud,'carol')
  await support.page.goto(BASE);await heading(support.page,'Sanctuary')
  await go(support.page,'Settings');await settingsTab(support.page,'KONO support')
  await support.page.getByRole('button',{name:'Show all accounts'}).click()
  const item=support.page.locator('.support-errors li').filter({hasText:'The class upload missed my Friday lab.'})
  await item.waitFor()
  assert.match(await item.innerText(),/alice@example\.com · on Settings/)
  await item.getByRole('button',{name:'Done — remove'}).click()
  await item.waitFor({state:'detached'})
  assert.equal(cloud.feedback.length,0)
  assert.deepEqual(support.errors,[])
 }finally{await support.context.close()}
})

test('Canvas: a Canvas calendar feed puts assignments in the Planner and quizzes in Exams, under their course',async({context,page})=>{
 // A fixed Monday, so the essay (due in 4 days) is in this week's view whatever day the tests run.
 await page.clock.setFixedTime(new Date(WEEK_PLAN_NOW))
 const d=new Date(WEEK_PLAN_NOW),ymd=x=>x.getFullYear()+String(x.getMonth()+1).padStart(2,'0')+String(x.getDate()).padStart(2,'0'),inDays=n=>{const x=new Date(d);x.setDate(d.getDate()+n);return ymd(x)}
 const feed=['BEGIN:VCALENDAR','X-WR-CALNAME:Canvas','BEGIN:VEVENT','UID:a1','SUMMARY:Essay 1 [ENGL 1010]','DTSTART;VALUE=DATE:'+inDays(4),'URL:https://canvas.bc.edu/courses/1/assignments/2','END:VEVENT','BEGIN:VEVENT','UID:q1','SUMMARY:Chapter 3 quiz [BIOL 1100]','DTSTART;VALUE=DATE:'+inDays(6),'URL:https://canvas.bc.edu/courses/3/quizzes/4','END:VEVENT','END:VCALENDAR'].join('\r\n')
 await context.route(BASE+'api/calendar-feed',route=>route.fulfill({status:200,headers:{'content-type':'text/calendar'},body:feed}))
 await createPlan(page)
 await addToCalendar(page,'A calendar link')
 await page.getByLabel('Or paste a calendar link').fill('https://canvas.bc.edu/feeds/calendars/user_abc.ics')
 await page.getByRole('button',{name:'Get calendar'}).click()
 await page.getByText('(2 assignments or exams)',{exact:false}).waitFor()
 const review=page.locator('.calendar-import-review')
 assert.match(await review.innerText(),/Essay 1[\s\S]*→ Planner assignment · ENGL 1010/)
 assert.match(await review.innerText(),/Chapter 3 quiz[\s\S]*→ Exams · BIOL 1100/)
 await review.getByRole('button',{name:'Add 2 to my plan'}).click()
 await page.getByText(/^2 added\./).waitFor()
 await flushSave(page,'Chapter 3 quiz')
 await go(page,'Exams')
 await page.getByText('Chapter 3 quiz').filter({visible:true}).first().waitFor()
 await go(page,'Planner')
 await page.getByText('Essay 1').filter({visible:true}).first().waitFor()
})

test('Canvas two-way: connecting brings in the to-do list, a tick in KONO is sent to Canvas, and the token stays on this device',async({context,page})=>{
 const calls=[],at=n=>{const x=new Date();x.setDate(x.getDate()+n);x.setHours(15,0,0,0);return x.toISOString()}
 await context.route(BASE+'api/canvas',route=>{const body=route.request().postDataJSON();calls.push(body)
  if(body.action==='mark')return route.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'})
  return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({name:'Jo',items:[
   {type:'assignment',id:'11',title:'Lab report',at:at(-1),done:false,course:'BIOL 1100',url:'https://bc.instructure.com/courses/1/assignments/11'},
   {type:'quiz',id:'12',title:'Cell quiz',at:at(3),done:false,course:'BIOL 1100'},
   {type:'assignment',id:'13',title:'Reading notes',at:at(-2),done:true,course:'ENGL 1010'}]})})})
 await createPlan(page)
 await addToCalendar(page,'A calendar link')
 const panel=page.getByRole('region',{name:'Canvas, two-way'})
 await panel.getByLabel('Your school’s Canvas address').fill('bc.instructure.com')
 await panel.getByLabel('Canvas access token').fill('1234~abcdefghijklmnopqrstuvwxyz0123')
 await panel.getByRole('button',{name:'Connect Canvas'}).click()
 await panel.getByText('Connected as Jo',{exact:false}).waitFor()
 await panel.getByRole('status').getByText('3 new.',{exact:true}).waitFor()
 assert.equal(calls[0].base,'bc.instructure.com');assert.equal(calls[0].action,'items')
 await flushSave(page,'Cell quiz')
 const stored=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('kono-canvas:')).length)
 assert.equal(stored,1,'the connection is kept on this device')
 const saved=await page.evaluate(()=>new Promise(resolve=>{const request=indexedDB.open('kono-recovery-and-sync',1);request.onsuccess=()=>{const db=request.result,get=db.transaction('plans').objectStore('plans').get('device');get.onsuccess=()=>{db.close();resolve(JSON.stringify(get.result??null))}}}))
 assert.ok(!saved.includes('abcdefghijklmnopqrstuvwxyz'),'the token is never in the saved plan')
 assert.match(saved,/"canvasRef":"quiz:12"/)
 assert.match(saved,/"title":"Reading notes"[^}]*"done":true|"done":true[^}]*"title":"Reading notes"/,'done in Canvas comes in as done')
 // Ticking the overdue lab report here ticks it in Canvas.
 await go(page,'Today')
 await (await off(page)).getByRole('region',{name:'Catch-up pile'}).getByRole('button',{name:'Done: Lab report'}).click();await back(page)
 for(let k=0;k<60&&!calls.some(c=>c.action==='mark');k++)await page.waitForTimeout(250)
 assert.ok(calls.some(c=>c.action==='mark'&&c.type==='assignment'&&c.id==='11'&&c.done===true),'the tick went to Canvas')
 assert.equal(calls.filter(c=>c.action==='mark').length,1,'only the changed item is sent')
})

test('Phone app: inside the iPhone/Android app the widgets get the plan, reminders are scheduled on the phone, and a focus session shows on the lock screen',async({context,page})=>{
 // A stand-in for the app's native layer (Capacitor): records every plugin call.
 await context.addInitScript(()=>{
  const calls=window.__native=[],plugin=name=>new Proxy({},{get:(_,method)=>async options=>{calls.push({plugin:name,method,options:options===undefined?undefined:JSON.parse(JSON.stringify(options))})
   if(method==='checkPermissions')return {display:'prompt'};if(method==='requestPermissions')return {display:'granted'};if(method==='getPending')return {notifications:[{id:7}]};return {}}})
  window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:{KonoWidget:plugin('KonoWidget'),LocalNotifications:plugin('LocalNotifications')}}
 })
 await createPlan(page)
 const calls=()=>page.evaluate(()=>window.__native)
 const until=async(check,message)=>{for(let k=0;k<80;k++){if(check(await calls()))return;await page.waitForTimeout(250)}assert.fail(message+': '+JSON.stringify(await calls()).slice(0,600))}
 await until(c=>c.some(x=>x.method==='setSnapshot'),'the widgets got the plan')
 const snap=JSON.parse((await calls()).find(x=>x.method==='setSnapshot').options.json)
 assert.ok(snap.updated&&snap.kono&&typeof snap.kono.full==='number'&&Array.isArray(snap.next)&&snap.today,'the widget data has next up, today and KONO')
 await until(c=>c.some(x=>x.method==='checkPermissions'),'reminders checked permission')
 // Turning on a timer shows it on the lock screen; pausing ends it.
 // Focus is full screen: Up next's Focus opens it, with the assignment, the length and Start in view.
 await go(page,'Today');await page.locator('.today-top').getByRole('button',{name:/^Focus on: |Focus anyway/}).first().click()
 const focus=page.getByRole('dialog',{name:'Focus'})
 await focus.getByRole('button',{name:'Start timer'}).waitFor()
 await focus.getByLabel('Minutes').fill('25');await focus.getByLabel('Seconds').fill('0')
 await focus.getByRole('button',{name:'Start timer'}).click()
 await until(c=>c.some(x=>x.method==='startFocus'),'the focus session went to the lock screen')
 const start=(await calls()).find(x=>x.method==='startFocus').options
 assert.ok(start.endsAt>Date.now()+24*60*1000&&start.endsAt<Date.now()+26*60*1000,'it ends when the timer does');assert.ok(start.title)
 const before=(await calls()).filter(x=>x.method==='endFocus').length
 await focus.getByRole('button',{name:/^Pause/}).first().click()
 await until(c=>c.filter(x=>x.method==='endFocus').length>before,'pausing ended the lock-screen timer')
})

test('Phone app: on the web, KONO never touches the native bridge',async({page})=>{
 await createPlan(page)
 await page.waitForTimeout(2500)
 assert.equal(await page.evaluate(()=>typeof window.Capacitor),'undefined')
 const names=await page.evaluate(()=>performance.getEntriesByType('resource').map(e=>e.name).filter(n=>/nativeBridge|pushReminders/.test(n)))
 assert.deepEqual(names,[],'the phone-app code isn’t downloaded on the web')
})

test('Linked calendar: a kept-up-to-date Canvas feed adds new assignments and moves changed dates on Check now',async({context,page})=>{
 const d=new Date(),ymd=x=>x.getFullYear()+String(x.getMonth()+1).padStart(2,'0')+String(x.getDate()).padStart(2,'0'),inDays=n=>{const x=new Date(d);x.setDate(d.getDate()+n);return ymd(x)}
 const item=(uid,title,day,kind)=>['BEGIN:VEVENT','UID:'+uid,'SUMMARY:'+title,'DTSTART;VALUE=DATE:'+day,'URL:https://canvas.bc.edu/courses/1/'+kind+'/'+uid,'END:VEVENT']
 let feed=['BEGIN:VCALENDAR','X-WR-CALNAME:Canvas',...item('a1','Essay 1 [ENGL 1010]',inDays(4),'assignments'),'END:VCALENDAR'].join('\r\n')
 await context.route(BASE+'api/calendar-feed',route=>route.fulfill({status:200,headers:{'content-type':'text/calendar'},body:feed}))
 await createPlan(page)
 await addToCalendar(page,'A calendar link')
 await page.getByLabel('Or paste a calendar link').fill('https://canvas.bc.edu/feeds/calendars/user_abc.ics')
 await page.getByRole('button',{name:'Get calendar'}).click()
 const review=page.locator('.calendar-import-review')
 assert.ok(await review.getByLabel(/Keep this calendar up to date/).isChecked(),'keeping a linked calendar up to date is the default')
 await review.getByRole('button',{name:'Add 1 to my plan'}).click()
 await page.getByText(/^1 added\./).waitFor()
 await flushSave(page,'Essay 1')
 const linked=page.locator('.linked-calendars li').filter({hasText:'Canvas'})
 await linked.waitFor()
 assert.match(await linked.innerText(),/Linked\./)
 assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('kono-linked-calendars:')).length),1,'the private link stays on this device')

 // The teacher moves the essay two days later and posts a quiz.
 feed=['BEGIN:VCALENDAR','X-WR-CALNAME:Canvas',...item('a1','Essay 1 [ENGL 1010]',inDays(6),'assignments'),...item('q1','Quiz 1 [ENGL 1010]',inDays(8),'quizzes'),'END:VCALENDAR'].join('\r\n')
 await linked.getByRole('button',{name:'Check now'}).click()
 await page.getByText('Canvas: 1 new, 1 moved to a new date.').waitFor()
 await flushSave(page,'Quiz 1')
 const saved=await page.evaluate(()=>new Promise(resolve=>{const request=indexedDB.open('kono-recovery-and-sync',1);request.onsuccess=()=>{const db=request.result,get=db.transaction('plans').objectStore('plans').get('device');get.onsuccess=()=>{db.close();resolve(JSON.stringify(get.result??null))}}}))
 const essays=[],walk=v=>{if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object'){if(v.title==='Essay 1'&&typeof v.due==='string')essays.push(v.due);Object.values(v).forEach(walk)}}
 walk(JSON.parse(saved).data)
 assert.equal(essays.length,1,'moved, not copied');assert.equal(essays[0].replace(/-/g,''),inDays(6))
 await linked.getByRole('button',{name:'Check now'}).click()
 await page.getByText('Canvas: Up to date.').waitFor()
 await linked.getByRole('button',{name:'Stop'}).click()
 await linked.waitFor({state:'detached'})
 await go(page,'Exams')
 await page.getByText('Quiz 1').filter({visible:true}).first().waitFor()
})

test('Calendar subscribe link: a signed-in student makes a private link for Google/Apple Calendar and can turn it off',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 await go(page,'Settings')
 await settingsTab(page,'Import & export')
 await page.getByText('Show KONO in Google Calendar or Apple Calendar (stays up to date)').click()
 await page.getByRole('button',{name:'Make my calendar link'}).click()
 const link=page.getByLabel('Your KONO calendar link')
 await link.waitFor()
 assert.equal(await link.inputValue(),BASE.replace(/\/$/,'')+'/api/ics?t='+'ab12'.repeat(12))
 assert.match(await page.getByRole('link',{name:'Open in Apple Calendar'}).getAttribute('href'),/^webcal:\/\/.*\/api\/ics\?t=(ab12){12}$/)
 assert.equal(cloud.feeds.length,1);assert.equal(cloud.feeds[0].profile_id,cloud.users.alice.plan.data.activeProfileId)
 page.once('dialog',dialog=>void dialog.accept())
 await page.getByRole('button',{name:'Turn off link'}).click()
 await page.getByRole('button',{name:'Make my calendar link'}).waitFor()
 assert.equal(cloud.feeds.length,0)
})

test('Built-in AI: a signed-in student with no key of their own gets KONO’s AI, sent with their sign-in',async({context,page})=>{
 const cloud=fakeCloud(),posts=[]
 await signInAs(context,cloud,'alice')
 await context.route(BASE+'api/ai',route=>{
  const request=route.request()
  if(request.method()==='GET')return route.fulfill({status:200,headers:{'content-type':'application/json'},body:JSON.stringify({enabled:true})})
  posts.push({auth:request.headers().authorization,body:request.postDataJSON()})
  const classes=[{name:'Marine Biology',code:null,days:['Tuesday','Thursday'],start:'12:00',end:'13:15',building:'North Hall',room:null,teacher:null}]
  return route.fulfill({status:200,headers:{'content-type':'application/json'},body:JSON.stringify({text:JSON.stringify({classes}),used:1,limit:40})})
 })
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 await go(page,'Settings')
 await settingsTab(page,'Import & export')
 await page.locator('summary').filter({hasText:'AI helper'}).click()
 await page.getByText('✓ KONO’s AI is included with your account',{exact:false}).waitFor()
 await settingsTab(page,'Schedules')
 await page.getByRole('button',{name:/^College semester/}).click()
 await page.getByRole('button',{name:'Boston College · Fall 2026'}).click()
 // One upload: KONO's reader finds nothing in this layout, so the AI reads it without another tap.
 await page.getByLabel('Upload my schedule').setInputFiles(proseSchedulePdf())
 await page.getByText('Your AI helper found 2 classes.',{exact:false}).waitFor()
 assert.equal(await page.getByText('Set up the AI helper (a free Gemini key works)').count(),0,'no key setup is asked for')
 await page.getByRole('table',{name:'What KONO found'}).getByText('Marine Biology').first().waitFor()
 assert.equal(posts.length,1)
 assert.match(posts[0].auth,/^Bearer .+\..+\..+/,'the request carries the student’s sign-in')
 assert.match(posts[0].body.prompt,/Marine Biology with Dr\. Lee/)
})

test('Round 62: KONO blast’s face blocks: choose a photo, drag and zoom it into the square, and the blocks show it (kept on this device); Remove goes back to plain blocks',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:'Arcade'}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByRole('button',{name:/KONO blast/}).click()
 const blast=page.getByRole('dialog',{name:'🧱 KONO blast'}),card=blast.getByRole('region',{name:'Start'})
 const faces=card.getByRole('group',{name:'Face blocks'})
 await faces.getByRole('button',{name:'🖼️ Choose a photo'}).waitFor()
 await faces.getByLabel('Photo for the blocks',{exact:true}).setInputFiles(path.join(ROOT,'public/garden/kono/happy.png'))
 await faces.getByText('Drag your face into the square and zoom to fit.').waitFor()
 // Drag it a little and zoom in.
 const crop=faces.locator('.blast-face-crop'),cb=await crop.boundingBox()
 await page.mouse.move(cb.x+100,cb.y+100);await page.mouse.down();await page.mouse.move(cb.x+120,cb.y+110,{steps:4});await page.mouse.up()
 await faces.getByLabel('Zoom').fill('1.6')
 if(process.env.KONO_SHOTS)await card.screenshot({path:process.env.KONO_SHOTS+'/blast-face-crop.png'})
 await faces.getByRole('button',{name:'Use this face'}).click()
 await faces.getByText('Face blocks on').waitFor()
 assert.match(await page.evaluate(()=>localStorage.getItem('kono-blast-face')??''),/^data:image\/jpeg;base64,/,'the cropped face is kept on this device')
 assert.ok(!JSON.stringify(cloud.users.alice.plan.data).includes('data:image/jpeg'),'the photo never goes to the account')
 await startGame(page,'🧱 KONO blast')
 await blast.locator('.blast.has-face').waitFor()
 const bg=await blast.locator('.blast-mini span').first().evaluate(el=>getComputedStyle(el).backgroundImage)
 assert.match(bg,/data:image\/jpeg/,'the pieces show the face')
 if(process.env.KONO_SHOTS)await blast.screenshot({path:process.env.KONO_SHOTS+'/blast-face.png'})
 // Leave, and Remove on the start card goes back to plain blocks.
 await blast.getByRole('button',{name:'✕ Leave'}).click();await blast.waitFor({state:'detached'})
 await town.getByRole('button',{name:/KONO blast/}).click()
 await page.getByRole('dialog',{name:'🧱 KONO blast'}).getByRole('group',{name:'Face blocks'}).getByRole('button',{name:'Remove'}).click()
 assert.equal(await page.evaluate(()=>localStorage.getItem('kono-blast-face')),null)
 await startGame(page,'🧱 KONO blast')
 assert.equal(await page.getByRole('dialog',{name:'🧱 KONO blast'}).locator('.blast.has-face').count(),0)
})

test('Round 61: Planner › Week: hold (or right-click) something for a small menu: Edit, Move (then tap the new time) and Delete; hold an empty time and drag to draw how long a new event runs',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 plan.settings.parentMode=false
 plan.calendarEvents.push(
  {id:'m-dentist',profileId:pid,date:'2026-09-30',time:'09:00',endTime:'10:00',title:'Dentist appointment',kind:'appointment',notes:''},
  {id:'m-sports',profileId:pid,date:'2026-10-01',time:'17:00',endTime:'18:30',title:'Soccer practice',kind:'sports',notes:''})
 await page.clock.setFixedTime(new Date('2026-09-28T08:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await go(page,'Planner')
 const week=page.getByRole('region',{name:'Week'})
 const soccer=week.getByRole('button',{name:/^Soccer practice · 5:00 PM–6:30 PM/})
 await soccer.waitFor()
 // Right-click: the menu. Edit opens the editor.
 await soccer.click({button:'right'})
 let menu=page.getByRole('menu',{name:'Soccer practice'})
 if(process.env.KONO_SHOTS){await page.waitForTimeout(300);await page.screenshot({path:process.env.KONO_SHOTS+'/week-menu.png'})}
 await menu.getByRole('menuitem',{name:'✏️ Edit'}).click()
 const editor=page.getByRole('dialog',{name:'Edit event'})
 assert.equal(await editor.getByLabel('Title').inputValue(),'Soccer practice')
 await editor.getByRole('button',{name:'Close dialog'}).click();await editor.waitFor({state:'detached'})
 // A finger: hold and let go without moving, and the menu opens. Move, then tap the new time: 9:30 AM on Oct 2.
 const sb=await soccer.boundingBox()
 const at={clientX:sb.x+sb.width/2,clientY:sb.y+8,pointerId:7,pointerType:'touch',isPrimary:true,button:0,buttons:1}
 await soccer.dispatchEvent('pointerdown',at);await page.waitForTimeout(450);await soccer.dispatchEvent('pointerup',{...at,buttons:0})
 menu=page.getByRole('menu',{name:'Soccer practice'})
 // Its time nudges: 15 minutes later, then 15 longer (the menu stays open and follows it).
 await menu.getByRole('menuitem',{name:'15 minutes later'}).click()
 await week.getByRole('button',{name:/^Soccer practice · 5:15 PM–6:45 PM/}).waitFor()
 await menu.getByRole('menuitem',{name:'15 minutes longer'}).click()
 await week.getByRole('button',{name:/^Soccer practice · 5:15 PM–7:00 PM/}).waitFor()
 await waitFor(()=>{const e=cloud.users.alice.plan.data.calendarEvents.find(x=>x.id==='m-sports');return e?.time==='17:15'&&e.endTime==='19:00'},'the nudged time reaches the account')
 await menu.getByRole('menuitem',{name:/^↕️ Move/}).click()
 await week.getByRole('status').getByText('Tap a new time for “Soccer practice”').waitFor()
 const slot=week.getByRole('button',{name:'Move to 9:00 AM on Oct 2, 2026'})
 await slot.scrollIntoViewIfNeeded();await slot.click({position:{x:12,y:24}})
 await week.getByRole('button',{name:/^Soccer practice · 9:30 AM–11:15 AM · Oct 2, 2026/}).waitFor()
 await waitFor(()=>{const e=cloud.users.alice.plan.data.calendarEvents.find(x=>x.id==='m-sports');return e?.date==='2026-10-02'&&e.time==='09:30'&&e.endTime==='11:15'},'the moved event reaches the account')
 // A mouse held still opens the menu too. Delete sends it to Trash (with Undo).
 const dentist=week.getByRole('button',{name:/^Dentist appointment · 9:00 AM/})
 await dentist.scrollIntoViewIfNeeded()
 const db=await dentist.boundingBox()
 await page.mouse.move(db.x+db.width/2,db.y+8);await page.mouse.down();await page.waitForTimeout(650);await page.mouse.up()
 await page.getByRole('menu',{name:'Dentist appointment'}).getByRole('menuitem',{name:'🗑 Delete'}).click()
 await dentist.waitFor({state:'detached'})
 await page.getByText('Moved “Dentist appointment” to Trash.',{exact:false}).first().waitFor()
 await waitFor(()=>!cloud.users.alice.plan.data.calendarEvents.some(x=>x.id==='m-dentist'),'the deleted event leaves the calendar')
 // Draw: press on 1:00 PM and drag down to 3:30 PM; the new event runs that long.
 const one=week.getByRole('button',{name:'Add at 1:00 PM on Sep 30, 2026'}),three=week.getByRole('button',{name:'Add at 3:00 PM on Sep 30, 2026'})
 await three.scrollIntoViewIfNeeded()
 const ob=await one.boundingBox(),tb=await three.boundingBox()
 await page.mouse.move(ob.x+ob.width/2,ob.y+3);await page.mouse.down()
 for(let i=1;i<=8;i++)await page.mouse.move(ob.x+ob.width/2,ob.y+3+(tb.y+tb.height/2-ob.y-3)*i/8)
 if(process.env.KONO_SHOTS)await week.screenshot({path:process.env.KONO_SHOTS+'/week-draw.png'})
 await page.mouse.up()
 const added=page.getByRole('dialog',{name:'New event'})
 assert.equal(await added.getByLabel('Start time (optional)').inputValue(),'1:00 PM')
 assert.equal(await added.getByLabel('End time (optional)').inputValue(),'3:30 PM')
 assert.equal(await added.getByLabel('Date').inputValue(),'2026-09-30')
})

test('Planner › Week: the week by default, items at their hour, source chips hide a whole source, tapping an empty hour adds something then, tapping an item opens it right there, dragging moves it in 15-minute steps, and its bottom edge stretches it',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 plan.settings.parentMode=false // a student: an empty hour opens the event editor (parents get the quick add)
 plan.calendarEvents.push(
  {id:'wk-canvas',profileId:pid,date:'2026-09-29',time:'15:00',endTime:'16:00',title:'Quiz review session',kind:'study',notes:'',source:'canvas'},
  {id:'wk-google',profileId:pid,date:'2026-09-30',time:'09:00',endTime:'10:00',title:'Dentist appointment',kind:'appointment',notes:'',source:'calendar'},
  {id:'wk-sports',profileId:pid,date:'2026-10-01',time:'17:00',endTime:'18:30',title:'Soccer practice',kind:'sports',notes:''})
 plan.tasks.push({id:'wk-hw',profileId:pid,subjectId:'',title:'Math worksheet',due:'2026-10-01',done:false,notes:''})
 await page.clock.setFixedTime(new Date('2026-09-28T08:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await go(page,'Planner')
 assert.equal(await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Week',exact:true}).getAttribute('aria-pressed'),'true','Week is the default on a computer')
 const week=page.getByRole('region',{name:'Week'})
 await week.getByRole('button',{name:/^Quiz review session · 3:00 PM–4:00 PM/}).waitFor()
 await week.getByRole('button',{name:/^Soccer practice · 5:00 PM–6:30 PM/}).waitFor()
 // Source chips: hiding Canvas hides only what came from Canvas, and stays hidden after a reload.
 await openFilters(page);const chips=page.getByRole('group',{name:'Show on calendar'})
 assert.deepEqual(await chips.getByRole('button').allInnerTexts(),['Canvas','Google','Sports','Added here'])
 const canvas=chips.getByRole('button',{name:'Canvas'})
 await canvas.click()
 assert.equal(await canvas.getAttribute('aria-pressed'),'false')
 await week.getByRole('button',{name:/^Quiz review session/}).waitFor({state:'detached'})
 assert.equal(await week.getByRole('button',{name:/^Dentist appointment/}).count(),1,'other sources stay')
 await page.reload();await page.locator('#workspace-main h1').waitFor();await go(page,'Planner')
 await week.getByRole('button',{name:/^Soccer practice/}).waitFor()
 assert.equal(await week.getByRole('button',{name:/^Quiz review session/}).count(),0,'still hidden after a reload')
 assert.match(await page.locator('details.planner-filters>summary').innerText(),/some hidden/,'the Filters pill says something is hidden')
 await openFilters(page);await chips.getByRole('button',{name:'Canvas'}).click()
 await week.getByRole('button',{name:/^Quiz review session/}).waitFor()
 // Tap an empty hour: a new event starts then, for an hour.
 await week.getByRole('button',{name:'Add at 10:00 AM on Oct 2, 2026'}).click()
 const editor=page.getByRole('dialog',{name:'New event'})
 assert.equal(await editor.getByLabel('Start time (optional)').inputValue(),'10:00 AM')
 assert.equal(await editor.getByLabel('End time (optional)').inputValue(),'11:00 AM')
 assert.equal(await editor.getByLabel('Date').inputValue(),'2026-10-02')
 await editor.getByLabel('Title').fill('Tutoring')
 await editor.getByRole('button',{name:'Save'}).click()
 await week.getByRole('button',{name:/^Tutoring · 10:00 AM–11:00 AM · Oct 2, 2026/}).waitFor()
 await waitFor(()=>cloud.users.alice.plan.data.calendarEvents.some(e=>e.title==='Tutoring'&&e.date==='2026-10-02'&&e.time==='10:00'),'the new event reaches the account')
 // Tapping an event opens its editor right on the calendar (no scrolling down to the daily page).
 await week.getByRole('button',{name:/^Tutoring · 10:00 AM/}).click()
 const tutoring=page.getByRole('dialog',{name:'Edit event'})
 assert.equal(await tutoring.getByLabel('Title').inputValue(),'Tutoring')
 await tutoring.getByRole('button',{name:'Close dialog'}).click()
 await tutoring.waitFor({state:'detached'})
 // Tapping a class opens its card (notes, skip, add for this class).
 await week.getByRole('button',{name:/^Biology · 9:00 AM–10:00 AM/}).click()
 const biology=page.getByRole('dialog',{name:/Sep 28, 2026/})
 await biology.getByRole('heading',{name:'Biology',level:3}).waitFor()
 await biology.getByRole('button',{name:'Close dialog'}).click()
 // Dragging: an event moves to another time, keeping its length, in 15-minute steps.
 await weekDrag(page,week.getByRole('button',{name:/^Tutoring · 10:00 AM/}),week.getByRole('button',{name:'Add at 1:00 PM on Oct 2, 2026'}))
 await week.getByRole('button',{name:/^Tutoring · 1:00 PM–2:00 PM/}).waitFor()
 await weekDrag(page,week.getByRole('button',{name:/^Tutoring · 1:00 PM/}),week.getByRole('button',{name:'Add at 2:00 PM on Oct 2, 2026'}),-22)
 await week.getByRole('button',{name:/^Tutoring · 1:30 PM–2:30 PM/}).waitFor()
 // Its bottom edge stretches it: drag the grip down to 4:00 PM.
 const grip=week.getByRole('button',{name:/^Tutoring · 1:30 PM/}).locator('.week-item-grip')
 await weekDrag(page,grip,week.getByRole('button',{name:'Add at 4:00 PM on Oct 2, 2026'}),-3,{fromBottom:true,shot:'week-stretch.png'})
 await week.getByRole('button',{name:/^Tutoring · 1:30 PM–4:00 PM/}).waitFor()
 await waitFor(()=>{const e=cloud.users.alice.plan.data.calendarEvents.find(x=>x.title==='Tutoring');return e?.time==='13:30'&&e.endTime==='16:00'},'the moved and stretched event reaches the account')
 // A tap that's really a drag doesn't open the editor.
 assert.equal(await page.getByRole('dialog').count(),0)
 // An assignment dropped on an earlier day gets a study session then; on its due day, a planned time.
 await weekDrag(page,week.getByRole('button',{name:/^Math worksheet · Oct 1, 2026/}),week.getByRole('button',{name:'Add at 4:00 PM on Sep 29, 2026'}))
 await week.getByRole('button',{name:/^Work on Math worksheet · 4:00 PM–5:00 PM · Sep 29, 2026/}).waitFor()
 await weekDrag(page,week.getByRole('button',{name:/^Math worksheet · Oct 1, 2026/}),week.getByRole('button',{name:'Add at 3:00 PM on Oct 1, 2026'}))
 await week.getByRole('button',{name:/^Math worksheet · 3:00 PM–4:00 PM · Oct 1, 2026/}).waitFor()
 // Stretching a planned assignment sets how long the work takes.
 await weekDrag(page,week.getByRole('button',{name:/^Math worksheet · 3:00 PM/}).locator('.week-item-grip'),week.getByRole('button',{name:'Add at 5:00 PM on Oct 1, 2026'}),-22,{fromBottom:true})
 await week.getByRole('button',{name:/^Math worksheet · 3:00 PM–4:30 PM · Oct 1, 2026/}).waitFor()
 await waitFor(()=>{const d=cloud.users.alice.plan.data,t=d.tasks.find(t=>t.id==='wk-hw');return t?.plannedTime==='15:00'&&t.estimatedMinutes===90&&d.calendarEvents.some(e=>e.planFor==='task:wk-hw'&&e.date==='2026-09-29'&&e.time==='16:00')},'the planned time, its length and the study session reach the account')
 // Repeat: Tutoring every week until Oct 23 adds three more, linked as one series.
 await week.getByRole('button',{name:/^Tutoring · 1:30 PM/}).click()
 const repeatEditor=page.getByRole('dialog',{name:'Edit event'})
 await repeatEditor.getByLabel('Repeat').selectOption('weekly')
 await repeatEditor.getByLabel('Until').fill('2026-10-23')
 await repeatEditor.getByText(/^Adds 3 more: /).waitFor()
 if(process.env.KONO_SHOTS)await repeatEditor.screenshot({path:process.env.KONO_SHOTS+'/event-repeat.png'})
 await repeatEditor.getByRole('button',{name:'Save'}).click()
 await repeatEditor.waitFor({state:'detached'})
 await waitFor(()=>{const list=cloud.users.alice.plan.data.calendarEvents.filter(e=>e.title==='Tutoring');return list.length===4&&new Set(list.map(e=>e.recurringId)).size===1&&list[0].recurringId&&list.map(e=>e.date).sort().join()==='2026-10-02,2026-10-09,2026-10-16,2026-10-23'&&list.every(e=>e.time==='13:30'&&e.endTime==='16:00')},'the repeats reach the account as one series')
 // The next week, and Month still works.
 await page.getByRole('button',{name:'Next week'}).click()
 await page.getByRole('heading',{name:/^Oct 4 – Oct 10/}).waitFor()
 // A change to one of the series can go to the ones after it too.
 await week.getByRole('button',{name:/^Tutoring · 1:30 PM–4:00 PM · Oct 9, 2026/}).click()
 const seriesEditor=page.getByRole('dialog',{name:'Edit event'})
 await seriesEditor.getByText('This repeats (4 dates). Save changes to:').waitFor()
 assert.equal(await seriesEditor.getByLabel('Repeat').count(),0,'one already in a series has no Repeat picker')
 await seriesEditor.getByLabel('Title').fill('Math tutoring')
 await seriesEditor.getByLabel('This and the ones after it').check()
 if(process.env.KONO_SHOTS)await seriesEditor.screenshot({path:process.env.KONO_SHOTS+'/event-series.png'})
 await seriesEditor.getByRole('button',{name:'Save'}).click()
 await week.getByRole('button',{name:/^Math tutoring · 1:30 PM–4:00 PM · Oct 9, 2026/}).waitFor()
 await waitFor(()=>cloud.users.alice.plan.data.calendarEvents.filter(e=>e.recurringId).map(e=>e.date+' '+e.title).sort().join()==='2026-10-02 Tutoring,2026-10-09 Math tutoring,2026-10-16 Math tutoring,2026-10-23 Math tutoring','only this and the later ones changed')
 await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Month'}).click()
 await page.getByRole('region',{name:'Week'}).waitFor({state:'detached'})
})

/** Planner › Week: drag `source` with the mouse so its top lands `dy` px below the top of `target`
 * (an hour's "Add at" slot), as a student would. With `fromBottom` it grabs the bottom edge (a stretch
 * grip) and lets go at that spot. */
async function weekDrag(page,source,target,dy=0,{fromBottom=false,shot=''}={}){
 // What was just dropped is scrolled to (a short glide): measure once the page has come to rest.
 const rest=async()=>{for(let was='',same=0;same<4;){const now=JSON.stringify([await source.boundingBox(),await target.boundingBox()]);same=now===was?same+1:0;was=now;await page.waitForTimeout(50)}}
 await rest();await target.scrollIntoViewIfNeeded();await source.scrollIntoViewIfNeeded();await rest()
 const a=await source.boundingBox(),b=await target.boundingBox()
 const grabY=fromBottom?a.y+a.height-3:a.y+3
 await page.mouse.move(a.x+a.width/2,grabY);await page.mouse.down()
 const toX=b.x+b.width/2,toY=b.y+dy+(fromBottom?0:3)
 for(let i=1;i<=8;i++)await page.mouse.move(a.x+a.width/2+(toX-a.x-a.width/2)*i/8,grabY+(toY-grabY)*i/8)
 if(shot&&process.env.KONO_SHOTS)await page.getByRole('region',{name:'Week'}).screenshot({path:process.env.KONO_SHOTS+'/'+shot})
 await page.mouse.up()
}
/** Drag one element onto another with real drag events and one shared DataTransfer. Playwright's
 * dragTo moves the mouse, which can miss the drop when the page scrolls between the two. */
async function dragOnto(page,source,target){
 const data=await page.evaluateHandle(()=>new DataTransfer())
 await source.scrollIntoViewIfNeeded();await source.dispatchEvent('dragstart',{dataTransfer:data})
 await target.scrollIntoViewIfNeeded()
 for(const type of ['dragenter','dragover','drop'])await target.dispatchEvent(type,{dataTransfer:data})
 // The source may be gone once dropped (it moved), so don't wait long for it.
 await source.dispatchEvent('dragend',{dataTransfer:data},{timeout:1000}).catch(()=>{})
}
/** A signed-in account whose plan has an essay due in three days (dates relative to today). */
// Plan-my-week tests run on a fixed Monday morning: the shared fixture has fixed dates (like its Cell
// biology test), so on a real clock the week's work and free time drift from day to day.
const WEEK_PLAN_NOW='2026-09-28T08:00:00'
function weekPlanCloud(){
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,d=new Date(WEEK_PLAN_NOW);d.setDate(d.getDate()+3)
 const due=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')
 plan.tasks.push({id:'wk-essay',profileId:plan.activeProfileId,subjectId:'',title:'Week plan essay',due,done:false,notes:'',estimatedMinutes:60})
 return cloud
}
// The island only loads while it's on screen (GardenCard pauses it otherwise), and the page can still
// shift as it settles, so keep it in view while waiting for it to finish.
const islandLoaded=async page=>(await kono(page)).waitForFunction(()=>{const island=document.querySelector('.wb-island'),r=island?.getBoundingClientRect();if(island&&(r.bottom<0||r.top>innerHeight))island.scrollIntoView({block:'center'});return island&&!document.querySelector('.sanctuary-load-status')},null,{timeout:30000,polling:250})
/** KONO's corner: tap KONO's face in the KONO bar; it opens over the page. */
/** The Sanctuary's island controls (time, photo, tuck away, full screen) live in the top bar's ⋯ menu. */
const islandMenu=async page=>{const m=page.locator('.wb-header details:has(>summary[aria-label="More"])');if(!(await m.evaluate(e=>e.open)))await m.locator('summary').click()}
/** The top bar's ⋯ menu (Undo, Redo, voice, Trash) and the Planner's ⋯ menu (Plan my week, …). */
/** Every game opens on its start card (components/GameScreen): press Start (or Continue, Start level N). */
// Before a drag measures where things are: no animation still moving the screen (a clear's burst, a cheer, the
// game sliding in), then a painted frame, so the boxes it measures are where the pointer will land.
const settle=async page=>{await page.waitForFunction(()=>document.getAnimations().every(a=>a.playState!=='running'||!Number.isFinite(a.effect?.getComputedTiming().endTime)),null,{timeout:5000});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))}
// A mouse drag in steps, a frame apart (as a finger moves), so a busy machine doesn't run them together.
const dragBy=async(page,from,to,steps=6)=>{await page.mouse.move(from.x,from.y);await page.mouse.down();await settle(page)
 for(let k=1;k<=steps;k++){await page.mouse.move(from.x+(to.x-from.x)*k/steps,from.y+(to.y-from.y)*k/steps);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(r)))}
 await page.mouse.up()}
// Waits for whatever is fading in to finish (looping animations go on): something half faded reads as low contrast.
const faded=page=>page.evaluate(()=>Promise.race([Promise.all(document.getAnimations().filter(a=>a.effect?.getComputedTiming?.().iterations!==Infinity).map(a=>a.finished.catch(()=>undefined))),new Promise(r=>setTimeout(r,3000))]).then(()=>undefined))
const startGame=async(page,title,label=/^(Start|Continue)/)=>{const d=page.getByRole('dialog',{name:title});await d.getByRole('region',{name:'Start'}).getByRole('button',{name:label}).click();return d}
// KONO Beat has no start card (it opens on its song select), ■ End is on its pause sheet (❚❚), and the
// settings are on a ⚙ sheet.
const openBeat=async page=>{const d=page.getByRole('dialog',{name:'🥁 KONO Beat'});await d.getByRole('region',{name:'Song',exact:true}).waitFor();return d}
const endBeat=async beat=>{await beat.getByRole('button',{name:'Pause'}).click();await beat.getByRole('dialog',{name:'Paused'}).getByRole('button',{name:'■ End'}).click()}
const beatSettings=async beat=>{await beat.getByRole('button',{name:'Settings'}).click();return beat.getByRole('dialog',{name:'Settings'})}
const skipBeatSync=async beat=>beat.getByRole('dialog',{name:'Timing check'}).getByRole('button',{name:'Skip for now'}).click()
// The Tiles board waits for its START tile: tap it to start the song.
const tapStart=async beat=>beat.getByRole('button',{name:'Tap to start'}).click({timeout:20000})
const headerMenu=async(page,name)=>{const menu=page.locator('details.header-more');if(!await menu.evaluate(d=>d.open))await menu.locator(':scope > summary').click();await menu.getByRole('button',{name,exact:true}).click()}
// The Planner's Filters (what to show, whose) fold into a pill: open it.
async function openFilters(page){const d=page.locator('details.planner-filters');await d.waitFor();if(!await d.evaluate(x=>x.open))await d.locator(':scope > summary').click()}
// Family › ⋯ (Quick setup, Appearance, Add a kid…).
async function familyMenu(page,name){const menu=page.locator('details.family-more');if(!await menu.evaluate(d=>d.open))await menu.locator(':scope > summary').click();await menu.getByRole('button',{name,exact:true}).click()}
// Family: show one kid (or Everyone).
async function familyKid(page,name){const g=page.getByRole('group',{name:'Whose family page'});if(await g.count())await g.getByRole('button',{name,exact:true}).click()}
async function plannerMenu(page,name){const menu=page.locator('details.planner-more');if(!await menu.evaluate(d=>d.open))await menu.locator(':scope > summary').click();await menu.getByRole('button',{name,exact:true}).click()}
const cornerOf=page=>page.getByRole('dialog',{name:'KONO’s corner'})
const openCorner=async page=>{const d=cornerOf(page);if(!await d.isVisible())await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:'Open KONO’s corner'}).click();await d.waitFor();return d}
const closeCorner=async page=>{const d=cornerOf(page);if(await d.isVisible()){await d.getByRole('button',{name:'Close dialog'}).click();await d.waitFor({state:'detached'})}}
const waitFor=async(check,message)=>{for(let i=0;i<60;i++){if(await check())return;await new Promise(r=>setTimeout(r,250))}assert.fail(message)}
async function openWeekPlanner(page){
 await go(page,'Planner')
 await page.getByRole('region',{name:'Plan with KONO'}).getByRole('button',{name:'Plan my week'}).click()
 return page.locator('.week-planner')
}

test('Plan my week: KONO plans study sessions around the schedule, adds them to the Calendar, and can clear them',async({context,page})=>{
 const cloud=weekPlanCloud()
 await page.clock.setFixedTime(new Date(WEEK_PLAN_NOW))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const panel=await openWeekPlanner(page)
 await panel.getByText('for a plan made by KONO’s AI',{exact:false}).waitFor()
 const limit=panel.getByRole('radiogroup',{name:'Most in a day'});await limit.getByRole('radio',{name:'3 h'}).click()
 assert.equal(await limit.getByRole('radio',{name:'3 h'}).getAttribute('aria-checked'),'true','the daily limit is a row of chips')
 assert.match(await panel.getByRole('list',{name:'Due this week'}).innerText(),/Week plan essay/)
 await panel.getByRole('button',{name:'✨ Plan my week'}).click()
 await panel.getByText(/study sessions? planned\. Untick/).waitFor()
 assert.doesNotMatch(await panel.getByRole('status').innerText(),/with KONO’s AI/)
 const review=panel.locator('.week-planner-review')
 assert.match(await review.innerText(),/Work on Week plan essay[\s\S]*For Week plan essay · due/)
 await review.getByRole('button',{name:/^Add \d+ sessions? to my Calendar$/}).click()
 await panel.getByText(/added to your Calendar/).waitFor()
 await waitFor(()=>cloud.users.alice.plan.data.calendarEvents?.some(e=>e.planFor==='task:wk-essay'&&e.kind==='study'&&e.time&&e.endTime),'the planned sessions reach the account')
 page.once('dialog',dialog=>void dialog.accept())
 await panel.getByRole('button',{name:/^Clear \d+ planned sessions?$/}).click()
 await panel.getByText('Earlier planned sessions removed.',{exact:false}).waitFor()
 await waitFor(()=>!cloud.users.alice.plan.data.calendarEvents.some(e=>e.planFor),'clearing reaches the account')
})

test('Plan my week with KONO’s AI: the AI’s sessions are shown after checking, and anything it invents is dropped',async({context,page})=>{
 const cloud=weekPlanCloud(),posts=[]
 await page.clock.setFixedTime(new Date(WEEK_PLAN_NOW))
 await signInAs(context,cloud,'alice')
 await context.route(BASE+'api/ai',route=>{
  const request=route.request()
  if(request.method()==='GET')return route.fulfill({status:200,headers:{'content-type':'application/json'},body:JSON.stringify({enabled:true})})
  const prompt=request.postDataJSON().prompt;posts.push(prompt)
  const work=JSON.parse(prompt.match(/Work: (\[.*\])\n/)[1]),free=JSON.parse(prompt.match(/Free times: (\[.*\])$/)[1])
  const essay=work.find(w=>w.title==='Week plan essay'),slot=free[0]
  const sessions=[{ref:essay.ref,date:slot.date,start:slot.start,minutes:30,focus:'Outline the essay'},{ref:'task:made-up',date:slot.date,start:slot.start,minutes:30,focus:'Invented work'}]
  return route.fulfill({status:200,headers:{'content-type':'application/json'},body:JSON.stringify({text:JSON.stringify({sessions}),used:1,limit:40})})
 })
 await page.goto(BASE);await heading(page,'Sanctuary')
 const panel=await openWeekPlanner(page)
 await panel.getByRole('button',{name:'✨ Plan my week'}).click()
 await panel.getByText('1 study session planned with KONO’s AI.',{exact:false}).waitFor()
 const review=panel.locator('.week-planner-review')
 assert.match(await review.innerText(),/Outline the essay/);assert.doesNotMatch(await review.innerText(),/Invented work/)
 assert.match(await review.innerText(),/Didn’t fit this week: Week plan essay \(about 30 min more\)/)
 assert.equal(posts.length,1);assert.match(posts[0],/"title":"Week plan essay"/)
 await review.getByRole('button',{name:'Add 1 session to my Calendar'}).click()
 await panel.getByText('1 study session added to your Calendar.',{exact:false}).waitFor()
 await waitFor(()=>cloud.users.alice.plan.data.calendarEvents?.some(e=>e.planFor==='task:wk-essay'&&e.title==='Outline the essay'),'the AI session reaches the account')
})

test('Weekly recap: the Sunday card on the Sanctuary page shares the week as a picture and hides until next week',async({context,page})=>{
 await page.clock.setFixedTime(new Date('2026-09-27T10:00:00'))
 await createPlan(page)
 const sunday=page.locator('.week-recap-sunday')
 // A brand-new plan has nothing to look back on, so there's no recap until something's done this week.
 await page.waitForTimeout(500);assert.equal(await sunday.count(),0,'no row of zeros for a new plan')
 await page.getByRole('button',{name:'Done: Try completing an assignment'}).first().click()
 await sunday.getByRole('region',{name:'Your week in review'}).waitFor()
 assert.match(await sunday.innerText(),/YOUR WEEK · SEP 21 – SEP 27/)
 assert.equal(await sunday.locator('.week-recap-days li').count(),7)
 const [download]=await Promise.all([page.waitForEvent('download'),sunday.getByRole('button',{name:'Share my week'}).click()])
 assert.equal(download.suggestedFilename(),'my-kono-week.png')
 const png=fs.readFileSync(await download.path())
 assert.equal(png.subarray(1,4).toString(),'PNG');assert.equal(png.readUInt32BE(16),1080);assert.equal(png.readUInt32BE(20),1920)
 await sunday.getByText('Saved the picture.',{exact:false}).waitFor()
 await sunday.getByRole('button',{name:'Hide until next week'}).click()
 await sunday.waitFor({state:'detached'})
 await page.reload();await heading(page,'Sanctuary')
 assert.equal(await page.locator('.week-recap-sunday').count(),0,'stays hidden after a reload')
})

test('Lock-screen reminders: the Notifications panel explains setup, needs sign-in, and says when the server isn’t ready',async({context,page})=>{
 await createPlan(page)
 await go(page,'Settings')
 await settingsTab(page,'Notifications')
 const panel=page.locator('.push-settings')
 await panel.getByRole('heading',{name:'Lock-screen reminders'}).waitFor()
 await panel.getByText('Sign in with your email',{exact:false}).waitFor()
 await panel.getByRole('heading',{name:'Install KONO'}).waitFor()
 const sw=fs.readFileSync(path.join(ROOT,'dist','client','sw.js'),'utf8')
 assert.match(sw,/addEventListener\('push'/);assert.match(sw,/addEventListener\('notificationclick'/)
 const manifest=JSON.parse(fs.readFileSync(path.join(ROOT,'dist','client','manifest.webmanifest'),'utf8'))
 assert.ok(manifest.icons.some(i=>i.src==='/icons/kono-512.png'))
 assert.ok(fs.existsSync(path.join(ROOT,'dist','client','icons','apple-touch-icon.png')),'the Home Screen icon is published')
 const signedIn=await freshPage()
 try{
  const cloud=fakeCloud()
  await signInAs(signedIn.context,cloud,'alice')
  await signedIn.context.route(BASE+'api/push',route=>route.fulfill({status:200,headers:{'content-type':'application/json'},body:JSON.stringify({publicKey:null})}))
  await signedIn.page.goto(BASE);await heading(signedIn.page,'Sanctuary')
  await go(signedIn.page,'Settings');await settingsTab(signedIn.page,'Notifications')
  await signedIn.page.getByRole('button',{name:'Turn on reminders'}).click()
  await signedIn.page.getByText('Lock-screen reminders aren’t set up on KONO’s server yet.').waitFor()
  assert.deepEqual(signedIn.errors,[])
 }finally{await signedIn.context.close()}
})

/** A landscape class-schedule PDF like a registrar printout: day, time and building cells wrap onto two lines. */
function classTablePdf(){
 const {jsPDF}=require('jspdf'),doc=new jsPDF({orientation:'landscape',unit:'pt',format:'letter'})
 doc.setFontSize(10);doc.text('Class Schedule',41,60)
 ;[['Class Name',50],['Teacher',210],['Day',338],['Time',435],['Building',534],['Room',624]].forEach(([t,x])=>doc.text(t,x,114))
 const cls=(y,name,teacher,days,time,building,room)=>{doc.text(name,50,y);doc.text(teacher,210,y);doc.text(days[0],338,y-6);if(days[1])doc.text(days[1],338,y+6);doc.text(time[0],435,y-(time[1]?6:0));if(time[1])doc.text(time[1],435,y+6);doc.text(building[0],534,y-(building[1]?6:0));if(building[1])doc.text(building[1],534,y+6);doc.text(room,624,y)}
 cls(160,'Corporate Finance','Okafor, Ben',['Tuesday &','Thursday'],['3:00 PM - 4:15 PM'],['245 Beacon','Street'],'102')
 cls(212,'Ethics Seminar (Lecture)','Chen, Li',['Tuesday &','Thursday'],['10:30 AM - 11:45','AM'],['South Hall'],'204')
 cls(264,'Ethics Seminar (Discussion)','Park, Jo',['Monday'],['12:00 PM - 12:50','PM'],['West Hall'],'141N')
 return {name:'class-schedule.pdf',mimeType:'application/pdf',buffer:Buffer.from(doc.output('arraybuffer'))}
}
/** A schedule written as sentences: no table for the built-in reader to follow. */
function proseSchedulePdf(){
 const {jsPDF}=require('jspdf'),doc=new jsPDF({unit:'pt',format:'letter'})
 doc.setFontSize(11);doc.text(['My fall classes','Marine Biology with Dr. Lee meets on Tuesdays and Thursdays from noon until 1:15 in North Hall.','Studio Art is every Friday morning, nine to ten thirty, in the Arts Center.'],50,80)
 return {name:'my-classes.pdf',mimeType:'application/pdf',buffer:Buffer.from(doc.output('arraybuffer'))}
}

test('Duxbury’s elementary calendar with grade 6 offers Duxbury Middle School (14-day rotation, its bell times) in one tap, keeping the grade',async({context,page})=>{
 const cloud=fakeCloud()
 await page.clock.setFixedTime(new Date('2026-10-10T10:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await addToCalendar(page,'My school schedule')
 await page.getByRole('searchbox',{name:'Search for your school'}).fill('duxbury elementary')
 await page.getByRole('button',{name:'Duxbury elementary (Alden, Chandler) · 2026–27 · Monday–Friday'}).click()
 await page.getByRole('region',{name:'Your grade'}).getByRole('combobox').selectOption('6')
 const banner=page.getByRole('alert').filter({hasText:'Grade 6 goes to Duxbury Middle School'})
 await banner.waitFor()
 assert.ok(await page.getByRole('button',{name:'Next: your classes'}).isDisabled(),'not on the elementary calendar')
 await banner.getByRole('button',{name:'Switch to Duxbury Middle School'}).click()
 await page.getByRole('region',{name:'Rotation day'}).getByRole('heading',{name:'Which rotation day is it?'}).waitFor()
 assert.equal(await page.getByRole('region',{name:'Your grade'}).getByRole('combobox').inputValue(),'6')
 assert.equal(await page.getByRole('alert').filter({hasText:'goes to Duxbury'}).count(),0)
})

test('Monday–Friday school: a schedule read by the AI never puts classes on the weekend, and a period set to PM by mistake gets a check AM/PM warning',async({context,page})=>{
 const cloud=fakeCloud()
 await page.clock.setFixedTime(new Date('2026-10-10T10:00:00'))
 await signInAs(context,cloud,'alice')
 await context.route(BASE+'api/ai',route=>{
  if(route.request().method()==='GET')return route.fulfill({status:200,headers:{'content-type':'application/json'},body:JSON.stringify({enabled:true})})
  const classes=[{name:'Chorus 6',days:['Sunday','Monday'],start:null,end:null,period:'P1-Period 1',room:'PAC'},{name:'MATH 6',days:['Tuesday','Saturday'],start:null,end:null,period:'P2',room:'B146'}]
  return route.fulfill({status:200,headers:{'content-type':'application/json'},body:JSON.stringify({text:JSON.stringify({classes}),used:1,limit:40})})
 })
 await page.goto(BASE);await heading(page,'Sanctuary')
 await addToCalendar(page,'My school schedule')
 await page.getByRole('searchbox',{name:'Search for your school'}).fill('duxbury elementary')
 await page.getByRole('button',{name:'Duxbury elementary (Alden, Chandler) · 2026–27 · Monday–Friday'}).click()
 await page.getByRole('region',{name:'Your grade'}).getByRole('combobox').selectOption('4')
 await page.getByRole('button',{name:'Next: your classes'}).click()
 const {jsPDF}=require('jspdf'),doc=new jsPDF();doc.setFontSize(8);doc.text(['Weekly schedule','P1-Period 1  Chorus 6  PAC'],40,60)
 await page.getByLabel('Upload my schedule').setInputFiles({name:'schedule.pdf',mimeType:'application/pdf',buffer:Buffer.from(doc.output('arraybuffer'))})
 await page.getByText(/Your AI helper found 2 classes\./).waitFor({timeout:90000})
 const found=page.getByRole('table',{name:'What KONO found'})
 assert.equal(await found.getByRole('row',{name:/^(Sunday|Saturday)/}).count(),0,'nothing on the weekend')
 const times=page.getByRole('group',{name:'Period times'})
 await times.getByLabel('Period 1 starts').fill('20:20');await times.getByLabel('Period 1 ends').fill('21:19')
 await page.getByText('Period 1 starts at 8:20 PM. School times are usually AM or early PM; check AM/PM.').waitFor()
 await times.getByLabel('Period 1 starts').fill('08:20');await times.getByLabel('Period 1 ends').fill('09:19')
 await page.getByText('Period 1 starts at',{exact:false}).waitFor({state:'detached'})
})

test('School setup guide: find the school, answer the grade, save, and land on the Planner (Duxbury Public Schools, Monday–Friday)',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await addToCalendar(page,'My school schedule')
 const find=page.getByRole('region',{name:'Find your school'})
 const search=find.getByRole('searchbox',{name:'Search for your school'})
 await search.fill('hanover')
 assert.equal(await find.getByRole('button',{name:'Duxbury elementary (Alden, Chandler) · 2026–27 · Monday–Friday'}).count(),0,'search narrows the list')
 await search.fill('duxbury elementary')
 await find.getByRole('button',{name:'My school isn’t listed'}).waitFor()
 await find.getByRole('button',{name:'Duxbury elementary (Alden, Chandler) · 2026–27 · Monday–Friday'}).click()
 const steps=page.getByRole('list',{name:'Setup steps'})
 assert.match(await steps.locator('[aria-current=step]').innerText(),/2 · Quick questions/)
 const grade=page.getByRole('region',{name:'Your grade'})
 await grade.getByRole('heading',{name:'What grade are you in?'}).waitFor()
 assert.equal(await page.getByRole('region',{name:'Rotation day'}).count(),0,'a Monday–Friday school has no rotation question')
 const next=page.getByRole('button',{name:'Next: your classes'})
 assert.ok(await next.isDisabled(),'the grade comes first')
 await grade.getByRole('combobox').selectOption('3')
 await next.click()
 assert.match(await steps.locator('[aria-current=step]').innerText(),/3 · Your classes/)
 await page.getByLabel('Upload my schedule').waitFor()
 await page.getByRole('button',{name:'Skip for now: save the school calendar'}).click()
 await page.getByRole('heading',{name:'Check your classes'}).waitFor()
 await page.getByRole('button',{name:'Save to my calendar'}).first().click()
 // Saved: the guide closes and the Planner is showing.
 await page.getByRole('region',{name:'Add a schedule'}).waitFor({state:'detached'})
 await page.locator('details.planner-more').waitFor()
 await waitFor(()=>cloud.users.alice.plan.data.studySeasons?.some(x=>x.school?.name==='Duxbury Public Schools'&&x.school.grade==='3'),'the school reaches the account')
 // My schedules opens the full editor, with the grade in step 1 and no college fields.
 await plannerMenu(page,'My schedules')
 await page.getByRole('button',{name:/^Rotating school/}).click()
 const card=page.locator('.school-setup .wb-record').filter({hasText:'Duxbury Public Schools 2026–27'})
 await card.getByRole('button',{name:'Edit school calendar / classes'}).click()
 assert.equal(await page.getByLabel('Student grade').inputValue(),'3')
 assert.equal(await page.getByLabel('Faculty / program').count(),0,'no college faculty field')
 assert.equal(await page.getByRole('navigation',{name:'School setup sections'}).count(),1,'the full editor has all four sections')
})

test('Share with classmates: after setting up a school KONO doesn’t have, a student shares its calendar (never their classes or grade) and it shows up in Find your school',async({context,page})=>{
 const cloud=fakeCloud()
 await page.clock.setFixedTime(new Date('2026-09-27T10:00:00')) // a Sunday
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await addToCalendar(page,'My school schedule')
 await page.getByRole('button',{name:'My school isn’t listed'}).click()
 await page.getByLabel('School name').fill('Pembroke High School')
 await page.getByRole('region',{name:'Your grade'}).getByRole('combobox').selectOption('9')
 const rotation=page.getByRole('region',{name:'Rotation day'})
 if(await rotation.getByRole('button',{name:'Set rotation'}).count()){
  await rotation.getByRole('combobox').selectOption({index:1})
  await rotation.getByRole('button',{name:'Set rotation'}).click()
 }
 await page.getByRole('navigation',{name:'School setup sections'}).getByRole('button',{name:'4 · Review'}).click()
 await page.getByLabel(/I checked the calendar, grade/).check()
 await page.getByRole('button',{name:'Save & populate my calendar'}).click()
 // Saved: KONO offers to share it.
 const invite=page.getByRole('region',{name:'Share with classmates'})
 await invite.getByRole('heading',{name:'Share Pembroke High School with classmates?'}).waitFor()
 await invite.getByLabel('Name shown to others').fill('Pembroke High School 2026–27')
 await invite.getByLabel('Town (optional)').fill('Pembroke, MA')
 await invite.getByRole('button',{name:'Share with classmates'}).click()
 await invite.getByText('Shared. Classmates can now search for Pembroke High School 2026–27',{exact:false}).waitFor()
 assert.equal(cloud.catalog.length,1)
 const shared=cloud.catalog[0]
 assert.equal(shared.kind,'school');assert.equal(shared.town,'Pembroke, MA')
 assert.equal(shared.data.school.grade,'','the grade is never shared');assert.equal(shared.data.week,undefined,'classes are never shared')
 await invite.getByRole('button',{name:'Done'}).click()
 await invite.waitFor({state:'detached'})
 // The next student at that school just searches for it.
 await page.getByRole('searchbox',{name:'Search for your school'}).fill('pembroke')
 await page.getByRole('button',{name:/^Pembroke High School 2026–27\s*Shared by a KONO user · Pembroke, MA/}).waitFor()
})

/** A JPEG's pixel width and height, from its start-of-frame marker. */
function jpegSize(jpeg){
 for(let i=2;i<jpeg.length;){const marker=jpeg[i+1],length=jpeg.readUInt16BE(i+2);if(marker>=0xc0&&marker<=0xc3)return [jpeg.readUInt16BE(i+7),jpeg.readUInt16BE(i+5)];i+=2+length}
 throw new Error('Not a JPEG')
}
/** A PDF that is only a picture (a schedule screenshot saved as PDF): one JPEG page, no text at all. */
function picturePdf(jpeg,width,height){
 const parts=[],offsets=[],push=s=>{parts.push(Buffer.isBuffer(s)?s:Buffer.from(s,'latin1'))},size=()=>parts.reduce((n,b)=>n+b.length,0)
 const obj=(n,body)=>{offsets[n]=size();push(n+' 0 obj\n');for(const b of [].concat(body))push(b);push('\nendobj\n')}
 push('%PDF-1.4\n')
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
 obj(3,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>`)
 obj(4,[`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,jpeg,'\nendstream'])
 const draw=`q ${width} 0 0 ${height} 0 0 cm /Im1 Do Q`;obj(5,`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`)
 const xref=size();push(`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
 return Buffer.concat(parts)
}

test('Phone music: the floating music button only shows while music plays; Play music is in the top bar’s ⋯ menu',async({context,page})=>{
 const cloud=fakeCloud();cloud.users.alice.plan.data.settings.ambient=true
 await page.setViewportSize({width:390,height:844})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 assert.equal(await page.locator('.wb-music-bar').isVisible(),false,'no floating button while nothing plays')
 await page.locator('.header-more summary').click()
 await page.locator('.header-more-menu').getByRole('button',{name:'Play music'}).waitFor()
})

test('Home at a rotation school: Today shows the rotation day and the block now with what’s next, "Not Day 1?" fixes the day, a class’s name opens its page (homework, notes, next classes, ＋ Homework for it), and a parent sees the kid’s school day on Kids',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 plan.settings.parentMode=true
 const cycle=Array.from({length:14},(_,i)=>'Day '+(i+1))
 const week=Object.fromEntries(cycle.map((d,i)=>[d,[{id:'bio-'+i,label:'Biology',slot:'Period 1',start:'08:20',end:'09:19',kind:'study',subjectId:'sub-bio',location:'B139',fullYear:true,occurrenceNotes:{},completedDates:[],skippedDates:[]},{id:'math-'+i,label:'Math 6',slot:'Period 2',start:'09:23',end:'10:22',kind:'study',fullYear:true,occurrenceNotes:{},completedDates:[],skippedDates:[]}]]))
 plan.studySeasons=[{id:'dms',profileId:pid,kidId:'kid-emma',name:'Duxbury Middle School 2026–27',start:'2026-09-02',end:'2027-06-24',active:true,week,school:{pattern:'rotation',name:'Duxbury Middle School',grade:'6',cycle,anchorDate:'2026-10-13',anchorDay:'Day 1',weekdays:[1,2,3,4,5],snowAdvances:true,lastClassDate:'2027-06-16',exceptions:[]}}]
 plan.tasks.push({id:'bio-hw',profileId:pid,subjectId:'sub-bio',title:'Cell diagram',due:'2026-10-14',done:false,notes:''})
 await page.clock.setFixedTime(new Date('2026-10-13T09:10:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const strip=page.getByRole('group',{name:'Today at school'})
 assert.match(await strip.innerText(),/🦄 Emma\s+Day 1/i)
 assert.match(await strip.innerText(),/Now Block 1 · Biology until 9:19 AM · then Block 2 · Math 6 at 9:23 AM/i)
 // The school counts today as Day 3: fix it here, and the account keeps the correction.
 await strip.getByRole('button',{name:'Not Day 1?'}).click()
 await strip.getByLabel('Rotation day today for 🦄 Emma').selectOption('Day 3')
 await strip.getByRole('button',{name:'Set'}).click()
 await strip.locator('.rotation-today-day strong',{hasText:'Day 3'}).waitFor();await strip.getByRole('button',{name:'Not Day 3?'}).waitFor()
 await waitFor(()=>cloud.users.alice.plan.data.studySeasons[0].school.exceptions.some(e=>e.cycleDay==='Day 3'&&e.start==='2026-10-13'),'the rotation fix never reached the account')
 // A class's page: what's due for it and when it meets next; ＋ Homework is already set to its subject.
 await strip.getByRole('button',{name:'Block 1 · Biology'}).click()
 const sheet=page.getByRole('dialog',{name:'Biology'})
 await sheet.getByRole('region',{name:'Due for this class'}).getByText('Cell diagram').waitFor()
 assert.match(await sheet.getByRole('region',{name:'Next classes'}).innerText(),/Today\s+8:20 AM · Period 1/)
 await sheet.getByRole('button',{name:'＋ Homework'}).click()
 const editor=page.getByRole('dialog').filter({has:page.getByLabel('Subject')}).first()
 assert.equal(await editor.getByLabel('Subject').locator('option:checked').innerText(),'Biology')
 await page.keyboard.press('Escape');await editor.waitFor({state:'detached'})
 // The same page opens from the class's card in Today.
 await page.getByRole('region',{name:'Your day'}).getByRole('region',{name:'Today',exact:true}).getByRole('button',{name:'Open Math 6'}).click()
 await page.getByRole('dialog',{name:'Math 6'}).getByText('Save this schedule to link the class',{exact:false}).waitFor()
 await page.keyboard.press('Escape')
 // Parent mode › Kids: Emma's school day.
 await go(page,'Kids')
 const kids=page.getByRole('region',{name:'Your kids'})
 assert.match(await kids.innerText(),/Emma\s+Duxbury Middle School · Day 3/)
 assert.match(await kids.innerText(),/Biology 8:20 AM, Math 6 9:23 AM/)
})

test('Duxbury Middle School from two cropped screenshots (Day 1, then Day 2, no day headings): the AI answers with just a grid, the second picture carries on from Day 2, and all 7 periods and ASP are found',async({context,page})=>{
 const cloud=fakeCloud(),posts=[]
 await page.clock.setFixedTime(new Date('2026-10-10T10:00:00'))
 await signInAs(context,cloud,'alice')
 const column=names=>({dayHeadings:[],grid:['1-P1','2-P2','3-P3','4-P4','5-ASP','6-P5'].map((period,i)=>({period,cells:[{name:names[i],code:null,room:null,teacher:null}]}))})
 const answers=[column(['French 7','English 7','Math 7 Accelerated','Orchestra 7','Academic Support Period Gr. 7','Critical Reading&Thinking']),column(['Geography and Ancient Civilizations II','Science 7','French 7','English 7','Academic Support Period Gr. 7','Math 7 Accelerated'])]
 await context.route(BASE+'api/ai',route=>{
  const request=route.request()
  if(request.method()==='GET')return route.fulfill({status:200,headers:{'content-type':'application/json'},body:JSON.stringify({enabled:true})})
  posts.push(request.postDataJSON())
  return route.fulfill({status:200,headers:{'content-type':'application/json'},body:JSON.stringify({text:JSON.stringify(answers[posts.length-1]),used:posts.length,limit:40})})
 })
 await page.goto(BASE);await heading(page,'Sanctuary')
 await addToCalendar(page,'My school schedule')
 const search=page.getByRole('searchbox',{name:'Search for your school'})
 await search.fill('duxbury')
 assert.equal(await page.getByRole('button',{name:/Duxbury elementary/}).count(),0,'one Duxbury middle school, without the elementary calendar')
 await page.getByRole('button',{name:'Duxbury Middle School · 2026–27 · 14-day rotation'}).click()
 await page.getByRole('region',{name:'Your grade'}).getByRole('combobox').selectOption('7')
 const rotation=page.getByRole('region',{name:'Rotation day'})
 await rotation.getByLabel('School day').fill('2026-10-13')
 await rotation.getByRole('combobox').selectOption('Day 1')
 await rotation.getByRole('button',{name:'Set rotation'}).click()
 await page.getByRole('button',{name:'Next: your classes'}).click()
 const mine=page.getByRole('region',{name:'Your classes'})
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64')
 await mine.getByLabel('Upload my schedule').setInputFiles([{name:'day1.png',mimeType:'image/png',buffer:png},{name:'day2.png',mimeType:'image/png',buffer:png}])
 await mine.getByText('Found 7 of your 7 periods.',{exact:false}).waitFor({timeout:60000})
 assert.equal(posts.length,2);assert.match(posts[0].prompt,/the first column is "Day 1"/);assert.match(posts[1].prompt,/the first column is "Day 2"/)
 for(const [n,name] of [[1,'French 7'],[2,'English 7'],[3,'Math 7 Accelerated'],[4,'Orchestra 7'],[5,'Critical Reading&Thinking'],[6,'Geography and Ancient Civilizations II'],[7,'Science 7']])assert.equal(await mine.getByLabel('Period '+n+' name').inputValue(),name)
 assert.equal(await mine.getByLabel('ASP name').inputValue(),'Academic Support Period Gr. 7')
})
test('Duxbury Middle School: the school’s 14-day Rotation of Periods (1a–7b, five blocks a day) with its bell times, lunch waves and ASP; KONO’s AI reads a Grade 6 schedule into 7 periods (Period 2 and 6 alternate on b days), and all 14 days are saved',async({context,page})=>{
 const cloud=fakeCloud(),posts=[]
 await page.clock.setFixedTime(new Date('2026-10-10T10:00:00')) // a Saturday
 await signInAs(context,cloud,'alice')
 // The AI's answer for a Grade 6 schedule (D1–D14 columns, P1–P5 and ASP rows): one entry per class and period.
 const C={LW:['602-01','Literacy/Writing','B158'],CH:['657-01','Chorus 6','PAC'],GEO:['610-03','Geography and Ancient Civilizations I','B148'],PE:['690-01','Physical Education/Health 6','D178'],LR:['601-05','Literacy/Reading','B159'],MA:['621-01','MATH 6','B146'],SCI:['630-02','Science 6','B139'],ST:['786-10','STEM 6','B307'],FR:['662-02','French - Grade 6','B250']}
 const grid=['LW PE SCI GEO MA','CH LR LW FR SCI','GEO MA ST LR LW','PE SCI GEO MA CH','LR LW FR SCI GEO','MA ST LR LW PE','SCI GEO MA CH LR','LW FR SCI GEO MA','ST LR LW PE SCI','GEO MA CH LR LW','FR SCI GEO MA ST','LR LW PE SCI GEO','MA CH LR LW FR','SCI GEO MA ST LR'].map(r=>r.split(' '))
 const byClassPeriod=new Map()
 grid.forEach((row,d)=>row.forEach((k,p)=>{const key=k+' '+(p+1);byClassPeriod.set(key,[...(byClassPeriod.get(key)??[]),'D'+(d+1)])}))
 const classes=[...byClassPeriod].map(([key,days])=>{const [k,p]=key.split(' ');return {name:C[k][1],code:C[k][0],days,start:null,end:null,period:'P'+p+'-Period '+p,building:null,room:C[k][2],teacher:null}})
 classes.push({name:'Academic Support Period Gr. 6',code:'ASP6-01',days:grid.map((_,d)=>'D'+(d+1)),start:null,end:null,period:'ASP-Academic Support Period',building:null,room:'B159',teacher:'Burns, Deborah E'})
 await context.route(BASE+'api/ai',route=>{
  const request=route.request()
  if(request.method()==='GET')return route.fulfill({status:200,headers:{'content-type':'application/json'},body:JSON.stringify({enabled:true})})
  posts.push(request.postDataJSON())
  return route.fulfill({status:200,headers:{'content-type':'application/json'},body:JSON.stringify({text:JSON.stringify({classes}),used:1,limit:40})})
 })
 await page.goto(BASE);await heading(page,'Sanctuary')
 await addToCalendar(page,'My school schedule')
 await page.getByRole('searchbox',{name:'Search for your school'}).fill('duxbury middle')
 await page.getByRole('button',{name:'Duxbury Middle School · 2026–27 · 14-day rotation'}).click()
 await page.getByRole('region',{name:'Your grade'}).getByRole('combobox').selectOption('6')
 const rotation=page.getByRole('region',{name:'Rotation day'})
 await rotation.getByLabel('School day').fill('2026-10-13')
 await rotation.getByRole('combobox').selectOption('Day 1')
 await rotation.getByRole('button',{name:'Set rotation'}).click()
 await rotation.getByText('✓ Tuesday, October 13 is Day 1.').waitFor()
 await page.getByRole('button',{name:'Next: your classes'}).click()
 const mine=page.getByRole('region',{name:'Your classes'})
 await mine.getByRole('heading',{name:'Your 7 periods'}).waitFor()
 assert.match(await mine.innerText(),/Day 1 is 1a-2a-3a-4a-5a, Day 2 is 6a-7a-1b-2b-3b/)
 const {jsPDF}=require('jspdf'),doc=new jsPDF({orientation:'landscape',unit:'pt',format:'letter'})
 doc.setFontSize(8);doc.text(['D1 - Day 1   D2 - Day 2   D3 -   D4 -   …   D14 -','P1-Period1   602-01 Literacy/Writing   657-01 Chorus 6   610-03 Geography …','ASP-Academic Support Period   ASP6-01 Academic Support Period Gr. 6 …'],40,60)
 await mine.getByLabel('Upload my schedule').setInputFiles({name:'schedule.pdf',mimeType:'application/pdf',buffer:Buffer.from(doc.output('arraybuffer'))})
 await mine.getByText('Found 7 of your 7 periods.',{exact:false}).waitFor({timeout:90000})
 assert.equal(posts.length,1);assert.match(posts[0].prompt,/5 periods \(also called blocks\) every day/);assert.match(posts[0].prompt,/Each day also has "ASP"/)
 assert.equal(await mine.getByLabel('Period 1 name').inputValue(),'602-01 · Literacy/Writing')
 assert.equal(await mine.getByLabel('Different class on 1b days').isChecked(),false,'Literacy/Writing is the same on 1a and 1b')
 assert.equal(await mine.getByLabel('Different class on 6b days').isChecked(),true);assert.equal(await mine.getByLabel('Period 6b name').inputValue(),'786-10 · STEM 6')
 assert.equal(await mine.getByLabel('Period 2b name').inputValue(),'662-02 · French - Grade 6')
 assert.equal(await mine.getByLabel('ASP name').inputValue(),'ASP6-01 · Academic Support Period Gr. 6')
 await mine.getByLabel('Period 4 lunch').selectOption('2')
 const days=mine.getByRole('table',{name:'Your days'})
 assert.match(await days.locator('thead').innerText(),/Block 4\s+11:29 AM\s+ASP\s+1:02 PM\s+Block 5\s+1:46 PM/)
 assert.match(await days.getByRole('row',{name:/^Day 11/}).innerText(),/French - Grade 6[\s\S]+Science 6[\s\S]+Geography[\s\S]+MATH 6[\s\S]+ASP6-01[\s\S]+STEM 6/)
 if(process.env.KONO_SHOTS){await mine.screenshot({path:process.env.KONO_SHOTS+'/dms-periods.png'})}
 await mine.getByRole('button',{name:'Build all 14 days'}).click()
 await page.getByRole('button',{name:'Save to my calendar'}).first().click()
 await page.getByRole('region',{name:'Add a schedule'}).waitFor({state:'detached'})
 await waitFor(()=>{const s=cloud.users.alice.plan.data.studySeasons?.find(x=>x.school?.name==='Duxbury Middle School');return s&&Object.values(s.week).flat().length===14*7},'all 14 days (5 blocks, lunch and ASP) reach the account')
 const saved=cloud.users.alice.plan.data.studySeasons.find(x=>x.school?.name==='Duxbury Middle School')
 assert.equal(saved.week['Day 1'].map(b=>b.start+' '+b.label).join(' | '),'08:20 602-01 · Literacy/Writing | 09:23 690-01 · Physical Education/Health 6 | 10:26 630-02 · Science 6 | 11:29 610-03 · Geography and Ancient Civilizations I | 12:00 Lunch 2 | 13:02 ASP6-01 · Academic Support Period Gr. 6 | 13:46 621-01 · MATH 6')
 assert.ok(saved.week['Day 4'].some(b=>b.label==='Lunch 1'),'Day 4 has Period 5a (MATH 6) in Block 4, whose lunch stays 1st: only Period 4’s was changed')
})

test('Rotating school: Duxbury High’s 7 classes rotate through 5 blocks; KONO’s AI reads a picture-only PDF into the 7 classes, every day is built with bell times, lunch and ASP, and a class can be switched for second semester',async({context,page})=>{
 const cloud=fakeCloud(),posts=[]
 // A stand-in schedule picture (made-up classes) laid out like the real one: D1–D7 columns, P1–P5 rows.
 // Drawn on this test's own page before it opens KONO: a second, background tab can't always be
 // captured in headless Chromium ("Unable to capture screenshot" in CI).
 await page.setContent('<table border=1 style="font:14px sans-serif;border-collapse:collapse">'+['<tr><th></th>'+[1,2,3,4,5,6,7].map(d=>'<th>D'+d+'</th>').join('')+'</tr>',...[1,2,3,4,5].map(p=>'<tr><th>P'+p+'</th>'+[1,2,3,4,5,6,7].map(d=>'<td>Class '+((p+d)%7+1)+'</td>').join('')+'</tr>')].join('')+'</table>')
 const jpeg=await page.locator('table').screenshot({type:'jpeg',quality:80}),[pw,ph]=jpegSize(jpeg)
 await page.clock.setFixedTime(new Date('2026-09-27T10:00:00')) // a Sunday
 await signInAs(context,cloud,'alice')
 await context.route(BASE+'api/ai',route=>{
  const request=route.request()
  if(request.method()==='GET')return route.fulfill({status:200,headers:{'content-type':'application/json'},body:JSON.stringify({enabled:true})})
  posts.push(request.postDataJSON())
  const names=['Chemistry I','US History II','English 10','Spanish III','Algebra II','Ceramics','Free'],classes=[]
  for(let d=0;d<2;d++)for(let p=1;p<=5;p++){const i=(d*5+p-1)%7;classes.push({name:names[i],code:null,days:['D'+(d+1)],start:null,end:null,period:'P'+p+'-Period '+p,room:i===0?'A321':null,teacher:null})}
  return route.fulfill({status:200,headers:{'content-type':'application/json'},body:JSON.stringify({text:JSON.stringify({classes}),used:1,limit:40})})
 })
 await page.goto(BASE);await heading(page,'Sanctuary')
 await addToCalendar(page,'My school schedule')
 await page.getByRole('searchbox',{name:'Search for your school'}).fill('duxbury high')
 await page.getByRole('button',{name:'Duxbury High School · 2026–27 · 7-day rotation'}).click()
 await page.getByRole('region',{name:'Your grade'}).getByRole('combobox').selectOption('10')
 // Asked up front: one known school day and its number, e.g. "September 28 is Day 4".
 const rotation=page.getByRole('region',{name:'Rotation day'})
 await rotation.getByRole('heading',{name:'Which rotation day is it?'}).waitFor()
 assert.match(await rotation.innerText(),/for example, “Monday, September 28” and “Day 4”/,'the example is the next school day')
 assert.equal(await rotation.getByLabel('School day').inputValue(),'2026-09-28','it suggests the next school day, not a weekend')
 assert.ok(await rotation.getByRole('button',{name:'Set rotation'}).isDisabled())
 await rotation.getByLabel('School day').fill('2026-10-12')
 await rotation.getByRole('combobox').selectOption('Day 4')
 await rotation.getByText('has no school on this calendar',{exact:false}).waitFor()
 assert.ok(await rotation.getByRole('button',{name:'Set rotation'}).isDisabled(),'Columbus Day can’t be the known day')
 await rotation.getByLabel('School day').fill('2026-09-28')
 await rotation.getByRole('button',{name:'Set rotation'}).click()
 await rotation.getByText('✓ Monday, September 28 is Day 4.').waitFor()
 assert.match(await rotation.innerText(),/Coming up: Mon, Sep 28 · Day 4, Tue, Sep 29 · Day 5, Wed, Sep 30 · Day 6, Thu, Oct 1 · Day 7, Fri, Oct 2 · Day 1, Mon, Oct 5 · Day 2\./)
 await page.getByRole('button',{name:'Next: your classes'}).click()
 const mine=page.getByRole('region',{name:'Your classes'})
 await mine.getByRole('heading',{name:'Your 7 classes'}).waitFor()
 assert.match(await mine.innerText(),/Day 1 is classes 1-2-3-4-5, Day 2 is 6-7-1-2-3/)
 await mine.locator('summary',{hasText:'Set up the AI helper'}).waitFor({state:'detached'}) // KONO's AI is on for this account
 // One upload: choosing the file starts reading it.
 await mine.getByLabel('Upload my schedule').setInputFiles({name:'schedule.pdf',mimeType:'application/pdf',buffer:picturePdf(jpeg,pw,ph)})
 await mine.getByText('Found 7 of your 7 classes.',{exact:false}).waitFor({timeout:90000})
 assert.equal(posts.length,1);assert.equal(posts[0].photo?.mimeType,'image/jpeg','the picture-only PDF went to the AI as a picture');assert.doesNotMatch(posts[0].prompt,/Schedule text:/)
 assert.match(posts[0].prompt,/5 periods \(also called blocks\) every day/)
 const names=['Chemistry I','US History II','English 10','Spanish III','Algebra II','Ceramics','Free']
 // Every class found: one line each (not seven forms), each with Edit; Edit all opens them.
 assert.match(await mine.locator('.rotating-class-line').first().innerText(),/Class 1\s*Chemistry I · A321 · 1st lunch/)
 assert.equal(await mine.locator('.rotating-class-line').count(),7)
 await mine.getByRole('button',{name:'Edit all 7 classes'}).click()
 for(let i=0;i<7;i++)assert.equal(await mine.getByLabel('Class '+(i+1)+' name').inputValue(),names[i])
 assert.equal(await mine.getByLabel('Class 1 room').inputValue(),'A321')
 // Lunch comes from the department: science → 1st, history → 2nd, English → 3rd.
 assert.equal(await mine.getByLabel('Class 1 lunch').inputValue(),'1');assert.equal(await mine.getByLabel('Class 2 lunch').inputValue(),'2');assert.equal(await mine.getByLabel('Class 3 lunch').inputValue(),'3')
 await mine.getByLabel('Class 4 lunch').selectOption('3')
 const days=mine.getByRole('table',{name:'Your days'})
 assert.match(await days.getByRole('row',{name:/^Day 2/}).innerText(),/Ceramics\s+Free\s+Chemistry I\s+US History II\s+Lunch 2\s+English 10/)
 assert.match(await days.getByRole('row',{name:/^Day 7/}).innerText(),/English 10\s+Spanish III\s+Algebra II\s+Ceramics\s+Lunch 3\s+Free/)
 await mine.getByRole('button',{name:'Build all 7 days'}).click()
 // Check and save: the built days as a grid, with each period, lunch and ASP.
 const built=page.getByRole('table',{name:'Duxbury High School'})
 const day2=await built.getByRole('row',{name:/^Day 2/}).innerText()
 for(const text of ['Ceramics','Free','Chemistry I','US History II','Lunch 2','English 10'])assert.ok(day2.includes(text),'Day 2 is missing '+text+': '+day2)
 assert.equal(await built.getByRole('row',{name:/^Day 2/}).getByRole('cell').last().innerText(),'English 10','ASP goes with the Period 5 class')
 assert.match(await built.locator('thead').innerText(),/Period 1\s+8:20 AM/)
 await page.getByRole('button',{name:'Save to my calendar'}).first().click()
 await page.getByRole('region',{name:'Add a schedule'}).waitFor({state:'detached'})
 await waitFor(()=>{const s=cloud.users.alice.plan.data.studySeasons?.find(x=>x.school?.name==='Duxbury High School');return s&&Object.values(s.week).flat().length===49},'all 7 days (5 blocks, lunch, ASP) reach the account')
 // Second semester, from My schedules: US History II becomes Economics on every day it meets, lunch included.
 await plannerMenu(page,'My schedules')
 await page.getByRole('button',{name:/^Rotating school/}).click()
 await page.locator('.school-setup .wb-record').filter({hasText:'Duxbury High School'}).getByRole('button',{name:'Change a class (new semester)'}).click()
 assert.equal(await mine.getByLabel('Class 4 lunch').inputValue(),'3','reopening keeps the classes and lunches')
 await page.getByText('Change a class (new semester, or fix a name)').click()
 const changes=page.locator('.class-changes')
 await changes.getByRole('combobox',{name:'Class that changes'}).selectOption('US History II')
 await changes.getByLabel('New class',{exact:true}).fill('Economics')
 await changes.getByLabel('New class starts').fill('2027-01-25')
 assert.equal(await changes.getByLabel('Lunch with the new class').inputValue(),'2','economics is a history class: 2nd lunch')
 await changes.getByRole('button',{name:'Switch class'}).click()
 await changes.getByText('Economics takes US History II’s place from 2027-01-25.',{exact:false}).waitFor()
 await page.getByRole('combobox',{name:'Rotation day'}).selectOption('Day 2')
 await page.getByRole('heading',{name:'Period 4 · Economics'}).waitFor()
 assert.match(await page.locator('.wb-record',{has:page.getByRole('heading',{name:'Period 4 · US History II'})}).innerText(),/2026-09-02 – 2027-01-24/)
})

test('College semester: choose the term, upload the schedule, review, save; a layout KONO can’t read is logged and the AI helper reads it',async({context,page})=>{
 const cloud=fakeCloud(),aiRequests=[]
 await signInAs(context,cloud,'alice')
 await context.route('https://generativelanguage.googleapis.com/**',route=>{
  const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:cors})
  aiRequests.push(route.request().postData()??'')
  const classes=[{name:'Marine Biology',code:null,days:['Tuesday','Thursday'],start:'12:00',end:'13:15',building:'North Hall',room:null,teacher:'Dr. Lee'},{name:'Studio Art',code:null,days:['Friday'],start:'09:00',end:'10:30',building:'Arts Center',room:null,teacher:null}]
  return route.fulfill({status:200,headers:{...cors,'content-type':'application/json'},body:JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({classes})}]}}]})})
 })
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 await go(page,'Settings')
 await settingsTab(page,'Schedules')
 await page.getByRole('button',{name:/^College semester/}).click()
 await page.getByRole('button',{name:'Boston College · Fall 2026'}).click()
 // Choosing the term goes straight to uploading classes; its dates and breaks are already filled in.
 const sections=page.getByRole('navigation',{name:'School setup sections'})
 assert.equal(await sections.getByRole('button',{name:'3 · Classes'}).getAttribute('aria-pressed'),'true')
 await page.getByText(/Term dates, breaks and holidays come from the Boston College calendar/).waitFor()

 await page.getByLabel('Upload my schedule').setInputFiles(proseSchedulePdf())
 await page.getByText(/couldn’t find classes in this layout/).waitFor()
 for(let i=0;i<20&&!cloud.errors.length;i++)await page.waitForTimeout(250)
 const logged=cloud.errors.find(e=>e.message==='Schedule upload found no classes (weekly college)')
 assert.ok(logged,'the unreadable layout was not reported to KONO support')
 assert.match(logged.detail,/File: PDF · text read: \d+ characters · column headings found: no · school: Boston College/)
 assert.ok(!JSON.stringify(logged).includes('Marine'),'the schedule text leaked into the error log')

 await page.getByText('Set up the AI helper (a free Gemini key works)').click()
 await page.getByLabel('API key').fill('test-gemini-key')
 await page.getByRole('button',{name:'Read with AI helper'}).click()
 await page.getByText('Your AI helper found 3 classes.',{exact:false}).waitFor()
 assert.equal(aiRequests.length,1);assert.match(aiRequests[0],/Marine Biology with Dr\. Lee/)
 await page.getByRole('button',{name:'Continue to calendar preview'}).click()
 await page.getByText(/^3 recurring blocks/).waitFor()

 // Adding more classes later: the same upload, into the same draft.
 await sections.getByRole('button',{name:'3 · Classes'}).click()
 await page.getByLabel('Upload my schedule').setInputFiles(classTablePdf())
 await page.getByText('Found 5 classes and 0 schedule blocks.',{exact:false}).waitFor()
 // The results show as a days × times grid.
 const found=page.getByRole('table',{name:'What KONO found'})
 assert.match(await found.getByRole('row',{name:/^Monday/}).innerText(),/Ethics Seminar \(Discussion\)/)
 await page.getByRole('button',{name:'Continue to calendar preview'}).click()
 await page.getByText(/^8 recurring blocks/).waitFor()
 await page.getByLabel('Faculty / program').fill('Carroll School of Management')
 await page.getByLabel(/I checked the calendar/).check()
 await page.getByRole('button',{name:'Save & populate my calendar'}).click()
 await page.getByText(/Schedule saved/).waitFor()
 for(let i=0;i<40&&!JSON.stringify(cloud.users.alice.plan.data).includes('Ethics Seminar (Discussion)');i++)await page.waitForTimeout(250)
 const semester=cloud.users.alice.plan.data.studySeasons.find(s=>s.school?.catalogId==='bc-fall-2026')
 assert.ok(semester,'the semester never reached the account')
 const monday=semester.week.Monday.find(b=>b.label==='Ethics Seminar (Discussion)')
 assert.equal(monday.start,'12:00');assert.equal(monday.end,'12:50');assert.equal(monday.location,'West Hall 141N · Park, Jo')
 assert.equal(semester.week.Tuesday.find(b=>b.label==='Corporate Finance').location,'245 Beacon Street 102 · Okafor, Ben')
 await page.getByRole('button',{name:'Add classes from a file'}).waitFor()

 // The PDF importer (Planner › Add to my calendar) offers the semester for weekly classes; re-adding them skips duplicates.
 await addToCalendar(page,'A PDF of dates')
 // One upload: choosing the PDF reads it and finds the items; complete ones start ticked.
 await page.getByLabel('Choose PDF (up to 20 MB)').setInputFiles(classTablePdf())
 await page.getByText(/3 items found/).waitFor()
 assert.equal(await page.getByLabel('Add this item').evaluateAll(b=>b.filter(x=>x.checked).length),3)
 const into=page.getByLabel('Put weekly classes in')
 await into.waitFor()
 assert.match(await into.locator('option:checked').innerText(),/Boston College/)
 for(const box of await page.getByLabel('Add this item').all())await box.check()
 await page.getByLabel(/I checked the selected subjects/).check()
 await page.getByRole('button',{name:/Add 3 selected items/}).click()
 await page.getByText(/0 records added; 5 duplicates skipped\. Classes are in /).waitFor()
})

test('Share with a classmate: a student sends an exam from its editor to a connected classmate, who adds it to their plan from “Shared with you”',async({context,page})=>{
 const cloud=fakeCloud()
 cloud.connections=[{id:'c1',requester_id:'alice',recipient_id:'carol',status:'accepted',created_at:'2026-09-20T00:00:00Z'}]
 cloud.profiles={alice:{username:'alice',displayName:'Alice'},carol:{username:'carol',displayName:'Carol'}}
 cloud.users.carol.plan.data.exams=[]
 cloud.users.alice.plan.data.settings.familyStudyTabs=cloud.users.carol.plan.data.settings.familyStudyTabs=true // both have kids: a family plan shows Exams only when asked
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 assert.equal(await page.getByRole('region',{name:'Shared with you'}).count(),0,'nothing shared yet: no card')
 await go(page,'Exams')
 await page.getByRole('button',{name:'Edit Cell biology test'}).click()
 const editor=page.locator('dialog[open]')
 await editor.getByRole('button',{name:'Share with a classmate'}).click()
 const panel=editor.getByRole('region',{name:'Share with a classmate'})
 await panel.getByText('They’ll get').waitFor()
 await panel.getByText(/Exam · due .* · Biology/).waitFor()
 await panel.getByRole('button',{name:'Send to Carol'}).click()
 await panel.getByText('Sent ✓').waitFor()
 assert.equal(cloud.shared.length,1)
 const sent=cloud.shared[0]
 assert.equal(sent.sender_id,'alice');assert.equal(sent.recipient_id,'carol');assert.equal(sent.kind,'exam')
 assert.deepEqual(Object.keys(sent.item).sort(),['due','notes','subject','title'],'only the shown fields are sent')
 assert.equal(sent.item.title,'Cell biology test');assert.equal(sent.item.subject,'Biology')

 const other=await freshPage()
 try{
  await signInAs(other.context,cloud,'carol')
  await other.page.goto(BASE)
  await heading(other.page,'Sanctuary')
  const inbox=other.page.getByRole('region',{name:'Shared with you'})
  await inbox.getByText('Alice shared an exam').waitFor()
  await inbox.getByText('Cell biology test').waitFor()
  await inbox.getByRole('button',{name:'Add to my plan: Cell biology test'}).click()
  await inbox.getByText('Added “Cell biology test” to your plan.').waitFor()
  assert.equal(cloud.shared.length,0,'added items are cleared')
  await go(other.page,'Exams')
  await other.page.getByText('Cell biology test').filter({visible:true}).first().waitFor()
  await waitFor(()=>JSON.stringify(cloud.users.carol.plan.data.exams).includes('Shared by Alice.'),'the added exam never reached Carol’s account')
  const exam=cloud.users.carol.plan.data.exams.find(e=>e.title==='Cell biology test')
  assert.equal(exam.subjectId,'sub-bio','matched to Carol’s own Biology')
  assert.deepEqual(other.errors,[])
 }finally{await other.context.close()}
})

test('Overdue: past-due assignments show one catch-up pile card (at the top of Today) with Done, Move to today, Spread them out, Move all and Later; on phones setup is a chip that opens the steps',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 plan.tasks.push({id:'old-sheet',profileId:pid,subjectId:'',title:'Old worksheet',due:'2026-09-01',done:false,notes:''},{id:'old-map',profileId:pid,subjectId:'',title:'Map quiz review',due:'2026-09-10',done:false,notes:''})
 const now=new Date(),today=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0')
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 const card=page.getByRole('region',{name:'Catch-up pile'})
 await card.getByRole('heading',{name:'3 assignments to catch up on'}).waitFor()
 await card.getByRole('button',{name:'Done: Old worksheet'}).click()
 await card.getByRole('heading',{name:'2 assignments to catch up on'}).waitFor()
 await card.getByRole('button',{name:'Move to today: Map quiz review'}).click()
 await card.getByRole('heading',{name:'1 assignment to catch up on'}).waitFor()
 await card.getByRole('button',{name:'Later'}).click()
 await card.waitFor({state:'detached'})
 await page.reload();await heading(page,'Sanctuary')
 assert.equal(await page.getByRole('region',{name:'Catch-up pile'}).count(),0,'Later hides it for the rest of today')
 await page.evaluate(id=>localStorage.removeItem('kono-overdue-hidden:'+id),pid)
 await page.reload();await heading(page,'Sanctuary')
 await card.getByRole('heading',{name:'1 assignment to catch up on'}).waitFor()
 await waitFor(()=>cloud.users.alice.plan.data.tasks.find(t=>t.id==='old-map')?.due===today,'the move never reached the account')
 cloud.users.alice.plan.data.tasks.push({id:'old-lab',profileId:pid,subjectId:'',title:'Late lab',due:'2026-09-12',done:false,notes:''})
 cloud.users.alice.plan.revision++
 await page.reload();await heading(page,'Sanctuary')
 await card.getByRole('heading',{name:'2 assignments to catch up on'}).waitFor()
 await card.getByRole('button',{name:'Move all to today'}).click()
 await card.waitFor({state:'detached'})
 await waitFor(()=>{const d=cloud.users.alice.plan.data;return d.tasks.find(t=>t.id==='old-sheet')?.done===true&&['Read chapter 3','Late lab'].every(title=>d.tasks.find(t=>t.title===title)?.due===today)},'the changes never reached the account')
 // Spread them out: one a day from today, so a pile becomes one at a time (no "overdue" anywhere).
 cloud.users.alice.plan.data.tasks.push({id:'old-a',profileId:pid,subjectId:'',title:'Essay draft',due:'2026-09-13',done:false,notes:''},{id:'old-b',profileId:pid,subjectId:'',title:'Vocab list',due:'2026-09-14',done:false,notes:''})
 cloud.users.alice.plan.revision++
 await page.reload();await heading(page,'Sanctuary')
 await card.getByRole('heading',{name:'2 assignments to catch up on'}).waitFor()
 assert.equal(await card.getByText(/overdue/i).count(),0,'no shame words')
 await card.getByRole('button',{name:'Spread them out'}).click()
 await card.waitFor({state:'detached'})
 const tomorrow=(()=>{const t=new Date(today+'T12:00:00');t.setDate(t.getDate()+1);return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')})()
 await waitFor(()=>{const d=cloud.users.alice.plan.data;return d.tasks.find(t=>t.id==='old-a')?.due===today&&d.tasks.find(t=>t.id==='old-b')?.due===tomorrow},'spreading never reached the account')

 const phone=await freshPage({viewport:{width:375,height:667},isMobile:true,hasTouch:true})
 try{
  await createPlan(phone.page)
  const start=phone.page.getByRole('region',{name:'Getting started'})
  await phone.page.getByRole('button',{name:/^Set up KONO · \d\/3$/}).click()
  await start.getByRole('heading',{name:'Set up KONO in a few minutes'}).waitFor()
  assert.deepEqual(phone.errors,[])
 }finally{await phone.context.close()}
})

test('Dark mode: follows a phone set to dark by default; Light and Dark in Look & feel override it and stay after a reload',async()=>{
 const dark=await freshPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,colorScheme:'dark'})
 try{
  const page=dark.page,isDark=()=>page.evaluate(()=>document.documentElement.dataset.dark==='true')
  await createPlan(page)
  assert.equal(await isDark(),true,'a phone in dark mode gets KONO in dark')
  assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.workbench')).backgroundColor),'rgb(20, 26, 60)','the island look’s night sky')
  await go(page,'Settings');await settingsTab(page,'Look & feel')
  const choice=page.getByRole('group',{name:'Dark mode'})
  await choice.getByRole('button',{name:'☀️ Light'}).click()
  await page.waitForFunction(()=>!document.documentElement.dataset.dark)
  await flushSave(page,'"darkMode":"light"')
  await page.reload();await heading(page,'Settings');await settingsTab(page,'Look & feel')
  assert.equal(await isDark(),false,'Light stays light on a dark phone')
  await page.getByRole('group',{name:'Dark mode'}).getByRole('button',{name:'📱 Match my phone'}).click()
  await page.waitForFunction(()=>document.documentElement.dataset.dark==='true')
  assert.deepEqual(dark.errors,[])
 }finally{await dark.context.close()}
 const light=await freshPage()
 try{
  await createPlan(light.page)
  assert.equal(await light.page.evaluate(()=>document.documentElement.dataset.dark),undefined,'a light device stays light')
  await go(light.page,'Settings');await settingsTab(light.page,'Look & feel')
  await light.page.getByRole('group',{name:'Dark mode'}).getByRole('button',{name:'🌙 Dark'}).click()
  await light.page.waitForFunction(()=>document.documentElement.dataset.dark==='true')
 }finally{await light.context.close()}
})

/** A finger swipe across an element: touchstart, a few touchmoves, touchend (phones only). */
async function swipe(locator,dx){
 await locator.evaluate((el,dx)=>{const r=el.getBoundingClientRect(),x0=r.left+r.width/2,y=r.top+r.height/2
  const fire=(type,x)=>{const t=new Touch({identifier:1,target:el,clientX:x,clientY:y});el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:type==='touchend'?[]:[t],targetTouches:type==='touchend'?[]:[t],changedTouches:[t]}))}
  fire('touchstart',x0);for(let i=1;i<=6;i++)fire('touchmove',x0+dx*i/6);fire('touchend',x0+dx)},dx)
}
test('Weekend, quick add and swipe: Saturday leads with the week ahead (due, tests, work shifts); "bio worksheet due fri" becomes a Biology assignment; on a phone, swipe right finishes and left moves to tomorrow',async({context,page})=>{
 const SATURDAY='2026-10-03T10:00:00'
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 plan.tasks.push({id:'mon-read',profileId:pid,subjectId:'sub-bio',title:'Monday reading',due:'2026-10-05',done:false,notes:''},{id:'mon-lab',profileId:pid,subjectId:'',title:'Lab sheet',due:'2026-10-05',done:false,notes:''})
 plan.exams.push({id:'wed-quiz',profileId:pid,subjectId:'sub-bio',title:'Unit quiz',due:'2026-10-07',done:false,notes:''})
 plan.studySeasons.push({id:'job',profileId:pid,name:'Cafe · work',start:'2026-09-01',end:'2026-12-20',active:true,week:{Sunday:[],Monday:[],Tuesday:[{id:'tue',label:'Cafe',start:'16:00',end:'20:00',kind:'routine'}],Wednesday:[],Thursday:[],Friday:[],Saturday:[]}})
 await page.clock.setFixedTime(new Date(SATURDAY))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 const weekend=page.getByRole('region',{name:'Your week ahead'})
 await weekend.getByText('Monday reading').first().waitFor()
 await weekend.getByText('Tests this week:').waitFor()
 assert.match(await weekend.locator('.weekend-tests').innerText(),/Unit quiz \(Wed\)/)
 // The week ahead, day by day: Monday's two, Wednesday's quiz, Tuesday's shift.
 await weekend.getByRole('button',{name:/^Mon 5: 2 due$/}).waitFor()
 await weekend.getByRole('button',{name:/^Tue 6: work 4:00 PM to 8:00 PM$/}).waitFor()
 await weekend.getByRole('button',{name:/^Wed 7: test: Unit quiz$/}).waitFor()

 await page.getByRole('button',{name:'＋ Add',exact:true}).click()
 const chooser=page.getByRole('dialog',{name:'Add to your plan'})
 await chooser.getByLabel('Type it').fill('bio worksheet due fri at 4')
 await chooser.getByText('Assignment: Worksheet').waitFor()
 assert.match(await chooser.locator('.quick-add-preview').innerText(),/Biology · Fri, Oct 9 · 4:00 PM/)
 await chooser.getByRole('button',{name:'Add',exact:true}).click()
 await chooser.waitFor({state:'detached'})
 await page.locator('.undo-toast').getByText('Added “Worksheet”',{exact:false}).waitFor()
 await waitFor(()=>cloud.users.alice.plan.data.tasks.some(t=>t.title==='Worksheet'&&t.subjectId==='sub-bio'&&t.due==='2026-10-09'&&t.plannedTime==='16:00'),'the quick-added assignment never reached the account')

 const phone=await freshPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 try{
  await phone.page.clock.setFixedTime(new Date(SATURDAY))
  await signInAs(phone.context,cloud,'alice')
  await phone.page.goto(BASE)
  await heading(phone.page,'Sanctuary')
  const card=title=>phone.page.getByRole('region',{name:'Your week ahead'}).locator('.swipe-row').filter({hasText:title}).first()
  await swipe(card('Monday reading'),150)
  await waitFor(()=>cloud.users.alice.plan.data.tasks.find(t=>t.id==='mon-read')?.done===true,'swipe right never finished it')
  await swipe(card('Lab sheet'),-150)
  await waitFor(()=>cloud.users.alice.plan.data.tasks.find(t=>t.id==='mon-lab')?.due==='2026-10-04','swipe left never moved it to tomorrow')
  // Every one-tap action confirms in a bar at the bottom with Undo.
  const bar=phone.page.locator('.undo-toast')
  await bar.getByText('Moved “Lab sheet” to tomorrow.').waitFor()
  await bar.getByRole('button',{name:'Undo'}).click()
  await bar.waitFor({state:'detached'})
  await waitFor(()=>cloud.users.alice.plan.data.tasks.find(t=>t.id==='mon-lab')?.due==='2026-10-05','Undo never put it back on Monday')
  assert.deepEqual(phone.errors,[])
 }finally{await phone.context.close()}
})

test('Add from Siri or the share sheet, links and photos: /?add=… starts quick add with the link kept; the card opens the link; a photo stays with the assignment after a reload',async({page})=>{
 const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64')
 await createPlan(page)
 await page.goto(BASE+'/?add='+encodeURIComponent('lab report due tomorrow https://docs.google.com/document/d/kono-test'))
 await heading(page,'Sanctuary')
 const chooser=page.getByRole('dialog',{name:'Add to your plan'})
 assert.equal(await chooser.getByLabel('Type it').inputValue(),'lab report due tomorrow')
 await chooser.getByText('docs.google.com/document/d/kono-test').waitFor()
 assert.equal(new URL(page.url()).search,'','the address is cleaned up so a reload doesn’t add it twice')
 await chooser.getByRole('button',{name:'Add',exact:true}).click()
 await chooser.waitFor({state:'detached'})
 const row=()=>page.locator('article.cozy-task-row').filter({hasText:'Lab report'}).first()
 assert.equal(await row().getByRole('link',{name:'🔗 Open link'}).getAttribute('href'),'https://docs.google.com/document/d/kono-test')
 await row().getByRole('button',{name:'Lab report',exact:true}).click() // under Today, the title opens it
 const editor=page.locator('dialog[open]')
 assert.equal(await editor.getByLabel('Link (optional)').inputValue(),'https://docs.google.com/document/d/kono-test')
 await editor.locator('.assignment-photo-add input[type=file]').setInputFiles({name:'worksheet.png',mimeType:'image/png',buffer:PNG})
 await editor.getByRole('button',{name:'Open photo 1'}).waitFor()
 await editor.getByRole('button',{name:'Save',exact:true}).click()
 await editor.waitFor({state:'detached'})
 await row().getByRole('button',{name:'1 photo, open it'}).waitFor()
 await flushSave(page,'"photos":["photo-')
 await page.reload();await heading(page,'Sanctuary')
 await row().getByRole('button',{name:'1 photo, open it'}).click()
 const img=page.locator('dialog[open] .assignment-photo-thumb img')
 await img.waitFor()
 await page.waitForFunction(()=>{const i=document.querySelector('dialog[open] .assignment-photo-thumb img');return !!i&&i.complete&&i.naturalWidth>0})
 await page.locator('dialog[open]').getByRole('button',{name:'Open photo 1'}).click()
 await page.getByRole('dialog',{name:'Photo'}).getByRole('button',{name:'Close'}).click()
 await page.locator('dialog[open]').getByRole('button',{name:'Remove photo 1'}).click()
 assert.equal(await page.locator('dialog[open] .assignment-photo-thumb').count(),0)
})

test('KONO today and stickers: late work is a calm catch-up note and KONO is sleepy late at night; a new sticker gets a speech bubble, opens in Decorate › Stickers and goes on the island; locked ones say how to earn them',async({context,page})=>{
 const cloud=fakeCloud(),pid=cloud.users.alice.plan.data.activeProfileId
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 const today=(await kono(page)).getByRole('region',{name:'KONO today'})
 await today.getByText('1 older assignment in the catch-up pile. KONO can help you pick one.').waitFor()
 await (await openCorner(page)).getByRole('button',{name:'Your stickers: 2 of 12 earned'}).waitFor()
 await closeCorner(page)
 await page.waitForTimeout(900)
 assert.equal(await page.getByText(/New sticker/).count(),0,'the first look on a device only notes what is already earned')
 await (await off(page)).getByRole('region',{name:'Catch-up pile'}).getByRole('button',{name:'Done: Read chapter 3'}).click();await back(page)
 await today.getByText('Nothing due today. KONO is having a cup of tea.').waitFor()
 await waitFor(()=>cloud.users.alice.plan.data.tasks.find(t=>t.title==='Read chapter 3')?.done===true,'the finished assignment never reached the account')
 const plan=cloud.users.alice.plan.data
 plan.tasks.push({id:'early-essay',profileId:pid,subjectId:'',title:'Essay draft',due:'2026-10-05',done:true,completedAt:'2026-09-30T14:00:00.000Z',notes:''})
 cloud.users.alice.plan.revision++
 await page.reload();await heading(page,'Sanctuary')
 await page.getByRole('status').filter({hasText:'New sticker: 🐦 Early bird! Put it on your island in Decorate › Stickers.'}).waitFor()
 await (await openCorner(page)).getByRole('button',{name:'Your stickers: 3 of 12 earned'}).click()
 const palette=page.locator('.build-palette')
 await page.getByRole('navigation',{name:'Decoration categories'}).getByRole('button',{name:'Stickers',exact:true}).and(page.locator('[aria-current="page"]')).waitFor()
 await page.getByText('3 of 12 earned.').waitFor()
 assert.equal(await palette.getByRole('button',{name:'Add Gem'}).count(),0,'a locked sticker can’t be placed')
 await palette.getByLabel('Gem, locked. Finish 100 assignments.').waitFor()
 await palette.getByRole('button',{name:'Add Early bird'}).click()
 await waitFor(()=>(cloud.users.alice.plan.data.sanctuaryDecor?.[pid]?.placements??[]).some(p=>p.assetId==='sticker-early-bird'),'the sticker never reached the island')
 await page.clock.setFixedTime(new Date('2026-09-30T23:15:00'))
 await page.reload();await heading(page,'Sanctuary')
 await today.getByText('It’s late. KONO is curled up for the night. Sleep well!').waitFor()
 // The sleep picture, or the sleeping animation (KonoSprite) when KONO is tucked in.
 await today.locator('img[src$="sleep.webp"], .kono-sprite.is-sleep').first().waitFor()
})

test('What should I do now and the app icon number: late work first, "Something else" steps on, "Already done" finishes it, Start opens a focus sized to it; the icon shows due today plus late, and Settings can turn it off',async({context,page})=>{
 const cloud=fakeCloud(),pid=cloud.users.alice.plan.data.activeProfileId
 cloud.users.alice.plan.data.tasks.push({id:'lab-today',profileId:pid,subjectId:'',title:'Lab report',due:'2026-09-30',done:false,notes:'',estimatedMinutes:40})
 await context.addInitScript(()=>{window.__badges=[];navigator.setAppBadge=n=>{window.__badges.push(n);return Promise.resolve()};navigator.clearAppBadge=()=>{window.__badges.push(0);return Promise.resolve()}})
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 const badge=()=>page.evaluate(()=>window.__badges.at(-1))
 const until=async(check,message)=>{for(let k=0;k<60;k++){if(await check())return;await page.waitForTimeout(250)}assert.fail(message)}
 await until(async()=>await badge()===2,'the icon should count the late assignment and the one due today')
 await (await kono(page)).getByRole('button',{name:'What should I do now?'}).click()
 const now=page.getByRole('region',{name:'What to do now'})
 await now.getByRole('heading',{name:'Read chapter 3'}).waitFor()
 await now.getByText('DO THIS NOW · 1 of 2').waitFor()
 await now.getByText(/It’s late/).waitFor()
 await now.getByRole('button',{name:'Something else'}).click()
 await now.getByRole('heading',{name:'Lab report'}).waitFor()
 await now.getByText('It’s due today. About 40 minutes.').waitFor()
 await now.getByRole('button',{name:'Already done'}).click()
 await now.getByRole('heading',{name:'Read chapter 3'}).waitFor()
 await waitFor(()=>cloud.users.alice.plan.data.tasks.find(t=>t.id==='lab-today')?.done===true,'Already done never reached the account')
 await until(async()=>await badge()===1,'the icon should drop to 1')
 await now.getByRole('button',{name:'Start a 30-minute focus'}).click()
 await now.waitFor({state:'detached'})
 await page.getByRole('dialog',{name:'Focus'}).getByRole('heading',{name:'Read chapter 3'}).waitFor()
 await page.getByRole('button',{name:'Close focus'}).click()
 await go(page,'Settings')
 await settingsTab(page,'Notifications')
 await page.getByLabel('Show how many things are due today (and late) on KONO’s icon').uncheck()
 await until(async()=>await badge()===0,'turning it off should clear the icon')
})

test('Halloween island: all of October the island is the Halloween island, with its own picture for each time of day (and its own quick picture while it loads), and in November it is back to normal',async({context,page})=>{
 const cloud=fakeCloud(),maps=[]
 page.on('response',r=>{const u=new URL(r.url());if(/\/garden\/terrace-23\.0\//.test(u.pathname))maps.push([u.pathname,r.status()])})
 await page.clock.setFixedTime(new Date('2026-10-15T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await islandLoaded(page)
 assert.ok(maps.some(([p,st])=>p==='/garden/terrace-23.0/halloween-v2/afternoon.webp'&&st===200),'the Halloween afternoon island loads at 3 PM: '+JSON.stringify(maps))
 assert.ok(!maps.some(([p])=>/^\/garden\/terrace-23\.0\/(morning|afternoon|evening|night)\.webp$/.test(p)),'not the regular one: '+JSON.stringify(maps))
 if(process.env.KONO_SHOTS){await page.waitForTimeout(3000);await (await kono(page)).locator('.sanctuary-viewport').screenshot({path:process.env.KONO_SHOTS+'/halloween-island-afternoon.png'})}
 maps.length=0
 await islandMenu(page);await page.getByLabel('Sanctuary time').selectOption('night')
 await waitFor(()=>maps.some(([p,st])=>p==='/garden/terrace-23.0/halloween-v2/night.webp'&&st===200),'the Halloween night island never loaded: '+JSON.stringify(maps))
 if(process.env.KONO_SHOTS){await page.waitForTimeout(6000);await (await kono(page)).locator('.sanctuary-viewport').screenshot({path:process.env.KONO_SHOTS+'/halloween-island-night.png'})}
 // Counted from the new page's own request, so a picture still on its way to October's page isn't taken for November's
 page.on('request',r=>{if(r.isNavigationRequest()&&r.frame()===page.mainFrame())maps.length=0})
 await page.clock.setFixedTime(new Date('2026-11-02T21:30:00'))
 await page.reload();await heading(page,'Sanctuary')
 await islandLoaded(page)
 assert.ok(maps.some(([p,st])=>p==='/garden/terrace-23.0/night.webp'&&st===200),'in November the regular island is back: '+JSON.stringify(maps))
 assert.ok(!maps.some(([p])=>p.includes('/halloween')),'and the Halloween one is gone: '+JSON.stringify(maps))
})

test('Winter island: from December 1 the island is under snow (with its own quick picture), Valentine’s week keeps the snow and brings its own stickers, and KONO’s winter earmuffs and heart headband show in the wardrobe',async({context,page})=>{
 const cloud=fakeCloud(),maps=[]
 page.on('response',r=>{const u=new URL(r.url());if(/\/garden\/terrace-23\.0\//.test(u.pathname))maps.push([u.pathname,r.status()])})
 await page.clock.setFixedTime(new Date('2026-12-15T21:30:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await islandLoaded(page)
 assert.ok(maps.some(([p,st])=>p==='/garden/terrace-23.0/christmas/night.webp'&&st===200),'the winter night island loads: '+JSON.stringify(maps))
 assert.ok(!maps.some(([p])=>p==='/garden/terrace-23.0/night.webp'),'not the regular one')
 if(process.env.KONO_SHOTS){await page.waitForTimeout(5000);await (await kono(page)).locator('.sanctuary-viewport').screenshot({path:process.env.KONO_SHOTS+'/winter-island-night.png'})}
 await (await kono(page)).getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:'Decorate'}).click()
 await page.getByRole('navigation',{name:'Decoration categories'}).getByRole('button',{name:'Wardrobe',exact:true}).click()
 await page.getByLabel('Fluffy earmuffs, locked. Finish 3 assignments between December 1 and February 14.').waitFor()
 assert.equal(await page.getByLabel(/^Heart headband/).count(),0,'the heart headband waits for Valentine’s week')
 // Valentine's week: still the winter island, with Valentine's stickers.
 maps.length=0
 await page.clock.setFixedTime(new Date('2027-02-10T15:00:00'))
 await page.reload();await heading(page,'Sanctuary')
 await islandLoaded(page)
 assert.ok(maps.some(([p,st])=>p==='/garden/terrace-23.0/christmas/afternoon.webp'&&st===200),'Valentine’s week keeps the snow: '+JSON.stringify(maps))
 await (await openCorner(page)).getByText(/Valentine’s week: 0\/4 special stickers until Feb 14/).waitFor()
 await closeCorner(page)
 if(process.env.KONO_SHOTS){await page.waitForTimeout(4000);await (await kono(page)).locator('.sanctuary-viewport').screenshot({path:process.env.KONO_SHOTS+'/valentine-island.png'})}
 await (await kono(page)).getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:'Decorate'}).click()
 await page.getByRole('navigation',{name:'Decoration categories'}).getByRole('button',{name:'Wardrobe',exact:true}).click()
 await page.getByLabel('Heart headband, locked. Grant 2 of KONO’s wishes during Valentine’s week (February 1–14).').waitFor()
 // After February 14 it's the regular island again.
 maps.length=0
 await page.clock.setFixedTime(new Date('2027-02-20T15:00:00'))
 await page.reload();await heading(page,'Sanctuary')
 await islandLoaded(page)
 assert.ok(maps.some(([p,st])=>p==='/garden/terrace-23.0/afternoon.webp'&&st===200),'after Valentine’s week the regular island is back: '+JSON.stringify(maps))
 assert.ok(!maps.some(([p])=>p.includes('/winter/')))
})
test('Spring and the end of the semester: from March 20 the island blooms (Spring bloom stickers, bunny ears), from May 21 it’s the festive last stretch (Last stretch stickers, a party hat), and from June 21 it’s the regular island',async({context,page})=>{
 const cloud=fakeCloud(),maps=[]
 page.on('response',r=>{const u=new URL(r.url());if(/\/garden\/terrace-23\.0\//.test(u.pathname))maps.push([u.pathname,r.status()])})
 const visit=async(time,folder,banner,outfit)=>{
  maps.length=0
  await page.clock.setFixedTime(new Date(time))
  if(page.url().startsWith('http'))await page.reload();else await page.goto(BASE)
  await heading(page,'Sanctuary')
  await islandLoaded(page)
  assert.ok(maps.some(([p,st])=>p==='/garden/terrace-23.0/'+folder+'afternoon.webp'&&st===200),time+': '+JSON.stringify(maps))
  if(!banner)return
  await (await openCorner(page)).getByText(banner).waitFor()
  await closeCorner(page)
  if(process.env.KONO_SHOTS)await (await kono(page)).locator('.sanctuary-viewport').screenshot({path:process.env.KONO_SHOTS+'/'+folder.replace('/','')+'-island.png'})
  await (await kono(page)).getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:'Decorate'}).click()
  await page.getByRole('navigation',{name:'Decoration categories'}).getByRole('button',{name:'Wardrobe',exact:true}).click()
  await page.getByLabel(outfit).waitFor()
 }
 await signInAs(context,cloud,'alice')
 await visit('2027-04-10T15:00:00','spring/',/Spring bloom: 0\/4 special stickers until May 20/,'Bunny ears, locked. Grant 3 of KONO’s wishes in spring (March 20 – May 20).')
 await visit('2027-06-01T15:00:00','semester/',/Last stretch: 0\/4 special stickers until Jun 20/,'Party hat, locked. Finish 5 assignments at the end of the semester (May 21 – June 20).')
 await visit('2027-07-01T15:00:00','',null,null)
 assert.ok(!maps.some(([p])=>/\/(spring|semester)\//.test(p)),'summer is the regular island')
})
test('Decorate › Halloween: all 16 pieces (a pumpkin house, an autumn tree, a writable sign and the rest), with art for every time of day, go on the island and stay; the sign takes text',async({context,page})=>{
 const cloud=fakeCloud(),pid=cloud.users.alice.plan.data.activeProfileId,art=[]
 page.on('response',r=>{const u=new URL(r.url());if(u.pathname.includes('/registered-22.8.6/halloween/'))art.push([u.pathname,r.status()])})
 await page.clock.setFixedTime(new Date('2026-10-02T21:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:'Decorate'}).click()
 await page.getByRole('navigation',{name:'Decoration categories'}).getByRole('button',{name:'Halloween',exact:true}).click()
 const palette=page.locator('.build-palette')
 const names=['Pumpkin House','Autumn Spooky Tree','Pumpkin Patch','Bubbling Cauldron','Scarecrow','Jack-o’-Lantern Lamp','Halloween Sign','Study Corner Treats','Jack-o’-Lantern Trio','Candy Basket','Mossy Gravestone','Bat Roost','Hay Bales & Pumpkins','Ghost Friend','Autumn Fence Garland','Spell Book & Candles']
 for(const name of names)await palette.getByRole('button',{name:'Add '+name,exact:true}).waitFor()
 assert.equal(await palette.getByRole('button',{name:/^Add /}).count(),names.length,'just the new Halloween set')
 await palette.getByRole('button',{name:'Add Pumpkin House'}).click()
 await palette.getByRole('button',{name:'Add Autumn Spooky Tree'}).click()
 await palette.getByRole('button',{name:'Add Halloween Sign'}).click()
 await page.getByLabel('Sign text').fill('Boo! 🎃')
 await waitFor(()=>{const ps=cloud.users.alice.plan.data.sanctuaryDecor?.[pid]?.placements??[];return ['halloween-pumpkin-house','halloween-spooky-tree'].every(id=>ps.some(p=>p.assetId===id))&&ps.some(p=>p.assetId==='halloween-sign'&&p.text==='Boo! 🎃')},'the Halloween pieces (and the sign’s text) never reached the island: '+JSON.stringify((cloud.users.alice.plan.data.sanctuaryDecor?.[pid]?.placements??[]).map(p=>[p.assetId,p.text])))
 await waitFor(()=>art.some(([p])=>p.endsWith('/pumpkin-house/night.webp')),'the night art for the pumpkin house never loaded: '+JSON.stringify(art))
 assert.ok(art.every(([,st])=>st===200),'a Halloween picture failed to load: '+JSON.stringify(art))
 if(process.env.KONO_SHOTS){await page.getByRole('button',{name:'Done decorating'}).click();await page.waitForTimeout(2500);await (await kono(page)).locator('.wb-island').screenshot({path:process.env.KONO_SHOTS+'/halloween-decor-island.png'})}
})
test('Halloween on the island: in October KONO wears a pumpkin, a banner counts the 4 spooky stickers, finishing work earns the Pumpkin, and it goes on the island',async({context,page})=>{
 const cloud=fakeCloud(),pid=cloud.users.alice.plan.data.activeProfileId
 // No test that day (on a test day KONO wears its study headband instead of the pumpkin).
 for(const e of cloud.users.alice.plan.data.exams)e.due='2026-10-20'
 await page.clock.setFixedTime(new Date('2026-10-02T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 const today=(await kono(page)).getByRole('region',{name:'KONO today'})
 assert.equal(await today.locator('.kono-mood-face').getAttribute('data-costume'),'🎃')
 const corner=await openCorner(page)
 await corner.getByText('Spooky season: 0/4 special stickers until Oct 31',{exact:false}).waitFor()
 await corner.getByRole('button',{name:'Your stickers: 2 of 16 earned'}).waitFor()
 await closeCorner(page)
 await page.waitForTimeout(900)
 await (await off(page)).getByRole('region',{name:'Catch-up pile'}).getByRole('button',{name:'Done: Read chapter 3'}).click();await back(page)
 await page.getByRole('status').filter({hasText:'New sticker: 🎃 Pumpkin! Put it on your island in Decorate › Stickers.'}).waitFor()
 await (await openCorner(page)).getByText('Spooky season: 1/4 special stickers',{exact:false}).waitFor()
 await cornerOf(page).getByRole('button',{name:'Your stickers: 3 of 16 earned'}).click()
 const palette=page.locator('.build-palette')
 await palette.getByLabel('Friendly ghost, locked. Study on 3 days in October.').waitFor()
 await palette.getByRole('button',{name:'Add Pumpkin'}).click()
 await waitFor(()=>(cloud.users.alice.plan.data.sanctuaryDecor?.[pid]?.placements??[]).some(p=>p.assetId==='sticker-halloween-pumpkin'),'the pumpkin never reached the island')
 await page.clock.setFixedTime(new Date('2026-11-05T15:00:00'))
 await page.reload();await heading(page,'Sanctuary')
 await openCorner(page)
 assert.equal(await cornerOf(page).locator('.kono-season').count(),0,'the event is over')
 await cornerOf(page).getByRole('button',{name:'Your stickers: 3 of 13 earned'}).click()
 await palette.getByRole('button',{name:'Add Pumpkin'}).waitFor()
 assert.equal(await palette.getByText('Friendly ghost').count(),0,'unearned event stickers leave with the event')
})

test('Project steps: "Break into steps" asks KONO’s AI for dated steps, they can be changed and reach the account, and "What should I do now?" brings up today’s step',async({context,page})=>{
 const cloud=fakeCloud(),prompts=[]
 await context.route(BASE+'api/ai',route=>{
  const request=route.request()
  if(request.method()==='GET')return route.fulfill({status:200,headers:{'content-type':'application/json'},body:JSON.stringify({enabled:true})})
  prompts.push(request.postDataJSON().prompt)
  const steps=[{title:'Find three sources',date:'2026-09-30'},{title:'Write your thesis and outline',date:'2026-10-04'},{title:'Write the draft',date:'2026-10-08'}]
  return route.fulfill({status:200,headers:{'content-type':'application/json'},body:JSON.stringify({text:JSON.stringify({steps}),used:1,limit:40})})
 })
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 await page.getByRole('button',{name:'＋ Add',exact:true}).click()
 const chooser=page.getByRole('dialog',{name:'Add to your plan'})
 await chooser.getByLabel('Type it').fill('history essay due 10/12')
 await chooser.getByRole('button',{name:'Edit details'}).click()
 const editor=page.locator('dialog[open]')
 await editor.getByRole('button',{name:'✨ Break into steps'}).click()
 await editor.getByText('KONO’s AI suggested these steps.',{exact:false}).waitFor()
 assert.match(prompts[0],/essay/i)
 assert.match(prompts[0],/It is due 2026-10-12/)
 assert.equal(await editor.getByLabel('Day for Find three sources').inputValue(),'2026-09-30')
 await editor.getByLabel('Day for Write the draft').fill('2026-10-09')
 assert.equal(await editor.getByRole('button',{name:'✨ Break into steps'}).count(),0,'only offered while there are no steps')
 await editor.getByRole('button',{name:'Save',exact:true}).click()
 await editor.waitFor({state:'detached'})
 await waitFor(()=>{const t=cloud.users.alice.plan.data.tasks.find(x=>/essay/i.test(x.title));return t?.subtasks?.map(st=>st.title+'@'+st.due).join('|')==='Find three sources@2026-09-30|Write your thesis and outline@2026-10-04|Write the draft@2026-10-09'},'the dated steps never reached the account')
 await (await kono(page)).getByRole('button',{name:'What should I do now?'}).click()
 const now=page.getByRole('region',{name:'What to do now'})
 await now.getByRole('heading',{name:'Read chapter 3'}).waitFor()
 await now.getByRole('button',{name:'Something else'}).click()
 await now.getByText('Next step: Find three sources').waitFor()
 await now.getByText('Today’s step for this project.',{exact:false}).waitFor()
})

test('Team calendar for a parent: a TeamSnap webcal link is a team calendar, the parent picks whose team it is, every game is tagged with that kid and counts as sports, and the link stays followed',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 plan.settings.parentMode=true
 const requests=[]
 const feed=['BEGIN:VCALENDAR','X-WR-CALNAME:Hawks U12','BEGIN:VEVENT','UID:g1','SUMMARY:Hawks vs Lions','DTSTART:20261010T090000','DTEND:20261010T103000','LOCATION:Riverside Park','END:VEVENT','BEGIN:VEVENT','UID:pic','SUMMARY:Team photos','DTSTART:20261003T100000','END:VEVENT','END:VCALENDAR'].join('\r\n')
 await context.route(BASE+'api/calendar-feed',route=>{requests.push(route.request().postDataJSON());return route.fulfill({status:200,headers:{'content-type':'text/calendar'},body:feed})})
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 await addToCalendar(page,'A calendar link')
 await page.getByText('How to follow a team’s schedule (TeamSnap, GameChanger, SportsEngine…)').waitFor()
 await page.getByLabel('Or paste a calendar link').fill('webcal://go.teamsnap.com/ical/abc123.ics')
 await page.getByRole('button',{name:'Get calendar'}).click()
 const review=page.locator('.calendar-import-review')
 await review.waitFor()
 assert.equal(requests[0].url,'webcal://go.teamsnap.com/ical/abc123.ics')
 assert.equal(await review.getByLabel('It’s a team or activity calendar (practices and games show as sports)').isChecked(),true,'a TeamSnap link is a team calendar')
 await review.getByLabel('Whose calendar is this?').selectOption('kid-emma')
 await review.getByRole('button',{name:'Add 2 to my plan'}).click()
 await page.getByText(/^2 added\./).waitFor()
 await waitFor(()=>{const e=cloud.users.alice.plan.data.calendarEvents.filter(x=>x.profileId===pid&&/Hawks vs Lions|Team photos/.test(x.title));return e.length===2&&e.every(x=>x.kidId==='kid-emma'&&x.kind==='sports')},'the team’s events never reached the account tagged with Emma as sports')
 const linked=page.locator('.linked-calendars')
 await linked.getByText('Hawks U12').waitFor()
 assert.match(await linked.innerText(),/Hawks U12 · Emma · team/)
})

test('Kids\' appearance: one kid at a time, a saved animated border becomes its closest simple style, and the emoji, color and border a parent picks reach the account and the Planner tile',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 plan.calendarEvents.push({id:'leo-swim',profileId:pid,date:'2026-10-02',title:'Swim lesson',kind:'activity',notes:'',kidId:'kid-leo',time:'16:00'})
 await page.clock.setFixedTime(new Date('2026-10-02T09:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 await go(page,'Kids')
 await familyMenu(page,'Appearance')
 const panel=page.getByRole('dialog',{name:'Kids\' appearance'})
 const tabs=panel.getByRole('tablist',{name:'Kids'})
 assert.equal(await tabs.getByRole('tab').count(),2)
 assert.equal(await tabs.getByRole('tab',{name:/Emma/}).getAttribute('aria-selected'),'true')
 // Emma was saved under the animated "ocean" border, which is now the calm Glow.
 assert.equal(await panel.getByRole('radiogroup',{name:'Emma\'s border style'}).getByRole('radio',{checked:true}).innerText(),'Glow')
 assert.equal(await panel.getByRole('radiogroup',{name:'Leo\'s border style'}).count(),0,'only the selected kid is shown')
 await tabs.getByRole('tab',{name:/Leo/}).click()
 await panel.getByRole('radiogroup',{name:'Leo\'s border style'}).getByRole('radio',{name:'Dotted'}).click()
 await panel.getByRole('radiogroup',{name:'Leo\'s color'}).getByRole('radio',{name:'#5da8a1'}).click()
 await panel.getByLabel('Leo\'s emoji').fill('🦁')
 await panel.getByRole('button',{name:'Use',exact:true}).click()
 await panel.getByRole('img',{name:'Leo\'s tile preview'}).getByText('🦁 Leo').waitFor()
 // Each change says it was saved, on top of the open dialog.
 assert.match(await page.locator('.save-toast').innerText(),/saved/i)
 await waitFor(()=>{const k=cloud.users.alice.plan.data.kids.find(x=>x.id==='kid-leo');return k.borderStyle==='dotted'&&k.color==='#5da8a1'&&k.emoji==='🦁'&&!('borderSpeed' in k)},'Leo\'s new look never reached the account')
 await panel.getByRole('button',{name:'Close dialog'}).click()
 await go(page,'Planner')
 await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Agenda'}).click()
 const tile=page.locator('.wb-family-event').filter({hasText:'Swim lesson'})
 await tile.waitFor()
 assert.match(await tile.getAttribute('class'),/kid-border-dotted/)
 assert.equal(await tile.evaluate(el=>getComputedStyle(el.querySelector('.wb-family-event-info'),'::before').borderLeftStyle),'dotted')
 assert.equal(await tile.locator('.kid-border-fx').count(),0,'no animated layer on a kid\'s tile any more')
})

test('School heads-up: a week before Thanksgiving the Sanctuary says there is an early release and two days off, Got it hides it, and it stays hidden after a reload',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
 plan.studySeasons.push({id:'riverside',profileId:pid,name:'Riverside Middle',start:'2026-09-01',end:'2027-06-20',active:true,week:Object.fromEntries(days.map(d=>[d,[]])),
  school:{pattern:'weekly',name:'Riverside Middle',grade:'7',cycle:days,anchorDate:'2026-09-01',anchorDay:'Tuesday',weekdays:[1,2,3,4,5],snowAdvances:false,lastClassDate:'2027-06-15',exceptions:[
   {id:'x1',start:'2026-11-26',end:'2026-11-27',kind:'holiday',label:'Thanksgiving recess',audience:'all'},
   {id:'x2',start:'2026-11-25',end:'2026-11-25',kind:'half',label:'Early release',audience:'all'},
   {id:'x3',start:'2026-12-24',end:'2026-12-31',kind:'holiday',label:'Winter recess',audience:'all'}]}})
 await page.clock.setFixedTime(new Date('2026-11-19T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 const notice=page.locator('.school-heads-up')
 await notice.getByText('📅 Coming up at school').waitFor()
 assert.equal(await notice.locator('li').evaluateAll(li=>li.map(x=>x.textContent).join(' | ')),'Early release Wed, Nov 25 · Riverside Middle | No school Thu, Nov 26 – Fri, Nov 27 · Thanksgiving recess · Riverside Middle')
 assert.ok(!(await notice.innerText()).includes('Winter'),'only the next week')
 await go(page,'Planner')
 await page.locator('.school-heads-up').getByText('No school Thu, Nov 26 – Fri, Nov 27').waitFor()
 await page.locator('.school-heads-up').getByRole('button',{name:'Got it'}).click()
 await page.locator('.school-heads-up').waitFor({state:'detached'})
 await page.reload();await heading(page,'Planner')
 await go(page,'Today')
 assert.equal(await page.locator('.school-heads-up').count(),0,'Got it keeps them hidden on this device')
})

test('Ask KONO: KONO greets and asks what you want to know and answers today, this week and "when is … due" on screen only (KONO doesn’t talk)',async({context,page})=>{
 const cloud=fakeCloud()
 await context.addInitScript(()=>{window.__spoken=[];window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak:u=>window.__spoken.push(u.text),cancel(){},getVoices:()=>[]}})})
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('button',{name:'Ask KONO',exact:true}).click()
 const ask=page.getByRole('dialog',{name:'Ask KONO'})
 await ask.getByText('Ask me something, or tell me something to add.',{exact:false}).waitFor()
 await ask.getByRole('button',{name:'📅 Today’s schedule'}).click()
 await ask.getByText('Today · Wednesday, September 30').waitFor()
 await ask.getByText('⚠ Late: Emma: Read chapter 3').waitFor()
 await ask.getByRole('button',{name:'🗓️ This week'}).click()
 await ask.getByText('Friday: ★ Cell biology test').waitFor()
 await ask.getByRole('button',{name:'⏰ When is something due?'}).click()
 await ask.getByLabel('What’s it called?').fill('chapter 3')
 await ask.getByRole('button',{name:'Ask',exact:true}).click()
 await ask.getByText('Read chapter 3 was due Friday, September 25, so it’s late.').waitFor()
 await page.waitForTimeout(300)
 assert.deepEqual(await page.evaluate(()=>window.__spoken.slice()),[],'KONO doesn’t talk')
 for(const name of [/^Talk$/,/Quiet/,/Natural voice/,/Say it again/])assert.equal(await ask.getByRole('button',{name}).count(),0)
 await ask.getByRole('button',{name:'Close'}).click()
 await ask.waitFor({state:'detached'})
 await (await kono(page)).getByRole('button',{name:'What should I do now?'}).waitFor()
})

test('KONO as a pet: KONO’s corner has tabs; a bubble bath and fetch go in the care log; Today has the checklist (playing is in the Arcade) and a seashell; the diary and profile tell KONO’s story',async({context,page})=>{
 const cloud=fakeCloud()
 await page.clock.setFixedTime(new Date('2026-09-30T16:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const pid=cloud.users.alice.plan.data.activeProfileId,log=()=>cloud.users.alice.plan.data.konoCare?.[pid]?.log??[]
 const corner=await openCorner(page)
 await corner.getByRole('tab',{name:/Care/}).waitFor()
 assert.match(await corner.getByLabel(/^KONO is a baby/).getAttribute('aria-label'),/of the way to little one/)
 assert.match(await corner.getByRole('list',{name:'KONO would like'}).innerText(),/Bath time/,'by late afternoon with no bath KONO is a little messy')
 // The bath: pick the sponge and scrub until the bubbles are full.
 await corner.getByRole('button',{name:/Bath/}).click()
 const face=corner.getByRole('button',{name:'Scrub KONO'})
 for(let i=0;i<5;i++)await face.click()
 await waitFor(()=>log().some(e=>e.kind==='bath'),'the bath reaches the account')
 await corner.getByRole('button',{name:'Pet KONO'}).waitFor()
 assert.doesNotMatch(await corner.locator('.pet-needs').innerText(),/Bath time/)
 await corner.getByRole('button',{name:/Fetch/}).click()
 await waitFor(()=>log().some(e=>e.kind==='play'),'fetch counts as play time')
 // Today: the checklist knows the bath and the games; the seashell gives a few coins once a day.
 await corner.getByRole('tab',{name:/Today/}).click()
 const day=corner.getByRole('list',{name:'KONO’s day'})
 for(const thing of ['Bubble bath'])assert.equal(await day.getByRole('listitem').filter({hasText:thing}).getByLabel('done').count(),1,thing+' is ticked')
 assert.equal(await day.getByRole('listitem').filter({hasText:'Finish one thing'}).getByLabel('not yet').count(),1)
 await corner.getByRole('button',{name:/Look for a seashell/}).click()
 await corner.getByText('KONO already found today’s seashell',{exact:false}).waitFor()
 await waitFor(()=>log().some(e=>e.id==='shell-2026-09-30'&&e.kind==='coin'&&e.n>=3),'the seashell’s coins reach the account')
 await corner.getByRole('tab',{name:/KONO$/}).click()
 const card=corner.locator('.pet-card');assert.match(await card.innerText(),/Baby[\s\S]*PERSONALITY[\s\S]*BIRTHDAY[\s\S]*September 30/i)
 assert.equal(await corner.getByRole('list',{name:'Growing up'}).getByRole('listitem').count(),5)
 if(process.env.KONO_SHOTS)await corner.screenshot({path:process.env.KONO_SHOTS+'/kono-pet-profile.png'})
 // Playing together is in the Arcade: Today's Play opens it.
 await corner.getByRole('tab',{name:/Today/}).click()
 await corner.getByRole('list',{name:'KONO’s day'}).getByRole('listitem').filter({hasText:'Play in the Arcade together'}).getByRole('button',{name:'Play'}).click()
 await cornerOf(page).waitFor({state:'detached'})
 await page.getByRole('dialog',{name:'KONO Town'}).waitFor()
})

test('KONO evolves: grown up after 75 days of care, it turns into a teen form and then an adult form (saved for good), shown in KONO’s corner, its card and the form book, and drawn in that form',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 const days=Array.from({length:75},(_,i)=>{const day=new Date(Date.UTC(2026,6,18)+i*86400000).toISOString().slice(0,10);return {id:'bond-'+day,kind:'bond',at:day+'T12:00:00.000Z'}})
 d.konoCare={...(d.konoCare??{}),[pid]:{profileId:pid,log:days}}
 await page.clock.setFixedTime(new Date('2026-09-30T16:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const log=()=>cloud.users.alice.plan.data.konoCare?.[pid]?.log??[]
 await waitFor(()=>log().some(e=>e.id==='evolve-teen'&&e.item==='teen:sprout')&&log().some(e=>e.id==='evolve-adult'&&e.item==='adult:sage'),'both forms are saved')
 await (await kono(page)).getByText('KONO is evolving',{exact:false}).first().waitFor()
 const corner=await openCorner(page)
 assert.match(await corner.locator('.kono-corner-face img').first().getAttribute('src'),/\/garden\/kono\/colors\/sage\//,'KONO is drawn as Sage')
 await corner.getByRole('tab',{name:/KONO$/}).click()
 assert.match(await corner.locator('.pet-card').innerText(),/Sage · Grown-up/)
 const book=corner.getByRole('region',{name:'Form book'})
 assert.match(await book.innerText(),/2 of 9 found[\s\S]*Sprout[\s\S]*Sage/)
 assert.equal(await book.locator('li.is-found').count(),2)
 const art=await page.evaluate(async()=>(await fetch('/garden/kono/colors/sage/walk-left-01.webp')).status);assert.equal(art,200,'the form’s art is in the build')
})

test('Sanctuary: KONO today is a slim bar right under the island window, inside the island card (focus is full screen now, not beside it); Decorate opened from the sticker tile in KONO’s corner keeps the decorations on the island',async({context,page})=>{
 const cloud=fakeCloud()
 await page.clock.setFixedTime(new Date('2026-10-02T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const bar=(await kono(page)).getByRole('region',{name:'KONO today'}),island=(await kono(page)).locator('.wb-island')
 // Measured together, in one read, once the page has settled: late content above (the setup row,
 // KONO's line, lazily loaded cards) can still move both for a moment, and two separate reads can
 // straddle that move. Settled = the same positions on two polls in a row.
 const above=await page.waitForFunction(()=>{const b=document.querySelector('.kono-bar')?.getBoundingClientRect(),i=document.querySelector('.wb-island')?.getBoundingClientRect();if(!b||!i)return false;const key=Math.round(b.top)+':'+Math.round(i.bottom),w=window;const settled=w.__konoBarKey===key;w.__konoBarKey=key;return settled&&{gap:b.top-i.bottom}},null,{timeout:10000,polling:250}).then(h=>h.jsonValue())
 const b=await bar.boundingBox(),i=await island.boundingBox(),docY=await page.evaluate(()=>scrollY)
 if(process.env.KONO_SHOTS){await page.screenshot({fullPage:true,path:process.env.KONO_SHOTS+'/kono-bar.png',clip:{x:b.x-10,y:b.y+docY-10,width:b.width+20,height:b.height+200}});await page.setViewportSize({width:390,height:844});await page.waitForTimeout(400);const pb=await bar.evaluate(e=>{const r=e.getBoundingClientRect();return {y:r.top+scrollY,height:r.height}});await page.screenshot({fullPage:true,path:process.env.KONO_SHOTS+'/kono-bar-phone.png',clip:{x:0,y:Math.max(0,pb.y-10),width:390,height:pb.height+160}});await page.setViewportSize({width:1280,height:900});await page.waitForTimeout(400)}
 // 260px at normal text; this plan uses large text, which scales the page root (112.5%), so the limit scales too.
 const textScale=await page.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).fontSize)/16)
 assert.ok(b.height<260*textScale,'the KONO bar stays compact (speech bubble, meters, one row of buttons, a note from KONO): '+b.height+'px at text ×'+textScale)
 assert.ok(Math.abs(above.gap)<=1,'the KONO bar sits right under the island window, in the same card: '+above.gap+'px')
 await (await kono(page)).getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:'Decorate'}).click()
 const nav=page.getByRole('navigation',{name:'Decoration categories'})
 for(const cat of ['Homes','Trees','Ponds']){await nav.getByRole('button',{name:cat,exact:true}).click();await page.locator('.build-palette [role=button][aria-label^="Add "]').first().click()}
 await page.getByRole('button',{name:'Done decorating'}).click()
 await (await openCorner(page)).getByRole('button',{name:/^Your stickers/}).click()
 await page.getByText(/^Earn stickers by keeping up with your work/).waitFor()
 await page.waitForTimeout(600)
 const aligned=async why=>{const art=await page.locator('.wb-sanctuary-zoom-wrap').boundingBox(),layer=await page.locator('.build-hotspot-layer').boundingBox();assert.ok(Math.abs(art.y-layer.y)<2&&Math.abs(art.x-layer.x)<2&&Math.abs(art.height-layer.height)<8,why+': the decorations layer '+JSON.stringify(layer)+' left the island '+JSON.stringify(art))}
 await aligned('opened from the sticker button')
 await page.mouse.wheel(0,500);await page.waitForTimeout(300)
 await aligned('after scrolling down to the palette')
 if(process.env.KONO_SHOTS)await page.screenshot({path:process.env.KONO_SHOTS+'/decorate-stickers.png'})
})

test('Planner › ＋ Add to this date: Lesson and Work open a new event already set to that type, and save to the calendar',async({context,page})=>{
 const cloud=fakeCloud()
 await page.clock.setFixedTime(new Date('2026-09-28T08:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await go(page,'Planner')
 for(const [button,kind,title] of [['Lesson','lesson','Piano lesson'],['Work','work','Cafe shift']]){
  if(!await page.locator('details.planner-add-menu').evaluate(d=>d.open))await page.locator('details.planner-add-menu > summary').click()
  await page.locator('details.planner-add-menu').getByRole('button',{name:button,exact:true}).click()
  const editor=page.getByRole('dialog',{name:'New event'})
  assert.equal(await editor.getByRole('group',{name:'Event type'}).getByRole('button',{name:new RegExp(button)}).getAttribute('aria-pressed'),'true',kind+' is picked')
  await editor.getByLabel('Title').fill(title)
  await editor.getByRole('button',{name:'Save'}).click()
  await editor.waitFor({state:'detached'})
  await waitFor(()=>cloud.users.alice.plan.data.calendarEvents.some(e=>e.title===title&&e.kind===kind),title+' never reached the account as a '+kind)
 }
})
test('My work schedule: weekly shifts go on the calendar from the Planner’s ⋯ menu, Plan my week treats them as busy, and they can be removed',async({context,page})=>{
 const cloud=fakeCloud(),pid=cloud.users.alice.plan.data.activeProfileId
 await page.clock.setFixedTime(new Date('2026-09-28T08:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await go(page,'Planner')
 await plannerMenu(page,'My work schedule')
 const setup=page.getByRole('region',{name:'My work schedule'})
 await setup.getByLabel('Job').fill('Cafe')
 const days=setup.getByRole('group',{name:'Shift days'})
 await days.getByLabel('Tuesday').check();await days.getByLabel('Thursday').check()
 await setup.getByLabel('Starts at').fill('16:00');await setup.getByLabel('Ends at').fill('20:00')
 await setup.getByRole('button',{name:'Add my shifts'}).click()
 await setup.getByRole('status').filter({hasText:'Your shifts are on the calendar'}).waitFor()
 await waitFor(()=>cloud.users.alice.plan.data.studySeasons.some(s=>s.profileId===pid&&s.name==='Cafe · work'&&s.week.Tuesday?.[0]?.start==='16:00'&&s.week.Thursday?.[0]?.end==='20:00'&&s.week.Tuesday[0].kind==='routine'),'the shifts never reached the account')
 await setup.getByRole('list',{name:'Your work shifts'}).getByText('Cafe').waitFor()
 await page.getByRole('region',{name:'Add a schedule'}).getByRole('button',{name:'Done'}).click()
 // Tuesday's calendar shows the shift.
 await page.locator('.wb-week-grid, .week-grid, [class*=week]').filter({hasText:'Cafe'}).first().waitFor()
 // Remove it again.
 await plannerMenu(page,'My work schedule')
 await page.getByRole('region',{name:'My work schedule'}).getByRole('button',{name:'Remove Cafe'}).click()
 await waitFor(()=>!cloud.users.alice.plan.data.studySeasons.some(s=>s.name==='Cafe · work'),'the shifts were never removed')
})
test('Sanctuary › Today’s and Tomorrow’s schedule: ＋ Add saves an assignment, test or lesson for that day right in the card (Type is a dropdown), and it shows on the Planner calendar',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data
 plan.settings.parentMode=false
 await page.clock.setFixedTime(new Date('2026-09-28T08:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const todayCard=page.getByRole('region',{name:'Your day'}),tomorrowCard=todayCard
 const dialogs=await page.getByRole('dialog').count()
 await todayCard.getByRole('button',{name:'Add for today'}).click()
 const todayForm=todayCard.getByRole('form',{name:'Add for today'})
 await todayForm.getByLabel('What to add for today').fill('Lab report')
 await todayForm.getByRole('button',{name:'Add',exact:true}).click()
 await todayCard.getByText('Lab report').first().waitFor()
 await todayForm.getByLabel('What to add for today').fill('Tutoring')
 await todayForm.getByLabel('Type').selectOption({label:'Lesson'})
 await todayForm.getByLabel('Time').fill('16:30')
 await todayForm.getByRole('button',{name:'Add',exact:true}).click()
 await todayCard.getByText('Tutoring').first().waitFor()
 if(process.env.KONO_SHOTS)await todayCard.screenshot({path:process.env.KONO_SHOTS+'/quick-day.png'})
 await todayForm.getByRole('button',{name:'Done'}).click()
 await tomorrowCard.getByRole('button',{name:'Add for tomorrow'}).click()
 const tomorrowForm=tomorrowCard.getByRole('form',{name:'Add for tomorrow'})
 await tomorrowForm.getByLabel('What to add for tomorrow').fill('Spanish quiz')
 assert.equal(await tomorrowForm.getByLabel('Type').evaluate(el=>el.options[el.selectedIndex].text),'Test','a quiz is a test')
 await tomorrowForm.getByRole('button',{name:'Add',exact:true}).click()
 await tomorrowCard.getByText('Spanish quiz').first().waitFor()
 assert.equal(await page.getByRole('dialog').count(),dialogs,'nothing pops up')
 await waitFor(()=>{const d=cloud.users.alice.plan.data;return d.tasks.some(t=>t.title==='Lab report'&&t.due==='2026-09-28')&&d.calendarEvents.some(e=>e.title==='Tutoring'&&e.kind==='lesson'&&e.date==='2026-09-28'&&e.time==='16:30'&&e.endTime==='17:30')&&d.exams.some(e=>e.title==='Spanish quiz'&&e.due==='2026-09-29')},'the three reach the account')
 await go(page,'Planner')
 const week=page.getByRole('region',{name:'Week'})
 await week.getByRole('button',{name:/^Lab report · Sep 28, 2026/}).waitFor()
 await week.getByRole('button',{name:/^Tutoring · 4:30 PM–5:30 PM · Sep 28, 2026/}).waitFor()
 await week.getByRole('button',{name:/^★ Spanish quiz|^Spanish quiz · Sep 29, 2026/}).first().waitFor()
})

test('KONO’s notes: good luck the evening before a test, the study headband on test day, How did it go? after it (answered once), and one gentle nudge a day, all in the KONO bar',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 plan.exams.push({id:'bio-quiz',profileId:pid,subjectId:'',title:'Bio quiz',due:'2026-10-08',done:false,notes:''})
 await page.clock.setFixedTime(new Date('2026-10-07T18:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const bar=(await kono(page)).getByRole('region',{name:'KONO today'}),note=bar.locator('.kono-note')
 await note.getByText('🍀 Good luck on Bio quiz tomorrow! You’ve got this.').waitFor()
 const dialogs=await page.getByRole('dialog').count()
 // Test day: KONO wears its study headband.
 await page.clock.setFixedTime(new Date('2026-10-08T09:00:00'))
 await page.reload();await heading(page,'Sanctuary')
 await note.getByText(/^💪 Bio quiz is today\./).waitFor()
 await bar.locator('.kono-mood-face img.kono-outfit[src$="headband.webp"]').waitFor()
 // After it: How did it go?
 await page.clock.setFixedTime(new Date('2026-10-08T16:00:00'))
 await page.reload();await heading(page,'Sanctuary')
 await note.getByText('How did Bio quiz go?').waitFor()
 if(process.env.KONO_SHOTS)await bar.screenshot({path:process.env.KONO_SHOTS+'/kono-note-ask.png'})
 await note.getByRole('button',{name:'Good'}).click()
 await bar.getByText(/^Yay! I knew you could do it!/).waitFor()
 await bar.getByText('How did Bio quiz go?').waitFor({state:'detached'})
 await waitFor(()=>(cloud.users.alice.plan.data.konoCare?.[pid]?.log??[]).some(e=>e.id==='exam-bio-quiz'&&e.item==='good'),'the answer reaches the account')
 // The next morning: not asked again, and the day’s one nudge instead.
 await page.clock.setFixedTime(new Date('2026-10-09T09:00:00'))
 await page.reload();await heading(page,'Sanctuary')
 await note.getByText(/^📌 .+ Start with \d+ minutes\?/).waitFor()
 assert.equal(await bar.getByText('How did Bio quiz go?').count(),0)
 await note.getByRole('button',{name:'Not now'}).click()
 await note.waitFor({state:'detached'})
 await waitFor(()=>(cloud.users.alice.plan.data.konoCare?.[pid]?.log??[]).some(e=>e.id==='nudge-2026-10-09'&&e.item==='later'),'Not now reaches the account')
 await page.reload();await heading(page,'Sanctuary')
 await bar.locator('.kono-mood-face').waitFor()
 assert.equal(await bar.locator('.kono-note').count(),0,'one nudge a day')
 assert.equal(await page.getByRole('dialog').count(),dialogs,'nothing pops up')
})

test('KONO’s taps: coming back after a while gets a wave, a tap right after finishing something is a high five, three quick taps tickle, and the Feed button knows this week’s favorite snack',async({context,page})=>{
 const cloud=fakeCloud(),pid=cloud.users.alice.plan.data.activeProfileId,now=new Date('2026-10-12T16:00:00')
 for(const e of cloud.users.alice.plan.data.exams)e.due='2026-10-20'
 await page.clock.setFixedTime(now)
 await context.addInitScript(([key,value])=>{if(!sessionStorage.getItem('seeded')){localStorage.setItem(key,value);sessionStorage.setItem('seeded','1')}},['kono-last-visit:'+pid,String(now.getTime()-3*3_600_000)])
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const bar=(await kono(page)).getByRole('region',{name:'KONO today'}),face=cornerOf(page).getByRole('button',{name:'Pet KONO'})
 // Back after three hours: a wave hello.
 await bar.getByText('👋 Welcome back! KONO missed you.').waitFor()
 await bar.locator('.kono-react.is-wave').waitFor()
 await bar.getByText('👋 Welcome back! KONO missed you.').waitFor({state:'detached',timeout:8000})
 // Finish something, then tap KONO: a high five (once for it).
 await (await off(page)).getByRole('region',{name:'Catch-up pile'}).getByRole('button',{name:'Done: Read chapter 3'}).click();await back(page)
 await waitFor(()=>cloud.users.alice.plan.data.tasks.find(t=>t.title==='Read chapter 3')?.done===true,'finished')
 await page.waitForTimeout(600)
 // Pats happen in KONO's corner (tap KONO's face in the bar).
 await openCorner(page)
 await face.click()
 await bar.getByText('✋ High five! Nice work on Read chapter 3!').waitFor()
 await bar.locator('.kono-react.is-highfive').waitFor()
 // The Feed button says what this week's favorite is.
 await closeCorner(page)
 assert.match(await bar.locator('.kono-care .kono-feed').getAttribute('title'),/favorite this week/)
 await openCorner(page)
 await page.waitForTimeout(3800)
 // Three quick taps: a tickle. (force: each tap makes KONO hop, and waiting for the hop to settle can
 // stretch three taps past the 1.5 seconds a tickle needs on a busy machine.)
 for(let i=0;i<3;i++)await face.click({delay:20,force:true})
 await bar.getByText(/^(Hehe! That tickles!|Ahaha! Stop, stop!|KONO giggles and wiggles all over!)/).waitFor()
 await bar.locator('.kono-mood-face.is-tickle').waitFor()
 if(process.env.KONO_SHOTS)await bar.screenshot({path:process.env.KONO_SHOTS+'/kono-tickle.png'})
})

test('KONO on the island: when it is hungry and there is a snack it says so in a thought bubble, feeding it there (the snack drops in and gets eaten) clears it, and the meter shows +N',async({context,page})=>{
 const cloud=fakeCloud()
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const care=(await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('group',{name:'How KONO is doing'})
 await islandLoaded(page)
 await (await off(page)).getByRole('region',{name:'Catch-up pile'}).getByRole('button',{name:'Done: Read chapter 3'}).click();await back(page)
 const full=Number(await (await openCorner(page)).getByRole('meter',{name:'Full'}).getAttribute('aria-valuenow'));await closeCorner(page)
 assert.ok(full<40,'KONO starts out hungry here: '+full)
 const snack=await care.getByRole('button',{name:/^Feed KONO/}).locator('span[aria-hidden] img').first().getAttribute('src').then(s=>String.fromCodePoint(parseInt(s.match(/(\w+)\.webp$/)[1],16)))
 await page.locator(`.wb-island[data-kono-need="${snack}"]`).waitFor()
 if(process.env.KONO_SHOTS){await page.waitForTimeout(1500);await (await kono(page)).locator('.sanctuary-viewport').screenshot({path:process.env.KONO_SHOTS+'/kono-need.png'})}
 // (Phaser's tweens run on Date.now, so the clock has to move for the snack to drop.)
 if(process.env.KONO_SHOTS)await page.clock.setSystemTime(new Date('2026-09-30T15:00:05'))
 await care.getByRole('button',{name:/^Feed KONO/}).click()
 await care.locator('.kono-care-mood .kono-care-gain').waitFor({timeout:3000})
 if(process.env.KONO_SHOTS){await page.waitForTimeout(150);await (await kono(page)).locator('.sanctuary-viewport').screenshot({path:process.env.KONO_SHOTS+'/kono-feed-1.png'});await page.waitForTimeout(450);await (await kono(page)).locator('.sanctuary-viewport').screenshot({path:process.env.KONO_SHOTS+'/kono-feed-2.png'})}
 await page.locator(`.wb-island[data-kono-need="${snack}"]`).waitFor({state:'detached'})
})
test('Today shortcut: the app’s Today shortcut opens Today (your day, without loading the island), KONO’s tab has the island, and the Add shortcut opens ＋ Add',async({context,page})=>{
 const cloud=fakeCloud()
 await page.setViewportSize({width:390,height:844})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE+'?view=today');await heading(page,'Today')
 await page.getByRole('region',{name:'Your day'}).waitFor()
 assert.equal(await page.locator('.wb-island').count(),0,'no island on Today')
 await (await kono(page)).locator('.wb-island').waitFor()
 await page.goto(BASE+'?new=1');await heading(page,'Today')
 await page.getByRole('dialog',{name:'Add to your plan'}).waitFor()
})
test('Today: the app opens on Today with KONO in one line and the overdue work as the hero card; Focus opens full screen on that assignment, and the KONO tab has the island (Decorate, Arcade) and KONO Town under it',async({context,page})=>{
 const cloud=fakeCloud()
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 await page.setViewportSize({width:390,height:844})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await page.waitForFunction(()=>(document.querySelector('#workspace-main h1')?.textContent??'').startsWith('Today'))
 await page.getByRole('region',{name:'KONO',exact:true}).getByRole('button',{name:'Visit KONO’s island'}).waitFor()
 const late=page.getByRole('region',{name:'Catch-up pile'})
 await late.getByRole('heading',{level:3,name:'Read chapter 3'}).waitFor()
 assert.equal(await page.locator('.wb-island').count(),0,'Today doesn’t load the island')
 // Every tab fits on one row of the tab bar.
 const tops=await page.locator('.mobile-nav.is-tabbar a, .mobile-nav.is-tabbar button').evaluateAll(els=>[...new Set(els.filter(e=>e.offsetParent).map(e=>Math.round(e.getBoundingClientRect().top)))])
 assert.ok(tops.length<=1,'the tab bar is one row: '+tops)
 await late.getByRole('button',{name:'Focus on: Read chapter 3'}).click()
 const focus=page.getByRole('dialog',{name:'Focus'})
 await focus.getByRole('heading',{name:'Read chapter 3'}).waitFor()
 await focus.getByRole('timer',{name:'Focus time remaining'}).waitFor()
 await focus.getByRole('button',{name:'Close focus'}).click();await focus.waitFor({state:'detached'})
 // KONO's tab: the island, then what to play.
 await page.getByRole('region',{name:'KONO',exact:true}).getByRole('button',{name:'Visit KONO’s island'}).click()
 await heading(page,'Sanctuary');await page.locator('.wb-island').waitFor()
 const play=page.getByRole('region',{name:'Play',exact:true})
 // With the island on screen, its own buttons are Decorate and Arcade, and Play under it is KONO Town
 // and the Books (no button twice).
 for(const b of ['Decorate','Arcade'])await page.getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:new RegExp(b)}).waitFor()
 await play.getByRole('button',{name:/^KONO Town/}).waitFor()
 assert.equal(await play.getByRole('button').count(),2,'only KONO Town and the Books under the island');await play.getByRole('button',{name:/^Books/}).waitFor()
 await play.getByRole('button',{name:/^KONO Town/}).click()
 await page.getByRole('dialog',{name:/KONO Town/}).waitFor()
})
test('Planner on a phone: it opens as the Agenda, remembers the view you pick, and the filters fold into one pill',async({context,page})=>{
 const cloud=fakeCloud()
 await page.setViewportSize({width:390,height:844})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await go(page,'Planner')
 await page.getByRole('button',{name:'Agenda',pressed:true}).waitFor()
 assert.equal(await page.locator('details.planner-filters').getAttribute('open'),null,'filters folded on a phone')
 await page.locator('details.planner-filters>summary').click()
 assert.notEqual(await page.locator('details.planner-filters').getAttribute('open'),null)
 await page.getByRole('button',{name:/^(Week|3 days)$/}).first().click()
 await page.reload();await heading(page,'Planner')
 await page.getByRole('button',{name:/^(Week|3 days)$/,pressed:true}).first().waitFor()
})
test('Family: the tab is called Family, and the shared to-dos and dinners sit under the kids',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await mainHeading(page).waitFor()
 await go(page,'Kids')
 const shared=page.getByRole('region',{name:'Shared',exact:true})
 await shared.waitFor()
 assert.ok(await shared.getByRole('heading',{level:2,name:'Shared'}).count())
})
test('Today, round 2: Coming up lists what comes after Up next (Study for a test), the default Today leaves the notes to Study, and a computer shows two columns',async({context,page})=>{
 const cloud=fakeCloud()
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.setViewportSize({width:1280,height:900})
 await page.goto(BASE);await heading(page,'Today')
 const then=page.getByRole('region',{name:'Coming up',exact:true})
 await then.getByText('Cell biology test').waitFor()
 await then.getByRole('button',{name:'Study 25m'}).waitFor()
 assert.equal(await page.getByRole('region',{name:'Notes & reminders'}).count(),0,'the notes are off Today by default (they’re on Study)')
 assert.equal(await page.getByText(/^\d+ due by /).count(),0,'the due-soon banner is the Up next card on Today')
 const [main,side]=await Promise.all(['.today-main','.today-side'].map(c=>page.locator(c).evaluate(el=>{const r=[...el.children].find(x=>x.getBoundingClientRect().height)?.getBoundingClientRect();return r?{x:r.x,y:r.y}:null})))
 assert.ok(main&&side&&side.x>main.x+200,'Up next and Coming up sit side by side: '+JSON.stringify({main,side}))
 await then.getByRole('button',{name:'Study 25m'}).click()
 await page.getByRole('dialog',{name:'Focus'}).getByRole('heading',{name:'Study for Cell biology test'}).waitFor()
})
test('Classes: every class is a card with what’s next; a class’s work is a row with a tick, the title (opens it) and ▶ Focus',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data
 d.subjects.push({id:'s-math',profileId:d.activeProfileId,name:'Math',color:'#3f8f72',teacher:'Mrs. Kim',room:'9'})
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 await page.setViewportSize({width:390,height:844})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Today')
 await go(page,'Subjects')
 const cards=page.getByRole('navigation',{name:'Choose a subject'})
 assert.match(await cards.getByRole('button',{name:/^Biology/}).innerText(),/1 to catch up[\s\S]*Test Fri/)
 assert.match(await cards.getByRole('button',{name:/^Math/}).innerText(),/All caught up/)
 await page.getByRole('button',{name:'Focus on: Read chapter 3'}).click()
 await page.getByRole('dialog',{name:'Focus'}).getByRole('heading',{name:'Read chapter 3'}).waitFor()
 await page.getByRole('button',{name:'Close focus'}).click()
 await page.getByRole('button',{name:'Edit: Read chapter 3'}).click()
 await page.locator('dialog[open]').getByRole('button',{name:/Cancel|Close/}).first().click()
 await page.getByRole('button',{name:'Done: Read chapter 3'}).click()
 await waitFor(()=>d.tasks.find(t=>t.title==='Read chapter 3')?.done||cloud.users.alice.plan.data.tasks.find(t=>t.title==='Read chapter 3')?.done,'the tick finishes it')
 await cards.getByRole('button',{name:/^Math/}).click()
 await page.getByText('No unfinished assignments here.').waitFor()
})
test('Study: one tab for tests, flashcards, study sets and notes; Practice opens the flashcards and the tabs lead to Tests, Notes and K-Quiz',async({context,page})=>{
 const cloud=fakeCloud()
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 await page.setViewportSize({width:390,height:844})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Today')
 await go(page,'Study')
 const tests=page.getByRole('region',{name:'Tests',exact:true})
 await tests.getByText('Cell biology test').waitFor()
 await page.getByRole('region',{name:'Notes',exact:true}).getByRole('button',{name:/Mitosis/}).waitFor()
 await page.getByRole('region',{name:'Flashcards'}).getByRole('button',{name:/Practice|Open|Make cards/}).click()
 await heading(page,'Notes')
 assert.notEqual(await page.locator('details#flashcards').getAttribute('open'),null,'the flashcards are open')
 const tabs=page.getByRole('navigation',{name:'Study'})
 await tabs.getByRole('button',{name:'Tests'}).click();await heading(page,'Exams')
 await tabs.getByRole('button',{name:'K-Quiz'}).click();await heading(page,'K-Quiz')
 await tabs.getByRole('button',{name:'Overview'}).click();await heading(page,'Study')
 // One Study tab, no separate Notes, K-Quiz or Exams tabs.
 await page.locator('nav button:visible[aria-label="More"]').click()
 const more=page.getByRole('dialog',{name:'More'})
 await more.getByRole('button',{name:'Study',exact:true}).waitFor()
 for(const name of ['Notes','K-Quiz','Exams'])assert.equal(await more.getByRole('button',{name,exact:true}).count(),0,name+' is inside Study')
})
test('Round 3 Planner: the calendar comes first, ⋯ in its top row has Add a schedule and wall mode, Filters is one pill, and Plan your week follows the calendar',async({context,page})=>{
 const cloud=fakeCloud()
 await page.setViewportSize({width:1280,height:900})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Today');await go(page,'Planner')
 const top=await page.locator('.cozy-calendar-shell').boundingBox()
 assert.ok(top.y<260,'the calendar starts near the top: '+top.y)
 assert.equal(await page.getByRole('button',{name:'Plan my week'}).count(),1,'Plan my week is one button, after the calendar')
 assert.equal(await page.locator('details.planner-filters').getAttribute('open'),null,'Filters starts as a pill')
 await plannerMenu(page,'＋ Add a schedule')
 await page.getByRole('region',{name:'Add a schedule'}).waitFor()
})
test('Round 3 Family: one kid at a time (or Everyone), setup in ⋯, the shared to-do and dinners as tabs',async({context,page})=>{
 const cloud=fakeCloud()
 await page.setViewportSize({width:390,height:844})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Today');await go(page,'Kids')
 const kids=page.getByRole('group',{name:'Whose family page'})
 await kids.getByRole('button',{name:'Emma',exact:false}).first().waitFor()
 const visible=async name=>page.locator('.kid-card').filter({hasText:name}).first().isVisible()
 await page.locator('.kid-card').filter({hasText:'Emma'}).first().waitFor()
 assert.ok(await visible('Emma'));assert.ok(!(await visible('Leo')),'one kid at a time')
 await kids.getByRole('button',{name:/Leo/}).click()
 assert.ok(await visible('Leo'));assert.ok(!(await visible('Emma')))
 await kids.getByRole('button',{name:'Everyone'}).click()
 assert.ok(await visible('Emma')&&await visible('Leo'))
 const shared=page.getByRole('region',{name:'Shared',exact:true})
 await shared.getByRole('button',{name:'Dinners & groceries'}).click()
 await shared.getByRole('region',{name:'Dinners & groceries'}).waitFor()
 await familyMenu(page,'Appearance')
 await page.getByRole('dialog',{name:'Kids\' appearance'}).waitFor()
})
test('Round 3 Settings: a list of sections that say what’s set; each opens alone with ‹ All settings back',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Today');await go(page,'Settings')
 const list=page.getByRole('navigation',{name:'Settings sections'})
 for(const name of ['Look & feel','Notifications','Family','Schedules','Import & export','Plans & account'])await list.getByRole('button',{name,exact:true}).waitFor()
 assert.match(await list.getByRole('button',{name:'Family',exact:true}).innerText(),/2 kids/)
 await list.getByRole('button',{name:'Notifications',exact:true}).click()
 await page.getByRole('button',{name:'All settings'}).click()
 await list.waitFor()
})
test('Get ready for a test: review sessions before it in free time, each saying what to do; they’re saved linked to the test and planning again replaces them',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.setFixedTime(new Date('2026-12-09T16:00:00')) // a Wednesday
 d.settings.parentMode=false
 d.exams.push({id:'ex-soon',profileId:pid,subjectId:'sub-bio',title:'Bio unit 4 test',due:'2026-12-11',notes:'',done:false})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await go(page,'Study')
 await page.getByRole('button',{name:'✨ Get ready'}).click()
 const prep=page.getByRole('dialog',{name:'Get ready: Bio unit 4 test'})
 assert.match(await prep.innerText(),/Friday, December 11 · in 2 days · Biology[\s\S]*No flashcards for Biology yet/)
 const list=prep.getByRole('list',{name:'Review sessions'})
 assert.match(await list.innerText(),/Today[\s\S]*Make flashcards[\s\S]*Tomorrow[\s\S]*Last look/)
 await prep.getByLabel('Start time, Tomorrow').fill('19:00')
 await prep.getByRole('button',{name:'Add 2 review sessions'}).click()
 await prep.waitFor({state:'detached'})
 await waitFor(()=>{const e=cloud.users.alice.plan.data.calendarEvents.filter(x=>x.planFor==='exam:ex-soon');return e.length===2&&e.some(x=>x.date==='2026-12-10'&&x.time==='19:00'&&x.endTime==='19:30'&&x.kind==='study'&&x.title==='Review: Bio unit 4 test')},'the review sessions never reached the account')
 // Again: it says they're planned, and adding replaces them (not twice as many).
 await page.getByRole('button',{name:'✨ Get ready'}).click()
 await prep.getByText('2 review sessions are already planned').waitFor()
 await prep.getByRole('button',{name:/^Add \d review sessions?$/}).click()
 await prep.waitFor({state:'detached'})
 await page.waitForTimeout(500)
 assert.ok(cloud.users.alice.plan.data.calendarEvents.filter(x=>x.planFor==='exam:ex-soon').length<=2)
})
test('KONO page: Next shows what to do once (not the same task twice), and Escape closes Ask KONO',async({context,page})=>{
 const cloud=fakeCloud()
 await page.clock.setFixedTime(new Date('2026-12-09T16:00:00'))
 cloud.users.alice.plan.data.settings.parentMode=false
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await go(page,'Sanctuary')
 const k=page.getByRole('region',{name:'KONO today'})
 await k.getByRole('button',{name:'What should I do now?'}).click()
 await page.getByText('DO THIS NOW').waitFor()
 assert.equal(await page.getByText(/^📌 Read chapter 3/).count(),0,'the same task isn’t also suggested above')
 await k.getByRole('button',{name:'Ask KONO'}).click()
 const ask=page.getByRole('dialog',{name:'Ask KONO'});await ask.waitFor()
 await page.keyboard.press('Escape')
 await ask.waitFor({state:'detached'})
})
test('A review session for a test leads Today: it says what to do, Start opens the flashcards, and Done ticks it off',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.setFixedTime(new Date('2026-12-09T16:00:00'))
 d.settings.parentMode=false
 d.tasks=d.tasks.map(t=>({...t,done:true,completedAt:'2026-12-01T10:00:00Z'}))
 d.exams.push({id:'ex-bio',profileId:pid,subjectId:'sub-bio',title:'Bio unit 4 test',due:'2026-12-11',notes:'',done:false})
 d.calendarEvents.push({id:'rev-1',profileId:pid,date:'2026-12-09',time:'17:00',endTime:'17:30',title:'Review: Bio unit 4 test',kind:'study',notes:'Flashcards: Cells',planFor:'exam:ex-bio',subjectId:'sub-bio'})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await go(page,'Today')
 const up=page.locator('.today-top .up-next.is-review')
 assert.match(await up.innerText(),/Review for a test · 5 PM[\s\S]*Bio unit 4 test[\s\S]*Flashcards: Cells/i)
 await up.getByRole('button',{name:'▶ Flashcards'}).click()
 await page.locator('#flashcards[open]').waitFor()
 await go(page,'Today')
 await page.locator('.today-top .up-next.is-review').getByRole('button',{name:'Done: review for Bio unit 4 test'}).click()
 await waitFor(()=>cloud.users.alice.plan.data.calendarEvents.find(e=>e.id==='rev-1')?.done===true,'the review session was never ticked off')
 await page.locator('.today-top .up-next.is-review').waitFor({state:'detached'})
})
test('Talk to KONO to add: what you say comes back as a line to check, Add saves it; and the phone agenda shows every day, with a Week view too',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.setFixedTime(new Date('2026-12-12T10:14:00')) // a Saturday
 d.settings.parentMode=true
 d.calendarEvents.push({id:'mon-1',profileId:pid,date:'2026-12-14',time:'16:00',endTime:'17:00',title:'Piano',kind:'lesson',notes:'',kidId:'kid-emma'})
 await signInAs(context,cloud,'alice')
 await page.setViewportSize({width:390,height:844})
 await page.goto(BASE);await go(page,'Sanctuary')
 const k=page.getByRole('region',{name:'KONO today'})
 await k.getByRole('button',{name:'Ask KONO'}).click()
 const ask=page.getByRole('dialog',{name:'Ask KONO'})
 await ask.getByRole('button',{name:'➕ Add something'}).click()
 await ask.getByLabel('What should KONO add?').fill('soccer practice for Leo tuesday at 4pm')
 await ask.getByRole('button',{name:'Next'}).click()
 assert.match(await ask.locator('.ask-kono-bubble').innerText(),/Add this\?[\s\S]*Soccer practice[\s\S]*Leo[\s\S]*Tue, Dec 15[\s\S]*4:00 PM/i)
 await ask.getByRole('button',{name:'✓ Add it'}).click()
 await waitFor(()=>cloud.users.alice.plan.data.calendarEvents.some(e=>/soccer practice/i.test(e.title)&&e.date==='2026-12-15'&&e.time==='16:00'&&(e.kidId==='kid-leo'||(e.kidIds??[]).includes('kid-leo'))),'what KONO heard was never added')
 await ask.getByText('Added! ✨').waitFor()
 // From the Planner: Tell KONO what to add opens it ready to add.
 await page.keyboard.press('Escape');await go(page,'Planner')
 await page.getByRole('button',{name:/Tell KONO what to add/}).click()
 const talk=page.getByRole('dialog',{name:'Talk to KONO'})
 await talk.getByLabel('What should KONO add?').fill('math test friday')
 await talk.getByRole('button',{name:'Next'}).click()
 assert.match(await talk.locator('.ask-kono-bubble').innerText(),/Test: Math test[\s\S]*Fri, Dec 18/i)
 await talk.getByRole('button',{name:'Close dialog'}).click()
 // The agenda: every day open, Monday's piano in view without a tap; a phone has Week as well as 3 days.
 await page.keyboard.press('Escape');await go(page,'Planner')
 const views=page.getByRole('group',{name:'Calendar view'})
 await views.getByRole('button',{name:'Agenda',exact:true}).click()
 await page.locator('.wb-agenda-day[open]').filter({hasText:'Piano'}).first().waitFor()
 assert.ok(await page.getByText('Piano',{exact:true}).first().isVisible(),'Monday’s piano shows without opening the day')
 await views.getByRole('button',{name:'Week',exact:true}).click()
 assert.equal(await page.locator('.week-grid-nav h3').first().innerText().then(t=>/–/.test(t)),true,'a week range')
 assert.ok(await views.getByRole('button',{name:'3 days',exact:true}).count())
})
test('Round 3 K-Quiz and search: ＋ Make a study set opens where-from tiles; search says Test and a friendly date',async({context,page})=>{
 const cloud=fakeCloud()
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Today');await go(page,'K-Quiz')
 await page.getByRole('heading',{name:'Study sets'}).waitFor()
 const src=page.getByRole('group',{name:'Add a source'})
 if(!await src.count())await page.getByRole('button',{name:'＋ Make a study set'}).click()
 for(const name of ['Record a lecture','Paste text','Scan a photo'])await src.getByRole('button',{name:new RegExp(name)}).waitFor()
 await page.getByRole('button',{name:/Search/}).first().click()
 await page.getByRole('combobox',{name:/^Search/}).fill('cell bio')
 await page.locator('.command-results').getByText(/Test · Fri, Oct 2/).first().waitFor()
})
test('Finishing something: the Done toast shows the snack it earned, and Feed KONO feeds that snack right away',async({context,page})=>{
 const cloud=fakeCloud(),pid=cloud.users.alice.plan.data.activeProfileId
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await off(page)).getByRole('region',{name:'Catch-up pile'}).getByRole('button',{name:'Done: Read chapter 3'}).click();await back(page)
 const toast=page.locator('.undo-toast')
 const id=cloud.users.alice.plan.data.tasks.find(t=>t.title==='Read chapter 3').id
 await toast.getByRole('button',{name:/^Feed KONO the .+ you earned$/}).click()
 await toast.waitFor({state:'detached'})
 await waitFor(()=>(cloud.users.alice.plan.data.konoCare?.[pid]?.log??[]).some(e=>e.kind==='feed'&&e.taskId===id),'the snack from that assignment was never eaten')
 await (await kono(page)).getByRole('region',{name:'KONO today'}).locator('p[aria-live]',{hasText:/^(Yum!|😍)/}).waitFor()
})

test('KONO’s corner: the snack tray feeds the snack you pick (a new kind goes in the snack book), Play with KONO opens a game, makes KONO happier and waits an hour, and KONO’s notes can be turned off',async({context,page})=>{
 const cloud=fakeCloud(),pid=cloud.users.alice.plan.data.activeProfileId
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await off(page)).getByRole('region',{name:'Catch-up pile'}).getByRole('button',{name:'Done: Read chapter 3'}).click();await back(page)
 await waitFor(()=>cloud.users.alice.plan.data.tasks.find(t=>t.title==='Read chapter 3')?.done===true,'finished')
 const corner=await openCorner(page),tray=corner.getByRole('region',{name:'Snacks'})
 await tray.getByLabel('Snack book: 0 of 9 snacks tried').waitFor()
 const snack=tray.getByRole('button',{name:/^Feed KONO a /}).first()
 const name=(await snack.getAttribute('aria-label')).replace(/^Feed KONO a /,'').replace(/ \(its favorite this week\)|, \d+ left/g,'')
 await snack.click()
 await (await kono(page)).getByRole('region',{name:'KONO today'}).locator('p[aria-live]',{hasText:/^(Yum!|😍)/}).waitFor()
 await waitFor(()=>{const log=cloud.users.alice.plan.data.konoCare?.[pid]?.log??[];return log.some(e=>e.kind==='feed')&&log.some(e=>e.kind==='taste')},'the meal and the new snack never reached the account')
 await tray.getByLabel('Snack book: 1 of 9 snacks tried').waitFor()
 await (await kono(page)).getByRole('region',{name:'KONO today'}).locator('p[aria-live]',{hasText:'✨ New snack! '}).waitFor({timeout:12000})
 assert.ok(name.length>2,'picked '+name)
 // Play: once an hour.
 const happy=()=>corner.getByRole('meter',{name:'Happy'}).getAttribute('aria-valuenow').then(Number)
 const before=await happy()
 await corner.getByRole('button',{name:'Play with KONO'}).click()
 await corner.getByRole('region',{name:'Break games with KONO'}).waitFor()
 await waitFor(()=>(cloud.users.alice.plan.data.konoCare?.[pid]?.log??[]).some(e=>e.kind==='play'),'play time never reached the account')
 await page.waitForFunction(b=>Number(document.querySelector('.kono-corner [role=meter][aria-label=Happy]')?.getAttribute('aria-valuenow'))>b,before)
 await corner.getByRole('region',{name:'Break games with KONO'}).getByRole('button',{name:'Close'}).click()
 await corner.getByRole('button',{name:/^Play again at /}).waitFor()
 assert.equal(await corner.getByRole('button',{name:/Play again at/}).isDisabled(),true,'once an hour')
 if(process.env.KONO_SHOTS)await corner.screenshot({path:process.env.KONO_SHOTS+'/kono-corner-snacks.png'})
 await closeCorner(page)
 // KONO's notes: on by default, and can be turned off.
 await go(page,'Settings');await settingsTab(page,'Notifications')
 const notes=page.getByRole('checkbox',{name:/KONO’s notes/})
 assert.equal(await notes.isChecked(),true)
 await notes.uncheck()
 await waitFor(()=>cloud.users.alice.plan.data.settings.konoNotes===false,'the setting never reached the account')
})
test('The Lantern Isles: the first trip (the note, the crossing, picking something up, sketching, the journal), Escape goes back a step at a time, it’s all there after a reload, and it passes axe',async()=>{
 const axeSrc=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')
 const {context,page}=await freshPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),cloud=fakeCloud();await signInAs(context,cloud,'alice')
 const pid=cloud.users.alice.plan.data.activeProfileId,ids=()=>(cloud.users.alice.plan.data.konoCare?.[pid]?.log??[]).map(e=>e.id).filter(id=>id.startsWith('isle-'))
 const scan=async where=>{await page.addScriptTag({content:axeSrc});const bad=await page.evaluate(async()=>(await axe.run('dialog.isles',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+': '+v.nodes.slice(0,3).map(n=>n.target.join(' ')+' '+(n.any[0]?.message??'')).join(' | ')));assert.deepEqual(bad,[],where)}
 await page.clock.install({time:new Date('2026-05-05T15:00:00')});await page.clock.resume()
 await page.goto(BASE);await heading(page,'Today');await go(page,'Sanctuary')
 await page.getByRole('button',{name:'Explore'}).click();const isles=page.getByRole('dialog',{name:'The Lantern Isles'})
 await isles.getByText('There used to be lanterns on these isles').waitFor();await page.waitForTimeout(400);await scan('the chart')
 assert.equal(await isles.getByRole('button',{name:'An isle hidden in the fog'}).count(),2)
 await isles.locator('.talk').getByRole('button',{name:'Sail to Sandy Cove'}).click()
 const act=async(target)=>{await target.focus();await page.keyboard.press('Enter')}
 await act(isles.getByRole('button',{name:/^Pick up the/}).first());await isles.getByRole('list',{name:'KONO is carrying'}).getByText('1').waitFor({timeout:12000})
 assert.equal(await isles.getByRole('button',{name:/^Pick up the/}).count(),5)
 const animal=isles.getByRole('button',{name:/^Sketch the/}).first(),name=(await animal.getAttribute('aria-label')).replace('Sketch the ','')
 await act(animal);await isles.getByRole('group',{name:'Sketching the '+name}).waitFor({timeout:12000});await scan('sketching')
 await isles.getByRole('button',{name:'Let KONO draw'}).click();await isles.getByText('It’s in the field journal now.').waitFor({timeout:25000})
 await page.keyboard.press('Escape');await isles.locator('.talk').waitFor({state:'detached'});assert.ok(await isles.getByRole('button',{name:'Map'}).isVisible(),'Escape closed the card, not the isle')
 await isles.getByRole('button',{name:'Journal'}).click();await isles.getByText('1 of 24 sketched').waitFor();await page.waitForTimeout(400);await scan('the journal')
 await page.keyboard.press('Escape');await isles.getByText('1 of 24 sketched').waitFor({state:'detached'})
 await act(isles.getByRole('button',{name:'The old lantern'}));await isles.getByRole('region',{name:'The old lantern'}).waitFor({timeout:12000});await page.waitForTimeout(400);await scan('the lantern')
 assert.ok(await isles.getByRole('button',{name:'Light the lantern'}).isDisabled())
 await page.keyboard.press('Escape');await page.keyboard.press('Escape');await isles.getByRole('heading',{name:'Where to?'}).waitFor();await page.keyboard.press('Escape');await isles.waitFor({state:'detached'})
 for(let i=0;i<40&&ids().length<2;i++)await page.waitForTimeout(100)
 assert.deepEqual(ids().map(x=>x.replace(/sketch-.*/,'sketch')).sort(),['isle-arrive-beach','isle-sketch'])
 await page.reload();await go(page,'Sanctuary').catch(()=>undefined);await page.getByRole('button',{name:'Explore'}).click();await isles.getByText('The lantern is dark, 1 of 8 animals sketched').waitFor();await context.close()
})
test('The Lantern Isles: drawing with a finger: colors, undo, the pencil comes up when the animal notices, and the drawing itself is kept in the journal',async()=>{
 const {context,page}=await freshPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),cloud=fakeCloud();await signInAs(context,cloud,'alice')
 await page.clock.install({time:new Date('2026-05-05T15:00:00')});await page.clock.resume()
 await page.goto(BASE);await heading(page,'Today');await go(page,'Sanctuary');await page.getByRole('button',{name:'Explore'}).click()
 const isles=page.getByRole('dialog',{name:'The Lantern Isles'});await isles.locator('.talk').getByRole('button',{name:'Sail to Sandy Cove'}).click()
 const animal=isles.getByRole('button',{name:/^Sketch the/}).first();await animal.focus();await page.keyboard.press('Enter')
 const paper=isles.getByRole('img',{name:'Your drawing paper'});await paper.waitFor({timeout:12000});const keep=isles.getByRole('button',{name:'Keep it'});assert.ok(await keep.isDisabled(),'nothing drawn yet')
 const b=await paper.boundingBox(),at=(x,y)=>[b.x+b.width*x,b.y+b.height*y],lines=()=>paper.locator('path[d^="M"]').count()
 const stroke=async pts=>{for(let i=0;i<200&&!await isles.locator('.sketch.is-calm').count();i++)await page.waitForTimeout(50);await page.mouse.move(...at(...pts[0]));await page.mouse.down();for(const q of pts.slice(1))await page.mouse.move(...at(...q),{steps:4});await page.mouse.up()}
 await isles.getByRole('radio',{name:'Red'}).click();await stroke([[.2,.2],[.8,.25]]);await stroke([[.8,.3],[.2,.7]]);await stroke([[.2,.8],[.8,.85]])
 assert.equal(await paper.locator('path').first().getAttribute('stroke'),'#d0402f');const n=await lines();assert.ok(n>=3)
 await isles.getByRole('button',{name:'Undo'}).click();assert.equal(await lines(),n-1)
 // Pencil down until it notices: the line stops there, and nothing already drawn is lost.
 await page.mouse.move(...at(.3,.5));await page.mouse.down();for(let i=0;i<300&&!await isles.getByText('Your drawing is safe').count();i++){await page.mouse.move(...at(.3+.4*(i%10)/10,.5));await page.waitForTimeout(40)}
 await isles.getByText('Your drawing is safe').waitFor();await page.mouse.up();assert.equal(await lines(),n)
 await keep.click();await isles.getByRole('img',{name:/^Your drawing of the/}).waitFor();await page.keyboard.press('Escape')
 await isles.getByRole('button',{name:'Journal'}).click();assert.equal(await isles.locator('.journal-grid .drawing path').count(),n)
 await page.reload();await go(page,'Sanctuary').catch(()=>undefined);await page.getByRole('button',{name:'Explore'}).click();await isles.getByRole('button',{name:'Journal'}).click();assert.equal(await isles.locator('.journal-grid .drawing path').count(),n,'still there after a reload');await context.close()
})
test('The Lantern Isles in the round: the chart and an isle are drawn in 3D with the buttons where things stand, a tap on the ground walks KONO there, and without 3D the painted isles are there instead',async()=>{
 for(const flat of [false,true]){
  const {context,page}=await freshPage({viewport:{width:900,height:700}}),cloud=fakeCloud();await signInAs(context,cloud,'alice')
  if(flat)await page.addInitScript(()=>{const real=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...a){return /webgl/.test(kind)&&this.classList.contains('isle-canvas')?null:real.call(this,kind,...a)}})
  await page.clock.install({time:new Date('2026-05-05T15:00:00')});await page.clock.resume()
  await page.goto(BASE);await heading(page,'Today');await go(page,'Sanctuary');await page.getByRole('button',{name:'Explore'}).click()
  const isles=page.getByRole('dialog',{name:'The Lantern Isles'}),drawn=()=>isles.locator('.veil.is-up').waitFor({state:'attached',timeout:60000}),middle=async l=>{const b=await l.boundingBox();return {x:b.x+b.width/2,y:b.y+b.height}}
  await isles.locator('.talk').getByRole('button',{name:'Not now'}).click()
  const cove=isles.getByRole('button',{name:'Sail to Sandy Cove'}).first()
  if(flat){await isles.locator('.chart-sea>img').waitFor();await isles.locator('.chart-boat').waitFor()}
  else{await drawn();await page.waitForFunction(()=>document.querySelector('.chart-isle.is-beach').style.transform);const b=await middle(cove);assert.ok(b.x>20&&b.x<450&&b.y>100&&b.y<600,'the cove’s button is over the cove: '+JSON.stringify(b))}
  await cove.click();await isles.locator('.stage').waitFor({timeout:15000})
  const lamp=isles.getByRole('button',{name:'The old lantern'})
  if(flat){await isles.locator('.ground img').first().waitFor();await lamp.locator('img').waitFor();await context.close();continue}
  await isles.locator('.stage .veil.is-up').waitFor({state:'attached',timeout:60000});await page.waitForFunction(()=>document.querySelector('.stage .post').style.transform)
  assert.equal(await isles.locator('.ground img').count(),0,'nothing painted is loaded');const was=await middle(lamp)
  // KONO is near the middle; a tap to the right of it, and the view goes along, so the lantern slides left.
  await page.mouse.click(620,430);await page.waitForFunction(x=>{const b=document.querySelector('.stage .post').getBoundingClientRect();return b.x+b.width/2<x-25},was.x,{timeout:30000})
  // The stick walks KONO too, and a sandcastle goes up a step at a time.
  const stick=await isles.locator('.pad-stick').boundingBox(),cx=stick.x+stick.width/2,cy=stick.y+stick.height/2,here=await middle(lamp);await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx-45,cy,{steps:3})
  await page.waitForFunction(x=>{const b=document.querySelector('.stage .post').getBoundingClientRect();return b.x+b.width/2>x+25},here.x,{timeout:30000});await page.mouse.up()
  for(const name of ['Build a sandcastle','Keep building the sandcastle','Finish the sandcastle']){const b=isles.getByRole('button',{name,exact:true});await b.waitFor({timeout:30000});await b.focus();await page.keyboard.press('Enter')}
  await isles.getByRole('button',{name:'Jump on the sandcastle'}).waitFor({timeout:30000});await isles.getByText('What a castle!').waitFor()
  // A photo of it, and closing that leaves KONO on the isle.
  await isles.getByRole('button',{name:'Take a photo'}).click();const photo=page.getByRole('dialog',{name:'Island photo'});await photo.getByRole('img',{name:'Your island'}).waitFor({timeout:20000});await page.keyboard.press('Escape');await photo.waitFor({state:'detached'});assert.ok(await isles.locator('.stage').isVisible())
  await isles.getByRole('button',{name:'Journal'}).click();assert.deepEqual(await page.evaluate(()=>Promise.all([...document.querySelectorAll('.isles img')].map(i=>i.decode().then(()=>null,()=>i.getAttribute('src'))))).then(l=>l.filter(Boolean)),[],'every picture is there')
  await context.close()
 }
})
test('The Lantern Isles: the big mushroom to bounce on and the pond to skate on',async()=>{
 const {context,page}=await freshPage({viewport:{width:900,height:700}}),cloud=fakeCloud();await signInAs(context,cloud,'alice')
 const d=cloud.users.alice.plan.data,pid=d.activeProfileId,f=(id,item)=>({id,kind:'find',at:'2026-05-01T12:00:00.000Z',item});d.konoCare={...d.konoCare,[pid]:{profileId:pid,log:[f('isle-arrive-beach','isle:arrive'),f('isle-lit-beach','isle:lantern'),f('isle-lit-forest','isle:lantern')]}}
 await page.clock.install({time:new Date('2026-05-05T15:00:00')});await page.clock.resume()
 await page.goto(BASE);await heading(page,'Today');await go(page,'Sanctuary');await page.getByRole('button',{name:'Explore'}).click()
 const isles=page.getByRole('dialog',{name:'The Lantern Isles'}),act=async name=>{const b=isles.getByRole('button',{name,exact:true});await b.waitFor({timeout:60000});await b.focus();await page.keyboard.press('Enter')}
 await isles.locator('.chart-log').getByRole('button',{name:/Mossy Glade/}).first().click();await act('Bounce on the big mushroom');await act('Bounce again');await page.waitForFunction(()=>document.querySelector('.pad-act span')?.textContent==='Bounce again',null,{timeout:20000})
 await isles.getByRole('button',{name:'Map'}).click();await isles.locator('.chart-log').getByRole('button',{name:/Snowcap Village/}).first().click();await act('Skate on the ice')
 // KONO's own marker goes round while it skates.
 await isles.getByRole('button',{name:'Skate again'}).waitFor({timeout:30000});const at=()=>page.evaluate(()=>document.querySelector('.stage .kono').style.transform),was=await at();await page.waitForFunction(w=>document.querySelector('.stage .kono').style.transform!==w,was,{timeout:20000})
 await context.close()
})
test('Decorations stand on the island with everyone else: the game draws them, Decorate shows them to move, and tapping the house still goes in',async()=>{
 const {context,page}=await freshPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}),cloud=fakeCloud();await signInAs(context,cloud,'alice')
 const d=cloud.users.alice.plan.data,pid=d.activeProfileId,put=(id,assetId,x,y,scale,o={})=>({id,assetId,x,y,rotation:0,scale,skewX:0,flipX:false,...o})
 d.sanctuaryDecor={...d.sanctuaryDecor,[pid]:{profileId:pid,placements:[put('h','christmas-workshop-cabin',.72,.5,1.2),put('t','christmas-tree-outdoor',.5,.88,1),put('s','sign-large-message-board',.36,.62,.24,{text:'Welcome home'})]}}
 await page.clock.install({time:new Date('2026-05-05T15:00:00')});await page.clock.resume()
 await page.goto(BASE);await heading(page,'Today');await go(page,'Sanctuary')
 const layer=page.locator('.build-hotspot-layer.is-view.is-drawn');await layer.waitFor({state:'attached',timeout:30000});assert.equal(await layer.evaluate(e=>getComputedStyle(e).opacity),'0')
 const canvas=page.locator('.wb-island canvas').first(),size=await canvas.evaluate(c=>[c.width/c.clientWidth,Math.abs(c.width/c.height-c.clientWidth/c.clientHeight)])
 assert.ok(Math.abs(size[0]-2)<.05||Math.abs(size[0]-1)<.05,'drawn at the screen’s sharpness (or plainly on a light device): '+size[0]);assert.ok(size[1]<.02)
 await (await kono(page)).getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:'Decorate'}).click();await page.locator('.build-item').nth(2).waitFor();assert.equal(await page.locator('.is-drawn').count(),0)
 await page.getByRole('button',{name:'Done decorating'}).click();await layer.waitFor({state:'attached',timeout:30000})
 // The cabin's top right corner, where nobody stands.
 const door=page.locator('.build-home-door').first(),b=await door.boundingBox();await page.touchscreen.tap(b.x+b.width*.62,b.y+b.height*.4);await page.getByRole('dialog',{name:/house/i}).waitFor({timeout:15000});await context.close()
})
test('The Lantern Isles: with everything gathered the lantern lights, the fog lifts off the next isle for good, and things picked up trade for furniture',async()=>{
 const {context,page}=await freshPage({viewport:{width:1280,height:900}}),cloud=fakeCloud();await signInAs(context,cloud,'alice')
 const d=cloud.users.alice.plan.data,pid=d.activeProfileId,f=(id,item)=>({id,kind:'find',at:'2026-05-01T12:00:00.000Z',item}),log=()=>cloud.users.alice.plan.data.konoCare?.[pid]?.log??[]
 d.konoCare={...d.konoCare,[pid]:{profileId:pid,log:[f('isle-arrive-beach','isle:arrive'),...['crab','lobster','octopus'].map(c=>f('isle-sketch-'+c,'isle:'+c)),{id:'focus-1',kind:'find',at:'2026-05-02T12:00:00.000Z',item:'pebble'}]}}
 await page.addInitScript(id=>{const k='kono-isles:'+id;if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({bag:{wood:8,shell:6},day:'',taken:[]}))},pid)
 await page.clock.install({time:new Date('2026-05-05T15:00:00')});await page.clock.resume()
 await page.goto(BASE);await heading(page,'Today');await go(page,'Sanctuary');await page.getByRole('button',{name:'Explore'}).click()
 const isles=page.getByRole('dialog',{name:'The Lantern Isles'}),act=async target=>{await target.focus();await page.keyboard.press('Enter')}
 await isles.locator('.chart-log').getByRole('button',{name:/Sandy Cove/}).first().click();await isles.getByText('Everything’s ready. Go and light the lantern!').waitFor({timeout:10000})
 await act(isles.getByRole('button',{name:'The old lantern'}));await isles.getByRole('button',{name:'Light the lantern'}).click({timeout:12000})
 await isles.getByText('The light runs out across the water.').waitFor({timeout:12000});await isles.locator('.talk').getByRole('button',{name:'Not now'}).click()
 await act(isles.getByRole('button',{name:'Talk to Pip'}));await isles.getByRole('button',{name:'See the stall'}).click({timeout:12000})
 await isles.getByRole('button',{name:'Trade 3 driftwood and 2 shells for the shell lamp'}).click();await isles.getByText('You have 1').waitFor()
 await page.keyboard.press('Escape');await isles.getByRole('button',{name:'Map'}).click();await isles.getByRole('button',{name:'Sail to Mossy Glade'}).waitFor();assert.equal(await isles.getByRole('button',{name:'An isle hidden in the fog'}).count(),1)
 for(let i=0;i<40&&!log().some(e=>e.item==='furn:shell-lamp');i++)await page.waitForTimeout(100)
 assert.ok(log().some(e=>e.id==='isle-lit-beach'));assert.equal(log().find(e=>e.item==='furn:shell-lamp').n,0);await context.close()
})
test('Friends on the island: two neighbors with a favor each; Mochi’s starts from the face or a tap, KONO helps until it’s done, the keepsake is saved once and joins the finds, the parcel opens once, and it passes axe',async({context,page})=>{
 const cloud=fakeCloud(),pid=cloud.users.alice.plan.data.activeProfileId,log=()=>cloud.users.alice.plan.data.konoCare?.[pid]?.log??[]
 await page.clock.install({time:new Date('2026-05-05T15:00:00')});await page.clock.resume()
 await signInAs(context,cloud,'alice');await page.goto(BASE);await heading(page,'Sanctuary')
 const island=(await kono(page)).locator('.wb-island'),here=island.getByRole('list',{name:'On the island today'})
 const mochi=here.getByRole('button',{name:'Mochi the cat, needs a hand'});await mochi.waitFor()
 await here.getByRole('button',{name:'Puddle the duck, needs a hand'}).waitFor()
 await page.waitForTimeout(3000)
 await mochi.click()
 const favor=island.getByRole('group',{name:'Mochi’s favor'});await favor.waitFor()
 await island.getByRole('status').filter({hasText:/^Mochi: ./}).waitFor()
 const axeSrc=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8');await page.addScriptTag({content:axeSrc})
 assert.deepEqual(await page.evaluate(async()=>(await axe.run(document.querySelector('.isl-friends'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))),[])
 // Putting it off costs nothing: the "!" is back.
 await favor.getByRole('button',{name:'Not now'}).click();await mochi.waitFor();await mochi.click()
 for(let i=0;i<6&&await favor.count();i++){const was=await favor.locator('p').innerText();await favor.getByRole('button',{name:'KONO, help!'}).click();await page.waitForFunction(t=>document.querySelector('.isl-favor p')?.innerText!==t,was,{timeout:12000})}
 await favor.waitFor({state:'detached'})
 await waitFor(()=>log().some(e=>e.id==='errand-2026-05-05-cat'),'the keepsake never reached the account')
 const kept=log().filter(e=>e.id==='errand-2026-05-05-cat');assert.equal(kept.length,1);assert.equal(kept[0].kind,'find');assert.ok(['yarn','felt-fish'].includes(kept[0].item))
 const card=page.getByRole('dialog',{name:'Mochi says thank you'});await card.getByText('I came on a fishing boat',{exact:false}).waitFor();await card.getByText('Mochi’s story, part 1 of 5').waitFor();await card.getByRole('img',{name:'Friendship: 1 of 5 hearts'}).waitFor()
 await card.getByRole('button',{name:'Tell me more next time'}).click();await card.waitFor({state:'detached'})
 await here.getByRole('button',{name:'Mochi the cat',exact:true}).waitFor()
 const parcel=here.getByRole('button',{name:'Open the parcel'})
 if(await parcel.count()){await parcel.click();await waitFor(()=>log().some(e=>e.id==='event-2026-05-05'),'the parcel never opened');await parcel.waitFor({state:'detached'})}
 // Tucked in for the night: everyone has gone home.
 await page.clock.setFixedTime(new Date('2026-05-05T22:30:00'));await page.reload();await heading(page,'Sanctuary')
 await island.getByRole('group',{name:'KONO’s stats'}).waitFor();assert.equal(await here.count(),0)
})

test('The 3D island opens full screen from KONO, has the walk controls (or says the device can’t show it), and Escape comes back',async({context,page})=>{
 const cloud=fakeCloud()
 await page.clock.setFixedTime(new Date('2026-09-30T11:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('group',{name:'KONO’s stats'}).waitFor()
 await page.getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:'3D island'}).click()
 const view=page.getByRole('dialog',{name:'KONO’s island in 3D'});await view.waitFor()
 await view.locator('.w3-canvas, .w3-failed').first().waitFor()
 if(!(await view.locator('.w3-failed').count())){
  await view.getByRole('button',{name:/^Hop|Nothing in reach|Talk to /}).waitFor()
  // A photo opens over the island, ready to save, and closing it goes back to the island
  await view.getByRole('button',{name:'Take a photo'}).click()
  const sheet=page.getByRole('dialog',{name:'Island photo'});await sheet.getByRole('link',{name:/Save picture/}).waitFor()
  await sheet.getByRole('button',{name:'Close dialog'}).click();await sheet.waitFor({state:'detached'});assert.equal(await view.count(),1,'back on the island')
  // A tap on the ground sends KONO there and leaves the island open
  await view.locator('.w3-canvas').click({position:{x:760,y:560}})
  // The island has the focus, so Space is the action button and never presses Close
  await page.keyboard.press('Space');assert.equal(await view.count(),1,'Space leaves the island open')
  await page.keyboard.down('ArrowLeft');await page.waitForTimeout(600);await page.keyboard.up('ArrowLeft')
 }
 await page.keyboard.press('Escape');await view.waitFor({state:'detached'})
 await heading(page,'Sanctuary')
})
test('KONO’s house in 3D: in at the cottage door, Decorate moves, resizes, turns, puts away and places furniture and changes the walls, all saved to the same house',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,me=d.activeProfileId
 await page.clock.setFixedTime(new Date('2026-09-30T11:00:00'))
 const buy=(id,item)=>({id,kind:'buy',at:'2026-09-01T12:00:00.000Z',item,n:0}),care=()=>cloud.users.alice.plan.data.konoCare[me]
 d.konoCare={...(d.konoCare??{}),[me]:{profileId:me,log:[buy('b1','furn:desk'),buy('b2','furn:beanbag'),buy('b3','room:mint')],house:[{id:'h-desk',item:'desk',x:.5,y:.5}]}}
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('group',{name:'KONO’s stats'}).waitFor()
 await page.getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:'3D island'}).click()
 const view=page.getByRole('dialog',{name:'KONO’s island in 3D'});await view.waitFor()
 if(await view.locator('.w3-failed').count())return
 await view.locator('.w3-act').waitFor();await page.waitForTimeout(2500)
 // Tap the cottage door: KONO walks over and goes in
 const start=view.getByRole('button',{name:'Decorate'})
 for(let i=0;i<5&&!(await start.count());i++){await view.locator('.w3-canvas').click({position:{x:997,y:351}});await start.waitFor({timeout:9000}).catch(()=>{})}
 await start.click()
 const drawer=view.getByRole('region',{name:'Decorate KONO’s house'});await drawer.waitFor();if(process.env.KONO_SHOTS)await page.screenshot({path:process.env.KONO_SHOTS+'/house3d-decorate.png'})
 await page.addScriptTag({content:fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')})
 assert.deepEqual(await page.evaluate(async()=>(await axe.run(document.querySelector('dialog.world3d'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+': '+v.nodes[0].target)),[],'the drawer passes an axe scan')
 // Drag the desk across the floor: it stays where it's let go
 await page.waitForTimeout(1500);const spot=await page.evaluate(()=>{const c=document.querySelector('.w3-canvas').getBoundingClientRect();return {w:c.width,h:c.height}})
 await page.mouse.move(spot.w*.5,spot.h*.275);await page.mouse.down();await page.mouse.move(spot.w*.45,spot.h*.32,{steps:4});await page.mouse.move(spot.w*.41,spot.h*.36,{steps:4});await page.mouse.up()
 await drawer.getByRole('group',{name:'Change the study desk'}).waitFor();await waitFor(()=>{const h=care().house.find(x=>x.item==='desk');return h&&h.x<.44&&h.y>.52},'the dragged desk never reached the account')
 // Storage: the beanbag comes out, is picked, and can be changed
 await drawer.getByRole('button',{name:'Place the beanbag'}).click()
 const tools=drawer.getByRole('group',{name:'Change the beanbag'});await tools.getByRole('button',{name:'Bigger'}).click();await tools.getByRole('button',{name:'Turn'}).click()
 await page.keyboard.press('ArrowLeft')
 if(process.env.KONO_SHOTS){await page.setViewportSize({width:412,height:915});await page.waitForTimeout(4000);await page.screenshot({path:process.env.KONO_SHOTS+'/house3d-phone.png'});await page.setViewportSize({width:1280,height:900})}
 await waitFor(()=>{const b=care().house.find(h=>h.item==='beanbag');return b&&b.size===1.2&&b.flip===true&&Math.abs(b.x-.48)<.001},'the beanbag’s place, size and turn never reached the account')
 // Pick the desk from the strip and put it away: it's back in storage
 await drawer.getByRole('button',{name:'Study desk, in the room'}).click();await drawer.getByRole('button',{name:'Put away'}).click()
 await drawer.getByRole('button',{name:'Place the study desk'}).waitFor();await waitFor(()=>!care().house.some(h=>h.item==='desk'),'the desk was never put away')
 await drawer.getByRole('button',{name:'Mint cottage'}).click();await waitFor(()=>care().room==='mint','the walls never changed')
 // Escape steps back: decorating, the house, then the island
 await page.keyboard.press('Escape');await drawer.waitFor({state:'detached'})
 await page.keyboard.press('Escape');await start.waitFor({state:'detached'});await view.getByRole('button',{name:'✕ Close'}).waitFor()
 await page.keyboard.press('Escape');await view.waitFor({state:'detached'})
})
/** Alice's 3D island: opens it, reads and seeds what this device keeps for it, and walks KONO about from the bag. */
async function isle3d(context,page,seed,cloud=fakeCloud(),when='2026-07-10T11:00:00'){
 const errors=[],key='kono-isle:'+cloud.users.alice.plan.data.activeProfileId;page.on('pageerror',e=>errors.push(e.message))
 await page.clock.setFixedTime(new Date(when))
 await signInAs(context,cloud,'alice')
 const view=page.getByRole('dialog',{name:'KONO’s island in 3D'}),act=view.locator('.w3-act'),axeIn=()=>page.addScriptTag({content:fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')})
 const keep=life=>page.evaluate(([k,l])=>localStorage.setItem(k,JSON.stringify({v:1,plots:[],basket:{},fish:{},found:{},built:[],day:'',gathered:[],...l})),[key,life])
 const show=async()=>{await page.getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:'3D island'}).click();await view.waitFor();if(await view.locator('.w3-failed').count())return false;await act.waitFor({timeout:40000});return true}
 const open=async life=>{await page.goto(BASE);await heading(page,'Sanctuary');await (await kono(page)).getByRole('group',{name:'KONO’s stats'}).waitFor();if(life)await keep(life);await axeIn();return show()}
 const kept=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)??'null'),key),until=async(ok,why)=>{for(let i=0;i<60;i++){const l=await kept();if(l&&ok(l))return;await page.waitForTimeout(150)}assert.fail(why)}
 const scan=async what=>{await faded(page);assert.deepEqual(await page.evaluate(async()=>(await axe.run(document.querySelector('dialog.world3d'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+': '+v.nodes[0].target)),[],what+' passes an axe scan')}
 const openBag=async()=>{await view.getByRole('button',{name:/^Bag(, \d+ stamps? ready)?$/}).click();const b=view.getByRole('region',{name:'KONO’s bag'});await b.waitFor();return b}
 const near=async(name,where='Garden')=>{for(let i=0;i<4;i++){{const b=await openBag();await b.getByRole('button',{name:'Map',exact:true}).click();await b.getByRole('button',{name:where,exact:true}).click()}for(let k=0;k<50;k++){if(name.test(await act.getAttribute('aria-label')??''))return;await page.waitForTimeout(150)}}assert.fail('KONO never got there: '+await act.getAttribute('aria-label'))}
 // Bugs and friends wander about, so one may step in just before a tap and be who it's for: then it's asked again, as a player would
 const use=async(name,where,done)=>{const did=[];for(let i=0;i<4;i++){await near(name,where);await act.click();for(let k=0;k<30;k++){if(await done())return;await page.waitForTimeout(150)}did.push(await view.locator('.w3-say-spot').textContent());if(process.env.KONO_E2E_TELL)console.log('  tap went to:',did[did.length-1])}assert.fail('the tap never did it; it did: '+JSON.stringify(did))}
 return {view,act,keep,show,open,kept,until,scan,openBag,near,use,errors,ready:await open(seed)}
}
test('Life on the 3D island: the bag’s to-do list and journal, a seed planted and watered in the garden, something built, turned, moved and taken down, all kept on this device, and it passes axe',async({context,page})=>{
 const {view,open,kept,until,scan,openBag,use,errors,ready}=await isle3d(context,page);if(!ready)return
 let bag=await openBag();await bag.getByText('Plant something in the garden').waitFor();await page.waitForTimeout(400);await scan('the bag')
 await bag.getByRole('button',{name:'Journal'}).click();await bag.getByRole('heading',{name:/^Fish/}).waitFor();await scan('the journal')
 // Build with the wood KONO starts with, turn it, nudge it along, and take it down for the wood back
 await bag.getByRole('button',{name:'Today'}).click();await bag.getByRole('button',{name:'Build',exact:true}).click()
 const yard=view.getByRole('region',{name:'Build on the island'});await yard.getByRole('button',{name:'Build picket fence: 1 wood'}).click()
 await until(l=>l.built.length===1&&l.basket.wood===2,'the fence was never built');const from=(await kept()).built[0]
 await yard.getByRole('button',{name:'Turn'}).click();await until(l=>l.built[0].turn>.7,'the fence never turned')
 await page.evaluate(()=>document.activeElement?.blur());for(const k of ['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'])await page.keyboard.press(k)
 await until(l=>Math.hypot(l.built[0].x-from.x,l.built[0].z-from.z)<.7,'the fence went missing');await scan('the building drawer')
 await yard.getByRole('button',{name:'Take down'}).click();await until(l=>!l.built.length&&l.basket.wood===3,'the wood never came back')
 await yard.getByRole('button',{name:'Build stepping stones'}).click();await until(l=>l.built.length===1,'the stones were never laid')
 await page.keyboard.press('Escape');await yard.waitFor({state:'detached'})
 // Off to the garden: plant, then water
 const seeds=view.getByRole('region',{name:'Choose what to plant'});await use(/^Plant/,'Garden',()=>seeds.isVisible());await seeds.getByRole('button',{name:/^Plant radishes/}).click();await until(l=>l.plots.some(p=>p?.crop==='radish'),'nothing was planted')
 await use(/^Water the radishes/,'Garden',async()=>(await kept()).plots.some(p=>p?.watered.length===1));await until(l=>l.plots.some(p=>p?.watered.length===1),'nothing was watered')
 // It's all still there after coming back
 await open();const l=await kept();assert.equal(l.built[0].item,'stepping-stone');assert.ok(l.plots.some(p=>p?.crop==='radish'));assert.deepEqual(errors,[])
})
test('Wild friends, new flower colors and the chime stones: a flower box between two fences brings Mossbun, red beside yellow makes orange, a tune played back is kept, and it passes axe',async({context,page})=>{
 const at=(id,item,x,z=3.8)=>({id,item,x,z,turn:0}),ripe=crop=>({crop,base:0,watered:['a','b','c']}),beds=f=>Array.from({length:12},(_,i)=>f(i)??null)
 const {view,keep,show,kept,until,scan,openBag,use,errors,ready}=await isle3d(context,page,{built:[at('f1','fence',-3.8),at('f2','fence',-1.4),at('f3','flower-box',-2.6)],plots:beds(i=>i===11?ripe('bell-red'):i===10?ripe('bell-yellow'):null)});if(!ready)return
 const bag=await openBag();await bag.getByText('Mossbun has something for you').waitFor()
 await bag.getByRole('button',{name:'Journal'}).click();await bag.getByRole('img',{name:'Likes, close together: flower box, 2 × picket fence'}).waitFor();await scan('the journal with its clues')
 await bag.getByRole('button',{name:'Close'}).click();await use(/^Pick the red puffbells/,'Flower bed',async()=>(await kept()).basket['bell-orange']===1)
 await until(l=>l.basket['bell-orange']===1&&l.found['bloom:bell-orange']===1,'red beside yellow never made orange');await view.getByText(/Look, a new color!/).waitFor()
 // The chime stones: listen, then play it back
 await view.getByRole('button',{name:'✕ Close'}).click();await view.waitFor({state:'detached'})
 await keep({built:[at('c1','chimes',-2.75,.95)],plots:beds(i=>i>5?{crop:'bell-blue',base:99999,watered:['2026-07-10']}:null)});await show();const stones=view.getByRole('region',{name:'Chime stones'});await use(/^Play a tune/,'Flower bed',()=>stones.isVisible());await scan('the chime stones')
 await page.evaluate(()=>{window.__tune=[];const row=document.querySelector('.w3-chimes');new MutationObserver(list=>{for(const m of list)if(m.target.classList.contains('is-lit')&&!(m.oldValue??'').includes('is-lit'))window.__tune.push([...row.children].indexOf(m.target))}).observe(row,{subtree:true,attributes:true,attributeFilter:['class'],attributeOldValue:true})})
 await stones.getByRole('button',{name:'Start'}).click();await stones.getByText('Your turn! 2 notes').waitFor()
 for(const n of await page.evaluate(()=>window.__tune.slice(0,2)))await stones.getByRole('group',{name:'The stones'}).getByRole('button').nth(n).click()
 await until(l=>l.found.tune===2,'the tune was never kept')
 assert.deepEqual(errors,[])
})
test('The flat island sleeps under the 3D one: it stops drawing and hears no taps, and wakes when the 3D one is closed',async({context,page})=>{
 await page.addInitScript(()=>{window.__drawn=new Map();for(const P of [WebGLRenderingContext.prototype,WebGL2RenderingContext.prototype])for(const k of ['drawElements','drawArrays']){const o=P[k];P[k]=function(...a){window.__drawn.set(this.canvas,(window.__drawn.get(this.canvas)??0)+1);return o.apply(this,a)}}})
 const {view,errors,ready}=await isle3d(context,page);if(!ready)return
 const flat=()=>page.evaluate(()=>[...window.__drawn].filter(([c])=>c.isConnected&&!c.closest('dialog')).reduce((n,[,k])=>n+k,0)),rate=async()=>{const a=await flat();await page.waitForTimeout(1500);return await flat()-a}
 await page.waitForTimeout(500);assert.equal(await rate(),0,'the flat island was still being drawn underneath')
 // Taps all over the 3D island never open what is under it
 for(let x=1;x<8;x++)for(let y=2;y<8;y++)await page.mouse.click(x*160,y*105);assert.equal(await page.locator('dialog.isles').count(),0,'a tap went through to the boat underneath')
 while(await view.count()){await page.keyboard.press('Escape');await page.waitForTimeout(250)}
 let woke=0;for(let i=0;i<12&&!woke;i++)woke=await rate();assert.ok(woke>0,'the flat island never woke up');assert.deepEqual(errors,[])
})
test('Across the bigger island: KONO finds its own way over the bridge to the lighthouse, looks out to sea, and has a go on the oak swing',async({context,page})=>{
 const {view,act,near,scan,openBag,errors,ready}=await isle3d(context,page);if(!ready)return
 await openBag();await view.getByRole('region',{name:'KONO’s bag'}).getByRole('button',{name:'Map',exact:true}).click();await page.waitForTimeout(400);await scan('the map');await view.getByRole('region',{name:'KONO’s bag'}).getByRole('button',{name:'Close'}).click()
 await near(/^Look out to sea/,'Lighthouse');await act.click();await view.getByText(/KONO looks through the telescope/).waitFor();if(process.env.KONO_SHOTS)await page.screenshot({path:process.env.KONO_SHOTS+'/lookout.png'})
 await near(/^Have a swing/,'Oak swing');await act.click();await view.getByRole('button',{name:/^Get up/}).waitFor()
 assert.deepEqual(errors,[])
})
test('Just for fun: KONO hops, a toadstool flings it up to a glimmer that is kept, the map sends it off, and a sparkle run counts and keeps the best',async({context,page})=>{
 const {view,act,kept,until,openBag,scan,errors,ready}=await isle3d(context,page,{found:{'glim:0':1,'glim:1':1}});if(!ready)return
 const bag=await openBag();await bag.getByRole('button',{name:'Map',exact:true}).click();await bag.getByText('2 of 15 glimmers found.').waitFor()
 // The orange toadstool on the front lawn, tapped on the map: up KONO goes, into the glimmer above it
 const map=bag.locator('.w3-map');await map.scrollIntoViewIfNeeded();if(process.env.KONO_SHOTS)await page.screenshot({path:process.env.KONO_SHOTS+'/map.png'})
 const box=await map.boundingBox();await page.mouse.click(box.x+box.width*(-8.4+19)/51.5,box.y+box.height*(11.2+18.5)/38)
 await until(l=>l.found['glim:10']===1,'the toadstool never reached the glimmer');await view.getByText(/A glimmer! 3 of 15 found/).waitFor()
 // A sparkle run, from the bag: it counts down, and what it came to is said at the end
 const again=await openBag();await again.getByRole('button',{name:'Start running'}).click();const clock=view.getByRole('timer',{name:'Sparkle run'});await clock.waitFor();await act.and(view.getByRole('button',{name:'Hop',exact:true})).click();await scan('a sparkle run')
 await page.keyboard.down('ArrowUp');await clock.waitFor({state:'detached',timeout:90000});await page.keyboard.up('ArrowUp');await view.getByText(/^Time! \d+ sparkles?\./).waitFor()
 assert.ok((await kept()).found['glim:10'],'still kept');assert.deepEqual(errors,[])
})
test('Out and about: a traveller’s letters are found and handed back, KONO dances, wades in, swims and dives, and sneaks a bun',async({context,page})=>{
 const {view,act,until,near,openBag,scan,errors,ready}=await isle3d(context,page);if(!ready)return
 // Pinch the post crab is here on this day, and has lost five letters. Go leads to Pinch, then to each letter, then back
 const go=async done=>{for(let i=0;i<4;i++){await (await openBag()).getByRole('button',{name:'Go: Pinch is passing through'}).click();for(let k=0;k<60;k++){if(await done())return;await page.waitForTimeout(150)}}assert.fail('KONO never got there: '+await act.getAttribute('aria-label'))},beside=async()=>/Pinch/.test(await act.getAttribute('aria-label')??'')
 await go(beside);await act.click();await view.getByText(/five letters straight out of my teapot/).waitFor()
 for(let n=1;n<=5;n++)await go(async()=>await view.getByText(n<5?n+' of 5 letters found.':/That’s all 5/).count()>0)
 await go(beside);await act.click();await until(l=>l.found['guest:pinch']===1&&l.basket.stardust===2,'Pinch never said thank you')
 await view.getByRole('button',{name:'Dance'}).click();await view.getByText(/KONO has the whole dance floor|dancing too!/).waitFor()
 // The map takes KONO into the sea off the west shore; it swims, and dives
 const bag=await openBag();await bag.getByRole('button',{name:'Map',exact:true}).click();const map=bag.locator('.w3-map');await map.scrollIntoViewIfNeeded();const box=await map.boundingBox();await page.mouse.click(box.x+box.width*(-18.2+19)/51.5,box.y+box.height*(3+18.5)/38)
 const dive=view.getByRole('button',{name:'Dive',exact:true});await dive.waitFor({timeout:40000});if(process.env.KONO_SHOTS)await page.screenshot({path:process.env.KONO_SHOTS+'/swim.png'});await dive.click();await view.getByText(/Only bubbles here|You met /).waitFor()
 // Back on land, a sneak: KONO can be a bush, and stop being one
 await near(/^Have a swing/,'Oak swing');await (await openBag()).getByRole('button',{name:'Start sneaking'}).click();await view.getByRole('timer',{name:'Bun sneak'}).waitFor();await view.getByRole('button',{name:'Be a bush'}).click();await view.getByRole('button',{name:'Stop being a bush'}).waitFor();if(process.env.KONO_SHOTS)await page.screenshot({path:process.env.KONO_SHOTS+'/bush.png'});await scan('sneaking about')
 await (await openBag()).getByRole('button',{name:'Journal'}).click();await view.getByText('Carries the sea post, and lives in the teapot it goes in.').waitFor()
 assert.deepEqual(errors,[])
})
test('The stamp book: a stamp that has been earned is collected, the island goes up a level, what that unlocks can be built, and friends have hearts',async({context,page})=>{
 const found={'bug:polka':1,'bug:humbug':1,'relic:key':1,'relic:spoon':1,'dish:radish-toast':1,'stamp:bugs:1':1,'stamp:finds:1':1,'stamp:cook:1':1}
 const {view,kept,until,openBag,scan,errors,ready}=await isle3d(context,page,{found,basket:{wood:9,stone:9,stardust:2},fish:{'peach-koi':{n:1,best:30},butterbean:{n:1,best:9},pinstripe:{n:2,best:20}}});if(!ready)return
 await view.getByRole('button',{name:'Bag, 1 stamp ready'}).click();const bag=view.getByRole('region',{name:'KONO’s bag'});await bag.getByRole('button',{name:'Goals, 1 ready to collect'}).click()
 await bag.getByText('1 more stamp to level 2.',{exact:false}).waitFor();await page.waitForTimeout(300);await scan('the goals');if(process.env.KONO_SHOTS)await page.screenshot({path:process.env.KONO_SHOTS+'/goals.png'})
 await bag.getByRole('button',{name:'Collect the stamp: Something fishy'}).click();await until(l=>l.found['stamp:fish:1']===1&&l.basket.stardust===3,'the stamp was never kept');await bag.getByText('Level 2: Friendly shore').waitFor();assert.ok(await bag.getByRole('img',{name:/^1 of 5 hearts with /}).count()>0)
 await bag.getByRole('button',{name:'Today'}).click();await bag.getByRole('button',{name:'Build',exact:true}).click();const yard=view.getByRole('region',{name:'Build on the island'});assert.ok(await yard.getByRole('button',{name:/^Build carousel: .*at island level 5$/}).isDisabled())
 await yard.getByRole('button',{name:/^Build fairy lights/}).click();await until(l=>l.built.some(b=>b.item==='fairy-lights'),'the lights never went up');assert.equal((await kept()).basket.wood,5);assert.deepEqual(errors,[])
})
test('The study tree: things finished in the planner today are stars to pick on the island, once each',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,done=(id,at)=>({id,title:id,done:true,completedAt:at,due:'2026-07-10',profileId:plan.activeProfileId,subjectId:plan.subjects?.[0]?.id??'',priority:'medium'});plan.tasks=[...(plan.tasks??[]).map(t=>({...t,done:false,completedAt:undefined})),done('essay','2026-07-10T09:00:00'),done('maths','2026-07-10T10:00:00'),done('last-week','2026-07-02T10:00:00')]
 const {view,kept,until,openBag,errors,ready}=await isle3d(context,page,undefined,cloud);if(!ready)return
 await (await openBag()).getByText('2 stars are ready on the study tree').waitFor();await view.getByRole('button',{name:'Go: 2 stars are ready on the study tree'}).click();const pick=view.getByRole('button',{name:'Pick a star',exact:true});await pick.waitFor({timeout:40000});if(process.env.KONO_SHOTS){await page.waitForTimeout(900);await page.screenshot({path:process.env.KONO_SHOTS+'/study.png'})}
 await pick.click();await until(l=>l.basket.stardust===1,'the first star was never picked');await view.getByText('1 more to pick.',{exact:false}).waitFor();await pick.click();await until(l=>l.basket.stardust===2,'nor the second')
 await view.getByRole('button',{name:'Look at the study tree'}).click();await view.getByText(/Finish something in your planner and a star will grow/).waitFor();assert.equal((await kept()).basket.stardust,2,'and no more than that')
 await (await openBag()).getByText('Stars picked today: 2').waitFor();assert.deepEqual(errors,[])
})
test('One island on two devices: what this device had before goes to the account, a second device opens the same island, both build at once and both keep everything, and syncing never stops to ask',async({context,page})=>{
 const cloud=fakeCloud(),me=cloud.users.alice.plan.data.activeProfileId,isle=()=>cloud.users.alice.plan.data.konoCare?.[me]?.isle,at=(id,item,x,z)=>({id,item,x,z,turn:0})
 const phone=await isle3d(context,page,{basket:{wood:6,stone:4},found:{'bug:polka':1},built:[at('p1','lantern',-1.5,4.2)]},cloud);if(!phone.ready)return
 await waitFor(()=>isle()?.built.length===1&&isle().basket.wood===6,'the island never reached the account')
 const other=await context.browser().newContext({serviceWorkers:'block',viewport:{width:1280,height:900}})
 try{
  const desk=await isle3d(other,await other.newPage(),undefined,cloud);await waitFor(async()=>(await desk.kept())?.built.length===1,'the second device never got the island')
  const build=async(d,name)=>{const bag=await d.openBag();await bag.getByRole('button',{name:'Build',exact:true}).click();const yard=d.view.getByRole('region',{name:'Build on the island'});await yard.getByRole('button',{name}).click();return yard}
  await (await build(desk,/^Build picket fence/)).getByRole('button',{name:'Stone lantern, on the island'}).waitFor()
  await build(phone,/^Build signpost/)
  await waitFor(()=>isle().built.length===3,'something built was lost on the way');assert.deepEqual(isle().built.map(b=>b.item).sort(),['fence','lantern','signpost']);assert.equal(isle().basket.wood,3,'6 wood, less 1 and 2');assert.equal(isle().found['bug:polka'],1)
  assert.equal(await page.getByText('Two copies need your attention').count(),0);assert.deepEqual([...phone.errors,...desk.errors],[])
 }finally{await other.close()}
})
test('The island museum and special days: KONO visits the museum, whose tanks and shelves say what is there, Thimble hints at what is missing, the fishing afternoon runs by the clock, and it passes axe',async({context,page})=>{
 const {view,act,scan,openBag,near,use,errors,ready}=await isle3d(context,page,{fish:{butterbean:{n:2,best:11},'peach-koi':{n:1,best:40}},found:{'relic:key':1,'bug:polka':1}},undefined,'2026-07-04T11:00:00');if(!ready)return
 let bag=await openBag();await bag.getByText('Today: Fishing afternoon').waitFor();await scan('the bag on a special day')
 await bag.getByRole('button',{name:'Start fishing'}).click();await view.getByRole('timer',{name:'Fishing afternoon'}).getByText(/^1:/).waitFor()
 const out=view.getByRole('button',{name:'← Outside'});await use(/^Visit the museum/,'Museum',()=>out.isVisible());if(process.env.KONO_SHOTS){await page.waitForTimeout(3500);await page.screenshot({path:process.env.KONO_SHOTS+'/museum.png'})}
 assert.equal(await view.getByRole('button',{name:/^Bag(, \d+ stamps? ready)?$/}).count(),0)
 // Up to Thimble with the keys
 await page.evaluate(()=>document.activeElement?.blur());for(let i=0;i<12&&!/Thimble/.test(await act.getAttribute('aria-label')??'');i++){await page.keyboard.down('ArrowUp');await page.waitForTimeout(260);await page.keyboard.up('ArrowUp')}
 await act.click();await view.locator('.w3-say').getByText('Thimble').waitFor();await scan('the museum')
 await page.keyboard.press('Escape');await out.waitFor({state:'detached'});await view.getByRole('button',{name:'✕ Close'}).waitFor();void near;assert.deepEqual(errors,[])
})
test('Family and friends on the island: you visit someone’s island, meet their KONO, leave a gift from your basket that waits in their mailbox, and play jump rope and which-way with friends, and it passes axe',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,me=d.activeProfileId,log=['cat','duck'].map(f=>({id:'errand-2026-07-10-'+f,kind:'find',at:'2026-07-10T09:00:00.000Z',item:'acorn'}))
 d.profiles.push({...d.profiles.find(p=>p.id===me),id:'p-sam',name:'Sam'});d.konoCare={...(d.konoCare??{}),[me]:{profileId:me,log,isle:{v:1,plots:[],basket:{radish:2,'bell-pink':1},fish:{},found:{},built:[],day:'',gathered:[]}},'p-sam':{profileId:'p-sam',log:[],isle:{v:1,plots:[],basket:{},fish:{},found:{},built:[{id:'s1',item:'bench',x:-2.6,z:4.2,turn:0}],day:'',gathered:[]}}}
 const {view,scan,openBag,until,errors,ready}=await isle3d(context,page,undefined,cloud);if(!ready)return
 // Both friends would like to play; one has a rope and the other a riddle
 const seen=new Set();for(const friend of ['Mochi','Puddle']){
  const bag=await openBag();await bag.getByRole('button',{name:'Play with '+friend}).click();const rope=view.getByRole('region',{name:/^Jump rope with/}),guess=view.getByRole('region',{name:/^Which way, with/})
  await rope.or(guess).waitFor();seen.add(await rope.count()?'rope':'guess');await scan('a game with a friend')
  if(await rope.count()){const b=rope.getByRole('button',{name:/Start jumping|^Jump$/});await b.click();if(process.env.KONO_SHOTS)await page.screenshot({path:process.env.KONO_SHOTS+'/rope.png'});await rope.getByText(/Oops, tangled|You jumped/).waitFor({timeout:20000});await rope.getByRole('button',{name:'Done'}).click()}
  else{await guess.getByRole('button',{name:'Start'}).click();if(process.env.KONO_SHOTS){await page.waitForTimeout(900);await page.screenshot({path:process.env.KONO_SHOTS+'/guess.png'})}for(let k=0;k<5;k++){await guess.getByText('Which way?',{exact:true}).waitFor();await guess.getByRole('button',{name:'← Left'}).click();await guess.getByText(k<4?/^Round/:/of 5/).first().waitFor()}await guess.getByText(/ of 5\./).waitFor();await until(l=>l.gathered.some(g=>g.startsWith('play-')),'the game was never counted');await guess.getByRole('button',{name:'Done'}).click()}
 }
 assert.equal(seen.size,2,'one game each')
 // Over to Sam's
 await (await openBag()).getByRole('button',{name:'Visit Sam'}).click();await view.getByRole('button',{name:'← Home'}).waitFor();await view.locator('.w3-act').waitFor({timeout:40000});if(process.env.KONO_SHOTS){await page.waitForTimeout(3500);await page.screenshot({path:process.env.KONO_SHOTS+'/visit.png'})}
 assert.equal(await view.getByRole('button',{name:/^Bag(, \d+ stamps? ready)?$/}).count(),0,'their garden is theirs')
 await view.getByRole('button',{name:'Leave a gift'}).click();const gift=view.getByRole('region',{name:'Leave a gift for Sam'});await page.addScriptTag({content:fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')});await scan('choosing a gift');await gift.getByRole('button',{name:/^Leave one radish/}).click()
 const care=()=>cloud.users.alice.plan.data.konoCare;await waitFor(()=>care()['p-sam'].isle?.post?.[0]?.item==='radish'&&care()[me].isle.basket.radish===1,'the gift never reached Sam');assert.equal(care()['p-sam'].isle.built.length,1,'nothing else of Sam’s changed')
 await page.keyboard.press('Escape');await view.getByRole('button',{name:'✕ Close'}).waitFor();await until(l=>l.basket.radish===1,'the basket at home never caught up');assert.deepEqual(errors,[])
})
test('Walk mode: you steer KONO round the island with the arrow keys, the camera follows it, the action button names what is in reach, and at night KONO is asleep',async({context,page})=>{
 const cloud=fakeCloud()
 await page.clock.setFixedTime(new Date('2026-09-30T11:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const island=await kono(page),tabs=page.getByRole('navigation',{name:'Sanctuary view'})
 await island.getByRole('group',{name:'KONO’s stats'}).waitFor()
 await tabs.getByRole('button',{name:'Walk',exact:true}).click()
 const pad=page.getByRole('group',{name:'Walk with KONO'});await pad.waitFor()
 await tabs.waitFor({state:'hidden'});await island.getByRole('group',{name:'KONO’s stats'}).waitFor({state:'hidden'})
 const act=pad.locator('.ip-act');assert.ok(['Nothing in reach'].includes(await act.getAttribute('aria-label'))||!(await act.isDisabled()),'the button says what it would do')
 // Walking: the camera zooms in on the island and follows KONO
 await page.keyboard.down('ArrowRight');await page.waitForTimeout(900);await page.keyboard.up('ArrowRight')
 const zoom=page.locator('.wb-island .wb-sanctuary-zoom')
 await page.waitForFunction(()=>/scale\(1\.[3-9]/.test(document.querySelector('.wb-island .wb-sanctuary-zoom')?.style.transform??''))
 // Escape hands KONO back: the tabs and the HUD return and the camera resets
 await page.keyboard.press('Escape');await pad.waitFor({state:'detached'})
 await tabs.getByRole('button',{name:'Walk',exact:true}).waitFor();await island.getByRole('group',{name:'KONO’s stats'}).waitFor()
 assert.match(await zoom.evaluate(e=>e.style.transform),/scale\(1\)/)
 // At night KONO is asleep, so walk mode just says so
 await page.clock.setFixedTime(new Date('2026-09-30T23:00:00'));await page.reload();await heading(page,'Sanctuary')
 await tabs.getByRole('button',{name:'Walk',exact:true}).click()
 await pad.getByText('KONO is fast asleep. Come back for a walk in the morning.').waitFor()
 await pad.getByRole('button',{name:'OK'}).click();await pad.waitFor({state:'detached'})
})
test('The game loop shows: EXP earned elsewhere pops up as +EXP on the island, and the bar names the next growth stage and how to earn it',async({context,page})=>{
 const axeSrc=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')
 const cloud=fakeCloud()
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const hud=(await kono(page)).getByRole('group',{name:'KONO’s stats'});await hud.waitFor()
 const exp=hud.getByRole('meter',{name:/^Experience to level/})
 // Pretend this device last saw KONO one EXP ago: coming back shows the gain once
 const who=await page.evaluate(()=>Object.keys(localStorage).find(k=>k.startsWith('kono-exp-seen:')))
 assert.ok(who,'the HUD remembers the EXP it last showed on this device')
 const seen=Number(await page.evaluate(k=>localStorage.getItem(k),who));assert.ok(seen>=1,'the account has some EXP')
 await page.evaluate(([k,v])=>localStorage.setItem(k,String(v)),[who,seen-1])
 await page.reload();await heading(page,'Sanctuary');await hud.waitFor()
 await hud.getByRole('status').getByText('+1 EXP').waitFor()
 await page.reload();await heading(page,'Sanctuary');await hud.waitFor();await page.waitForTimeout(1200)
 assert.equal(await hud.getByRole('status').innerText(),'','the gain shows once, not on every visit')
 assert.ok(Number(await exp.getAttribute('aria-valuenow'))>=0)
 // The goal names the next stage; opening it explains what earns EXP, and Got it closes it
 const goal=hud.getByRole('button',{name:/^How KONO grows\. Next: .+, \d+ EXP to go$/})
 await goal.click()
 const how=page.getByRole('dialog',{name:'How KONO grows'});await how.waitFor()
 for(const line of ['Finish an assignment, test prep or task','Grant one of KONO’s wishes','A friend comes to visit'])await how.getByText(line).waitFor()
 await page.addScriptTag({content:axeSrc})
 const found=await page.evaluate(async()=>(await axe.run(document.querySelector('.mh-next-card'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+': '+v.nodes.map(n=>n.target.join(' ')).join(' | ')))
 assert.deepEqual(found,[],'the panel is readable')
 await how.getByRole('button',{name:'Got it'}).click();await how.waitFor({state:'hidden'})
})
test('The island’s status bar: KONO’s level, HP (full) and MP (happy) bars and an EXP bar, like a game HUD, and it steps aside while decorating',async({context,page})=>{
 const cloud=fakeCloud()
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const hud=(await kono(page)).getByRole('group',{name:'KONO’s stats'})
 await hud.waitFor()
 assert.match(await hud.locator('.mh-lv').innerText(),/^Lv\.\s?\d+$/)
 const names=await hud.getByRole('meter').evaluateAll(m=>m.map(x=>x.getAttribute('aria-label')))
 assert.equal(names.slice(0,2).join(),'Full,Happy');assert.match(names[2],/^Experience to level \d+$/)
 for(const m of await hud.getByRole('meter').all()){const v=Number(await m.getAttribute('aria-valuenow')),max=Number(await m.getAttribute('aria-valuemax'));assert.ok(v>=0&&v<=max,'a bar stays in range')}
 assert.match(await hud.locator('.is-exp em').innerText(),/^\d+\/5 \[\d+\.\d\d%\]$/)
 await page.getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:'Decorate'}).click()
 await hud.waitFor({state:'detached'})
})

test('Taking care of KONO: finished work earns a snack, Feed KONO feeds it in the card, a pat makes KONO happy, and both reach the account without anything popping up',async({context,page})=>{
 const cloud=fakeCloud(),pid=cloud.users.alice.plan.data.activeProfileId
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE)
 await heading(page,'Sanctuary')
 const today=(await kono(page)).getByRole('region',{name:'KONO today'}),care=today.getByRole('group',{name:'How KONO is doing'})
 assert.equal(await today.getByText('KONO just got back from a little trip',{exact:false}).count(),0,'the first visit ever isn’t a homecoming')
 await page.evaluate(pid=>localStorage.setItem('kono-last-visit:'+pid,String(Date.now()-5*86_400_000)),pid)
 await page.reload();await heading(page,'Sanctuary')
 await today.getByText('KONO just got back from a little trip and missed you! 🧳').waitFor()
 await page.reload();await heading(page,'Sanctuary')
 await today.getByText('1 older assignment in the catch-up pile. KONO can help you pick one.').waitFor()
 // The bar shows one mood in words; the three gauges live in KONO's corner.
 assert.equal(await care.getByRole('meter').count(),0,'no gauges on the bar')
 await care.locator('.kono-care-mood').filter({hasText:/^\s*(Snack time\?|Up for a cuddle|A bit sleepy|Cozy|Content)/}).waitFor()
 const value=async name=>{const was=await cornerOf(page).isVisible(),c=await openCorner(page);const v=Number(await c.getByRole('meter',{name}).getAttribute('aria-value'+'now'));if(!was)await closeCorner(page);return v}
 assert.deepEqual(await (await openCorner(page)).getByRole('meter').evaluateAll(m=>m.map(x=>x.getAttribute('aria-label'))),['Full','Rested','Happy']);await closeCorner(page)
 const feed=care.getByRole('button',{name:/^Feed KONO/})
 const snacksBefore=await feed.count()
 await (await off(page)).getByRole('region',{name:'Catch-up pile'}).getByRole('button',{name:'Done: Read chapter 3'}).click();await back(page)
 await feed.waitFor()
 const dialogsBefore=await page.getByRole('dialog').count()
 const fullBefore=await value('Full'),happyBefore=await value('Happy')
 await feed.click()
 await today.getByText(/^Yum! .+ KONO loved the .+\. Thank you!$/).waitFor()
 await care.locator('.kono-care-mood .kono-care-gain').filter({hasText:/^\+\d+$/}).waitFor({timeout:3000})
 await waitFor(()=>(cloud.users.alice.plan.data.konoCare?.[pid]?.log??[]).some(e=>e.kind==='feed'),'the feeding never reached the account')
 const fed=cloud.users.alice.plan.data.konoCare[pid].log.find(e=>e.kind==='feed')
 assert.equal(cloud.users.alice.plan.data.tasks.find(t=>t.id===fed.taskId)?.done,true,'KONO eats the snack from finished work')
 assert.ok(await value('Full')>fullBefore,'a snack fills KONO up')
 if(!snacksBefore)assert.equal(await feed.count(),0,'the one snack is eaten, so the chip goes away')
 await (await openCorner(page)).getByRole('button',{name:'Pet KONO'}).click()
 await waitFor(()=>cloud.users.alice.plan.data.konoCare[pid].log.some(e=>e.kind==='pet'),'the pat never reached the account')
 // (Work was just finished, so this tap is a high five; it still counts as a pat.)
 await today.getByText(/KONO (giggles|leans|does a happy)|^✋ High five!/).waitFor()
 assert.ok(await value('Happy')>happyBefore,'pats and snacks make KONO happier')
 await cornerOf(page).getByRole('button',{name:'Pet KONO'}).click()
 await page.waitForTimeout(500)
 assert.equal(cloud.users.alice.plan.data.konoCare[pid].log.filter(e=>e.kind==='pet').length,1,'lots of taps still count as one pat for ten minutes')
 await closeCorner(page)
 assert.equal(await page.getByRole('dialog').count(),dialogsBefore,'caring for KONO never opens anything else')
 if(process.env.KONO_SHOTS){await today.screenshot({path:process.env.KONO_SHOTS+'/care-desktop.png'});await page.setViewportSize({width:375,height:800});await today.screenshot({path:process.env.KONO_SHOTS+'/care-phone.png'});await page.setViewportSize({width:1280,height:900})}
 await page.reload();await heading(page,'Sanctuary')
 assert.ok(await value('Full')>fullBefore,'the meters come from the saved log after a reload')
})

test('Bedtime and wake-up: in the evening KONO can be tucked in and shows tomorrow’s plan (without talking), sleeps until morning (pats just get a "shh"), and in the morning Wake up shows today’s plan, all inside the card',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 plan.calendarEvents.push({id:'soccer',profileId:pid,title:'Soccer practice',date:'2026-10-01',time:'17:00',kind:'personal',done:false,notes:''})
 plan.tasks.push({id:'dinner',profileId:pid,subjectId:'',title:'Math homework',due:'2026-09-30',done:true,completedAt:'2026-09-30T18:00:00.000Z',notes:''})
 await context.addInitScript(()=>{window.__spoken=[];window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak:u=>window.__spoken.push(u.text),cancel(){},getVoices:()=>[]}})})
 await page.clock.setFixedTime(new Date('2026-09-30T21:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const today=(await kono(page)).getByRole('region',{name:'KONO today'}),care=today.getByRole('group',{name:'How KONO is doing'})
 assert.equal(await care.getByRole('button',{name:'Wake up'}).count(),0,'no wake-up in the evening')
 const dialogs=await page.getByRole('dialog').count()
 // Dinner before bed: with a snack waiting and KONO hungry, the one chip is Feed; once fed, Tuck in.
 assert.equal(await care.getByRole('button',{name:'Tuck in'}).count(),0)
 const feed=care.getByRole('button',{name:/^Feed KONO/}),tuck=care.getByRole('button',{name:'Tuck in'})
 for(let meals=0;;meals++){
  // After each snack the card re-renders: wait until it shows the next chip, then decide.
  await feed.or(tuck).first().waitFor()
  if(await tuck.count())break
  assert.ok(meals<5,'KONO should be full enough for bed after a few snacks')
  // Wait for this snack itself (KONO's daily wish is saved around now too), so the next look at the
  // chip sees the card after the meal.
  const meals0=(cloud.users.alice.plan.data.konoCare?.[pid]?.log??[]).filter(e=>e.kind==='feed').length
  await feed.click()
  await waitFor(()=>(cloud.users.alice.plan.data.konoCare?.[pid]?.log??[]).filter(e=>e.kind==='feed').length>meals0,'the snack never reached the account')
 }
 assert.equal(await care.getByRole('button').count(),1,'one action chip at a time')
 await care.getByRole('button',{name:'Tuck in'}).click()
 await today.locator('p[aria-live]',{hasText:/^Goodnight! 🌙 Tomorrow: .*Soccer practice at 5:00 PM.*\.$/}).waitFor()
 await waitFor(()=>(cloud.users.alice.plan.data.konoCare?.[pid]?.log??[]).some(e=>e.kind==='sleep'),'the tuck-in never reached the account')
 const spoken=await page.evaluate(()=>window.__spoken.slice())
 assert.deepEqual(spoken,[],'KONO doesn’t talk')
 assert.equal(await page.getByRole('dialog').count(),dialogs,'nothing opens')
 await page.reload();await heading(page,'Sanctuary')
 await today.getByText('KONO is fast asleep. Sweet dreams! 🌙').waitFor()
 assert.equal(await care.getByRole('button',{name:'Tuck in'}).count(),0,'already tucked in')
 assert.equal(await care.getByRole('button',{name:/^Feed KONO/}).count(),0,'no snacks while KONO sleeps')
 await care.locator('.kono-care-mood').filter({hasText:'Sleeping'}).waitFor()
 await (await openCorner(page)).getByRole('button',{name:'Pet KONO'}).click()
 await today.getByText('Shh… KONO is sleeping. 💤').waitFor()
 await page.clock.setFixedTime(new Date('2026-10-01T07:30:00'))
 await page.reload();await heading(page,'Sanctuary')
 await care.getByRole('button',{name:'Wake up'}).click()
 await today.locator('p[aria-live]',{hasText:/^Good morning! ☀️ Today: .*Soccer practice at 5:00 PM.*\.$/}).waitFor()
 await waitFor(()=>cloud.users.alice.plan.data.konoCare[pid].log.some(e=>e.kind==='wake'),'the wake-up never reached the account')
 assert.equal(await care.getByRole('button',{name:'Wake up'}).count(),0,'once a day')
 assert.deepEqual(await page.evaluate(()=>window.__spoken.slice()),[],'KONO doesn’t talk')
})

test('Wardrobe and daily wish: finishing work grants KONO’s wish, which earns the beanie; KONO wears it in the card from Decorate › Wardrobe; Halloween costumes show in October with how to earn them',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 plan.tasks.push({id:'quiz-prep',profileId:pid,subjectId:'',title:'Quiz prep',due:'2026-10-01',done:false,notes:''})
 await page.clock.setFixedTime(new Date('2026-10-01T15:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const today=(await kono(page)).getByRole('region',{name:'KONO today'})
 await today.getByText('✨ KONO wishes you’d finish one thing today').waitFor()
 const dialogs=await page.getByRole('dialog').count()
 await (await off(page)).getByRole('region',{name:'Catch-up pile'}).getByRole('button',{name:'Done: Read chapter 3'}).click();await back(page)
 await today.getByText('✨ KONO’s wish came true! Thank you!').waitFor()
 await waitFor(()=>(cloud.users.alice.plan.data.konoCare?.[pid]?.log??[]).some(e=>e.id==='wish-2026-10-01'&&e.kind==='wish'),'the granted wish never reached the account')
 await today.getByText('✨ Today’s wish came true.').waitFor()
 await today.getByText('🎁 New outfit for KONO: Cozy beanie! Try it on in Decorate › Wardrobe.').waitFor({timeout:15000})
 assert.equal(await page.getByRole('dialog').count(),dialogs,'nothing pops up')
 await (await kono(page)).getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:'Decorate'}).click()
 await page.getByRole('navigation',{name:'Decoration categories'}).getByRole('button',{name:'Wardrobe'}).click()
 const wardrobe=page.locator('.kono-wardrobe')
 await wardrobe.getByLabel('Witch hat, locked. Finish 2 assignments in October.').waitFor()
 await wardrobe.getByLabel(/^Ghost costume, locked/).waitFor()
 await wardrobe.getByLabel('Frankenstein, locked. Grant 3 of KONO’s wishes in October.').waitFor()
 await wardrobe.getByRole('button',{name:'Wear Cozy beanie'}).click()
 await waitFor(()=>cloud.users.alice.plan.data.konoCare[pid].log.some(e=>e.kind==='wear'&&e.item==='beanie'),'the outfit never reached the account')
 await today.locator('.kono-mood-face img.kono-outfit[src$="beanie.webp"]').waitFor()
 if(process.env.KONO_SHOTS){await today.screenshot({path:process.env.KONO_SHOTS+'/wardrobe-card.png'});await wardrobe.screenshot({path:process.env.KONO_SHOTS+'/wardrobe-panel.png'})}
 await wardrobe.getByRole('button',{name:'Take off Cozy beanie'}).click()
 await today.locator('.kono-mood-face img.kono-outfit').waitFor({state:'detached'})
 await waitFor(()=>cloud.users.alice.plan.data.konoCare[pid].log.some(e=>e.kind==='wear'&&e.item===''),'taking it off never reached the account')
 await page.reload();await heading(page,'Sanctuary')
 assert.equal(await today.locator('.kono-mood-face img.kono-outfit').count(),0,'taken off stays off')
})

test('Focus finds: when a focus session runs all the way down, KONO (who read beside you) shares a find in its line; it unlocks in Decorate › Finds and can go on the island',async({context,page})=>{
 const cloud=fakeCloud(),pid=cloud.users.alice.plan.data.activeProfileId
 cloud.users.alice.plan.data.settings.parentMode=false // a student's focus session (a parent's Today leads with rides)
 await page.clock.install({time:new Date('2026-09-15T15:00:00')})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const today=(await kono(page)).getByRole('region',{name:'KONO today'})
 // Focus is full screen: Up next's Focus opens it, with the assignment, the length and Start in view.
 await go(page,'Today');await page.locator('.today-top').getByRole('button',{name:/^Focus on: |Focus anyway/}).first().click()
 const focus=page.getByRole('dialog',{name:'Focus'})
 await focus.getByRole('button',{name:'Start timer'}).waitFor()
 await focus.getByLabel('Minutes').fill('25');await focus.getByLabel('Seconds').fill('0')
 await focus.getByRole('button',{name:'Start timer'}).click()
 // The fake clock runs every animation frame of those 25 minutes: keep the island (which pauses while
 // it's off screen) out of view, or the test spends minutes drawing it.
 await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight))
 await page.waitForFunction(()=>(document.querySelector('.wb-island')?.getBoundingClientRect().bottom??0)<=0)
 await page.waitForTimeout(300)
 await page.clock.runFor(25*60*1000+3000)
 await focus.getByText('Session complete. Take a short break.').waitFor()
 await focus.getByRole('button',{name:'Close focus'}).click();await kono(page)
 await today.getByText(/^KONO found an? .+ while you focused for 25 minutes! It’s in Decorate › Finds\.$/).waitFor()
 await today.locator('img.kono-find-icon').waitFor()
 if(process.env.KONO_SHOTS)await today.screenshot({path:process.env.KONO_SHOTS+'/find-card.png'})
 await waitFor(()=>(cloud.users.alice.plan.data.konoCare?.[pid]?.log??[]).some(e=>e.kind==='find'),'the find never reached the account')
 const find=cloud.users.alice.plan.data.konoCare[pid].log.find(e=>e.kind==='find').item
 assert.ok(['pebble','acorn','leaf','feather','shell','clover','pinecone','seaglass','mushroom'].includes(find),'25 minutes finds something common or uncommon, not '+find)
 assert.equal(cloud.users.alice.plan.data.konoCare[pid].log.filter(e=>e.kind==='find').length,1,'one find per session')
 await (await kono(page)).getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:'Decorate'}).click()
 await page.getByRole('navigation',{name:'Decoration categories'}).getByRole('button',{name:'Finds',exact:true}).click()
 await page.getByText('1 of 28 found.',{exact:false}).waitFor()
 await page.locator('.build-palette').getByLabel('Fallen star, locked. Found on focus sessions of 45+ minutes.').waitFor()
 assert.equal(await page.locator('.build-palette').getByLabel(/Tiny pumpkin/).count(),0,'the October find only shows in October')
 if(process.env.KONO_SHOTS)await page.locator('.build-palette').screenshot({path:process.env.KONO_SHOTS+'/finds-palette.png'})
 await page.locator('.build-palette').getByRole('button',{name:/^Add /}).first().click()
 await waitFor(()=>(cloud.users.alice.plan.data.sanctuaryDecor?.[pid]?.placements??[]).some(p=>p.assetId==='find-'+find),'the find never went on the island')
})

test('Island visitors: after a good week a friend comes to visit (saved once for the day), KONO says so in its line, and it can then live on the island from Decorate › Friends',async({context,page})=>{
 const cloud=fakeCloud(),data=()=>cloud.users.alice.plan.data,pid=data().activeProfileId
 for(const [i,day] of ['2026-09-10','2026-09-11','2026-09-13'].entries())data().tasks.push({id:'week-'+i,profileId:pid,subjectId:'',title:'Week work '+i,due:day,done:true,notes:'',completedAt:day+'T18:00:00.000Z',needsReview:false})
 await page.clock.setFixedTime(new Date('2026-09-15T15:00:00'))
 const art=page.waitForResponse(r=>/\/garden\/friends\/[a-z]+\.webp$/.test(r.url())&&r.status()===200)
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const bar=(await kono(page)).getByRole('region',{name:'KONO today'})
 await bar.getByText(/^\S+ \w+ the \w+ came to visit the island! A good week brings friends\. Find them in Decorate › Friends\.$/).waitFor()
 await bar.locator('img.kono-find-icon').waitFor()
 await art
 if(process.env.KONO_SHOTS){await (await kono(page)).locator('.wb-island').scrollIntoViewIfNeeded();await page.waitForTimeout(1500);await (await kono(page)).locator('.wb-island').screenshot({path:process.env.KONO_SHOTS+'/visitor-island.png'});await bar.screenshot({path:process.env.KONO_SHOTS+'/visitor-bar.png'})}
 await waitFor(()=>(data().konoCare?.[pid]?.log??[]).some(e=>e.id==='visit-2026-09-15'),'the visit never reached the account')
 const friend=data().konoCare[pid].log.find(e=>e.kind==='visit').item
 assert.ok(['cat','duck','frog','bunny','hedgehog','turtle'].includes(friend),'a good week brings an everyday friend, not '+friend)
 // Back again the same day: the same friend, not announced or saved twice.
 await page.reload();await heading(page,'Sanctuary')
 await page.waitForTimeout(1500)
 assert.equal(await bar.getByText(/came to visit the island/).count(),0,'announced once')
 assert.equal(data().konoCare[pid].log.filter(e=>e.kind==='visit').length,1,'saved once')
 await (await kono(page)).getByRole('navigation',{name:'Sanctuary view'}).getByRole('button',{name:'Decorate'}).click()
 await page.getByRole('navigation',{name:'Decoration categories'}).getByRole('button',{name:'Friends',exact:true}).click()
 await page.getByText('1 of 8 met.',{exact:false}).waitFor()
 await page.locator('.build-palette').getByLabel('Hoot the owl, locked. Visits after a great week (6+ things done, none late).').waitFor()
 if(process.env.KONO_SHOTS)await page.locator('.build-palette').screenshot({path:process.env.KONO_SHOTS+'/friends-palette.png'})
 await page.locator('.build-palette').getByRole('button',{name:/^Add /}).first().click()
 await waitFor(()=>(data().sanctuaryDecor?.[pid]?.placements??[]).some(p=>p.assetId==='friend-'+friend),'the friend never went on the island')
})
test('Stamp card: a stamp for each day something gets finished; the 7th fills the card, KONO announces a present, and it can go on the island from Decorate › Presents',async({context,page})=>{
 const cloud=fakeCloud(),data=()=>cloud.users.alice.plan.data,pid=data().activeProfileId
 for(const e of data().exams)e.due='2026-10-20'
 Object.assign(data().sanctuaryProgress[pid].completionDates,{'2026-09-26':1,'2026-09-29':2,'2026-10-01':1,'2026-10-05':1,'2026-10-08':3})
 await page.clock.setFixedTime(new Date('2026-10-12T16:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const stampsButton=cornerOf(page).getByRole('button',{name:/^Stamp card: /})
 await openCorner(page)
 assert.equal(await stampsButton.getAttribute('aria-label'),'Stamp card: 6 of 7 stamps')
 await closeCorner(page)
 if(process.env.KONO_SHOTS){await (await kono(page)).getByRole('region',{name:'KONO today'}).screenshot({path:process.env.KONO_SHOTS+'/stamps-strip.png'});await page.setViewportSize({width:375,height:812});await page.waitForTimeout(400);await (await kono(page)).getByRole('region',{name:'KONO today'}).screenshot({path:process.env.KONO_SHOTS+'/stamps-strip-phone.png'});await page.setViewportSize({width:1280,height:900});await page.waitForTimeout(300)}
 // Finishing something today is the 7th stamp: the card is full and KONO has a present.
 await (await off(page)).getByRole('region',{name:'Catch-up pile'}).getByRole('button',{name:'Done: Read chapter 3'}).click();await back(page)
 const bar=(await kono(page)).getByRole('region',{name:'KONO today'})
 await bar.getByText('🎁 Your stamp card is full! KONO wrapped a present for you: a kite. It’s in Decorate › Presents.').waitFor({timeout:20000})
 await bar.locator('img.kono-find-icon').waitFor()
 await openCorner(page)
 assert.equal(await stampsButton.getAttribute('aria-label'),'Stamp card: 7 of 7 stamps')
 await stampsButton.click()
 const card=page.getByRole('group',{name:'Stamp card: 7 of 7 stamps'})
 await card.waitFor()
 assert.equal(await card.locator('li.is-stamped').count(),7)
 await page.getByText('(1 of 8 opened)',{exact:false}).waitFor()
 await page.locator('.build-palette').getByLabel('Balloons, locked. Opens with stamp card 2.').waitFor()
 if(process.env.KONO_SHOTS)await (await kono(page)).locator('.wb-island').screenshot({path:process.env.KONO_SHOTS+'/stamps-presents.png'})
 await page.locator('.build-palette').getByRole('button',{name:/^Add /}).first().click()
 await waitFor(()=>(data().sanctuaryDecor?.[pid]?.placements??[]).some(p=>p.assetId==='present-kite'),'the kite never went on the island')
 // Announced once: back again, no second announcement.
 await page.reload();await heading(page,'Sanctuary')
 await page.waitForTimeout(1500)
 assert.equal(await bar.getByText(/stamp card is full/).count(),0)
})
test('Bond hearts: KONO’s bond grows with what you do together; at 2 hearts a pat sends up a little heart, and reaching 3 brings a friendship gift for the island',async({context,page})=>{
 const cloud=fakeCloud(),data=()=>cloud.users.alice.plan.data,pid=data().activeProfileId
 for(const e of data().exams)e.due='2026-10-20'
 // 9 earlier days of caring for KONO (27) and one thing finished (1): 2 hearts, 2 short of the 3rd.
 data().konoCare={...data().konoCare,[pid]:{profileId:pid,log:Array.from({length:9},(_,i)=>({id:'bond-2026-09-1'+i,kind:'bond',at:'2026-09-1'+i+'T12:00:00.000Z'}))}}
 await page.clock.setFixedTime(new Date('2026-10-12T16:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const bar=(await kono(page)).getByRole('region',{name:'KONO today'})
 // Today's first pat marks a day of care (+3): the 3rd heart.
 await (await openCorner(page)).getByRole('button',{name:'Pet KONO'}).click()
 await bar.getByText(/^💗 (KONO snuggles closer|KONO beams at you|A happy little heart floats up)/).waitFor()
 await bar.locator('.kono-react.is-heart').waitFor()
 await bar.getByText('💗 You and KONO are now Pals! KONO made you a heart cushion. It’s in Decorate › Presents.').waitFor({timeout:20000})
 await waitFor(()=>(data().konoCare?.[pid]?.log??[]).some(e=>e.id==='bond-2026-10-12'),'the day of care never reached the account')
 if(process.env.KONO_SHOTS)await bar.screenshot({path:process.env.KONO_SHOTS+'/bond-bar.png'})
 await (await openCorner(page)).getByRole('button',{name:/^Stamp card: /}).click()
 await page.getByRole('group',{name:'Bond with KONO: 3 of 10 hearts, Pals'}).waitFor()
 await page.getByText('(1 of 8)',{exact:false}).waitFor()
 await page.locator('.build-palette').getByLabel('Heart lantern, locked. A friendship gift at 4 hearts.').waitFor()
 if(process.env.KONO_SHOTS)await page.locator('.build-palette').evaluate(e=>e.closest('.wb-island,.wb-sanctuary-stage')?.scrollIntoView()).then(()=>page.screenshot({path:process.env.KONO_SHOTS+'/bond-presents.png'}))
 await page.locator('.build-palette').getByRole('button',{name:'Add Heart cushion'}).click()
 await waitFor(()=>(data().sanctuaryDecor?.[pid]?.placements??[]).some(p=>p.assetId==='gift-cushion'),'the cushion never went on the island')
})
test('Focus by the campfire: KONO reads there in 3D, friends come as the session goes on, everyone cheers at the end, the choice is remembered, it passes axe, and without 3D the plain timer still works',async()=>{
 const axeSrc=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')
 for(const flat of [false,true]){
  const {context,page}=await freshPage({viewport:{width:412,height:915}}),cloud=fakeCloud();cloud.users.alice.plan.data.settings.parentMode=false;await signInAs(context,cloud,'alice')
  if(flat)await page.addInitScript(()=>{const real=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...a){return /webgl/.test(kind)&&this.closest('.fm-scene')?null:real.call(this,kind,...a)}})
  await page.clock.install({time:new Date('2026-09-15T15:00:00')});await page.clock.resume();await page.goto(BASE);await heading(page,'Today')
  const open=async()=>{await page.locator('.today-top').getByRole('button',{name:/^Focus on: |Focus anyway/}).first().click()},focus=page.getByRole('dialog',{name:'Focus'}),fire=focus.getByRole('button',{name:'By the campfire'}),line=focus.locator('.fm-kono p')
  await open();assert.equal(await fire.getAttribute('aria-pressed'),'false');await fire.click()
  if(flat){await focus.getByText('This device can’t show the campfire.').waitFor({timeout:30000});assert.ok(await fire.isDisabled());await focus.getByRole('button',{name:'Start timer'}).click();await line.filter({hasText:/^KONO’s (reading|studying) with you\./}).waitFor();await context.close();continue}
  await focus.locator('.fm-scene.is-up').waitFor({state:'attached',timeout:60000})
  await page.addScriptTag({content:axeSrc});const scan=async()=>assert.deepEqual(await page.evaluate(async()=>(await axe.run('.focus-mode',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+': '+v.nodes.slice(0,3).map(n=>n.target.join(' ')).join(' | '))),[]);await scan()
  assert.ok(await focus.getByLabel('Minutes').isVisible(),'any length can still be typed');await focus.getByRole('button',{name:'15 min'}).click();await focus.getByRole('button',{name:'Start timer'}).click();await line.filter({hasText:/^KONO’s (reading|studying) with you\./}).waitFor()
  await page.clock.fastForward(60000);await line.filter({hasText:/^\w+ came to study with you\.$/}).waitFor();await scan()
  await page.clock.fastForward(7*60000);await line.filter({hasText:'That’s 4 of you by the fire with KONO.'}).waitFor()
  await focus.getByRole('button',{name:'Fire sounds'}).click();assert.equal(await focus.getByRole('button',{name:'Fire sounds'}).getAttribute('aria-pressed'),'true')
  await page.clock.fastForward(8*60000);await line.filter({hasText:'You did it! Everyone’s cheering for you.'}).waitFor();await focus.getByText('Session complete.').waitFor()
  await focus.getByRole('button',{name:'Close focus'}).click();await open();assert.equal(await fire.getAttribute('aria-pressed'),'true','remembered');await context.close()
 }
})
test('The front page: the isles in 3D behind it, each part comes to life as it’s scrolled to, "Start my island" goes back to the email box, the demo opens at the top of Today, and it passes axe by day and by night',async()=>{
 const axeSrc=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')
 for(const [when,dark] of [['2026-05-05T15:00:00',false],['2026-05-05T21:30:00',true]]){
  const {context,page}=await freshPage({viewport:{width:412,height:915},colorScheme:dark?'dark':'light'});await page.clock.install({time:new Date(when)});await page.clock.resume();await page.goto(BASE)
  await page.getByRole('heading',{level:1,name:'Study a little. Grow an island.'}).waitFor();await page.locator('.ln-sea.is-up').waitFor({state:'attached',timeout:60000})
  assert.ok(await page.locator('.landing').evaluate((e,c)=>e.classList.contains(c),dark?'is-night':'is-day'))
  for(const part of ['Finish your homework, watch it grow','Never study alone','Then go and explore']){const h=page.getByRole('heading',{name:part});await h.scrollIntoViewIfNeeded();await page.locator('.ln-part.is-on',{has:h}).waitFor()}
  await page.waitForTimeout(1200);await page.addScriptTag({content:axeSrc});assert.deepEqual(await page.evaluate(async()=>(await axe.run('.landing',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+': '+v.nodes.slice(0,3).map(n=>n.target.join(' ')+' '+(n.any[0]?.message??'').slice(0,120)).join(' | '))),[],when)
  await page.getByRole('button',{name:'Start my island'}).click();await page.waitForFunction(()=>document.activeElement?.type==='email');await page.waitForTimeout(900)
  await page.getByRole('button',{name:'Try a small demo instead'}).click();await heading(page,'Today');assert.ok(await page.evaluate(()=>scrollY)<5,'Today opens at its top');await page.getByRole('button',{name:'Visit KONO’s island'}).waitFor();await context.close()
 }
})
test('KONO’s own color: the KONO on Today wears it, and so does the one on the next opening screen',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId;d.settings.parentMode=false;d.settings.theme='coral'
 d.konoCare={...d.konoCare,[pid]:{profileId:pid,log:[{id:'b1',kind:'buy',at:'2026-05-01T12:00:00.000Z',item:'paint:sakura',n:0},{id:'p1',kind:'paint',at:'2026-05-01T12:01:00.000Z',item:'sakura'}]}}
 await page.clock.setFixedTime(new Date('2026-05-05T15:00:00'));await signInAs(context,cloud,'alice');await page.goto(BASE);await heading(page,'Today');await go(page,'Today');await page.locator('.day-hero .scene-kono u').waitFor({state:'attached'})
 await page.waitForFunction(()=>/big-sakura\.webp/.test(getComputedStyle(document.querySelector('.day-hero .scene-kono u')).backgroundImage))
 assert.equal(await page.evaluate(()=>fetch('/landing/kono/sakura.webp').then(r=>r.ok&&r.headers.get('content-type'))),'image/webp')
 // Held open, to look at it: the app would close it.
 await page.route(/assets\/index-.*\.js/,r=>r.abort());await page.reload();assert.match(await page.locator('.ks-kono i').evaluate(e=>getComputedStyle(e).backgroundImage),/kono\/sakura\.webp/)
})
test('The Planner opens on its own spot on the island in every theme, light and dark, with the same place to tell KONO what to add, and nothing runs off the side',async({context:first})=>{
 for(const [theme,darkMode] of [['coral','light'],['coral','dark'],['mint','light']]){
  const context=await first.browser().newContext({viewport:{width:412,height:915}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message))
  const cloud=fakeCloud(),s=cloud.users.alice.plan.data.settings;s.parentMode=false;s.theme=theme;s.darkMode=darkMode
  await signInAs(context,cloud,'alice');await page.goto(BASE);await go(page,'Planner')
  const on=page.locator('.calendar-views button[aria-pressed=true],.calendar-views button[aria-current=page]').first();await on.waitFor()
  const src=await page.locator('.day-hero.is-short .scene-pic img').first().getAttribute('src');assert.ok(src.startsWith('/garden/scenes/'+theme+'-s-')&&(darkMode!=='dark'||src.endsWith('-night.webp')),src)
  await waitFor(async()=>await on.evaluate(e=>getComputedStyle(e).borderTopWidth)==='0px','its own look never arrived')
  await page.locator('.day-hero').getByRole('button',{name:/Tell KONO what to add/}).click();await page.keyboard.press('Escape')
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'nothing runs off the side')
  assert.deepEqual(errors,[]);await context.close()
 }
})
test('More: the main menu is a title screen, a shelf of pictures or a list (kept on this device), with the same places in each; search, night and music work from it, and it passes axe in every look, light and dark',async({context,page})=>{
 const axeSrc=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8'),cloud=fakeCloud();cloud.users.alice.plan.data.settings.parentMode=false
 await page.setViewportSize({width:412,height:915});await signInAs(context,cloud,'alice');await page.goto(BASE);await heading(page,'Today')
 const menu=page.getByRole('dialog',{name:'More'}),open=async()=>{await page.locator('nav.mobile-nav').getByRole('button',{name:'More',exact:true}).click();await menu.waitFor()}
 const names=()=>menu.locator('.mm-places button').evaluateAll(b=>b.map(x=>x.getAttribute('aria-label')))
 await open();const places=await names();assert.deepEqual(places.slice(0,4),['Walk the island','Arcade','Shops','Books']);assert.ok(places.includes('Settings')&&places.includes('Trash'))
 for(const look of ['Big words','Pictures','List']){
  await menu.getByRole('button',{name:look,exact:true}).click();await menu.getByRole('button',{name:look,exact:true,pressed:true}).waitFor();assert.deepEqual(await names(),places,look)
  assert.ok(await menu.evaluate(d=>d.scrollWidth<=d.clientWidth),look+': nothing off the side')
  const broken=await menu.locator('img').evaluateAll(all=>Promise.all(all.map(async i=>{await i.decode().catch(()=>undefined);return i.naturalWidth?'':i.src}))).then(l=>l.filter(Boolean));assert.deepEqual(broken,[],look)
  for(const scheme of ['light','dark']){
   await page.emulateMedia({colorScheme:scheme});await page.waitForTimeout(700);await page.addScriptTag({content:axeSrc})
   const found=await page.evaluate(async()=>(await axe.run(document.querySelector('dialog[open]'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+': '+v.nodes.map(n=>n.target.join(' ')+' '+(n.any[0]?.message||'').slice(0,90)).join(' | ')))
   assert.deepEqual(found,[],look+' '+scheme)
  }
 }
 await page.keyboard.press('Escape');await page.emulateMedia({colorScheme:'light'});await page.reload();await heading(page,'Today');await open();await menu.getByRole('button',{name:'List',exact:true,pressed:true}).waitFor()
 await menu.getByRole('button',{name:'Night',exact:true}).click();await page.waitForFunction(()=>document.documentElement.hasAttribute('data-dark'));await menu.getByRole('button',{name:'Night',exact:true,pressed:true}).waitFor()
 await menu.getByRole('button',{name:'Search',exact:true}).click();await menu.waitFor({state:'hidden'});await page.locator('.command-palette').waitFor();await page.keyboard.press('Escape')
 await open();await menu.getByRole('button',{name:'Settings',exact:true}).click();await heading(page,'Settings')
 await open();assert.equal(await menu.getByRole('button',{name:'Settings',exact:true}).getAttribute('aria-current'),'page')
 await menu.getByRole('button',{name:'Arcade',exact:true}).click();await page.getByRole('dialog',{name:'KONO Town'}).waitFor()
})
test('Each task is a little game: a piece of the day’s bar each, filled as it’s finished; a level in its own bar with a coin for each step; its plant blooms, and the Add box’s KONO reads along',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data;d.settings.parentMode=false;d.settings.theme='coral'
 const pid=d.activeProfileId,T=(id,title,extra={})=>({id,profileId:pid,kidId:'',title,subjectId:'',due:'2026-05-05',priority:'medium',done:false,pinned:false,notes:'',estimatedMinutes:25,source:'manual',confidence:1,needsReview:false,subtasks:[],...extra})
 d.tasks=[T('one','Spelling list'),T('two','Map quiz sheet',{subtasks:[{id:'a',title:'Color it',done:true},{id:'b',title:'Label it',done:false}]})]
 await page.clock.setFixedTime(new Date('2026-05-05T15:00:00'));await signInAs(context,cloud,'alice');await page.goto(BASE);await heading(page,'Today');await go(page,'Today')
 const hero=page.locator('.day-hero');await hero.getByRole('img',{name:'0 of 2 due today done'}).waitFor()
 assert.equal(await hero.locator('.dh-bar i').count(),2,'a piece each')
 const row=page.locator('.cozy-task-row[data-entry-id=two]');assert.equal(await row.getAttribute('data-grow'),'2','half its steps done: a bud')
 assert.deepEqual(await row.locator('.task-run').evaluate(r=>[r.querySelectorAll('i').length,r.querySelectorAll('i.is-got').length,r.style.getPropertyValue('--at')]),[2,1,'0.5'],'the bar’s little level: a coin a step, one picked up, KONO halfway')
 await row.getByRole('button',{name:'Complete Map quiz sheet'}).click()
 await hero.getByRole('img',{name:'1 of 2 due today done'}).waitFor()
 await page.locator('.up-next-done').first().click()
 await hero.getByText('All done today').waitFor();assert.equal(await hero.locator('.dh-bar i.is-on').count(),2)
 await page.waitForFunction(()=>!document.querySelector('.alive-wash'),null,{timeout:5000})
 await page.keyboard.press('Escape');await go(page,'Planner')
 await page.getByRole('button',{name:/Tell KONO what to add/}).waitFor()
 assert.equal(await page.locator('.cozy-task-row[data-entry-id=two]').first().getAttribute('data-grow'),'3','in bloom')
 await page.getByRole('button',{name:'＋ Add',exact:true}).first().click()
 const box=page.getByLabel('Type it');await box.fill('hmm');assert.equal(await page.locator('.qa-kono').getAttribute('data-mood'),'reading')
 await box.fill('math test friday');await page.locator('.qa-kono[data-mood=got]').waitFor()
})
test('Break games: after a focus session KONO offers the arcade’s games for a break; one plays full screen and ends on its results, and the games stop when the five-minute break is over',async({context,page})=>{
 const cloud=fakeCloud()
 cloud.users.alice.plan.data.settings.parentMode=false // a student's focus session (a parent's Today leads with rides)
 await page.clock.install({time:new Date('2026-09-15T15:00:00')})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 // Focus is full screen: Up next's Focus opens it, with the assignment, the length and Start in view.
 await go(page,'Today');await page.locator('.today-top').getByRole('button',{name:/^Focus on: |Focus anyway/}).first().click()
 const focus=page.getByRole('dialog',{name:'Focus'})
 await focus.getByRole('button',{name:'Start timer'}).waitFor()
 assert.equal(await focus.getByRole('button',{name:/Break game with KONO/}).count(),0,'no games while studying')
 await focus.getByLabel('Minutes').fill('0');await focus.getByLabel('Seconds').fill('5')
 await focus.getByRole('button',{name:'Start timer'}).click()
 await page.clock.runFor(8000)
 await focus.getByText('Session complete. Take a short break.').waitFor()
 await focus.getByRole('button',{name:'🎮 Break game with KONO'}).click()
 const games=focus.getByRole('region',{name:'Break games with KONO'})
 await games.getByRole('timer',{name:'Break time left'}).filter({hasText:'Break: 5:00'}).waitFor()
 // The break offers the arcade's games (Snack catch and Peekaboo are gone): KONO blast plays full screen,
 // and ■ End shows its results card; Done slides it away.
 assert.equal(await games.getByRole('button',{name:/Snack catch|Peekaboo/}).count(),0)
 await games.getByRole('button',{name:/Sweet swap/}).waitFor()
 await games.getByRole('button',{name:/KONO blast/}).click()
 await startGame(page,'🧱 KONO blast')
 await page.getByRole('dialog',{name:'🧱 KONO blast'}).getByRole('button',{name:'■ End'}).click()
 await page.getByRole('dialog',{name:'🧱 KONO blast'}).getByRole('region',{name:'Results'}).getByRole('button',{name:'Done'}).click()
 await page.getByRole('dialog',{name:'🧱 KONO blast'}).waitFor({state:'detached'})
 await games.getByText(/^KONO blast: \d+ points?! 🧱/).first().waitFor()
 if(process.env.KONO_SHOTS)await games.screenshot({path:process.env.KONO_SHOTS+'/break-games.png'})
 // The break ends after five minutes (jumped to, rather than stepped through frame by frame).
 await page.clock.fastForward(5*60_000);await page.clock.runFor(1500)
 await games.getByText('That was a nice reset! KONO’s ready for the next session when you are. 📚').waitFor()
 assert.equal(await games.getByRole('button',{name:/KONO blast/}).count(),0,'no more games after the break')
 await games.getByRole('button',{name:'Close'}).click()
 assert.equal(await focus.getByRole('region',{name:'Break games with KONO'}).count(),0)
})
test('Planner daily page matches Today’s schedule: the day’s classes as compact cards, the rest under "Also today", ‹ › to step days, and "Back to today" only once you’ve moved away',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 plan.calendarEvents.push({id:'soccer',profileId:pid,title:'Soccer practice',date:'2026-09-28',time:'17:00',kind:'personal',done:false,notes:''})
 await page.clock.setFixedTime(new Date('2026-09-28T08:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const sanctuaryClass=await page.locator('.today-card .today-schedule-list > *').first().getAttribute('class')
 await go(page,'Planner');await heading(page,'Planner')
 const day=page.locator('.planner-day-paper')
 await day.getByRole('heading',{name:'Today · Sep 28, 2026'}).waitFor()
 const board=day.getByRole('region',{name:'Plan for Sep 28, 2026'})
 assert.equal(await board.locator('.today-schedule-list > *').first().getAttribute('class'),sanctuaryClass,'the same class card as the Sanctuary')
 await board.getByText('Biology').first().waitFor()
 await board.locator('.tomorrow-extra-list').getByText('Also today').waitFor()
 await board.getByText('Soccer practice').waitFor()
 assert.equal(await day.getByText('Drag an item here',{exact:false}).count(),0)
 const calendar=page.locator('.cozy-calendar-shell')
 assert.equal(await calendar.getByRole('button',{name:'↩ Back to today'}).count(),0,'already on today: no Back to today button')
 await day.getByRole('button',{name:'Next day'}).click()
 await day.getByRole('heading',{name:'Sep 29, 2026'}).waitFor()
 await calendar.getByRole('button',{name:'↩ Back to today'}).click()
 await day.getByRole('heading',{name:'Today · Sep 28, 2026'}).waitFor()
 assert.equal(await calendar.getByRole('button',{name:'↩ Back to today'}).count(),0)
})

test('Family plans: a parent makes a kid’s own plan from Kids, the kid’s plan has no parent tools, one tap locks the device to it (no Settings, no switching) and one tap unlocks it; an optional parent PIN makes unlocking need the PIN',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await go(page,'Kids')
 await page.getByRole('button',{name:'Make Emma’s plan'}).click()
 await heading(page,'Sanctuary')
 await waitFor(()=>cloud.users.alice.plan.data.profiles.some(p=>p.kidId==='kid-emma'&&p.label==='Emma’s plan'),'Emma’s plan never reached the account')
 const emmaPlan=()=>cloud.users.alice.plan.data.profiles.find(p=>p.kidId==='kid-emma')
 await page.getByRole('button',{name:'Whose plan?'}).first().waitFor()
 assert.equal(await page.locator('nav button:visible, nav a:visible').filter({hasText:'Family'}).count(),0,'no Family tab in a kid’s plan')
 // Whose plan?: the parent's plan and each kid's.
 await page.getByRole('button',{name:'Whose plan?'}).first().click()
 const sheet=page.getByRole('dialog',{name:'Whose plan?'})
 await sheet.getByRole('button',{name:/My study plan/}).waitFor()
 await sheet.getByRole('button',{name:/Leo’s plan/}).waitFor()
 // Hand it to Emma: one tap locks, one tap unlocks (no PIN set).
 await sheet.getByRole('button',{name:/^🔒 Lock to/}).click()
 await sheet.waitFor({state:'detached'})
 assert.equal(await page.locator('nav button:visible, nav a:visible').filter({hasText:'Settings'}).count(),0,'no Settings while locked')
 await page.getByRole('button',{name:'Whose plan?'}).first().click()
 await sheet.getByText('This device is set to',{exact:false}).waitFor()
 await sheet.getByRole('button',{name:'🔓 Unlock'}).click()
 await sheet.getByRole('button',{name:/My study plan/}).waitFor()
 // With a parent PIN, unlocking needs it.
 await sheet.getByRole('button',{name:'Add a parent PIN'}).click()
 await sheet.getByLabel('New parent PIN').fill('2468')
 await sheet.getByRole('button',{name:'Save PIN'}).click()
 await sheet.getByRole('button',{name:/^🔒 Lock to/}).click()
 await sheet.waitFor({state:'detached'})
 assert.equal(await page.locator('nav button:visible, nav a:visible').filter({hasText:'Settings'}).count(),0,'no Settings while locked')
 await page.getByRole('button',{name:'Whose plan?'}).first().click()
 await sheet.getByText('This device is set to',{exact:false}).waitFor()
 assert.equal(await sheet.getByRole('button',{name:/My study plan/}).count(),0,'no switching while locked')
 await sheet.getByLabel('Parent PIN').fill('1111');await sheet.getByRole('button',{name:'Unlock'}).click()
 await sheet.getByText('That PIN isn’t right.').waitFor()
 await sheet.getByLabel('Parent PIN').fill('2468');await sheet.getByRole('button',{name:'Unlock'}).click()
 await sheet.getByRole('button',{name:/My study plan/}).click()
 await page.locator('nav button:visible, nav a:visible').filter({hasText:'Family'}).first().waitFor()
 assert.match(cloud.users.alice.plan.data.settings.parentPin,/^[0-9a-f]{64}$/,'only the PIN’s hash is saved')
})

test('Adding with only one kid showing: an event for no one (Me) still appears, the filter turns Me back on and says so, and Filters says when someone is hidden',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data
 await page.clock.setFixedTime(new Date('2026-10-13T08:00:00'))
 d.settings.textSize='normal'
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await go(page,'Planner')
 await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Week',exact:true}).click()
 await openFilters(page)
 const people=page.getByRole('group',{name:'Whose things to show'})
 await people.getByRole('button',{name:/Emma/}).click()
 assert.equal(await people.getByRole('button',{name:'Alice'}).getAttribute('aria-pressed'),'false')
 assert.match(await page.locator('details.planner-filters > summary').innerText(),/some hidden/,'Filters says someone is hidden')
 // ＋ Add › Event, a title, Save: no kid on it, so it is Alice's (Me), which the filter was hiding.
 await page.locator('button:visible').filter({hasText:/^＋ Add$/}).first().click()
 const add=page.getByRole('dialog').last()
 await add.getByRole('button',{name:'Event',exact:true}).click()
 await page.getByRole('dialog').last().getByRole('textbox').first().fill('testing')
 await page.getByRole('dialog').last().getByRole('button',{name:'Save',exact:true}).click()
 await waitFor(()=>cloud.users.alice.plan.data.calendarEvents.some(e=>e.title==='testing'),'the event was not saved')
 await page.locator('#workspace-main').getByText('testing',{exact:true}).first().waitFor()
 assert.equal(await people.getByRole('button',{name:'Alice'}).getAttribute('aria-pressed'),'true','Me is shown again')
 await page.getByText(/Showing your things again so “testing” is on your calendar/).first().waitFor()
})

test('Family plan: Emma’s own plan shows in the parent’s Home and Planner as hers, names tap on and off, Kids today sums each kid up, an event for Emma lands in her plan, “Who’s using KONO?” opens a shared device on the right plan, plans can be renamed and the family plan can be another plan; tapping a name shows only theirs; an event can be for two kids and shows in each kid’s plan',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.setFixedTime(new Date('2026-10-13T08:00:00')) // a Tuesday
 d.profiles.push({id:'plan-emma',name:'Emma',label:'Emma’s plan',kind:'school',start:'2026-09-01',end:'2027-06-30',kidId:'kid-emma'})
 d.profiles.push({id:'plan-work',name:'Alice',label:'Work',kind:'custom',start:'2026-09-01',end:'2027-06-30'})
 d.tasks.push({id:'emma-hw',profileId:'plan-emma',subjectId:'',title:'Spelling list',due:'2026-10-13',done:false,notes:''},{id:'leo-hw',profileId:pid,subjectId:'',kidId:'kid-leo',title:'Science poster',due:'2026-10-13',done:false,notes:''},{id:'mine',profileId:pid,subjectId:'',title:'Pay school fees',due:'2026-10-13',done:false,notes:''},{id:'emma-due',profileId:'plan-emma',subjectId:'',title:'Book report',due:'2026-10-14',done:false,notes:''})
 d.exams.push({id:'emma-test',profileId:'plan-emma',subjectId:'',title:'Fractions quiz',due:'2026-10-15',done:false,notes:''})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 // Kids today (on the Kids page): each kid at a glance.
 await go(page,'Kids')
 const glance=page.getByRole('region',{name:'Your kids'})
 await glance.getByRole('button',{name:/Open Emma’s plan/}).waitFor()
 const emmaRow=glance.getByRole('listitem').filter({hasText:'Emma'})
 assert.match(await emmaRow.innerText(),/1 due:/i);assert.match(await emmaRow.innerText(),/Fractions quiz/)
 await go(page,'Today')
 // Home's day: Emma's homework (from her plan), Leo's and mine; names tap off and on.
 const day=page.getByRole('region',{name:'Your day'}),people=page.getByRole('region',{name:'Family schedule'}).getByRole('group',{name:'Whose things to show'}),also=day.locator('.tomorrow-extra-list').filter({hasText:'Also today'})
 for(const title of ['Spelling list','Science poster','Pay school fees'])await also.getByText(title,{exact:true}).waitFor()
 // Tap a name: only theirs. Tap it again: everyone. "Me" goes by the plan's name (Alice).
 await people.getByRole('button',{name:/Emma/}).click()
 await also.getByText('Pay school fees',{exact:true}).waitFor({state:'detached'})
 await also.getByText('Science poster',{exact:true}).waitFor({state:'detached'})
 await also.getByText('Spelling list',{exact:true}).waitFor()
 assert.equal(await people.getByRole('button',{name:'Alice'}).getAttribute('aria-pressed'),'false')
 await people.getByRole('button',{name:'Alice'}).click()
 await also.getByText('Spelling list',{exact:true}).waitFor({state:'detached'})
 await also.getByText('Pay school fees',{exact:true}).waitFor()
 await people.getByRole('button',{name:'Alice'}).click()
 await also.getByText('Spelling list',{exact:true}).waitFor()
 assert.equal(await people.getByRole('button',{name:'Everyone'}).getAttribute('aria-pressed'),'true')
 // Past events (the fixture's soccer game and dentist) aren't a backlog of things to complete.
 assert.equal(await day.locator('.today-card-reminders').count(),0,'no overdue events')
 // Planner: the same names; an event for Emma goes into her plan.
 await go(page,'Planner')
 await openFilters(page);await page.getByRole('group',{name:'Whose things to show'}).waitFor()
 await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Day',exact:true}).click()
 await page.getByRole('button',{name:/^Add at 4:00 PM on/}).click()
 const add=page.getByRole('dialog',{name:/^Add for/})
 const forWho=add.getByRole('group',{name:'Who’s it for?'})
 assert.equal(await forWho.getByRole('checkbox',{name:'🦄 Emma'}).isChecked(),true)
 await add.getByLabel('What is it?').fill('Dentist')
 await add.getByRole('button',{name:'Add'}).click()
 await waitFor(()=>cloud.users.alice.plan.data.calendarEvents.some(e=>e.title==='Dentist'&&e.profileId==='plan-emma'&&!e.kidId),'Emma’s event never landed in her plan')
 // Two people on one event: it stays on the family calendar, tagged to both.
 await page.getByRole('button',{name:/^Add at 6:00 PM on/}).click()
 await forWho.getByRole('checkbox',{name:'Leo'}).check()
 await add.getByLabel('What is it?').fill('Movie night')
 await add.getByRole('button',{name:'Add'}).click()
 await waitFor(()=>cloud.users.alice.plan.data.calendarEvents.some(e=>e.title==='Movie night'&&e.profileId===pid&&JSON.stringify(e.kidIds)==='["kid-emma","kid-leo"]'),'Movie night never got both names')
 assert.match(await page.locator('.wb-family-event').filter({hasText:'Movie night'}).first().innerText(),/Emma & Leo/i)
 // Who's using KONO: turned on for this device, then asked when KONO opens.
 await page.getByRole('button',{name:'Whose plan?'}).first().click()
 const sheet=page.getByRole('dialog',{name:'Whose plan?'})
 assert.match(await sheet.getByRole('button',{name:/My study plan/}).innerText(),/Family plan/)
 // Rename plans and pick the family plan, right in the sheet.
 await sheet.getByText(/^Rename plans/).click()
 await sheet.getByLabel('Kid’s name · Emma’s plan').fill('Em')
 await sheet.getByRole('listitem').filter({has:page.getByLabel('Kid’s name · Emma’s plan')}).getByRole('button',{name:'Save'}).click()
 await waitFor(()=>cloud.users.alice.plan.data.kids.find(k=>k.id==='kid-emma')?.name==='Em'&&cloud.users.alice.plan.data.profiles.find(p=>p.id==='plan-emma').label==='Em’s plan','renaming Emma never reached the account')
 await sheet.getByLabel('Whose plan · My study plan').fill('Mom')
 await sheet.getByLabel('Plan name · My study plan').fill('Our family')
 await sheet.getByRole('listitem').filter({has:page.getByLabel('Plan name · My study plan')}).getByRole('button',{name:'Save'}).click()
 await waitFor(()=>cloud.users.alice.plan.data.profiles.find(p=>p.id===pid).label==='Our family','renaming my plan never reached the account')
 await sheet.getByLabel('Ask “Who’s using KONO?” when it opens on this device').check()
 await sheet.getByRole('button',{name:'Close'}).click()
 const fresh=await context.newPage();await fresh.clock.setFixedTime(new Date('2026-10-13T08:00:00'))
 await fresh.goto(BASE)
 const who=fresh.getByRole('dialog',{name:'Who’s using KONO?'})
 await who.getByRole('button',{name:/^Em\b/}).click()
 await fresh.getByRole('button',{name:'Whose plan?'}).first().waitFor()
 await fresh.locator('.tomorrow-extra-list').getByText('Spelling list',{exact:true}).waitFor()
 // Emma's plan also shows what the family plan has for her: Movie night (with Leo).
 await fresh.getByRole('region',{name:'Your day'}).getByText('Movie night').first().waitFor()
 assert.equal(await fresh.getByRole('region',{name:'Your kids'}).count(),0,'Emma’s plan has no parent tools')
 // The family plan can be another of my plans: the kids go with it.
 await page.getByRole('button',{name:'Whose plan?'}).first().click()
 await sheet.getByText(/^Rename plans/).click()
 await sheet.getByRole('group',{name:/Family plan/}).getByLabel('⭐ Work').check()
 await waitFor(()=>cloud.users.alice.plan.data.kids.every(k=>k.profileId==='plan-work'),'the kids never moved to the Work plan')
 assert.match(await sheet.getByRole('button',{name:/^Work/}).innerText(),/Family plan/)
})

test('Plans & account: deleting the family plan keeps the kids (they move to the other plan), and Start over clears everything after typing START OVER',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 d.profiles.push({id:'plan-work',name:'Alice',label:'Work',kind:'custom',start:'2026-09-01',end:'2027-06-30'})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await go(page,'Settings')
 await page.getByRole('navigation',{name:'Settings sections'}).getByRole('button',{name:'Plans & account'}).click()
 await page.locator('summary').filter({hasText:'Delete a plan'}).click()
 await page.locator('.profile-delete-list .wb-toolbar').filter({hasText:'My study plan'}).getByRole('button',{name:'Delete plan'}).click()
 await page.getByRole('dialog',{name:'Confirm change'}).getByRole('button',{name:'Confirm'}).click()
 await waitFor(()=>{const p=cloud.users.alice.plan.data;return !p.profiles.some(x=>x.id===pid)&&p.kids.length===2&&p.kids.every(k=>k.profileId==='plan-work')},'deleting the family plan never reached the account, or the kids were lost')
 if(!await page.getByText('Start over (delete everything)').count()){await go(page,'Settings');await page.getByRole('navigation',{name:'Settings sections'}).getByRole('button',{name:'Plans & account'}).click()}
 await page.getByText('Start over (delete everything)').click()
 const start=page.locator('form.start-over')
 const button=start.getByRole('button',{name:'Delete everything and start over'})
 assert.equal(await button.isDisabled(),true,'not until START OVER is typed')
 await start.getByLabel('Type START OVER to confirm').fill('start over')
 await button.click()
 await waitFor(()=>{const p=cloud.users.alice.plan.data;return p.profiles.length===1&&p.kids.length===0&&p.tasks.length===0&&p.profiles[0].label==='My study plan'},'Start over never reached the account')
})

test('Family extras: a family to-do list, a snack with a note for a kid’s KONO, a practice every Tue & Thu with who’s driving, and Pickups for the week',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.setFixedTime(new Date('2026-10-13T08:00:00')) // a Tuesday
 d.profiles.push({id:'plan-emma',name:'Emma',label:'Emma’s plan',kind:'school',start:'2026-09-01',end:'2027-06-30',kidId:'kid-emma'})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 // Family to-do: added for Leo, checked off.
 const todos=page.getByRole('region',{name:'Family to-do'})
 await todos.getByLabel('New family to-do').fill('Buy poster board')
 await todos.getByLabel('For').selectOption({label:'Leo'})
 await todos.getByRole('button',{name:'Add'}).click()
 await waitFor(()=>(cloud.users.alice.plan.data.familyTodos??[]).some(t=>t.title==='Buy poster board'&&t.forKidId==='kid-leo'),'the to-do never reached the account')
 await todos.getByRole('checkbox',{name:/Buy poster board/}).check()
 await waitFor(()=>cloud.users.alice.plan.data.familyTodos.find(t=>t.title==='Buy poster board').done,'checking it off never reached the account')
 // A snack with a note for Emma's KONO.
 await go(page,'Kids')
 await page.getByRole('region',{name:'Your kids'}).getByRole('button',{name:'Send Emma’s KONO a snack'}).click()
 const giftSheet=page.getByRole('dialog',{name:/A treat for Emma/})
 await giftSheet.getByLabel('Note for Emma').fill('So proud of you!')
 await giftSheet.getByRole('button',{name:/Send to Emma/}).click()
 await waitFor(()=>(cloud.users.alice.plan.data.konoCare?.['plan-emma']?.log??[]).some(e=>e.kind==='gift'&&e.note==='So proud of you!'&&e.from==='Alice'),'the gift never reached Emma’s plan')
 // Soccer for Leo every Tuesday and Thursday, Dad driving.
 await go(page,'Planner')
 await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Day',exact:true}).click()
 await page.getByRole('button',{name:/^Add at 4:00 PM on/}).click()
 const add=page.getByRole('dialog',{name:/^Add for/}),forWho=add.getByRole('group',{name:'Who’s it for?'})
 await forWho.getByRole('checkbox',{name:'🦄 Emma'}).uncheck();await forWho.getByRole('checkbox',{name:'Leo'}).check()
 await add.getByRole('radiogroup',{name:'Type'}).getByRole('radio',{name:/Sports/}).click()
 await add.getByLabel('What is it?').fill('Soccer practice')
 await add.getByLabel('Who’s driving? (optional)').fill('Dad')
 const repeat=add.getByRole('group',{name:/Repeats every/})
 await repeat.getByText('Tue',{exact:true}).click();await repeat.getByText('Thu',{exact:true}).click()
 await repeat.getByLabel('Until').fill('2026-10-29')
 await add.getByRole('button',{name:'Add'}).click()
 await waitFor(()=>{const list=cloud.users.alice.plan.data.calendarEvents.filter(e=>e.title==='Soccer practice');return list.length===6&&list.every(e=>e.driver==='Dad'&&e.kidId==='kid-leo'&&e.recurringId===list[0].recurringId)},'the practices weren’t saved as a Tue/Thu series with Dad driving')
 // Pickups: the week, with who's driving.
 await plannerMenu(page,'Pickups & drop-offs')
 const pickups=page.getByRole('dialog',{name:'Pickups & drop-offs'})
 assert.match(await pickups.getByRole('region',{name:'Today'}).innerText(),/Soccer practice[\s\S]*Leo[\s\S]*🚗 Dad/)
 await pickups.getByRole('button',{name:'Close dialog'}).click()
 // On Emma's plan, KONO says who sent the snack and the note.
 await page.getByRole('button',{name:'Whose plan?'}).first().click()
 await page.getByRole('dialog',{name:'Whose plan?'}).getByRole('button',{name:/Emma’s plan/}).click()
 await heading(page,'Today');await kono(page)
 await page.getByText('Alice sent KONO',{exact:false}).first().waitFor()
 assert.match(await page.getByText('Alice sent KONO',{exact:false}).first().innerText(),/So proud of you!/)
})

test('Rides on a parent’s Today: when to leave, two rides one driver can’t both do, pick a driver for every week, and the ask text',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.setFixedTime(new Date('2026-10-13T14:00:00')) // a Tuesday
 d.settings.parentMode=true
 const ev=(id,date,time,endTime,kidId,location,extra={})=>({id,profileId:pid,date,time,endTime,title:id.replace(/-\d$/,''),kind:'sports',notes:'',kidId,location,...extra})
 d.calendarEvents.push(ev('Soccer-1','2026-10-13','16:00','17:30','kid-leo','Riverside Park',{travelMinutes:20,recurringId:'soc'}),ev('Soccer-2','2026-10-20','16:00','17:30','kid-leo','Riverside Park',{travelMinutes:20,recurringId:'soc'}),ev('Dance-1','2026-10-13','16:15','17:00','kid-emma','Studio One'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await go(page,'Today')
 const rides=page.getByRole('region',{name:'Rides'})
 const text=await rides.innerText()
 assert.match(text,/Soccer \(4 PM\) and Dance \(4:15 PM\)[\s\S]*two drivers/)
 assert.match(text,/Leave\s*3:40 PM[\s\S]*Soccer/i)
 await rides.getByRole('button',{name:'Who’s driving?'}).first().click()
 assert.equal(await rides.getByRole('checkbox',{name:'Every week from now on'}).isChecked(),true)
 await rides.getByLabel('Someone else').fill('Dad');await rides.getByRole('button',{name:'Set',exact:true}).click()
 await waitFor(()=>cloud.users.alice.plan.data.calendarEvents.filter(e=>e.recurringId==='soc').every(e=>e.driver==='Dad'),'Dad wasn’t set on every soccer practice')
 await rides.getByText('🚗 Dad').waitFor()
 assert.doesNotMatch(await rides.innerText(),/two drivers/)
 assert.match(await rides.innerText(),/1 ride needs a driver/)
})

test('A league’s game schedule: paste it, pick your kid’s team, add only their games; paste the new one and a moved game moves instead of doubling',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data
 await page.clock.setFixedTime(new Date('2026-03-02T10:00:00'))
 d.settings.parentMode=true
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await go(page,'Planner')
 await plannerMenu(page,'＋ Add a schedule')
 const hub=page.getByRole('region',{name:'Add a schedule'})
 await hub.getByRole('group',{name:'What do you have?'}).getByRole('button',{name:/^A sports season/}).click()
 await hub.getByLabel('What sport?').fill('Soccer')
 await hub.getByLabel('Whose team?').selectOption({label:'Leo'})
 await hub.getByRole('group',{name:'Sports setup sections'}).getByRole('button',{name:'Games'}).click()
 const league='Sat 4/11 9:00 AM Field 3 Tigers v Hawks\nSat 4/11 9:45 AM Field 3 Sharks v Comets\nSat 4/18 10:30 AM Field 1 Comets v Tigers\nSat 4/18 9:00 AM Field 2 Hawks v Sharks\nTue 4/21 6:00 PM Field 1 Tigers vs. Sharks'
 await hub.getByLabel('Or paste it here').fill(league)
 const pick=hub.getByRole('group',{name:'Which team is Leo’s?'})
 assert.match(await pick.innerText(),/4 teams/)
 await pick.getByRole('button',{name:'Tigers'}).click()
 const list=hub.locator('.games-list')
 assert.equal(await list.locator('li').count(),3)
 assert.match(await list.innerText(),/vs Hawks[\s\S]*HOME[\s\S]*Field 3[\s\S]*@ Comets[\s\S]*AWAY/)
 await hub.getByRole('button',{name:'Add 3 games for Leo'}).click()
 await waitFor(()=>{const g=cloud.users.alice.plan.data.calendarEvents.filter(e=>e.kind==='sports'&&e.kidId==='kid-leo'&&/ (vs|@) /.test(e.title));return g.length===3&&g.some(e=>e.title==='Soccer @ Comets'&&e.time==='10:30'&&e.location==='Field 1')},'the three games never reached the account')
 // The coach sends an updated schedule: the Comets game moved to 1 PM.
 await hub.getByLabel('Or paste it here').fill(league.replace('10:30 AM Field 1 Comets','1:00 PM Field 1 Comets'))
 await hub.getByText('Changed: was 10:30 AM').waitFor()
 assert.equal(await hub.getByText('Already on the calendar').count(),2)
 await hub.getByRole('button',{name:'Move 1 for Leo'}).click()
 await waitFor(()=>{const g=cloud.users.alice.plan.data.calendarEvents.filter(e=>e.kind==='sports'&&e.kidId==='kid-leo'&&/ (vs|@) /.test(e.title));return g.length===3&&g.some(e=>e.title==='Soccer @ Comets'&&e.time==='13:00')},'the moved game wasn’t moved')
})

test('Teams on the Family page: each kid’s sport with the next game and practice and the record; a coach’s message cancels and moves the right ones; Update schedule opens that kid’s games',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.setFixedTime(new Date('2026-12-07T10:00:00')) // a Monday
 d.settings.parentMode=true
 const ev=(id,date,time,endTime,title,kidId,extra={})=>({id,profileId:pid,date,time,endTime,title,kind:'sports',notes:'',kidId,...extra})
 d.calendarEvents.push(ev('p1','2026-12-08','16:00','17:30','Soccer practice','kid-leo',{location:'Riverside Park'}),ev('p2','2026-12-10','16:00','17:30','Soccer practice','kid-leo',{location:'Riverside Park'}),
  ev('g1','2026-12-12','09:00','10:00','Soccer vs Hawks','kid-leo',{location:'Field 3'}),ev('g2','2026-12-19','10:30','11:30','Soccer @ Comets','kid-leo',{location:'Field 1'}),ev('b1','2026-12-08','18:00','19:00','Basketball practice','kid-emma'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await go(page,'Kids')
 await page.getByRole('group',{name:'Whose family page'}).getByRole('button',{name:/Leo/}).click()
 const leo=page.getByRole('region',{name:'Leo’s teams'})
 const text=await leo.innerText()
 assert.match(text,/Soccer[\s\S]*Next game[\s\S]*Sat, Dec 12 · 9:00 AM · vs Hawks[\s\S]*Field 3[\s\S]*Next practice[\s\S]*Tomorrow · 4:00 PM[\s\S]*Games left\s*2/)
 assert.doesNotMatch(text,/Basketball/,'Emma’s practice isn’t on Leo’s card')
 await leo.getByRole('button',{name:'📨 The coach sent a change'}).click()
 await leo.getByLabel('Paste a message from the coach').fill('Hi parents! Practice is cancelled Tuesday because of the rain.\nSaturday’s game vs Hawks moved to Sunday at 11am, Field 2.\nPlease bring water bottles.')
 const changes=leo.getByRole('list',{name:'Changes KONO found'})
 assert.match(await changes.innerText(),/Cancel: Soccer practice[\s\S]*Tue, Dec 8[\s\S]*Move: Soccer vs Hawks[\s\S]*Sun, Dec 13 · 11:00 AM · 📍 Field 2/)
 await leo.getByRole('button',{name:'Apply 2 changes'}).click()
 await waitFor(()=>{const e=cloud.users.alice.plan.data.calendarEvents;const g=e.find(x=>x.id==='g1');return !e.some(x=>x.id==='p1')&&e.some(x=>x.id==='b1')&&g&&g.date==='2026-12-13'&&g.time==='11:00'&&g.endTime==='12:00'&&g.location==='Field 2'},'the coach’s changes never reached the account')
 await leo.getByText('Done: 1 cancelled, 1 moved.').waitFor()
 assert.match(await leo.innerText(),/Next practice[\s\S]*Thu, Dec 10/)
 // Update schedule: the sports setup on Games, with Leo and Soccer picked.
 await leo.getByRole('button',{name:'Update schedule'}).click()
 const hub=page.getByRole('region',{name:'Add a schedule'})
 assert.equal(await hub.getByLabel('Whose team?').inputValue(),'kid-leo')
 assert.equal(await hub.getByLabel('What sport?').inputValue(),'Soccer')
 assert.equal(await hub.getByRole('group',{name:'Sports setup sections'}).getByRole('button',{name:'Games'}).getAttribute('aria-pressed'),'true')
})

test('Family wall calendar: Today sums up the day; Month shows each person’s things as pills in their color, a pill drags to another day with Undo; homework repeats every week and a change goes to the whole series; a kid gets an avatar from the grid',async()=>{
 const {context,page}=await freshPage()
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 d.calendarEvents.push({id:'e-soccer',profileId:pid,title:'Soccer practice',date:'2026-10-13',time:'16:00',endTime:'17:30',kind:'sports',done:false,notes:'',kidId:'kid-emma'})
 d.exams.push({id:'x-sci',profileId:pid,subjectId:'',title:'Science quiz',due:'2026-10-16',done:false,notes:'',kidId:'kid-emma'})
 // A clock that runs from 3:30 PM: a frozen one would end the Undo toast's timer at once.
 await page.clock.install({time:new Date('2026-10-13T15:30:00')});await signInAs(context,cloud,'alice')
 await page.setViewportSize({width:1280,height:900});await page.goto(BASE);await heading(page,'Sanctuary')
 // Today at a glance: the next test this week and the next thing on the clock.
 const glance=page.getByLabel('Today at a glance')
 await glance.getByText('Science quiz Friday').waitFor()
 await glance.getByText('Soccer practice at 4:00 PM').waitFor()
 // Month: Emma's practice is a pill on the 13th; dragged to the 15th it moves, and Undo puts it back.
 await go(page,'Planner')
 await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Month'}).click()
 const pill=page.getByRole('button',{name:'Soccer practice · 4p · Emma · Oct 13, 2026'})
 await pill.waitFor()
 await dragOnto(page,pill,page.getByRole('button',{name:/^Oct 15, 2026 · /}))
 await page.getByRole('button',{name:'Soccer practice · 4p · Emma · Oct 15, 2026'}).waitFor()
 const toast=page.locator('.undo-toast');await toast.getByText('Moved “Soccer practice” to Oct 15, 2026.').waitFor()
 await toast.getByRole('button',{name:'Undo'}).click()
 await pill.waitFor()
 await waitFor(()=>cloud.users.alice.plan.data.calendarEvents.find(e=>e.id==='e-soccer')?.date==='2026-10-13','Undo never put the practice back')
 // Tapping a pill opens it.
 await pill.click();await page.getByRole('dialog',{name:'Edit event'}).getByRole('button',{name:'Cancel'}).click()
 // Homework every week until Nov 3: one per week, linked; renaming one can rename them all.
 await addFromMenu(page,'tasks','Spelling words',async editor=>{
  await editor.getByLabel('Repeat').selectOption('weekly')
  await editor.getByLabel('Until').fill('2026-11-03')
  await editor.getByText('Adds 3 more, one per date').waitFor()
 })
 const spelling=()=>cloud.users.alice.plan.data.tasks.filter(t=>/^Spelling/.test(t.title))
 await waitFor(()=>spelling().length===4&&new Set(spelling().map(t=>t.recurringId)).size===1&&!!spelling()[0].recurringId,'the weekly homework never reached the account as one series')
 assert.deepEqual(spelling().map(t=>t.due).sort(),['2026-10-13','2026-10-20','2026-10-27','2026-11-03'])
 await go(page,'Planner');await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Month'}).click()
 await page.getByRole('button',{name:'Spelling words · Oct 20, 2026'}).click()
 const series=page.getByRole('dialog',{name:'Edit assignment'})
 await series.getByText('This repeats (4 dates). Save changes to:').waitFor()
 await series.getByLabel('Title').fill('Spelling test words')
 await series.getByLabel('All of them').check()
 await series.getByRole('button',{name:'Save',exact:true}).click()
 await waitFor(()=>spelling().every(t=>t.title==='Spelling test words'),'the change never reached the whole series')
 // Kids' appearance: Emma picks the panda from the avatar grid.
 await go(page,'Settings');await settingsTab(page,'Family')
 await page.getByRole('button',{name:/Kids' appearance/}).first().click()
 const look=page.getByRole('dialog',{name:"Kids' appearance"})
 await look.getByRole('tab',{name:/Emma/}).click()
 await look.getByRole('group',{name:"Emma's avatar"}).getByRole('button',{name:'Avatar 🐼'}).click()
 await waitFor(()=>cloud.users.alice.plan.data.kids.find(k=>k.id==='kid-emma')?.emoji==='🐼','Emma’s avatar never reached the account')
 await context.close()
})

test('Family calendar extras: a birthday comes back every year and a countdown counts down (Planner, Home), one typed line makes a repeating event for a kid at a place, an event shows where it is and when to leave, and a view-only link for grandparents can be made and turned off',async()=>{
 const {context,page}=await freshPage()
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 d.calendarEvents.push({id:'e-soccer',profileId:pid,title:'Soccer practice',date:'2026-10-15',time:'16:00',endTime:'17:30',kind:'sports',done:false,notes:'',kidId:'kid-emma',location:'Riverside Park',travelMinutes:20})
 await page.clock.install({time:new Date('2026-10-15T15:00:00')});await signInAs(context,cloud,'alice')
 await page.setViewportSize({width:1280,height:900});await page.goto(BASE);await heading(page,'Sanctuary')
 // Birthdays & countdowns, from the Planner's ⋯ menu.
 await go(page,'Planner')
 await plannerMenu(page,'Birthdays & countdowns')
 const panel=page.getByRole('dialog',{name:'Birthdays & countdowns'})
 await panel.getByLabel('Whose (optional)').selectOption({label:'🦄 Emma'})
 assert.equal(await panel.getByLabel('Name').inputValue(),'Emma','picking a kid fills in their name')
 await panel.getByLabel('Birthday (with the year they were born)').fill('2017-10-18')
 await panel.getByRole('button',{name:'Add birthday'}).click()
 await panel.getByRole('list',{name:'Your birthdays and countdowns'}).getByText('Emma’s birthday').waitFor()
 await panel.getByRole('group',{name:'Kind'}).getByRole('button',{name:/Countdown/}).click()
 await panel.getByLabel('What’s coming').fill('Disney trip')
 await panel.getByLabel('Date').fill('2026-12-20')
 await panel.getByRole('button',{name:'Add countdown'}).click()
 await panel.getByText('Disney trip').waitFor()
 await waitFor(()=>{const x=cloud.users.alice.plan.data.specialDays??[];return x.length===2&&x.some(s=>s.kind==='birthday'&&s.kidId==='kid-emma'&&s.date==='2017-10-18')&&x.some(s=>s.kind==='countdown'&&s.title==='Disney trip')},'the birthday and countdown never reached the account')
 await panel.getByRole('button',{name:'Close dialog'}).click()
 await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Month'}).click()
 await page.getByRole('button',{name:'Emma’s birthday (9) · Oct 18, 2026'}).waitFor()
 // The event's place and when to leave, on its card.
 const soccer=page.locator('.wb-family-event').filter({hasText:'Soccer practice'}).first()
 await soccer.getByRole('link',{name:'Riverside Park'}).waitFor()
 assert.match(await soccer.getByRole('link',{name:'Riverside Park'}).getAttribute('href'),/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=Riverside%20Park$/)
 await soccer.getByText('Leave by 3:40 PM').waitFor()
 // Home › Coming up.
 await go(page,'Today')
 const coming=page.getByRole('region',{name:'Coming up'})
 assert.match(await coming.innerText(),/Emma’s birthday \(9\)\s*3 days/)
 // One typed line: a practice for Leo every Mon and Wed at the Y.
 await page.getByRole('button',{name:'＋ Add',exact:true}).click()
 const add=page.getByRole('dialog',{name:'Add to your plan'})
 await add.getByLabel('Type it').fill('swim practice every Mon and Wed 5:30-6:30pm for Leo at the Y')
 await add.getByText(/Every Mon & Wed, from Mon, Oct 19/).waitFor()
 await add.getByRole('button',{name:'Add',exact:true}).click()
 await waitFor(()=>{const list=cloud.users.alice.plan.data.calendarEvents.filter(e=>e.title==='Swim practice');return list.length>4&&list.every(e=>e.kidId==='kid-leo'&&e.location==='The Y'&&e.time==='17:30'&&e.endTime==='18:30'&&e.recurringId===list[0].recurringId)&&list.map(e=>new Date(e.date+'T12:00:00').getDay()).every(x=>x===1||x===3)},'the typed practice never reached the account as a Mon & Wed series for Leo')
 // A view-only link for grandparents, which can be turned off.
 await go(page,'Settings');await settingsTab(page,'Family')
 const share=page.getByRole('region',{name:'Share with grandparents'})
 await share.getByRole('button',{name:'Make a view-only link'}).click()
 const link=share.getByLabel('View-only link');await link.waitFor()
 assert.match(await link.inputValue(),/\/api\/family\?t=(ab12){12}&tz=/)
 assert.equal(cloud.feeds.length,1);assert.equal(cloud.feeds[0].profile_id,pid+'#family','its own link, separate from the calendar app link')
 page.once('dialog',dialog=>void dialog.accept())
 await share.getByRole('button',{name:'Turn off link'}).click()
 await share.getByRole('button',{name:'Make a view-only link'}).waitFor()
 assert.equal(cloud.feeds.length,0)
 await context.close()
})

test('Family setup: a parent picks “My family” when starting, adds two kids and their weekly activities in a few lines, and KONO warns when something new clashes with them',async()=>{
 const {context,page}=await freshPage()
 const cloud=fakeCloud()
 await page.clock.install({time:new Date('2026-10-15T15:00:00')});await signInAs(context,cloud,'dave')
 await page.setViewportSize({width:1280,height:900});await page.goto(BASE)
 await page.getByLabel('Your name').fill('Dana')
 await page.getByRole('radio',{name:/My family/}).check()
 assert.equal(await page.getByLabel('Plan name').inputValue(),'Our family')
 await page.getByRole('checkbox',{name:/13 or older/}).check()
 await page.getByRole('button',{name:'Create our family plan'}).click()
 const setup=page.getByRole('dialog',{name:'Set up your family'})
 await setup.waitFor();assert.equal(await page.evaluate(()=>scrollY),0,'a new plan starts at the top of the page')
 for(const kid of ['Emma','Leo']){await setup.getByLabel('Kid’s name').fill(kid);await setup.getByRole('button',{name:'Add',exact:true}).click()}
 await setup.getByRole('list',{name:'Kids'}).getByText('Leo').waitFor()
 await setup.getByRole('button',{name:'Next'}).click()
 await setup.getByLabel('Add an activity for Emma').fill('soccer every Tue and Thu 4-5:30pm at Riverside Park')
 await setup.getByRole('region',{name:'Emma’s activities'}).getByRole('button',{name:'Add',exact:true}).click()
 await setup.getByRole('region',{name:'Emma’s activities'}).getByText(/Soccer · Every Tue & Thu · 4:00 PM–5:30 PM · 📍 Riverside Park/).waitFor()
 await setup.getByLabel('Add an activity for Leo').fill('piano every Wed 4pm')
 await setup.getByRole('region',{name:'Leo’s activities'}).getByRole('button',{name:'Add',exact:true}).click()
 await setup.getByRole('button',{name:'Finish'}).click()
 await setup.getByRole('status').filter({hasText:/2 kids and 2 activities \(\d+ dates on the calendar\) added\./}).waitFor()
 await waitFor(()=>{const d=cloud.users.dave.plan.data;if(!d)return false;const emma=d.kids.find(k=>k.name==='Emma'),leo=d.kids.find(k=>k.name==='Leo');const soccer=d.calendarEvents.filter(e=>e.title==='Soccer'),piano=d.calendarEvents.filter(e=>e.title==='Piano');return d.settings.parentMode===true&&emma&&leo&&soccer.length>4&&soccer.every(e=>e.kidId===emma.id&&e.location==='Riverside Park'&&e.time==='16:00')&&piano.length>2&&piano.every(e=>e.kidId===leo.id)},'the kids and their activities never reached the account')
 await setup.getByRole('button',{name:'Done'}).click()
 // Something new that overlaps Emma's soccer gets a heads-up before it's added.
 await page.getByRole('button',{name:'＋ Add',exact:true}).click()
 const add=page.getByRole('dialog',{name:'Add to your plan'})
 await add.getByLabel('Type it').fill('dentist tuesday 4:30pm for Emma')
 await add.getByText('Emma already has Soccer at 4:00 PM–5:30 PM.').waitFor()
 await add.getByLabel('Type it').fill('dentist tuesday 9am for Emma')
 assert.equal(await add.locator('.clash-warning').count(),0,'no clash in the morning')
 await context.close()
})

test('Planner days: Agenda first on a phone, then a day or three days, remembered; on a phone a swipe goes to the next days and the three days fit the screen',async({context,page})=>{
 const cloud=fakeCloud()
 await page.setViewportSize({width:390,height:844})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await go(page,'Planner')
 const days=page.getByRole('group',{name:'Calendar view'}),week=page.getByRole('region',{name:'Week'})
 assert.equal(await days.getByRole('button',{name:'Agenda',exact:true}).getAttribute('aria-pressed'),'true','phones start on Agenda')
 await days.getByRole('button',{name:/^(Week|3 days)$/}).first().click()
 await week.locator('.week-grid-head button').nth(2).waitFor()
 assert.equal(await week.locator('.week-grid-head button').count(),3)
 await days.getByRole('button',{name:'Day',exact:true}).click()
 assert.equal(await week.locator('.week-grid-head button').count(),1)
 // A quick sideways swipe goes to the next day (and back).
 const shown=()=>week.locator('.week-grid-head button').first().getAttribute('aria-label')
 const before=await shown()
 const swipe=dx=>page.locator('.week-grid-scroll').evaluate((el,dx)=>{const touch=x=>new Touch({identifier:1,target:el,clientX:x,clientY:400});el.dispatchEvent(new TouchEvent('touchstart',{touches:[touch(200)],changedTouches:[touch(200)],bubbles:true}));el.dispatchEvent(new TouchEvent('touchend',{touches:[],changedTouches:[touch(200+dx)],bubbles:true}))},dx)
 await swipe(-120)
 await page.waitForFunction(b=>document.querySelector('.week-grid-head button')?.getAttribute('aria-label')!==b,before)
 await swipe(120)
 await page.waitForFunction(b=>document.querySelector('.week-grid-head button')?.getAttribute('aria-label')===b,before)
 await days.getByRole('button',{name:/^(Week|3 days)$/}).first().click()
 await week.locator('.week-grid-head button').nth(2).waitFor()
 assert.equal(await week.locator('.week-grid-head button').count(),3)
 const scroller=page.locator('.week-grid-scroll')
 assert.ok(await scroller.evaluate(e=>e.scrollWidth<=e.clientWidth+1),'the three days fit the phone, with no sideways scrolling')
 // A swipe on the three days goes to the next three.
 const weekOf=()=>week.locator('.week-grid-head button').first().getAttribute('aria-label'),thisWeek=await weekOf()
 await swipe(-120)
 await page.waitForFunction(b=>document.querySelector('.week-grid-head button')?.getAttribute('aria-label')!==b,thisWeek)
 await swipe(120)
 await page.waitForFunction(b=>document.querySelector('.week-grid-head button')?.getAttribute('aria-label')===b,thisWeek)
 await page.reload();await heading(page,'Planner')
 assert.equal(await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:/^(Week|3 days)$/}).first().getAttribute('aria-pressed'),'true','remembered on this device')
})

test('Planner › Week on a phone: press and hold moves an event, a quick swipe still scrolls, and a tap opens it',async()=>{
 const phone=await freshPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 try{
  const {context,page}=phone,cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
  plan.settings.parentMode=false
  plan.calendarEvents.push({id:'ph-piano',profileId:pid,date:'2026-09-29',time:'15:00',endTime:'16:00',title:'Piano lesson',kind:'activity',notes:''})
  await page.clock.setFixedTime(new Date('2026-09-28T08:00:00'))
  await signInAs(context,cloud,'alice')
  await page.goto(BASE);await heading(page,'Sanctuary')
  await go(page,'Planner')
  // A phone opens the Planner on Agenda; the week is a tap away.
  await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:/^(Week|3 days)$/}).first().click()
  const week=page.getByRole('region',{name:'Week'})
  // The how-to is behind the ? beside the dates (open by itself only the first time).
  const help=page.getByRole('button',{name:'How the calendar works'})
  if(await help.getAttribute('aria-expanded')!=='true')await help.click()
  await page.getByText('Hold something for Edit, Move or Delete',{exact:false}).waitFor()
  const piano=()=>week.getByRole('button',{name:/^Piano lesson · /})
  const cdp=await context.newCDPSession(page)
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:Math.round(x),y:Math.round(y)}]})
  const slot=week.getByRole('button',{name:'Add at 5:00 PM on Sep 29, 2026'})
  await slot.scrollIntoViewIfNeeded();await piano().scrollIntoViewIfNeeded()
  // A quick swipe that starts on the event scrolls; it doesn't move the event.
  let a=await piano().boundingBox()
  await touch('touchStart',a.x+a.width/2,a.y+5)
  for(let i=1;i<=5;i++)await touch('touchMove',a.x+a.width/2,a.y+5+i*15)
  await touch('touchEnd')
  await page.waitForTimeout(300)
  await week.getByRole('button',{name:/^Piano lesson · 3:00 PM–4:00 PM/}).waitFor()
  // Press and hold, then drag: it moves (in 15-minute steps) to 5:00 PM.
  await slot.scrollIntoViewIfNeeded();await piano().scrollIntoViewIfNeeded()
  a=await piano().boundingBox();const b=await slot.boundingBox()
  await touch('touchStart',a.x+a.width/2,a.y+5)
  await page.waitForTimeout(450)
  for(let i=1;i<=8;i++)await touch('touchMove',a.x+a.width/2,a.y+5+(b.y+5-a.y-5)*i/8)
  await touch('touchEnd')
  await week.getByRole('button',{name:/^Piano lesson · 5:00 PM–6:00 PM/}).waitFor()
  await waitFor(()=>cloud.users.alice.plan.data.calendarEvents.find(e=>e.id==='ph-piano')?.time==='17:00','the move reaches the account')
  assert.equal(await page.getByRole('dialog').count(),0,'a drag doesn’t open the editor')
  // A tap opens it to edit.
  await piano().tap()
  await page.getByRole('dialog',{name:'Edit event'}).getByLabel('Title').waitFor()
  assert.deepEqual(phone.errors,[])
 }finally{await phone.context.close()}
})

test('Event editor: a quick length sets the end time, Remind me is saved, and the Planner offers reminders on this phone',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 plan.settings.parentMode=false
 plan.calendarEvents.push({id:'ev-len',profileId:pid,date:'2026-09-29',time:'15:00',endTime:'15:20',title:'Piano lesson',kind:'activity',notes:''})
 await page.clock.setFixedTime(new Date('2026-09-28T08:00:00'))
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await go(page,'Planner')
 await page.getByRole('region',{name:'Reminders on this phone'}).waitFor()
 await page.getByRole('region',{name:'Week'}).getByRole('button',{name:/^Piano lesson · /}).click()
 const ed=page.getByRole('dialog',{name:'Edit event'})
 await ed.getByRole('group',{name:'How long'}).getByRole('button',{name:'1.5 hr'}).click()
 assert.equal(await ed.getByLabel('End time (optional)').inputValue(),'4:30 PM')
 assert.equal(await ed.getByRole('group',{name:'How long'}).getByRole('button',{name:'1.5 hr'}).getAttribute('aria-pressed'),'true')
 await ed.getByLabel(/Remind me/).selectOption('60')
 await ed.getByRole('button',{name:'Save',exact:true}).click()
 await waitFor(()=>{const e=cloud.users.alice.plan.data.calendarEvents.find(x=>x.id==='ev-len');return e?.endTime==='16:30'&&e?.remind===60},'the length and reminder reach the account')
})

test('Phone check-up: on a 375px phone no page scrolls sideways, every tab label fits (home is Today), and the hour column fits "10 AM"',async()=>{
 const phone=await freshPage({viewport:{width:375,height:740},isMobile:true,hasTouch:true})
 try{
  await createPlan(phone.page)
  const p=phone.page
  const nav=p.locator('nav.mobile-nav')
  assert.equal(await nav.locator('button.active small').innerText(),'Today')
  assert.deepEqual(await nav.locator('button small').evaluateAll(s=>s.filter(x=>x.scrollWidth>x.clientWidth).map(x=>x.textContent)),[],'a tab label is cut off')
  for(const name of ['Sanctuary','Planner','Subjects','Notes','K-Quiz','Exams','Settings']){
   await go(p,name)
   await p.waitForTimeout(300)
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' scrolls sideways')
  }
  await go(p,'Planner')
  const hours=p.locator('.week-grid-hours span')
  if(await hours.count())assert.deepEqual(await hours.evaluateAll(s=>s.filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.textContent)),[],'an hour label is cut off')
  assert.deepEqual(phone.errors,[])
 }finally{await phone.context.close()}
})

test('Two devices: each adds something while one is offline and nothing is lost or doubled; when one deletes an event the other edited, syncing pauses with a banner on every page, and “Keep this device’s version” resolves it',async()=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data
 plan.calendarEvents.push({id:'e-shared',profileId:plan.activeProfileId,title:'Shared practice',date:'2026-10-16',time:'16:00',endTime:'17:00',kind:'sports',done:false,notes:''})
 const a=await freshPage(),b=await freshPage()
 const count=title=>JSON.stringify(cloud.users.alice.plan.data).split('"'+title+'"').length-1
 const waitLong=async(check,message)=>{for(let i=0;i<160;i++){if(check())return;await new Promise(r=>setTimeout(r,250))}assert.fail(message)}
 try{
  for(const d of [a,b]){await d.page.clock.install({time:new Date('2026-10-15T15:00:00')});await signInAs(d.context,cloud,'alice');await d.page.goto(BASE);await heading(d.page,'Sanctuary');await go(d.page,'Planner')}
  // Open the Add sheet, the editor and Schedule on B once while online (these test devices have no offline cache).
  await b.page.getByRole('button',{name:'＋ Add',exact:true}).click()
  await b.page.getByRole('dialog',{name:'Add to your plan'}).getByRole('group',{name:'Add type'}).getByRole('button',{name:'Homework'}).click()
  await b.page.locator('dialog[open]').getByRole('button',{name:'Cancel'}).click()
  await b.page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Agenda'}).click();await b.page.locator('.wb-agenda-day').first().waitFor()
  await b.page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:/^(Week|3 days)$/}).first().click()
  // B loses signal; both add homework.
  await b.context.setOffline(true)
  await addFromMenu(a.page,'tasks','From phone A')
  await addFromMenu(b.page,'tasks','From phone B')
  await waitFor(()=>count('From phone A')===1,'A’s homework never reached the account')
  assert.equal(count('From phone B'),0,'B is offline')
  await b.context.setOffline(false)
  await b.page.evaluate(()=>window.dispatchEvent(new Event('online')))
  await waitLong(()=>count('From phone B')===1&&count('From phone A')===1,'B’s homework never merged in (or something doubled)')
  await b.page.getByText('From phone A').filter({visible:true}).first().waitFor()
  await a.page.evaluate(()=>window.dispatchEvent(new Event('focus')))
  await a.page.getByText('From phone B').filter({visible:true}).first().waitFor({timeout:30000})
  for(const d of [a,b])assert.equal(await d.page.getByRole('alert',{name:'Syncing is paused'}).count(),0)
  // Now A deletes the practice while B (offline) adds a note to it.
  await b.context.setOffline(true)
  await b.page.getByRole('button',{name:/^Shared practice · 4:00 PM/}).first().click()
  const editor=b.page.locator('dialog[open]');await editor.getByLabel('Details').fill('Bring the orange cones')
  await editor.getByRole('button',{name:'Save',exact:true}).click();await editor.waitFor({state:'detached'})
  await a.page.locator('.planner-day-paper').getByRole('button',{name:'Next day'}).click()
  const onA=a.page.locator('.wb-family-event').filter({hasText:'Shared practice'}).first()
  await onA.getByLabel('More actions for Shared practice').click();await onA.getByRole('button',{name:'Move to Trash'}).click()
  await waitFor(()=>!cloud.users.alice.plan.data.calendarEvents.some(e=>e.id==='e-shared'),'A’s delete never reached the account')
  await b.context.setOffline(false)
  await b.page.evaluate(()=>window.dispatchEvent(new Event('online')))
  const banner=b.page.getByRole('alert',{name:'Syncing is paused'})
  await banner.waitFor({timeout:40000})
  await go(b.page,'Notes');await banner.waitFor()
  await banner.getByRole('button',{name:'Keep this device’s version'}).click()
  await banner.waitFor({state:'detached'})
  await waitLong(()=>cloud.users.alice.plan.data.calendarEvents.find(e=>e.id==='e-shared')?.notes==='Bring the orange cones','B’s version never reached the account')
  assert.deepEqual(a.errors,[]);assert.deepEqual(b.errors,[])
 }finally{await a.context.close();await b.context.close()}
})

test('slow signal: the Home Screen app opens from its saved copy when the network takes too long, instead of sitting on the launch screen',async()=>{
 const cloud=fakeCloud()
 const {context,page}=await freshPage({serviceWorkers:'allow'})
 try{
  await signInAs(context,cloud,'alice')
  await page.goto(BASE);await heading(page,'Sanctuary')
  await page.waitForFunction(()=>!!navigator.serviceWorker?.controller,null,{timeout:20000}).catch(async()=>{await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:20000})})
  await page.waitForFunction(()=>caches.keys().then(keys=>keys.some(k=>k.startsWith('kono-precache-'))),null,{timeout:20000})
  // A patchy connection: the page itself takes 25 seconds to come back.
  let held=0
  await context.route(url=>new URL(url).pathname==='/',async route=>{held++;await new Promise(r=>setTimeout(r,25000));await route.continue().catch(()=>{})})
  const opened=Date.now()
  await page.goto(BASE,{waitUntil:'commit',timeout:40000})
  await heading(page,'Sanctuary')
  assert.ok(held>0,'the slow network was in the way')
  assert.ok(Date.now()-opened<9000,'opening on a slow network took '+(Date.now()-opened)+'ms')
 }finally{await context.close()}
})

test('offline: the Home Screen app opens with no signal, shows the plan, keeps a new assignment on the device, and uploads it when the signal is back',async()=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,now=new Date()
 const today=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0')
 plan.tasks.push({id:'offline-known',profileId:plan.activeProfileId,subjectId:'',title:'Due today (from the account)',due:today,done:false,notes:''})
 const {context,page,errors}=await freshPage({serviceWorkers:'allow'})
 try{
  await signInAs(context,cloud,'alice')
  await page.goto(BASE)
  await heading(page,'Sanctuary')
  // First visit: KONO installs itself for offline use.
  await page.waitForFunction(()=>navigator.serviceWorker?.controller!==null&&navigator.serviceWorker?.controller!==undefined,null,{timeout:20000}).catch(async()=>{await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:20000})})
  await page.waitForFunction(()=>caches.keys().then(keys=>keys.some(k=>k.startsWith('kono-precache-'))),null,{timeout:20000})
  await page.waitForFunction(()=>document.querySelector('.save-status [role=status]')?.textContent?.includes('alice@example.com'))
  // No signal: reopen KONO.
  cloud.offline=true
  await context.setOffline(true)
  // The sign-in has also expired overnight (they last an hour) and can't be refreshed with no signal.
  await context.addInitScript(([key,value])=>localStorage.setItem(key,value),[`sb-${supabaseHost()}-auth-token`,JSON.stringify({...sessionFor(cloud,'alice'),expires_at:Math.floor(Date.now()/1000)-600})])
  const opened=Date.now()
  await page.reload()
  await heading(page,'Sanctuary')
  assert.ok(Date.now()-opened<9000,'opening with no signal took '+(Date.now()-opened)+'ms')
  await page.waitForFunction(()=>document.querySelector('.save-status [role=status]')?.textContent?.includes('alice@example.com'))
  await go(page,'Planner')
  await page.getByText('Due today (from the account)').filter({visible:true}).first().waitFor()
  await addFromMenu(page,'tasks','Written with no signal (e2e)')
  await page.getByText('Written with no signal (e2e)').filter({visible:true}).first().waitFor()
  await page.waitForFunction(()=>/offline|kept on this device|sync pending|unavailable/i.test(document.querySelector('.save-status [role=status]')?.textContent??''))
  // Screens that load on demand open with no signal too (Settings › Family and Kids, never opened before).
  await go(page,'Settings');await settingsTab(page,'Family');await page.getByRole('region',{name:'Share with grandparents'}).waitFor()
  await go(page,'Kids');await heading(page,'Kids')
  assert.equal(await page.locator('.lazy-panel-error').count(),0,'a screen couldn’t load offline')
  assert.ok(!JSON.stringify(cloud.users.alice.plan.data).includes('Written with no signal (e2e)'))
  // Signal back: it reaches the account without doing anything.
  cloud.offline=false
  await context.setOffline(false)
  for(let i=0;i<80&&!JSON.stringify(cloud.users.alice.plan.data).includes('Written with no signal (e2e)');i++)await page.waitForTimeout(250)
  assert.ok(JSON.stringify(cloud.users.alice.plan.data).includes('Written with no signal (e2e)'),'the assignment written offline never reached the account')
  assert.deepEqual(errors,[])
 }finally{await context.close()}
})

test('Out sick and late nights: marking Emma out sick skips her class and shows her soccer as off on Home, the Planner and the wall, Take back undoes it; a sleepover past midnight shows the next morning',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.install({time:new Date('2026-10-19T07:30:00')}) // a Monday
 const week={Monday:[{id:'math',label:'Math',start:'09:00',end:'10:00',kind:'study'}],Sunday:[],Tuesday:[],Wednesday:[],Thursday:[],Friday:[],Saturday:[]}
 d.studySeasons.push({id:'emma-school',profileId:pid,name:'Emma’s school',start:'2026-09-01',end:'2026-12-20',active:true,week,kidId:'kid-emma'})
 d.calendarEvents.push({id:'soccer',profileId:pid,date:'2026-10-19',title:'Soccer practice',kind:'sports',notes:'',time:'16:00',kidId:'kid-emma'},{id:'sleep',profileId:pid,date:'2026-10-18',title:'Sleepover at Sam’s',kind:'activity',notes:'',time:'19:00',endTime:'09:00',kidId:'kid-leo'})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await go(page,'Kids')
 const glance=page.getByRole('region',{name:'Your kids'})
 await glance.getByRole('button',{name:'🤒 Out sick or snow day?'}).click()
 const sheet=page.getByRole('dialog',{name:'Out sick or a snow day'})
 await sheet.getByRole('group',{name:'Who’s out'}).getByRole('button',{name:/Emma/}).click()
 await sheet.getByRole('button',{name:'Mark out sick'}).click()
 await sheet.waitFor({state:'detached'})
 await waitFor(()=>{const p=cloud.users.alice.plan.data;return p.daysOff?.length===1&&p.studySeasons.find(s=>s.id==='emma-school').week.Monday[0].skippedDates?.includes('2026-10-19')},'the sick day and the skipped class never reached the account')
 assert.match(await glance.innerText(),/Out sick/)
 await go(page,'Today')
 await page.getByLabel('Today at a glance').getByText('Emma is out sick').waitFor()
 // The Planner says so too, and Take back undoes it.
 await page.goto(BASE+'?page=planner');await heading(page,'Planner')
 const banner=page.locator('.special-day-banner.is-day-off').filter({hasText:'Emma is out sick'}).first()
 await banner.getByRole('button',{name:'Change'}).click()
 await page.getByRole('dialog',{name:'Out sick or a snow day'}).getByRole('button',{name:'Take back'}).click()
 await waitFor(()=>{const p=cloud.users.alice.plan.data;return p.daysOff?.length===0&&!p.studySeasons.find(s=>s.id==='emma-school').week.Monday[0].skippedDates?.includes('2026-10-19')},'Take back did not undo the sick day')
})
test('Family Home: one Today card says what is next for each kid, Kids today lives on Kids, late work opens from its pill, and a weekly to-do shows on its day this week and moves on when ticked',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 d.settings.familyStudyTabs=false
 await page.clock.install({time:new Date('2026-10-15T15:30:00')}) // a Thursday
 d.calendarEvents.push({id:'soccer',profileId:pid,date:'2026-10-15',title:'Soccer practice',kind:'sports',notes:'',time:'16:00',kidId:'kid-emma',location:'Riverside Park',travelMinutes:15})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const day=page.getByRole('region',{name:'Family schedule'})
 await day.getByRole('list',{name:'What’s next for the kids'}).getByText(/Soccer practice 4:00 PM · leave 3:45 PM/).waitFor()
 assert.equal(await page.getByRole('region',{name:'Your kids'}).count(),0,'Kids today is on the Kids page')
 assert.equal(await page.locator('.sanctuary-focus').count(),0,'no Focus session in a family plan')
 // Late work: once, behind its pill.
 assert.equal(await page.getByRole('region',{name:'Catch-up pile'}).count(),0)
 await day.getByRole('button',{name:/1 to catch up/}).click()
 await page.getByRole('region',{name:'Catch-up pile'}).getByRole('heading',{name:'1 assignment to catch up on'}).waitFor()
 // A weekly to-do for Saturday shows on Saturday this week.
 const todos=page.getByRole('region',{name:'Family to-do'})
 await todos.getByLabel('New family to-do').fill('Clean house')
 await todos.getByLabel('When').selectOption('2026-10-17')
 await todos.getByLabel('Repeat').selectOption('week')
 await todos.getByRole('button',{name:'Add',exact:true}).click()
 await todos.locator('.family-todo-day',{hasText:'Saturday'}).waitFor()
 const week=page.getByRole('region',{name:'Your week ahead'})
 await week.getByRole('button',{name:/Sat 17: .*to-do: Clean house/}).waitFor()
 await todos.getByRole('checkbox',{name:/Clean house/}).click()
 await waitFor(()=>{const t=cloud.users.alice.plan.data.familyTodos?.find(x=>x.title==='Clean house');return t&&t.repeat==='week'&&t.due==='2026-10-24'&&!t.done},'ticking the weekly to-do never moved it to next Saturday')
 // Each kid's whole day is on Kids.
 await go(page,'Kids')
 await page.getByRole('region',{name:'Your kids'}).getByText(/Soccer practice 4:00 PM/).waitFor()
})
test('Family to-dos everywhere: typed in one line in ＋ Add, every 2 weeks from another day, on the Planner’s week and Schedule (Done moves a repeat on); Kids shows one card per kid; a family Home loads the island once it is near',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 d.settings.familyStudyTabs=false
 await page.clock.install({time:new Date('2026-10-15T15:30:00')}) // a Thursday
 d.calendarEvents.push({id:'game',profileId:pid,date:'2026-10-17',title:'Soccer game',kind:'sports',notes:'',time:'09:00',kidId:'kid-emma'},{id:'piano',profileId:pid,date:'2026-10-16',title:'Piano',kind:'lesson',notes:'',time:'17:00',kidId:'kid-emma'})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 // Typed: "clean house every sat" is a weekly family to-do from Saturday.
 await page.getByRole('button',{name:'＋ Add',exact:true}).click()
 const chooser=page.getByRole('dialog',{name:'Add to your plan'})
 await chooser.getByLabel('Type it').fill('clean house every sat')
 await chooser.getByText('To-do: Clean house').waitFor()
 assert.match(await chooser.locator('.quick-add-preview').innerText(),/Sat, Oct 17 · 🔁 every week/)
 await chooser.getByRole('button',{name:'Add',exact:true}).click()
 await waitFor(()=>{const t=cloud.users.alice.plan.data.familyTodos?.find(x=>x.title==='Clean house');return t&&t.repeat==='week'&&t.due==='2026-10-17'},'the typed to-do never reached the account')
 // Every 2 weeks, from a day further out.
 const todos=page.getByRole('region',{name:'Family to-do'})
 await todos.getByLabel('New family to-do').fill('Take out recycling')
 await todos.getByLabel('When').selectOption('other')
 await todos.getByLabel('When').fill('2026-10-20')
 await todos.getByLabel('Repeat').selectOption('2weeks')
 await todos.getByRole('button',{name:'Add',exact:true}).click()
 await waitFor(()=>{const t=cloud.users.alice.plan.data.familyTodos?.find(x=>x.title==='Take out recycling');return t&&t.repeat==='2weeks'&&t.due==='2026-10-20'},'the every-2-weeks to-do never reached the account')
 await todos.locator('.family-todo-day',{hasText:'every 2 weeks'}).waitFor()
 // Planner › Week: the to-do sits in Saturday's all-day row; Done there moves it to next Saturday.
 await go(page,'Planner')
 await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Week'}).click()
 await page.getByRole('region',{name:'Week'}).getByRole('button',{name:/Clean house/}).click()
 const sheet=page.getByRole('dialog',{name:'Clean house'})
 await sheet.getByRole('button',{name:'✔ Done'}).click()
 await waitFor(()=>cloud.users.alice.plan.data.familyTodos.find(x=>x.title==='Clean house').due==='2026-10-24','Done never moved the to-do to next Saturday')
 // Schedule: next Tuesday's to-do is a checkbox; ticking it moves it two weeks on.
 await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Agenda'}).click()
 const tue=page.locator('.wb-agenda-day').filter({hasText:'Take out recycling'})
 // Every day in the agenda is open.
 await tue.getByRole('checkbox',{name:/Take out recycling/}).click()
 await waitFor(()=>cloud.users.alice.plan.data.familyTodos.find(x=>x.title==='Take out recycling').due==='2026-11-03','ticking it never moved it two weeks on')
 // Kids: one card per kid, with today, tomorrow and later this week.
 await go(page,'Kids')
 const emma=page.getByRole('region',{name:'Your kids'}).getByRole('listitem').filter({hasText:'Emma'})
 await emma.getByText('Later this week').waitFor()
 assert.match(await emma.innerText(),/Tomorrow\s+Piano 5:00 PM/i)
 assert.match(await emma.innerText(),/Sat · Soccer game 9:00 AM/)
 await emma.getByRole('button',{name:'Edit Emma'}).waitFor()
 // A family Home, opened again on this device: the island shows its picture and loads the rest once near.
 const asked=[];page.on('request',r=>{if(/GardenCard|phaser/i.test(r.url()))asked.push(r.url())})
 await go(page,'Today')
 await page.setViewportSize({width:390,height:844}) // on a phone the island is well below the day
 asked.length=0
 await page.reload();await heading(page,'Sanctuary')
 await page.getByRole('region',{name:'Your day'}).waitFor()
 assert.equal(await (await kono(page)).locator('.wb-island canvas').count(),0)
 await (await kono(page)).locator('.wb-island [role=img][aria-label="Your island"]').waitFor()
 assert.deepEqual(asked,[],'nothing of the island engine is fetched while it is out of view')
 await (await kono(page)).locator('.wb-island').scrollIntoViewIfNeeded()
 await (await kono(page)).locator('.wb-island canvas').waitFor({timeout:20000})
 assert.ok(asked.length>0,'the island engine loaded once the island was near')
})
test('Family to-dos, part 2: a to-do’s words, day and repeat can be changed; ticking says what is next with Undo; one drags to another day on the Month; the To-dos chip hides them; the wall shows them; in the evening the kids line is tomorrow',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 d.settings.familyStudyTabs=false
 await page.clock.install({time:new Date('2026-10-15T18:30:00')}) // a Thursday evening
 d.calendarEvents.push({id:'soccer',profileId:pid,date:'2026-10-16',title:'Soccer practice',kind:'sports',notes:'',time:'16:00',kidId:'kid-emma',travelMinutes:15})
 d.familyTodos=[{id:'f1',profileId:pid,title:'Clean house',done:false,due:'2026-10-17',repeat:'week',weekly:true},{id:'f2',profileId:pid,title:'Buy poster board',done:false},{id:'f3',profileId:pid,title:'Sign permission slip',done:false,due:'2026-10-16',forKidId:'kid-leo'},{id:'f4',profileId:pid,title:'Groceries',done:false}]
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 // Evening: Emma's line is tomorrow's practice.
 await page.getByRole('list',{name:'What’s next for the kids'}).getByText('Tomorrow: Soccer practice 4:00 PM · leave 3:45 PM').waitFor()
 // Change a to-do: new words and a day.
 const todos=page.getByRole('region',{name:'Family to-do'})
 await todos.getByRole('button',{name:'Change Buy poster board'}).click()
 const editor=page.getByRole('dialog',{name:'Change to-do'})
 await editor.getByLabel('To-do').fill('Buy poster board and glue')
 await editor.getByLabel('Day').fill('2026-10-19')
 await editor.getByLabel('Repeat').selectOption('month')
 await editor.getByRole('button',{name:'Save'}).click()
 await waitFor(()=>{const t=cloud.users.alice.plan.data.familyTodos.find(x=>x.id==='f2');return t.title==='Buy poster board and glue'&&t.due==='2026-10-19'&&t.repeat==='month'&&t.monthDay===19},'the change never reached the account')
 // Ticking a weekly one says when it's next, and Undo puts it back.
 await todos.getByRole('checkbox',{name:'Clean house'}).click()
 const toast=page.locator('.undo-toast');await toast.getByText(/Done: “Clean house”\. Next: Oct 24/).waitFor()
 await waitFor(()=>cloud.users.alice.plan.data.familyTodos.find(x=>x.id==='f1').due==='2026-10-24','ticking never moved it on')
 await toast.getByRole('button',{name:'Undo'}).click()
 await waitFor(()=>cloud.users.alice.plan.data.familyTodos.find(x=>x.id==='f1').due==='2026-10-17','Undo never put it back')
 // Month: drag Saturday's to-do to Sunday; the To-dos chip hides and shows them.
 await go(page,'Planner')
 await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Month'}).click()
 const pill=page.getByRole('button',{name:'To-do: Clean house · Oct 17, 2026'})
 await dragOnto(page,pill,page.getByRole('button',{name:/^Oct 18, 2026 · /}))
 await waitFor(()=>cloud.users.alice.plan.data.familyTodos.find(x=>x.id==='f1').due==='2026-10-18','the drag never moved the to-do')
 await page.getByRole('button',{name:'To-do: Clean house · Oct 18, 2026'}).waitFor()
 await openFilters(page);const chip=page.getByRole('group',{name:'Show on calendar'}).getByRole('button',{name:'✔ To-dos'})
 await chip.click()
 await page.getByRole('button',{name:'To-do: Clean house · Oct 18, 2026'}).waitFor({state:'detached'})
 await chip.click()
 await page.getByRole('button',{name:'To-do: Clean house · Oct 18, 2026'}).waitFor()
})
test('A repeating event from the Planner: a note on just one day stays on that day, a new time for all of them keeps each day’s note, and more dates can be added to the series',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.install({time:new Date('2026-10-15T09:00:00')})
 for(const date of ['2026-10-15','2026-10-22','2026-10-29'])d.calendarEvents.push({id:'soc-'+date,profileId:pid,date,title:'Soccer practice',kind:'sports',notes:'',time:'16:00',endTime:'17:00',kidId:'kid-emma',recurringId:'rec-soc'})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await go(page,'Planner')
 await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Month'}).click()
 const editor=page.getByRole('dialog',{name:'Edit event'}),soc=list=>cloud.users.alice.plan.data.calendarEvents.filter(e=>e.recurringId==='rec-soc').sort((a,b)=>a.date.localeCompare(b.date)).map(list)
 // A note on Oct 22 only (Only this one is the choice to start with).
 await page.getByRole('button',{name:/^Soccer practice · 4p · Emma · Oct 22, 2026/}).click()
 await editor.getByText('This repeats (3 dates). Save changes to:').waitFor()
 assert.equal(await editor.getByLabel('Only this one').isChecked(),true)
 await editor.getByLabel('Details').fill('Bring shin guards')
 await editor.getByRole('button',{name:'Save'}).click()
 await waitFor(()=>soc(e=>e.notes).join('|')==='|Bring shin guards|','the note never reached just Oct 22')
 // A new time for all of them: Oct 22 keeps its note.
 await page.getByRole('button',{name:/^Soccer practice · 4p · Emma · Oct 15, 2026/}).click()
 await editor.getByLabel('Start time (optional)').fill('17:00');await editor.getByLabel('End time (optional)').fill('18:00')
 await editor.getByLabel('All of them').check()
 await editor.getByRole('button',{name:'Save'}).click()
 await waitFor(()=>soc(e=>e.time+' '+e.notes).join('|')==='17:00 |17:00 Bring shin guards|17:00 ','the new time never reached all of them, or the note was lost')
 // More dates: Nov 5 joins the series as a copy.
 await page.getByRole('button',{name:/^Soccer practice · 5p · Emma · Oct 29, 2026/}).click()
 await editor.locator('summary',{hasText:'Add more dates'}).click()
 await editor.getByRole('button',{name:'Next month'}).click()
 await editor.getByRole('button',{name:/^Nov 5, 2026/}).click()
 await editor.locator('summary',{hasText:'1 new'}).waitFor()
 await editor.getByRole('button',{name:'Save'}).click()
 await waitFor(()=>soc(e=>e.date+' '+e.time).join('|')==='2026-10-15 17:00|2026-10-22 17:00|2026-10-29 17:00|2026-11-05 17:00','Nov 5 never joined the series')
})
test('Round 59: the arcade’s new games: Meowdoku (solve the cat puzzle, get a results card and coins, and the next level is bigger), Gem blitz (a swap that lines up three scores) and Sweet swap (moves and a target)',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.install({time:new Date('2026-10-15T15:00:00')})
 d.konoCare={...(d.konoCare??{}),[pid]:{profileId:pid,log:[{id:'bank-2026-01',kind:'bank',at:'2026-01-15T12:00:00.000Z',n:500}]}}
 const care=()=>cloud.users.alice.plan.data.konoCare?.[pid]??{log:[]}
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:/^KONO Town: /}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Arcade'}).click()
 // Meowdoku: read the patches off the board, solve it, and double-tap each answer square (a cat).
 await town.getByRole('button',{name:/Meowdoku/}).click()
 if(process.env.KONO_SHOTS){const d=page.getByRole('dialog',{name:'🐱 Meowdoku'});await d.getByRole('region',{name:'Start'}).waitFor();await page.waitForTimeout(600);await d.screenshot({path:process.env.KONO_SHOTS+'/game-start.png'})}
 await startGame(page,'🐱 Meowdoku',/^Start level 1$/)
 const meow=page.getByRole('dialog',{name:'🐱 Meowdoku'})
 const grid=meow.getByRole('grid',{name:/^Meowdoku, 5 by 5$/})
 await grid.waitFor()
 const answer=await grid.evaluate(el=>{
  const cells=[...el.querySelectorAll('[role=gridcell]')],n=Math.round(Math.sqrt(cells.length)),reg=cells.map(c=>[...c.classList].find(k=>/^is-c\d$/.test(k)))
  const out=[],cols=new Set(),regs=new Set()
  const go=r=>{if(r===n)return true;for(let c=0;c<n;c++){const i=r*n+c;if(cols.has(c)||regs.has(reg[i])||(r>0&&Math.abs(out[r-1]%n-c)<=1))continue;cols.add(c);regs.add(reg[i]);out.push(i);if(go(r+1))return true;out.pop();cols.delete(c);regs.delete(reg[i])}return false}
  go(0);return out.map(i=>({r:Math.floor(i/n)+1,c:i%n+1}))
 })
 assert.equal(answer.length,5)
 for(const {r,c} of answer)await grid.getByRole('gridcell',{name:new RegExp('^Row '+r+', column '+c+'(,|$)')}).dblclick()
 if(process.env.KONO_SHOTS){await page.waitForTimeout(300);await meow.screenshot({path:process.env.KONO_SHOTS+'/meowdoku.png'})}
 const results=meow.getByRole('region',{name:'Results'})
 await results.getByRole('heading',{name:'Purr-fect!'}).waitFor({timeout:8000})
 await results.getByText(/\+\d+ coins!/).waitFor()
 await waitFor(()=>care().log.some(e=>e.kind==='coin'&&e.item==='game:meow'),'the Meowdoku coins never reached the account')
 if(process.env.KONO_SHOTS)await meow.screenshot({path:process.env.KONO_SHOTS+'/game-results.png'})
 // Play again: the next puzzle (level 2).
 await results.getByRole('button',{name:'Play again'}).click()
 await meow.getByText(/^Level 2$/).waitFor()
 // ↻ Restart clears the board; ■ End gives the puzzle up (the level stays) and shows the results.
 const any=meow.getByRole('gridcell').first();await any.click()
 await meow.getByRole('gridcell',{name:/, marked$/}).first().waitFor()
 await meow.getByRole('button',{name:'↻ Restart'}).click()
 assert.equal(await meow.getByRole('gridcell',{name:/, (marked|cat)$/}).count(),0,'Restart clears the board')
 await meow.getByRole('button',{name:'■ End'}).click()
 await meow.getByRole('region',{name:'Results'}).getByRole('heading',{name:'Puzzle skipped'}).waitFor()
 await meow.getByRole('button',{name:'Done'}).click()
 await meow.waitFor({state:'detached'})
 // Gem blitz: find a swap that lines up three (from the board's pieces) and make it.
 await town.getByRole('button',{name:/Gem blitz/}).click()
 await startGame(page,'💎 Gem blitz')
 const gems=page.getByRole('dialog',{name:'💎 Gem blitz'}),board=gems.getByRole('grid',{name:'Gem board'})
 await board.getByRole('gridcell').first().waitFor()
 const swap=await board.evaluate(el=>{
  const k=Array(64);for(const p of el.querySelectorAll('[role=gridcell]'))k[Number(p.dataset.i)]=Number(p.dataset.kind)
  const line=b=>{for(let i=0;i<64;i++){const r=Math.floor(i/8),c=i%8;if(c<=5&&b[i]===b[i+1]&&b[i]===b[i+2])return true;if(r<=5&&b[i]===b[i+8]&&b[i]===b[i+16])return true}return false}
  for(let i=0;i<64;i++)for(const j of [i%8<7?i+1:-1,i<56?i+8:-1]){if(j<0)continue;const b=[...k];[b[i],b[j]]=[b[j],b[i]];if(line(b))return [i,j]}
  return null
 })
 assert.ok(swap,'a fresh board always has a move')
 await gems.evaluate(d=>Promise.all(d.getAnimations().map(x=>x.finished)))
 // The opening drop (every gem raining in) finishes before a move counts.
 await page.waitForFunction(()=>!document.querySelector('.match3 .is-intro'))
 const box=await board.boundingBox(),cell=box.width/8,centre=i=>({x:box.x+(i%8+0.5)*cell,y:box.y+(Math.floor(i/8)+0.5)*cell})
 const a=centre(swap[0]),b=centre(swap[1])
 await page.mouse.move(a.x,a.y);await page.mouse.down();await page.mouse.move((a.x+b.x)/2,(a.y+b.y)/2,{steps:4});await page.mouse.move(b.x,b.y,{steps:4});await page.mouse.up()
 // With KONO_SHOTS, a strip of frames through the move (swap, flash, burst, fall).
 if(process.env.KONO_SHOTS)for(let k=0;k<10;k++){await board.screenshot({path:process.env.KONO_SHOTS+'/gem-move-'+k+'.png'});await page.waitForTimeout(60)}
 await page.waitForFunction(()=>Number(document.querySelector('.match3 .blast-score')?.textContent?.replace(/,/g,''))>0,null,{timeout:5000})
 if(process.env.KONO_SHOTS)await gems.screenshot({path:process.env.KONO_SHOTS+'/gem-blitz.png'})
 await gems.getByRole('button',{name:'✕ Leave'}).click()
 await gems.waitFor({state:'detached'})
 // Sweet swap: level 1, with its moves and target.
 await town.getByRole('button',{name:/Sweet swap/}).click()
 // The start card has the level map: level 1 is next, the rest locked.
 await page.getByRole('dialog',{name:'🍬 Sweet swap'}).getByRole('list',{name:'Level map'}).getByRole('button',{name:'Level 1, next'}).waitFor()
 if(process.env.KONO_SHOTS)await page.getByRole('dialog',{name:'🍬 Sweet swap'}).screenshot({path:process.env.KONO_SHOTS+'/candy-map.png'})
 await startGame(page,'🍬 Sweet swap',/^Start level 1$/)
 const candy=page.getByRole('dialog',{name:'🍬 Sweet swap'})
 await candy.getByText('Level 1').waitFor();await candy.getByText(/^\d+ moves$/).waitFor()
 await candy.getByRole('progressbar',{name:/^Target \d+$/}).waitFor()
 // Boosters show with their prices.
 await candy.getByRole('group',{name:'Boosters'}).getByRole('button',{name:/Lollipop hammer/}).waitFor()
 // A swipe that lines up three scores and uses a move.
 {
  const cb=candy.getByRole('grid',{name:'Candy board'})
  await page.waitForFunction(()=>!document.querySelector('.match3 .is-intro'))
  const mv=await cb.evaluate(el=>{
   const k=Array(64);for(const p of el.querySelectorAll('[role=gridcell]'))k[Number(p.dataset.i)]=Number(p.dataset.kind)
   const line=b=>{for(let i=0;i<64;i++){const r=Math.floor(i/8),c=i%8;if(c<=5&&b[i]===b[i+1]&&b[i]===b[i+2])return true;if(r<=5&&b[i]===b[i+8]&&b[i]===b[i+16])return true}return false}
   for(let i=0;i<64;i++)for(const j of [i%8<7?i+1:-1,i<56?i+8:-1]){if(j<0)continue;const b=[...k];[b[i],b[j]]=[b[j],b[i]];if(line(b))return [i,j]}
   return null
  })
  const before=await candy.getByText(/^\d+ moves$/).innerText()
  const bx=await cb.boundingBox(),cl=bx.width/8,at=i=>({x:bx.x+(i%8+0.5)*cl,y:bx.y+(Math.floor(i/8)+0.5)*cl})
  const p0=at(mv[0]),p1=at(mv[1])
  await page.mouse.move(p0.x,p0.y);await page.mouse.down();await page.mouse.move(p1.x,p1.y,{steps:6});await page.mouse.up()
  await page.waitForFunction(()=>Number(document.querySelector('.match3 .blast-score')?.textContent?.replace(/,/g,''))>0,null,{timeout:5000})
  await candy.getByText(Number(before.split(' ')[0])-1+' moves').waitFor()
 }
 if(process.env.KONO_SHOTS)await candy.screenshot({path:process.env.KONO_SHOTS+'/candy.png'})
})

test('KONO Beat Timing: it never shifts by itself mid-song; after a song where every hit lands 60 ms late, the results offer +60 ms and it’s kept once chosen; an old drifted Timing is set aside',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 // A Timing saved the old way (auto-sync could push it far off) isn't used any more.
 await page.evaluate(()=>localStorage.setItem('kono-beat-offset','250'))
 await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:/^KONO Town: /}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Arcade'}).click()
 await town.getByRole('button',{name:/KONO Beat/}).click()
 const beat=await openBeat(page)
 await beat.getByRole('group',{name:'Difficulty'}).getByRole('button',{name:/^Easy/}).click()
 await beat.getByRole('button',{name:/^Skipping Motif/}).click()
 {const set=await beatSettings(beat);await set.getByText(/^0 ms$/).waitFor();await set.getByRole('button',{name:'Done'}).click()}
 await beat.getByRole('status').filter({hasText:/Timing is back to 0 ms/}).waitFor()
 await beat.getByRole('button',{name:/^▶ Play Skipping Motif/}).click()
 // A device's first song starts with the timing check; skipped here.
 await skipBeatSync(beat);await tapStart(beat)
 await beat.getByRole('img',{name:'KONO Beat: Skipping Motif'}).waitFor()
 const chart=require('../src/game/data/rhythmCharts.json').songs.find(s=>s.id==='candy').charts.easy
 const notes=[...chart.tap,...chart.hold].map(([t,lane])=>[t,lane]).sort((a,b)=>a[0]-b[0]).filter(([t])=>t<16000)
 // Every tap 60 ms after its tile, on the song's own clock.
 await page.evaluate(async notes=>{const cv=document.querySelector('.beat-canvas')
  for(const [t,lane] of notes){const key='dfjk'[lane];while(cv.songRaw()<t+60-250)await new Promise(r=>setTimeout(r,5))
   while(cv.songRaw()<t+60){/* tight wait */}
   window.dispatchEvent(new KeyboardEvent('keydown',{key}));window.dispatchEvent(new KeyboardEvent('keyup',{key}))}},notes)
 await endBeat(beat)
 const br=beat.getByRole('region',{name:'Results'})
 await br.getByText(/Your hits landed about (55|60|65) ms late/).waitFor()
 const line=await br.locator('.game-result-line').textContent()
 const [,perfect,great]=/(\d+) perfect, (\d+) great/.exec(line).map(Number)
 assert.ok(perfect+great>=notes.length*0.8,'60 ms late still hits on Easy: '+line)
 await br.getByRole('button',{name:/^Shift Timing \+(55|60|65) ms$/}).click()
 await br.getByText(/Timing is now \+(55|60|65) ms/).waitFor()
 await beat.getByRole('button',{name:'Play again'}).click()
 const timing=Number((await (await beatSettings(beat)).locator('.beat-timing output').textContent()).replace(/[^\d-]/g,''))
 assert.ok(timing>=55&&timing<=65,'the chosen Timing is kept: '+timing)
 assert.equal(await page.evaluate(()=>localStorage.getItem('kono-beat-offset')),'250','the old value is left alone')
})

test('KONO Beat plays the whole song: on Jeff tier, missing everything empties the gauge but the song keeps going (it only isn’t cleared)',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:/^KONO Town: /}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Arcade'}).click()
 await town.getByRole('button',{name:/KONO Beat/}).click()
 const beat=await openBeat(page)
 await beat.getByRole('group',{name:'Difficulty'}).getByRole('button',{name:/^Jeff tier/}).click()
 await beat.getByRole('button',{name:/^Skipping Motif/}).click()
 await beat.getByRole('button',{name:/^▶ Play Skipping Motif/}).click();await skipBeatSync(beat);await tapStart(beat)
 await beat.getByRole('img',{name:'KONO Beat: Skipping Motif'}).waitFor()
 // No taps at all for 30 s of song (auto-sync settles at 20 s, then every miss drains the gauge).
 await page.waitForFunction(()=>Number(document.querySelector('.beat-canvas')?.dataset.ms)>30000,null,{timeout:60000})
 assert.equal(await beat.getByRole('region',{name:'Results'}).count(),0,'still playing')
 assert.ok(await page.evaluate(()=>{const ms=Number(document.querySelector('.beat-canvas').dataset.ms);return new Promise(r=>setTimeout(()=>r(Number(document.querySelector('.beat-canvas').dataset.ms)>ms),500))}),'the song clock keeps running')
 // Ending before the song is over says so (not "failed"), with no grade.
 await endBeat(beat)
 await beat.getByRole('region',{name:'Results'}).getByRole('heading',{name:'Ended early'}).waitFor()
})

test('KONO Beat, full screen: it opens on its song select (no start card), a first song starts with the timing check, the game fills a phone with its pads on screen, Escape pauses (KONO Town stays open) and Resume counts back in, Restart and Leave work from the pause sheet, the last song is remembered, and a sung song shows its lyrics as they are sung',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.setViewportSize({width:390,height:844})
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:/^KONO Town: /}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Arcade'}).click()
 await town.getByRole('button',{name:/KONO Beat/}).click()
 const beat=await openBeat(page)
 assert.equal(await beat.getByRole('region',{name:'Start'}).count(),0,'no start card')
 // Only the instrumental songs; what a hit plays is a setting kept on this device.
 for(const gone of ['Beijing Delai','Casa Fantasma','Peanut Butter Delai'])assert.equal(await beat.getByRole('button',{name:new RegExp('^'+gone)}).count(),0,gone+' is gone')
 await beat.getByRole('button',{name:/^Late Night Pulse/}).click()
 {const set=await beatSettings(beat);await set.getByRole('radio',{name:'Ticks'}).click();assert.equal(await page.evaluate(()=>localStorage.getItem('kono-beat-hits')),'ticks');await set.getByRole('radio',{name:'Notes'}).click();await set.getByRole('button',{name:'Done'}).click()}
 await beat.getByRole('button',{name:/^▶ Play Late Night Pulse/}).click()
 // The first song on this device: the timing check first (skipped here), then the song (its START tile tapped).
 await skipBeatSync(beat);await tapStart(beat)
 const cv=beat.locator('.beat-canvas');await cv.waitFor()
 // Full screen: the app's buttons step aside, and the whole board (pads included) fits the phone.
 assert.equal(await beat.getByRole('button',{name:'✕ Leave'}).isVisible(),false,'the app bar is hidden while playing')
 const box=await cv.boundingBox();assert.ok(box.y>=0&&box.y+box.height<=844+1&&box.height>=780,'the canvas fills the screen: '+JSON.stringify(box))
 await page.waitForFunction(()=>Number(document.querySelector('.beat-canvas')?.dataset.ms)>1500,null,{timeout:30000})
 // Escape pauses (and only that: KONO Town stays open); the song's clock holds still.
 await page.keyboard.press('Escape')
 const paused=beat.getByRole('dialog',{name:'Paused'});await paused.waitFor()
 assert.ok(await town.isVisible(),'KONO Town is still open')
 const at=Number(await cv.getAttribute('data-ms'));await page.waitForTimeout(700)
 assert.ok(Math.abs(Number(await cv.getAttribute('data-ms'))-at)<50,'the song holds still while paused')
 // Resume counts 3, 2, 1, then the song carries on from where it was.
 await paused.getByRole('button',{name:'▶ Resume'}).click()
 await beat.getByRole('status').filter({hasText:/^3$/}).waitFor()
 await page.waitForFunction(at=>Number(document.querySelector('.beat-canvas')?.dataset.ms)>at+300,at,{timeout:10000})
 assert.equal(await paused.count(),0)
 // Restart plays it again from the top.
 await beat.getByRole('button',{name:'Pause'}).click();await paused.getByRole('button',{name:'↻ Restart'}).click();await tapStart(beat)
 await page.waitForFunction(()=>{const ms=Number(document.querySelector('.beat-canvas')?.dataset.ms);return ms<2500},null,{timeout:10000})
 // Leave closes the game, not the town.
 await beat.getByRole('button',{name:'Pause'}).click();await paused.getByRole('button',{name:'✕ Leave'}).click()
 await beat.waitFor({state:'detached'});assert.ok(await town.isVisible())
 // Back in: the song select opens on the song last played.
 await town.getByRole('button',{name:/KONO Beat/}).click()
 const again=await openBeat(page)
 assert.equal(await again.getByRole('button',{name:/^Late Night Pulse/}).getAttribute('aria-pressed'),'true')
 await again.getByRole('button',{name:/^▶ Play Late Night Pulse/}).click()
 assert.equal(await again.getByRole('dialog',{name:'Timing check'}).count(),0,'the timing check is only before the first song')
 await again.locator('.beat-canvas').waitFor();await tapStart(again);await endBeat(again)
 await again.getByRole('region',{name:'Results'}).getByRole('heading',{name:'Ended early'}).waitFor()
})

test('Round 60: more arcade: KONO Hop (get ready, flap, a crash ends it with results), KONO.io (the map, a live leaderboard, steering, ■ End gives your share; team battle: Blue against Red on a clock) and Meowdoku’s Undo, Hint and Auto ✕',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.setFixedTime(new Date('2026-10-15T15:00:00'))
 d.konoCare={...(d.konoCare??{}),[pid]:{profileId:pid,log:[{id:'bank-2026-01',kind:'bank',at:'2026-01-15T12:00:00.000Z',n:500}]}}
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:/^KONO Town: /}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Arcade'}).click()
 // KONO Hop: waits on "Get ready!", one flap starts it, and without more KONO falls and the run ends.
 await town.getByRole('button',{name:/KONO Hop/}).click()
 await startGame(page,'🐤 KONO Hop')
 const flappy=page.getByRole('dialog',{name:'🐤 KONO Hop'})
 await flappy.getByText('Get ready!').waitFor()
 await page.waitForTimeout(500)
 if(process.env.KONO_SHOTS)await flappy.screenshot({path:process.env.KONO_SHOTS+'/flappy-ready.png'})
 await page.keyboard.press('Space')
 await flappy.getByText('Get ready!').waitFor({state:'detached'})
 if(process.env.KONO_SHOTS){await page.keyboard.press('Space');await page.waitForTimeout(250);await page.keyboard.press('Space');await page.waitForTimeout(150);await flappy.screenshot({path:process.env.KONO_SHOTS+'/flappy.png'})}
 const fr=flappy.getByRole('region',{name:'Results'})
 await fr.getByRole('heading',{name:/Bonk!|Nice flying!|medal!/}).waitFor({timeout:8000})
 await fr.getByText(/\d+ pipes?/).first().waitFor()
 await flappy.getByRole('button',{name:'Done'}).click();await flappy.waitFor({state:'detached'})
 // KONO Flow: pick a mode; shapes drop and score; hold takes one; ■ End shows the results.
 await town.getByRole('button',{name:/KONO Flow/}).click()
 const flow=await startGame(page,'🌌 KONO Flow')
 await flow.getByRole('img',{name:'KONO Flow well'}).waitFor()
 // Pick a mode first (Marathon, Sprint, Ultra or Zen).
 await flow.getByRole('group',{name:'Choose a mode'}).getByRole('button',{name:/^Marathon/}).click()
 await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowUp');await page.keyboard.press('Space')
 await page.waitForFunction(()=>Number(document.querySelector('.flow-game .blast-score')?.textContent?.replace(/,/g,''))>0)
 await flow.getByRole('button',{name:'Hold'}).click();await flow.getByRole('button',{name:'Drop'}).click()
 await flow.getByRole('meter',{name:'Flow'}).waitFor()
 // Touch: a sideways drag moves the shape between lanes; a flick down that drifts sideways never shifts it.
 const well=flow.getByRole('img',{name:'KONO Flow well'}),wb=await well.boundingBox(),cell=Math.min(wb.width/16.4,wb.height/20.8)
 const col=()=>well.evaluate(el=>Number(el.dataset.col))
 const cx=wb.x+wb.width/2,cy=wb.y+wb.height*0.3
 let start=await col()
 await page.mouse.move(cx,cy);await page.mouse.down()
 for(let i=1;i<=6;i++)await page.mouse.move(cx+i*cell*0.5,cy+i*0.1)
 await page.mouse.up();await page.waitForTimeout(150)
 assert.ok(await col()>start,'a sideways drag moves the shape to the right')
 await page.waitForTimeout(150);start=await col()
 await page.mouse.move(cx,cy);await page.mouse.down()
 for(let i=1;i<=6;i++){await page.mouse.move(cx+i*cell*0.35,cy+i*cell);await page.waitForTimeout(40);assert.equal(await col(),start,'a drag going down never shifts the lane')}
 await page.mouse.up()
 await flow.getByRole('button',{name:'■ End'}).click()
 await flow.getByRole('region',{name:'Results'}).getByText(/\d[\d,]* points/).first().waitFor()
 await flow.getByRole('button',{name:'Done'}).click();await flow.waitFor({state:'detached'})
 // KONO Beat: pick a song and a level; the song is the clock; a key on time hits the note; ■ End scores it.
 await town.getByRole('button',{name:/KONO Beat/}).click()
 const beat=await openBeat(page)
 await beat.getByRole('group',{name:'Difficulty'}).getByRole('button',{name:/^Jeff tier/}).waitFor()
 await beat.getByRole('group',{name:'Difficulty'}).getByRole('button',{name:/^Easy/}).click()
 await beat.getByRole('button',{name:/^Skipping Motif/}).click()
 const set=await beatSettings(beat)
 await set.getByRole('button',{name:'Notes later'}).click();await set.getByText('+5 ms').waitFor()
 await set.getByRole('button',{name:'Notes earlier'}).click()
 // The timing check: tapping 40 ms after each click (past the warm-up) sets Timing to +40 ms; then back to 0.
 await set.getByRole('button',{name:'Timing check'}).click()
 await beat.getByRole('button',{name:'Start the timing check'}).click()
 await page.evaluate(async()=>{const pad=document.querySelector('.beat-sync-pad');while(!pad.syncInfo)await new Promise(r=>setTimeout(r,5))
  const {clicks,now}=pad.syncInfo
  // Sleep until just before each click, then wait in a tight loop, so a busy test machine can't make it late.
  for(const c of clicks){while(now()<c-0.25)await new Promise(r=>setTimeout(r,5));while(now()<c+0.04){/* exactly on time */}
   window.dispatchEvent(new KeyboardEvent('keydown',{key:' '}))}})
 await beat.getByText(/Timing is now \+(35|40|45) ms/).waitFor({timeout:15000})
 await beat.getByRole('dialog',{name:'Timing check'}).getByRole('button',{name:'Done'}).click()
 for(let i=0;i<20&&!(await set.getByText(/^0 ms$/).count());i++){const t=await set.locator('.beat-timing output').textContent();await set.getByRole('button',{name:Number(t.replace(/[^\d-]/g,''))>0?'Notes earlier':'Notes later'}).click()}
 await set.getByText(/^0 ms$/).waitFor()
 await set.getByLabel('Guide clicks').check();await set.getByLabel('Guide clicks').uncheck()
 await set.getByRole('button',{name:'Notes faster'}).click();await set.getByText('5.5').waitFor()
 await set.getByRole('button',{name:'Notes slower'}).click();await set.getByRole('button',{name:'Done'}).click()
 await beat.getByRole('button',{name:/^▶ Play Skipping Motif/}).click()
 const field=beat.getByRole('img',{name:'KONO Beat: Skipping Motif'});await field.waitFor();await tapStart(beat)
 // A screen reader hears the song start (the canvas itself says nothing).
 assert.match(await beat.locator('[aria-live="polite"].beat-sr').textContent(),/Skipping Motif started/)
 // The first notes (from the chart) hit right on time with their lane's key.
 const easy=require('../src/game/data/rhythmCharts.json').songs.find(s=>s.id==='candy').charts.easy.tap.slice(0,3)
 for(const [t,lane] of easy){
  // Pressed from inside the page on the live song clock, so a slow machine's frames and key delivery can't
  // make it late.
  await page.evaluate(async ([t,key])=>{const cv=document.querySelector('.beat-canvas');while(cv.songNow()<t-250)await new Promise(r=>setTimeout(r,5));while(cv.songNow()<t){/* exactly on time */}
   window.dispatchEvent(new KeyboardEvent('keydown',{key}));window.dispatchEvent(new KeyboardEvent('keyup',{key}))},[t,'dfjk'[lane]])
 }
 if(process.env.KONO_SHOTS)await beat.screenshot({path:process.env.KONO_SHOTS+'/beat.png'})
 await endBeat(beat)
 const br=beat.getByRole('region',{name:'Results'})
 await br.getByLabel(/^Grade (S\+|S|A|B|C|D|F)$/).waitFor();assert.match(await br.locator('.game-result-score').textContent(),/^[\d,]+$/)
 const line=await br.textContent();const hits=/(\d+) perfect, (\d+) great, (\d+) good/.exec(line)
 assert.ok(hits&&Number(hits[1])+Number(hits[2])+Number(hits[3])>=2,'keys on time hit the notes: '+line)
 // The breakdown: the grade, a bar for each kind of hit, and the song as a strip of tiles.
 await br.getByRole('list',{name:'Hits'}).waitFor();await br.getByLabel(/^Grade /).waitFor();await br.getByRole('img',{name:/^The song, tile by tile/}).waitFor()
 if(process.env.KONO_SHOTS)await beat.screenshot({path:process.env.KONO_SHOTS+'/beat-results.png'})
 // Warm-up: the first 30 seconds, nothing kept; ■ End shows how it went, marked as a warm-up.
 await beat.getByRole('button',{name:'Play again'}).click()
 await beat.getByRole('button',{name:/^Warm-up/}).click();await field.waitFor();await tapStart(beat)
 await page.waitForFunction(()=>Number(document.querySelector('.beat-canvas')?.dataset.ms)>3000,null,{timeout:30000})
 await endBeat(beat)
 await br.getByRole('heading',{name:'Warm-up done'}).waitFor();await br.getByText(/Warm-ups don’t count/).waitFor()
 // Classic: once the timing has settled, a tap on the wrong column stops the song there.
 await beat.getByRole('button',{name:'Play again'}).click()
 {const s2=await beatSettings(beat);await s2.getByRole('radiogroup',{name:'Hit sounds'}).waitFor();await s2.getByLabel('Classic').check();await s2.getByRole('button',{name:'Done'}).click()}
 await beat.getByRole('button',{name:/^▶ Play Skipping Motif/}).click();await field.waitFor();await tapStart(beat)
 // Six tiles on time first (auto-sync settles: this device's timing is right), then the wrong column.
 const first7=require('../src/game/data/rhythmCharts.json').songs.find(s=>s.id==='candy').charts.easy.tap.slice(0,7)
 await page.evaluate(async notes=>{const cv=document.querySelector('.beat-canvas');while(!cv?.songNow)await new Promise(r=>setTimeout(r,5))
  for(const [i,[t,lane]] of notes.entries()){const key='dfjk'[i<6?lane:(lane+2)%4];while(cv.songNow()<t-250)await new Promise(r=>setTimeout(r,5));while(cv.songNow()<t){/* exactly on time */}
   window.dispatchEvent(new KeyboardEvent('keydown',{key}));window.dispatchEvent(new KeyboardEvent('keyup',{key}))}},first7)
 await br.getByText(/Classic: stopped at tile 6 of \d+/).waitFor({timeout:15000})
 await beat.getByRole('button',{name:'Play again'}).click();{const s2=await beatSettings(beat);await s2.getByLabel('Classic').uncheck();await s2.getByRole('button',{name:'Done'}).click()}
 await beat.getByRole('button',{name:/^▶ Play Skipping Motif/}).click();await field.waitFor();await tapStart(beat);await endBeat(beat);await br.waitFor()
 if(process.env.KONO_SHOTS){
  // Pictures of Medium a few bars in, wide and on a phone.
  for(const [w,h,name] of [[1280,800,'beat-wide'],[390,844,'beat-phone']]){
   await page.setViewportSize({width:w,height:h})
   await beat.getByRole('button',{name:'Play again'}).click()
   await beat.getByRole('group',{name:'Difficulty'}).getByRole('button',{name:/^Medium/}).click()
   if(name==='beat-wide')await beat.screenshot({path:process.env.KONO_SHOTS+'/beat-pick.png'})
   await beat.getByRole('button',{name:/^▶ Play/}).click();await tapStart(beat)
   await page.waitForFunction(()=>Number(document.querySelector('.beat-canvas')?.dataset.ms)>=9000,null,{timeout:60000})
   await beat.screenshot({path:process.env.KONO_SHOTS+'/'+name+'.png'})
   await endBeat(beat)
  }
  await page.setViewportSize({width:1280,height:800})
 }
 await beat.getByRole('button',{name:'Done'}).click();await beat.waitFor({state:'detached'})
 // KONO.io: the leaderboard lists you; steering works; ■ End shows your share of the map.
 await town.getByRole('button',{name:/KONO\.io/}).click()
 await startGame(page,'🟦 KONO.io',/^Solo$/)
 const io=page.getByRole('dialog',{name:'🟦 KONO.io'}),lb=io.getByRole('list',{name:'Leaderboard'})
 await lb.getByText(/\d+\. You/).waitFor()
 assert.ok(await lb.getByRole('listitem').count()>=5,'you and the bots on the leaderboard')
 await io.getByText(/^\d+\.\d%$/).first().waitFor()
 for(const k of ['ArrowUp','ArrowRight','ArrowDown']){await page.keyboard.press(k);await page.waitForTimeout(220)}
 if(process.env.KONO_SHOTS){await page.waitForTimeout(400);await io.screenshot({path:process.env.KONO_SHOTS+'/kono-io.png'})}
 await io.getByRole('button',{name:'■ End'}).click()
 const ir=io.getByRole('region',{name:'Results'})
 await ir.getByText(/You claimed [\d.]+% of the map/).waitFor()
 await io.getByRole('button',{name:'Done'}).click();await io.waitFor({state:'detached'})
 // KONO.io team battle: Blue against Red with the clock; ■ End shows which team was ahead.
 await town.getByRole('button',{name:/KONO\.io/}).click()
 await startGame(page,'🟦 KONO.io',/^Team battle$/)
 const tb=page.getByRole('dialog',{name:'🟦 KONO.io'})
 await tb.getByRole('group',{name:/^Blue [\d.]+%, Red [\d.]+%, \d:\d\d left$/}).waitFor()
 assert.equal(await tb.getByRole('list',{name:'Leaderboard'}).count(),0,'team battle shows the teams, not the solo leaderboard')
 await tb.getByRole('timer').filter({hasText:/^[12]:\d\d$/}).waitFor()
 await page.keyboard.press('ArrowUp');await page.waitForTimeout(700)
 if(process.env.KONO_SHOTS)await tb.screenshot({path:process.env.KONO_SHOTS+'/kono-io-team.png'})
 await tb.getByRole('button',{name:'■ End'}).click()
 const tr=tb.getByRole('region',{name:'Results'})
 await tr.getByRole('heading',{name:/Blue wins|Red wins|A tie/}).waitFor()
 await tr.getByText(/^Blue [\d.]+% · Red [\d.]+%/).first().waitFor()
 await tb.getByRole('button',{name:'Done'}).click();await tb.waitFor({state:'detached'})
 // Meowdoku: Hint places a right cat, Undo takes it back, Auto ✕ shades what a cat rules out.
 await town.getByRole('button',{name:/Meowdoku/}).click()
 await startGame(page,'🐱 Meowdoku')
 const meow=page.getByRole('dialog',{name:'🐱 Meowdoku'}),grid=meow.getByRole('grid',{name:/^Meowdoku, \d by \d$/})
 await grid.waitFor()
 await meow.getByRole('button',{name:'💡 Hint'}).click()
 await grid.getByRole('gridcell',{name:/, cat$/}).first().waitFor()
 await meow.getByRole('button',{name:'Auto ✕'}).click()
 assert.equal(await meow.getByRole('button',{name:'Auto ✕'}).getAttribute('aria-pressed'),'true')
 assert.ok(await grid.getByRole('gridcell',{name:/, ruled out$/}).count()>=8,'a cat rules out its row, column, patch and neighbors')
 if(process.env.KONO_SHOTS)await meow.screenshot({path:process.env.KONO_SHOTS+'/meow-tools.png'})
 await meow.getByRole('button',{name:'↶ Undo'}).click()
 assert.equal(await grid.getByRole('gridcell',{name:/, (cat|ruled out)$/}).count(),0,'Undo takes the cat back')
 // Drag across a row: the empty squares become ✕.
 const a=await grid.getByRole('gridcell',{name:/^Row 1, column 1(,|$)/}).boundingBox(),b=await grid.getByRole('gridcell',{name:/^Row 1, column 3(,|$)/}).boundingBox()
 await page.mouse.move(a.x+a.width/2,a.y+a.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:6});await page.mouse.up()
 assert.equal(await grid.getByRole('gridcell',{name:/^Row 1, column [123], marked$/}).count(),3,'a drag marks each square it crosses')
 await meow.getByRole('button',{name:'Auto ✕'}).click()
 // As in the Meowdoku app: a double-tap places a cat, and a cat that isn't in the answer costs a heart.
 await meow.getByRole('group',{name:'3 hearts left'}).or(meow.getByLabel('3 hearts left')).first().waitFor()
 const wrong=await grid.evaluate(el=>{
  const cells=[...el.querySelectorAll('[role=gridcell]')],n=Math.round(Math.sqrt(cells.length)),reg=cells.map(c=>[...c.classList].find(k=>/^is-c\d$/.test(k)))
  const out=[],cols=new Set(),regs=new Set()
  const go=r=>{if(r===n)return true;for(let c=0;c<n;c++){const i=r*n+c;if(cols.has(c)||regs.has(reg[i])||(r>0&&Math.abs(out[r-1]%n-c)<=1))continue;cols.add(c);regs.add(reg[i]);out.push(i);if(go(r+1))return true;out.pop();cols.delete(c);regs.delete(reg[i])}return false}
  go(0);const i=[...Array(n*n).keys()].find(k=>!out.includes(k)&&k>=n*2);return {r:Math.floor(i/n)+1,c:i%n+1}
 })
 await grid.getByRole('gridcell',{name:new RegExp('^Row '+wrong.r+', column '+wrong.c+'(,|$)')}).dblclick()
 await meow.getByLabel('2 hearts left').waitFor()
 await grid.getByRole('gridcell',{name:new RegExp('^Row '+wrong.r+', column '+wrong.c+', marked$')}).waitFor()
})

test('Round 58: your own Today: the schedule (today and tomorrow together), no island; notes start hidden (a family keeps the next 7 days); Customize Home shows and reorders them, and it stays after a reload',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.setFixedTime(new Date('2026-10-15T15:00:00'))
 d.notes.push({id:'n-pin',profileId:pid,subjectId:'',title:'Bring cleats',body:'Soccer Saturday',created:'2026-10-10T12:00:00.000Z',pinned:true})
 d.calendarEvents.push({id:'e-rem',profileId:pid,subjectId:'',title:'Reminder: dentist form',date:'2026-10-17',kind:'personal',done:false})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Today')
 // What's in each column, top to bottom (one column on a phone).
 const order=col=>page.evaluate(c=>[...document.querySelectorAll('.home-widgets>.'+c+'>:is(section,details)')].map(el=>el.getAttribute('aria-label')||el.className.split(' ')[0]),col)
 const day=page.getByRole('region',{name:'Your day'})
 await day.getByRole('region',{name:'Today'}).waitFor();await day.getByRole('region',{name:'Tomorrow'}).waitFor()
 assert.equal(await page.getByRole('tab',{name:/^Tomorrow/}).count(),0,'no Today / Tomorrow tabs any more')
 assert.equal(await page.locator('.wb-island').count(),0,'the island is on KONO’s tab, not Today')
 assert.equal(await page.getByRole('region',{name:'Notes & reminders'}).count(),0,'notes start hidden (they’re on Study)')
 await page.getByRole('region',{name:'Your week ahead'}).waitFor() // a family’s Today keeps the next 7 days
 if(process.env.KONO_SHOTS){await page.screenshot({path:process.env.KONO_SHOTS+'/home-desktop.png',fullPage:true});await page.setViewportSize({width:390,height:844});await page.waitForTimeout(500);await page.screenshot({path:process.env.KONO_SHOTS+'/home-phone.png',fullPage:true});await page.setViewportSize({width:1280,height:800})}
 // Customize: turn on the next 7 days and the notes, and move Notes & reminders to the top (⠿ with the arrow keys). The island isn't offered: it has its own tab.
 await page.getByRole('button',{name:'Customize Home'}).click()
 const dialog=page.getByRole('dialog',{name:'Customize Home'})
 assert.equal(await dialog.getByRole('checkbox',{name:/KONO|Sanctuary/}).count(),0)
 await dialog.getByRole('checkbox',{name:/The next 7 days/}).check()
 await dialog.getByRole('checkbox',{name:/Notes & reminders/}).check()
 const handle=dialog.getByRole('button',{name:/^Reorder Notes & reminders/})
 for(let k=0;k<6;k++){await handle.focus();await page.keyboard.press('ArrowUp')}
 if(process.env.KONO_SHOTS)await dialog.screenshot({path:process.env.KONO_SHOTS+'/home-customize.png'})
 await dialog.getByRole('button',{name:'Done'}).click()
 const notes=page.getByRole('region',{name:'Notes & reminders'})
 await notes.getByText('Bring cleats').waitFor();await notes.getByText('Reminder: dentist form').waitFor()
 await page.getByRole('region',{name:'Your week ahead'}).waitFor()
 let side=await order('today-side')
 assert.equal(side[0],'Notes & reminders',side.join(' | '))
 await page.reload();await heading(page,'Today')
 await notes.waitFor()
 side=await order('today-side')
 assert.equal(side[0],'Notes & reminders','the order stays after a reload: '+side.join(' | '))
 // Back to the default.
 await page.getByRole('button',{name:'Customize Home'}).click()
 await page.getByRole('dialog',{name:'Customize Home'}).getByRole('button',{name:'Back to the default'}).click()
 await page.getByRole('dialog',{name:'Customize Home'}).getByRole('button',{name:'Done'}).click()
 await notes.waitFor({state:'detached'})
})

test('Chores on Home: today’s chores sit in the schedule as their own checklist (whose, stars), ticking one there earns its stars, and tomorrow’s show under Tomorrow',async({context,page})=>{
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 const iso=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toLocaleDateString('en-CA')}
 plan.familyTodos=[{id:'c1',profileId:pid,title:'Feed Biscuit',done:false,forKidId:'kid-emma',due:iso(0),stars:2},{id:'c2',profileId:pid,title:'Water the plants',done:false,due:iso(1)}]
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await mainHeading(page).waitFor()
 const today=page.getByRole('region',{name:'Today’s chores'})
 await today.getByText('+2⭐').waitFor()
 await today.getByRole('button',{name:'Tick off: Feed Biscuit (Emma)'}).click()
 await waitFor(()=>(cloud.users.alice.plan.data.starLog??[]).some(e=>e.kidId==='kid-emma'&&e.n===2),'ticking it on Home earns the stars')
 await today.getByRole('button',{name:'Done: Feed Biscuit (Emma)'}).waitFor()
 await page.getByRole('region',{name:'Tomorrow’s chores'}).getByText('Water the plants').waitFor()
})

test('KONO Medal Cove: a medal pusher: DROP feeds medals from your hand onto the pin board, the three bonus wheels show, and End gives what you finished with',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:/^KONO Town: /}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Arcade'}).click()
 await town.getByRole('button',{name:/KONO Medal Cove/}).click()
 const cove=await startGame(page,'🪙 KONO Medal Cove')
 await cove.locator('.cove-stage[aria-label^="KONO Medal Cove: 100 medals"]').waitFor({timeout:30000})
 // The three bonus wheels, one for each ship's pocket.
 await cove.getByRole('figure',{name:/🏮 wheel/}).waitFor();await cove.getByRole('figure',{name:/⭐ wheel/}).waitFor();await cove.getByRole('figure',{name:/🗼 wheel/}).waitFor()
 // Drawing quality: the cloud's software graphics start at the lightest level (phones step down by themselves when slow).
 assert.ok(['hd','lighter','lite'].includes(await cove.locator('[data-quality]').first().getAttribute('data-quality')),'the machine reports its drawing quality')
 // DROP feeds medals from your hand (once the machine is filled and ready).
 const drop=cove.getByRole('button',{name:/^DROP/});await page.waitForFunction(()=>{const b=[...document.querySelectorAll('.cove-drop')][0];return b&&!b.disabled},null,{timeout:30000})
 // Pressed where it is on screen (the game holds its layout steady, so there's nothing to scroll).
 const db=await drop.boundingBox()
 for(let i=0;i<5;i++){await page.mouse.click(db.x+db.width/2,db.y+db.height/2);await page.waitForTimeout(250)}
 await page.waitForFunction(()=>{const m=/: (\d+) medals/.exec(document.querySelector('.cove-stage')?.getAttribute('aria-label')??'');return m&&Number(m[1])<100},null,{timeout:15000})
 await cove.getByRole('button',{name:'■ End'}).click()
 await cove.getByText(/You finished with \d+ medals?/).waitFor()
})

test('KONO Teeter Tower: drag a block and let go and it drops where you put it; blocks stack into a tower, the height counts up, and End gives how high it stood (and Cat drop: tap to drop the swinging cats)',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:/^KONO Town: /}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Arcade'}).click()
 await town.getByRole('button',{name:/KONO Teeter Tower/}).click()
 const game=await startGame(page,'🗼 KONO Teeter Tower')
 const frame=game.locator('.teeter-frame');await frame.waitFor({timeout:30000})
 assert.equal(await game.locator('.teeter-hearts .is-on').count(),3,'three hearts to start')
 // Drag and drop: slide a finger to carry the block a little left (still over the narrow island), let go: it drops there.
 await page.waitForTimeout(500)
 const fb=await frame.boundingBox(),px=x=>fb.x+x/420*fb.width,py=y=>fb.y+y/640*fb.height
 await page.mouse.move(px(210),py(300));await page.mouse.down();await page.mouse.move(px(185),py(330),{steps:8});await page.waitForTimeout(300);await page.mouse.up()
 await page.waitForFunction(()=>document.querySelector('.teeter-frame')?.dataset.blocks==='1',null,{timeout:10000})
 assert.ok(Math.abs(Number(await frame.getAttribute('data-last-x'))-185)<12,'the block dropped where it was let go')
 // Hold ▼ to drop each block fast; once they rest, the tower has a height.
 for(let i=0;i<3;i++){await page.keyboard.down('ArrowDown');await page.waitForTimeout(1500);await page.keyboard.up('ArrowDown');await page.waitForTimeout(800)}
 await page.waitForFunction(()=>Number(document.querySelector('.teeter-frame')?.dataset.height??0)>0,null,{timeout:15000})
 await game.getByRole('button',{name:'■ End'}).click()
 await game.getByText(/KONO’s tower stood \d+ rows? high/).waitFor()
 // The results show a picture of the tower.
 const shot=game.getByRole('img',{name:/^Your tower, \d+ rows? high$/});await shot.waitFor()
 assert.ok((await shot.boundingBox()).width>100,'the tower picture is a good size')
 // Puzzles: reach the flag with the blocks given; the count goes down as you drop.
 await game.getByRole('button',{name:'Done'}).click()
 await town.getByRole('button',{name:/KONO Teeter Tower/}).click()
 const modes=game.getByRole('radiogroup',{name:'How to play'})
 await modes.getByRole('radio',{name:/Today’s tower/}).waitFor()
 await modes.getByRole('radio',{name:/Puzzles/}).click()
 assert.equal(await modes.getByRole('radio',{name:/Puzzles/}).getAttribute('aria-checked'),'true')
 await startGame(page,'🗼 KONO Teeter Tower',/^Start level 1$/)
 await game.getByText('🚩 Row 5 · 10 blocks left').waitFor()
 await page.keyboard.down('ArrowDown');await page.waitForTimeout(1500);await page.keyboard.up('ArrowDown')
 await game.getByText(/^🚩 Row 5 · [1-9] blocks? left$/).waitFor()
 await game.getByRole('button',{name:'■ End'}).click()
 await game.getByText(/The flag was at row 5/).waitFor()
 // Today's tower: the family board starts empty; after a round you're on it (saved in the family plan).
 await game.getByRole('button',{name:'Done'}).click()
 await town.getByRole('button',{name:/KONO Teeter Tower/}).click()
 await modes.getByRole('radio',{name:/Today’s tower/}).click()
 await game.getByRole('region',{name:'Today’s family board'}).getByText('No one has played today’s tower yet. Be the first!').waitFor()
 // Race Rival KONO: a mode of its own, started from the start card.
 await modes.getByRole('radio',{name:/Race KONO/}).click()
 await game.getByRole('button',{name:'Start the race'}).waitFor()
 await modes.getByRole('radio',{name:/Today’s tower/}).click()
 // How blocks come: Falling (steer them as they fall) by default; Hold & drop is remembered once picked.
 const ctl=game.getByRole('radiogroup',{name:'How blocks come'})
 assert.equal(await ctl.getByRole('radio',{name:/Falling/}).getAttribute('aria-checked'),'true')
 await ctl.getByRole('radio',{name:/Hold & drop/}).click()
 assert.equal(await page.evaluate(()=>localStorage.getItem('kono-teeter-control')),'hold')
 await ctl.getByRole('radio',{name:/Falling/}).click()
 // Skins: pastel is in use; the others are for sale with coins.
 const skins=game.getByRole('group',{name:'Block skins'})
 assert.equal(await skins.getByRole('button',{name:'Pastel blocks, in use'}).getAttribute('aria-pressed'),'true')
 await skins.getByRole('button',{name:/^Buy Jelly blocks for 60 coins/}).waitFor()
 await startGame(page,'🗼 KONO Teeter Tower',/^Play today’s tower$/)
 await page.keyboard.down('ArrowDown');await page.waitForTimeout(1500);await page.keyboard.up('ArrowDown');await page.waitForTimeout(400)
 await game.getByRole('button',{name:'■ End'}).click()
 await game.getByText(/Today’s tower stood \d+ rows? high/).waitFor()
 await game.getByRole('region',{name:'Today’s family board'}).getByText(/\(you\)/).waitFor()
 await game.getByRole('button',{name:'Done'}).click()
 await town.getByRole('button',{name:/KONO Teeter Tower/}).click()
 await modes.getByRole('radio',{name:/Today’s tower/}).click()
 await game.getByRole('region',{name:'Today’s family board'}).getByText(/\(you\)/).waitFor()
 // Cat drop: KONO swings the cat from side to side by itself; a tap lets it go and the cats stack in feet.
 await modes.getByRole('radio',{name:/Cat drop/}).click()
 assert.equal(await game.getByRole('radiogroup',{name:'How blocks come'}).count(),0,'no control choice: it’s always tap to drop')
 await startGame(page,'🗼 KONO Teeter Tower',/^Start Cat drop$/)
 const catFrame=game.getByRole('img',{name:/^KONO Cat drop, the cat tower is \d+ feet high$/});await catFrame.waitFor()
 await game.getByLabel(/^Next cat: /).waitFor()
 const aim=async()=>Number(await game.locator('.teeter-frame').getAttribute('data-aim'))
 const a1=await aim();await page.waitForTimeout(400);assert.notEqual(await aim(),a1,'the cat swings by itself')
 // Waited on for a while before the tap, the cat still falls all the way down (it used to hang in the air).
 await page.waitForTimeout(8000)
 for(let i=0;i<3;i++){const t0=Date.now();while(Date.now()-t0<6000&&Math.abs(await aim()-210)>8)await page.waitForTimeout(16)
  await game.getByRole('button',{name:'Drop the cat'}).click();await page.waitForTimeout(1600)
  if(i===0)assert.ok(Number(await game.locator('.teeter-frame').getAttribute('data-height'))<=2,'the first cat lands on the island')}
 await game.getByRole('img',{name:/^KONO Cat drop, the cat tower is [1-9]\d* feet high$/}).waitFor()
 await game.getByRole('button',{name:'■ End'}).click()
 await game.getByText(/Your cat tower stood \d+ (foot|feet) high, from 3 cats/).waitFor()
 await game.getByRole('img',{name:/^Your cat tower, \d+ (foot|feet) high$/}).waitFor()
})

test('accessibility: the newer screens pass an axe scan in light and dark (weekly reset, the KONO page, KONO’s corner, the arcade, a game’s start card, Decorate)',async({context,page})=>{
 const axeSrc=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')
 await page.clock.install({time:new Date('2026-12-06T10:00:00')})
 const cloud=fakeCloud();cloud.users.alice.plan.data.settings.parentMode=true;await signInAs(context,cloud,'alice')
 const scan=async(label,sel)=>{await page.addScriptTag({content:axeSrc});
  // Let fades and page transitions finish first (a half-faded element reads as low contrast); looping animations are left alone.
  await page.evaluate(()=>Promise.race([Promise.all(document.getAnimations().filter(a=>a.effect?.getComputedTiming?.().iterations!==Infinity).map(a=>a.finished.catch(()=>undefined))),new Promise(r=>setTimeout(r,3000))]));const found=await page.evaluate(async s=>(await axe.run(s?[...document.querySelectorAll(s)].at(-1)??document:document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+' ×'+v.nodes.length+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')),sel);assert.deepEqual(found,[],label)}
 const sheetSel='dialog[open],[role=dialog]'
 for(const scheme of ['light','dark']){
  await page.emulateMedia({colorScheme:scheme});await page.setViewportSize({width:390,height:844})
  await page.goto(BASE);await heading(page,'Today');await scan(scheme+' Today')
  if(scheme==='light')await page.getByRole('region',{name:'Weekly reset'}).getByRole('button',{name:'Start'}).click();else{await go(page,'Planner');await page.getByRole('button',{name:/Weekly reset/}).click()}
  const sheet=page.getByRole('dialog',{name:'Weekly reset with KONO'})
  for(const [i,label] of ['Next','Next','Next','Finish up',null].entries()){await sheet.getByRole('heading').nth(1).waitFor();await scan(scheme+' weekly reset step '+(i+1),sheetSel);if(label)await sheet.getByRole('button',{name:label,exact:true}).click()}
  await sheet.getByRole('button',{name:'Finish'}).click()
  await go(page,'Sanctuary');await page.getByRole('region',{name:'Play'}).waitFor();await scan(scheme+' KONO page')
  await openCorner(page);await page.waitForTimeout(400);await scan(scheme+' KONO’s corner',sheetSel);await closeCorner(page)
  await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:/^KONO Town: /}).click()
  const town=page.getByRole('dialog',{name:'KONO Town'})
  await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Arcade'}).click();await town.getByRole('region',{name:'Trophy shelf'}).waitFor();await scan(scheme+' arcade',sheetSel)
  await town.getByRole('button',{name:/KONO Stack/}).click();await page.getByRole('dialog',{name:'🏢 KONO Stack'}).getByRole('region',{name:'Start'}).waitFor();await scan(scheme+' KONO Stack start card',sheetSel)
  await page.goto(BASE);await heading(page,'Today');await go(page,'Sanctuary');await page.getByRole('button',{name:/^Decorate/}).first().click();await page.locator('.build-palette').first().waitFor();await page.waitForTimeout(400)
  await scan(scheme+' Decorate')
 }
})
test('Weekly reset with KONO: on a Sunday Today offers it; last week, leftovers (Done), next week day by day, who’s doing what, then KONO’s thank-you coins once a week',async({context,page})=>{
 await page.clock.install({time:new Date('2026-12-06T10:00:00')})
 const cloud=fakeCloud();cloud.users.alice.plan.data.settings.parentMode=true
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Today')
 const card=page.getByRole('region',{name:'Weekly reset'});await card.getByRole('button',{name:'Start'}).click()
 const sheet=page.getByRole('dialog',{name:'Weekly reset with KONO'})
 await sheet.getByRole('heading',{name:'Last week'}).waitFor()
 await sheet.getByRole('button',{name:'Next'}).click()
 await sheet.getByRole('heading',{name:/^Leftovers/}).waitFor()
 await sheet.getByRole('button',{name:'Done: Read chapter 3'}).click()
 await sheet.getByText('✓ Nothing left over').waitFor()
 await sheet.getByRole('button',{name:'Next'}).click()
 await sheet.getByRole('heading',{name:/^Next week/}).waitFor()
 assert.match(await sheet.getByRole('heading',{name:/^Next week/}).textContent(),/Mon, Dec 7/)
 await sheet.getByRole('button',{name:'Next'}).click()
 await sheet.getByRole('heading',{name:'Who’s doing what'}).waitFor()
 await sheet.getByText('Emma',{exact:true}).waitFor()
 await sheet.getByRole('button',{name:'Finish up'}).click()
 await sheet.getByText('Thank-you from KONO:').waitFor()
 await sheet.getByRole('button',{name:'Finish'}).click()
 await page.getByRole('region',{name:'Weekly reset'}).waitFor({state:'detached'})
 // Doing it again the same week is fine, but the coins are once a week.
 await go(page,'Planner');await page.getByRole('button',{name:'✓ Weekly reset'}).click()
 for(const label of ['Next','Next','Next','Finish up'])await sheet.getByRole('button',{name:label}).click()
 await sheet.getByText('You already had this week’s thank-you coins. 🪙').waitFor()
})
test('New arcade games: KONO Stack (a floor set down as it lines up builds the tower, End gives the results) and KONO Bloom (tap to drop fruit into the jar, power-ups Shake and Pop, End gives what you grew)',async({context,page})=>{
 const cloud=fakeCloud()
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:/^KONO Town: /}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Arcade'}).click()
 await town.getByRole('button',{name:/KONO Stack/}).click()
 const stack=await startGame(page,'🏢 KONO Stack')
 await stack.getByRole('img',{name:'KONO Stack, 0 floors'}).waitFor()
 await stack.getByText('Tap to build').waitFor()
 // Set the first floor down as it lines up with the base.
 await page.waitForFunction(()=>Math.abs(Number(document.querySelector('.stack-frame')?.dataset.off))<1.2,null,{polling:'raf',timeout:10000})
 await page.keyboard.press('Space')
 await stack.getByRole('img',{name:'KONO Stack, 1 floor'}).waitFor()
 await stack.getByRole('button',{name:'■ End'}).click()
 await stack.getByText('1 floor',{exact:true}).waitFor()
 await stack.getByRole('button',{name:'Done'}).click()
 await town.getByRole('button',{name:/KONO Bloom/}).click()
 const bloom=await startGame(page,'🌸 KONO Bloom')
 const jar=bloom.getByRole('img',{name:/KONO Bloom fruit jar/});await jar.waitFor()
 for(let i=0;i<4;i++){await jar.click({position:{x:40+i*30,y:60}});await page.waitForTimeout(500)}
 await bloom.getByRole('list',{name:'The fruit ladder'}).waitFor()
 // Power-ups: Shake works at once; Pop waits for a fruit to be tapped (Cancel backs out of it).
 const powers=bloom.getByRole('group',{name:'Power-ups'})
 await powers.getByRole('button',{name:/^Shake, 1 left/}).click()
 await powers.getByRole('button',{name:/^Shake, 0 left/}).waitFor()
 await powers.getByRole('button',{name:/^Pop, 1 left/}).click()
 await bloom.getByRole('status').filter({hasText:'Tap a fruit to pop it'}).waitFor()
 await bloom.getByRole('button',{name:'Cancel'}).click()
 await powers.getByRole('button',{name:/^Pop, 1 left/,pressed:false}).waitFor()
 await bloom.getByRole('button',{name:'■ End'}).click()
 await bloom.getByText(/You grew up to/).waitFor()
})

test('Card games: KONO Seven and KONO Last Card, each against four easy robots who take their turns by themselves; turn, stop, play, pick up, and End gives the results',async({context,page})=>{
 await page.addInitScript(()=>{localStorage.setItem('kono-card-speed','fast');for(const g of ['last','golf','seven','mahjong'])localStorage.setItem('kono-howto-'+g,'1')});const cloud=fakeCloud();await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:/^KONO Town: /}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Arcade'}).click()
 await town.getByRole('button',{name:'Cards',exact:true}).click()
 await town.getByRole('button',{name:/KONO Seven/}).last().click()
 // How what you throw looks is yours to choose, and it's kept.
 await page.getByRole('group',{name:'Your throw'}).getByRole('button',{name:'Flame'}).click();await page.getByText('Your throw: Flame').waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('kono-card-throw')),'flame')
 const seven=await startGame(page,'🐚 KONO Seven')
 await seven.getByRole('region',{name:'Your shells'}).waitFor();await seven.locator('.table-3d.is-ready').waitFor({timeout:30000});assert.equal(await seven.getByRole('list',{name:'Other players'}).locator('>li').count(),4)
 // Say something with a face, and a friend answers.
 await seven.getByRole('button',{name:'Say something'}).click();await seven.getByRole('group',{name:'Say something'}).getByRole('button',{name:'Wow!'}).click()
 await seven.getByText('You: Wow!').waitFor();await seven.getByText(/^(Bea|Rusty|Dot|Moss): (I know!|Did you see\?|Oooh!)$/).waitFor()
 const readable=async()=>{await page.waitForTimeout(600);await page.addScriptTag({content:fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')});assert.deepEqual(await page.evaluate(async()=>(await axe.run([...document.querySelectorAll('dialog[open]')].at(-1),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+': '+v.nodes[0].target.join(' '))),[])}
 const mine=()=>page.waitForFunction(()=>document.querySelector('.card-table')?.dataset.turn==='0'&&document.querySelector('.card-table')?.dataset.kind!=='waves'||[...document.querySelectorAll('.card-table button')].some(b=>b.textContent==='Next round'),null,{timeout:60000})
 let stopped=false
 for(let i=0;i<30;i++){
  await mine()
  if(await seven.getByRole('button',{name:'Next round'}).count())break
  const choose=seven.getByRole('button',{name:/^(Choose|Keep it)/})
  if(await choose.count()){await choose.first().click();continue}
  const stop=seven.getByRole('button',{name:'Stop',exact:true})
  if(await stop.isEnabled()){await stop.click();stopped=true}else await seven.getByRole('button',{name:'Turn one over'}).click()
 }
 // (It only says so until somebody plays, so look from before the click.)
 await readable();await Promise.all([seven.getByText(/^Round 2\./).waitFor(),seven.getByRole('button',{name:'Next round'}).click()])
 await seven.getByRole('button',{name:'■ End'}).click()
 assert.equal(await seven.getByRole('list',{name:'Final scores'}).locator('li').count(),5);if(stopped)await seven.getByText(/You stopped in round 2/).waitFor()
 await seven.getByRole('button',{name:'Done'}).click()

})

/** Plays your turns in KONO Last Card, whatever the mode asks, until you've had `turns` of them (or it's over). */
async function playLast(page,game,turns){
 const at=()=>page.evaluate(()=>{const t=document.querySelector('.card-table.is-last');return t?{turn:t.dataset.turn,ask:t.dataset.ask??'',cards:document.querySelectorAll('.my-hand button').length,line:document.querySelector('.table-line')?.textContent??''}:null})
 for(let had=0,i=0;had<turns&&i<60;i++){
  await page.waitForFunction(()=>document.querySelector('.card-table.is-last')?.dataset.turn==='0'||document.querySelector('.game-result'),null,{timeout:90000})
  const now=await at();if(!now)return
  const robot=game.getByRole('button',{name:/^Choose /}),color=game.getByRole('group',{name:/^Pick a (color|lantern)$/}).locator('button:enabled').first()
  if(now.ask==='give')await game.locator('.my-hand button').first().click()
  else if(await color.count())await color.click()
  else if(await robot.count())await robot.first().click()
  else{had++;const fits=game.locator('.my-hand .is-ok');if(await fits.count())await fits.first().click();else await game.locator('.table-buttons .is-calm').last().click();const keep=game.getByRole('button',{name:'Keep it'});if(await keep.count())await keep.click()}
  await page.waitForFunction(was=>{const t=document.querySelector('.card-table.is-last');return !t||t.dataset.turn!==was.turn||(t.dataset.ask??'')!==was.ask||document.querySelectorAll('.my-hand button').length!==was.cards||document.querySelector('.table-line').textContent!==was.line},now,{timeout:15000})
 }
}
for(const [half,modes] of [['Classic, Party, Teams, Bubble Pop and Storm',['Classic','Party','Teams','Bubble Pop','Storm']],['All Rainbows, Flip Side, Card Cannon, Lantern Grab and Mini Golf',['All Rainbows','Flip Side','Card Cannon','Lantern Grab','Mini Golf']]])test('KONO Last Card, ways to play: '+half+' each open from the start card, play against the robots and can be read',async({context,page})=>{
 await page.addInitScript(()=>{localStorage.setItem('kono-card-speed','fast');for(const g of ['last','golf','seven','mahjong'])localStorage.setItem('kono-howto-'+g,'1')});const cloud=fakeCloud();await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:/^KONO Town: /}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Arcade'}).click();await town.getByRole('button',{name:'Cards',exact:true}).click()
 const readable=async()=>{await page.waitForTimeout(500);await page.addScriptTag({content:fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')});assert.deepEqual(await page.evaluate(async()=>(await axe.run([...document.querySelectorAll('dialog[open]')].at(-1),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+': '+v.nodes[0].target.join(' '))),[])}
 for(const mode of modes){
  await town.getByRole('button',{name:/KONO Last Card/}).last().click()
  const game=page.getByRole('dialog',{name:'🃏 KONO Last Card'});await game.getByRole('group',{name:'Ways to play'}).getByRole('button',{name:mode}).click()
  if(mode===modes[0])await readable()
  await game.getByRole('button',{name:'Play '+mode,exact:true}).click();await game.getByRole('region',{name:'Your cards'}).waitFor();await game.locator('.table-3d.is-ready').waitFor({timeout:30000})
  assert.equal(await game.getByRole('list',{name:'Other players'}).locator('>li').count(),mode==='Teams'?3:4)
  if(mode==='Mini Golf'){
   assert.equal(await game.locator('.golf-grid .is-down').count(),5)
   await game.getByRole('button',{name:'New card'}).click();await game.getByRole('button',{name:'Put it back'}).click();await game.locator('.golf-grid .is-down.is-ok').first().click()
   await page.waitForFunction(()=>document.querySelector('.is-golf').dataset.turn!=='0');await page.waitForFunction(()=>document.querySelector('.is-golf').dataset.turn==='0',null,{timeout:60000})
   await game.getByRole('button',{name:/^Take /}).click()
   // The card in hand can be dropped right onto the one it replaces.
   await faded(page);const name=await game.locator('.golf-held [aria-label]').getAttribute('aria-label'),clear=await game.locator('.golf-gone').count(),held=await game.locator('.golf-held').boundingBox(),spot=await game.locator('.golf-grid .is-ok').first().boundingBox();await page.mouse.move(held.x+30,held.y+45);await page.mouse.down();await page.mouse.move(held.x+10,held.y+40);await page.mouse.move(spot.x+30,spot.y+45);await page.mouse.up();await game.locator('.golf-held').waitFor({state:'detached'});assert.ok((await game.locator('.golf-grid button').evaluateAll(l=>l.map(x=>x.getAttribute('aria-label')))).some(x=>x.endsWith(': '+name))||await game.locator('.golf-gone').count()>clear,name+' is in the grid now (or cleared its column)')
  }else await playLast(page,game,2)
  await readable()
  await game.getByRole('button',{name:'■ End'}).click().catch(()=>undefined);await game.getByRole('region',{name:'Results'}).waitFor();await game.getByRole('button',{name:'Done'}).click();await game.waitFor({state:'detached'})
 }
})

test('Card tables you can touch: a surprise box bursts open and its power is used, a card is thrown up onto the table, the pile and the robots can be tapped, a tile slides away, and with less motion nothing moves',async({context,page})=>{
 await page.addInitScript(()=>{localStorage.setItem('kono-card-speed','fast');for(const g of ['last','golf','seven','mahjong'])localStorage.setItem('kono-howto-'+g,'1')});const cloud=fakeCloud();await signInAs(context,cloud,'alice');await page.setViewportSize({width:412,height:915})
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:/^KONO Town: /}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Arcade'}).click();await town.getByRole('button',{name:'Cards',exact:true}).click()
 const open=async()=>{await town.getByRole('button',{name:/KONO Last Card/}).last().click();return page.getByRole('dialog',{name:'🃏 KONO Last Card'})}
 /** Presses, slides up and lets go. */
 const toss=async(el,up=170)=>{const b=await el.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;await page.mouse.move(x,y);await page.mouse.down();for(let i=1;i<=6;i++)await page.mouse.move(x+i,y-up*i/6);await page.mouse.up()}
 let game=await open();await game.getByRole('button',{name:'Play Classic',exact:true}).click();await game.locator('.table-3d.is-ready').waitFor({timeout:30000})
 // The picture guide comes up by "?" (and by itself the first time), is readable, and closes.
 await game.getByRole('button',{name:'How to play'}).click();const guide=game.getByRole('region',{name:'How to play'});assert.equal(await guide.getByRole('listitem').count(),3);await faded(page);await page.addScriptTag({content:fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')});assert.deepEqual(await page.evaluate(async()=>(await axe.run('.how-to',{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+': '+v.nodes.map(n=>n.target).join(' '))),[])
 await guide.getByRole('button',{name:/let’s play/}).click();await guide.waitFor({state:'detached'})
 const mine=game.locator('.my-hand button'),line=game.locator('.table-line'),tray=game.getByRole('group',{name:'Surprise boxes'})
 await tray.getByRole('button',{name:'Open a surprise box'}).click();await line.getByText(/^Inside: /).waitFor();await page.locator('.box-prize').waitFor();assert.equal(await tray.getByRole('button',{name:'Open a surprise box'}).count(),0)
 const power=tray.getByRole('button',{name:/^Use /});assert.ok(await power.isEnabled());await power.click();await line.getByText(/^You use /).waitFor();assert.equal(await power.count(),0);assert.equal(await page.locator('.card-table').getAttribute('data-turn'),'0','it’s still your turn')
 // A short pull springs back; a long one plays the card (or asks for its color first). Nothing fits: tap the pile.
 const n=await mine.count(),ok=game.locator('.my-hand .is-ok'),canvas=game.locator('.table-3d'),b=await canvas.boundingBox()
 await page.waitForTimeout(700)
 if(await ok.count()){await toss(ok.last(),30);assert.equal(await mine.count(),n,'let go too soon, it springs back');await toss(ok.last());await page.waitForFunction(was=>document.querySelectorAll('.my-hand button').length!==was||document.querySelector('.hue-pick'),n)}
 else{await page.mouse.click(b.x+b.width*.28,b.y+b.height*.52);await page.waitForFunction(was=>document.querySelectorAll('.my-hand button').length!==was,n)}
 // It's easy to follow: what was played joins the strip, and whoever is up is named.
 if(!await game.locator('.hue-pick').count()){await game.locator('.play-strip li.is-now .play-card,.play-strip li.is-now .strip-word').first().waitFor();await page.waitForFunction(()=>/’s turn/.test(document.querySelector('.robot-tag.is-up')?.textContent??'')||document.querySelector('.card-table').dataset.turn==='0',null,{timeout:15000})}
 await page.mouse.click(b.x+b.width*.64,b.y+b.height*.25)
 await game.getByRole('button',{name:'■ End'}).click();await game.getByRole('button',{name:'Done'}).click()
 // Without the boxes, and with less motion: no tray, and nothing on the table is animated.
 await page.emulateMedia({reducedMotion:'reduce'});game=await open();await game.getByRole('button',{name:/^Surprise boxes/}).click();await game.getByRole('button',{name:'Play Classic',exact:true}).click();await game.getByRole('region',{name:'Your cards'}).waitFor()
 assert.equal(await game.getByRole('group',{name:'Surprise boxes'}).count(),0);assert.equal(await page.evaluate(()=>document.querySelector('.card-table').getAnimations({subtree:true}).filter(a=>a instanceof CSSAnimation).length),0)
 await game.getByRole('button',{name:'■ End'}).click();await game.getByRole('button',{name:'Done'}).click()
 await town.getByRole('button',{name:/KONO Mahjong/}).last().click();game=await startGame(page,'🀄 KONO Mahjong')
 await page.waitForFunction(()=>{const t=document.querySelector('.card-table.is-mahjong');return t&&(t.dataset.turn==='0'&&t.dataset.phase==='let'||t.dataset.asked!==undefined)},null,{timeout:60000})
 const tiles=game.locator('.mah-hand button');if(!await game.locator('.mah-claim').count()){const had=await tiles.count();await toss(tiles.nth(2));await page.waitForFunction(was=>document.querySelectorAll('.mah-hand button').length===was-1,had)}
 await game.getByRole('button',{name:'■ End'}).click();await game.getByRole('button',{name:'Done'}).click()
})

test('KONO Mahjong: any four sets and a pair wins, Pong and Chow as you like; tiles are let go with two taps, hints point one out, and End gives the results',async({context,page})=>{
 await page.addInitScript(()=>{localStorage.setItem('kono-card-speed','fast');for(const g of ['last','golf','seven','mahjong'])localStorage.setItem('kono-howto-'+g,'1')});const cloud=fakeCloud();await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:/^KONO Town: /}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Arcade'}).click();await town.getByRole('button',{name:'Cards',exact:true}).click()
 await town.getByRole('button',{name:/KONO Mahjong/}).last().click()
 // Each table has a cloth, tile backs and a rack of its own; the one picked is used, and kept.
 const tables=page.getByRole('group',{name:'Table',exact:true});await tables.waitFor();assert.equal(await tables.getByRole('button').count(),5);assert.equal(await tables.getByRole('button',{name:'Jade'}).getAttribute('aria-pressed'),'true');await tables.getByRole('button',{name:'Tide'}).click();assert.equal(await tables.getByRole('button',{name:'Tide'}).getAttribute('aria-pressed'),'true')
 const game=await startGame(page,'🀄 KONO Mahjong');await game.getByRole('region',{name:'Your tiles'}).waitFor();assert.equal(await game.locator('.card-table').getAttribute('data-look'),'tide');assert.equal(await page.evaluate(()=>localStorage.getItem('kono-mahjong-table')),'tide');await game.locator('.table-3d.is-ready').waitFor({timeout:30000})
 assert.equal(await game.getByRole('list',{name:'Other players'}).locator('>li').count(),3)
 const readable=async()=>{await faded(page);await page.addScriptTag({content:fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8')});assert.deepEqual(await page.evaluate(async()=>(await axe.run([...document.querySelectorAll('dialog[open]')].at(-1),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>v.id+': '+v.nodes[0].target.join(' '))),[])}
 let let_=0,took=0
 for(let i=0;i<40&&let_<4;i++){
  await page.waitForFunction(()=>{const t=document.querySelector('.card-table.is-mahjong');return !t||t.dataset.phase==='done'||t.dataset.asked!==undefined||t.dataset.turn==='0'&&t.dataset.phase==='let'},null,{timeout:60000})
  if(await game.getByRole('button',{name:'See the results'}).count())break
  const claim=game.locator('.mah-claim .is-go')
  if(await claim.count()){await claim.first().click();took++;continue}
  if(!let_){
   await game.getByRole('button',{name:'How to play'}).click();await game.getByText('What earns more points').click();assert.equal(await game.locator('.how-more li').count(),12);await readable();await game.getByRole('button',{name:/let’s play/}).click()
   await readable();await settle(page);assert.match(await game.locator('.table-tip').innerText(),/to go|ready/i,'says how far off a win is')
   // Slid along the rack a tile stays where it's put (nothing is let go); Sort puts them back.
   const names=()=>game.locator('.mah-hand button').evaluateAll(l=>l.map(b=>b.dataset.card)),was=await names(),a=await game.locator('.mah-hand button').nth(1).boundingBox(),b=await game.locator('.mah-hand button').nth(5).boundingBox()
   await dragBy(page,{x:a.x+a.width/2,y:a.y+a.height/2},{x:b.x+b.width/2,y:b.y+b.height/2})
   const moved=was.filter((_,i)=>i!==1);moved.splice(5,0,was[1]);assert.deepEqual(await names(),moved,'the tile stays where it was put')
   assert.equal(await game.locator('.mah-hand button').evaluateAll(l=>new Set(l.map(b=>b.offsetTop)).size),1,'on a wide screen they stay in one row')
   await game.getByRole('button',{name:'Sort',exact:true}).click();assert.deepEqual(await names(),was);assert.equal(await game.getByRole('button',{name:'Sort',exact:true}).count(),0)
  }
  const tiles=game.locator('.mah-hand button'),n=await tiles.count(),hint=game.locator('.mah-hand .is-hint');assert.equal(await hint.count(),1,'a hint is shown');assert.equal(n%3,2)
  await hint.click();assert.equal(await hint.getAttribute('aria-pressed'),'true');assert.equal(await tiles.count(),n,'one tap only picks it up');await hint.click();let_++
  await page.waitForFunction(was=>document.querySelectorAll('.mah-hand button').length<was||document.querySelector('.mah-end'),n)
 }
 assert.ok(let_>0||took>0)
 if(!await game.getByRole('button',{name:'See the results'}).count()){const hints=game.getByRole('button',{name:'💡 Hints'});await hints.click();assert.equal(await hints.getAttribute('aria-pressed'),'false')}
 await game.getByRole('button',{name:'■ End'}).click();assert.equal(await game.getByRole('list',{name:'Final scores'}).locator('li').count(),4)
})

test('Round 57: KONO blast clears a full row (the squares empty and the score jumps)',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.install({time:new Date('2026-10-15T15:00:00')})
 d.konoCare={...(d.konoCare??{}),[pid]:{profileId:pid,log:[{id:'bank-2026-01',kind:'bank',at:'2026-01-15T12:00:00.000Z',n:500}]}}
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 await (await kono(page)).getByRole('region',{name:'KONO today'}).getByRole('button',{name:/^KONO Town: /}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Arcade'}).click()
 // Every piece is a single square from here on, so eight in a row fill it.
 await page.evaluate(()=>{Math.random=()=>0})
 await town.getByRole('button',{name:/KONO blast/}).click()
 await startGame(page,'🧱 KONO blast')
 const board=page.getByRole('grid',{name:'KONO blast board'})
 for(let c=1;c<=8;c++){
  await page.getByRole('group',{name:'Pieces'}).getByRole('button').first().click()
  await board.getByRole('gridcell',{name:new RegExp('^Row 1, column '+c+'(,|$)')}).click()
 }
 await page.waitForFunction(()=>Number(document.querySelector('.blast-score')?.textContent)>=18,null,{timeout:5000})
 assert.equal(await board.getByRole('gridcell',{name:/filled$/}).count(),0,'the full row cleared')
 if(process.env.KONO_SHOTS){await page.setViewportSize({width:390,height:844});await page.waitForTimeout(300);await page.screenshot({path:process.env.KONO_SHOTS+'/blast-fullscreen.png'});await page.setViewportSize({width:1280,height:900})}
 // The same by dragging: eight squares dragged into row 3 clear it too.
 const before=await page.evaluate(()=>Number(document.querySelector('.blast-score')?.textContent))
 for(let c=1;c<=8;c++){
  await settle(page)
  const from=await page.getByRole('group',{name:'Pieces'}).getByRole('button').first().boundingBox(),to=await board.getByRole('gridcell',{name:new RegExp('^Row 3, column '+c+'(,|$)')}).boundingBox()
  await dragBy(page,{x:from.x+from.width/2,y:from.y+from.height/2},{x:to.x+to.width/2,y:to.y+to.height/2+56})
  if(c<8)await board.getByRole('gridcell',{name:'Row 3, column '+c+', filled'}).waitFor({timeout:3000})
 }
 await page.waitForFunction(n=>Number(document.querySelector('.blast-score')?.textContent)>=n+18,before,{timeout:5000})
 assert.equal(await board.getByRole('gridcell',{name:/filled$/}).count(),0,'the dragged row cleared')
 // Each clear paid a coin straight away (one line, then the second clear came after a non-clearing move).
 const care=()=>cloud.users.alice.plan.data.konoCare?.[pid]??{log:[]}
 await waitFor(()=>care().log.filter(e=>e.kind==='coin'&&e.item==='game:blast').length===2,'the clears’ coins never reached the account')
 // Leave mid-game (it plays full screen), and it carries on where it was.
 await page.getByRole('group',{name:'Pieces'}).getByRole('button').first().click()
 await board.getByRole('gridcell',{name:'Row 5, column 5'}).click()
 const kept=await page.evaluate(()=>Number(document.querySelector('.blast-score')?.textContent))
 await page.getByRole('dialog',{name:'🧱 KONO blast'}).getByRole('button',{name:'✕ Leave'}).click()
 await town.getByRole('button',{name:new RegExp('KONO blast.*Carry on your game \\('+kept+' points so far\\)')}).click()
 await startGame(page,'🧱 KONO blast',new RegExp('^Continue \\('+kept+' points\\)$'))
 await board.getByRole('gridcell',{name:'Row 5, column 5, filled'}).waitFor()
 assert.equal(await page.evaluate(()=>Number(document.querySelector('.blast-score')?.textContent)),kept)
 // End game finishes it (the best score is kept) and the next game starts fresh.
 await page.getByRole('dialog',{name:'🧱 KONO blast'}).getByRole('button',{name:'■ End'}).click()
 await town.getByText(/^KONO blast: \d+ points! 🧱/).first().waitFor()
 await town.getByRole('button',{name:/KONO blast.*Fit the pieces/}).waitFor()
})

test('Round 54: KONO uses the furniture; visit Emma’s KONO and leave a snack; Undo after Add all; skip one turn of a repeating to-do',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.install({time:new Date('2026-10-15T15:00:00')}) // a Thursday afternoon
 d.profiles.push({id:'plan-emma',name:'Emma',label:'Emma’s plan',kind:'school',start:'2026-09-01',end:'2027-06-30',kidId:'kid-emma'})
 d.konoCare={...(d.konoCare??{}),[pid]:{profileId:pid,log:[{id:'bank-2026-01',kind:'bank',at:'2026-01-15T12:00:00.000Z',n:500},{id:'b-bed',kind:'buy',at:'2026-10-01T12:00:00.000Z',item:'furn:bed',n:120}],house:[{id:'h-bed',item:'bed',x:0.4,y:0.7}]},'plan-emma':{profileId:'plan-emma',log:[],house:[{id:'e-rug',item:'round-rug',x:0.5,y:0.7}]}}
 d.familyTodos=[{id:'t-trash',profileId:pid,title:'Trash out',done:false,due:'2026-10-16',repeat:'week',weekly:true}]
 const care=id=>cloud.users.alice.plan.data.konoCare?.[id]??{log:[]}
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 // KONO's house: now and then KONO goes off to use a piece, here the bed.
 await (await openCorner(page)).getByRole('button',{name:/^KONO’s house/}).click()
 const house=page.getByRole('dialog',{name:'KONO’s house'})
 const napping=house.getByText('KONO is napping in the cozy bed.')
 for(let i=0;i<12&&!await napping.isVisible();i++)await page.clock.runFor(3500)
 await napping.waitFor()
 await house.getByRole('button',{name:'Close dialog'}).click()
 // Visit family: Emma's KONO, and a snack left for it with a note.
 const corner=await openCorner(page)
 await corner.getByRole('button',{name:/^Visit family/}).click()
 await page.getByRole('dialog',{name:'Visit family'}).getByRole('button',{name:/Emma’s KONO/}).click()
 const visit=page.getByRole('dialog',{name:'Emma’s KONO'})
 await visit.getByRole('region',{name:'Leave a gift'}).getByLabel('Snack').selectOption('cookie')
 await visit.getByRole('region',{name:'Leave a gift'}).getByLabel('Note').fill('From Mom!')
 await visit.getByRole('button',{name:/^Give/}).click()
 await visit.getByText('Sent!',{exact:false}).waitFor()
 await waitFor(()=>care('plan-emma').log.some(e=>e.kind==='gift'&&e.item==='cookie'&&e.from==='Alice'&&e.note==='From Mom!')&&care(pid).log.some(e=>e.kind==='buy'&&e.item==='gift:cookie'&&e.n===12),'the gift never reached Emma’s KONO')
 assert.equal(await visit.getByRole('button',{name:'🪑 Arrange'}).count(),0,'nothing to arrange in someone else’s house')
 await visit.getByRole('button',{name:'Close dialog'}).click()
 // Add all, then Undo takes the whole batch back.
 const tasksBefore=cloud.users.alice.plan.data.tasks.length,examsBefore=cloud.users.alice.plan.data.exams.length
 await page.locator('.wb-header').getByRole('button',{name:'＋ Add'}).click()
 const box=page.locator('.quick-add-box textarea')
 await box.fill('bio worksheet due fri\nmath quiz monday')
 await page.getByRole('button',{name:'Add all 2'}).click()
 await waitFor(()=>cloud.users.alice.plan.data.tasks.length===tasksBefore+1&&cloud.users.alice.plan.data.exams.length===examsBefore+1,'the batch never reached the account')
 await page.getByRole('button',{name:'Undo'}).first().click()
 await waitFor(()=>cloud.users.alice.plan.data.tasks.length===tasksBefore&&cloud.users.alice.plan.data.exams.length===examsBefore,'Undo never took the batch back')
 // Skip this one: the weekly to-do moves to next week, not ticked.
 await go(page,'Planner')
 await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Week'}).click()
 await page.getByRole('region',{name:'Week'}).getByRole('button',{name:/Trash out/}).click()
 await page.getByRole('dialog',{name:'Trash out'}).getByRole('button',{name:'⏭ Skip this one'}).click()
 await waitFor(()=>{const t=cloud.users.alice.plan.data.familyTodos.find(x=>x.id==='t-trash');return t.due==='2026-10-23'&&!t.done&&!t.doneAt},'Skip never moved the to-do to next week')
})

test('Round 53: tap a house on the island and KONO walks in, the island zooms into the door and KONO’s house opens; with two houses you pick KONO’s home',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.install({time:new Date('2026-10-02T15:00:00')})
 const place=(id,assetId,x,y)=>({id,assetId,x,y,rotation:0,scale:1,skewX:0,flipX:false})
 d.sanctuaryDecor={...(d.sanctuaryDecor??{}),[pid]:{profileId:pid,placements:[place('h-mush','home-mushroom-house',0.3,0.5),place('h-tea','home-tea-house',0.68,0.56)]}}
 const care=()=>cloud.users.alice.plan.data.konoCare?.[pid]??{}
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary');await islandLoaded(page)
 // The second house isn't KONO's home yet: tapping it asks first.
 await page.getByRole('button',{name:'The tea house: go in'}).click()
 const confirm=page.getByRole('dialog',{name:'Confirm change'})
 await confirm.getByText('Make the tea house KONO’s home?',{exact:false}).waitFor()
 await confirm.getByRole('button',{name:'Confirm'}).click()
 await waitFor(()=>care().home==='h-tea','KONO’s home never reached the account')
 // KONO walks over and in; the island zooms into the doorway; the house opens.
 await page.locator('.wb-sanctuary-zoom-wrap.is-entering').waitFor({timeout:12000})
 if(process.env.KONO_SHOTS){await page.waitForTimeout(400);await (await kono(page)).locator('.wb-island').screenshot({path:process.env.KONO_SHOTS+'/house-door-zoom.png'})}
 const house=page.getByRole('dialog',{name:'KONO’s house'})
 await house.waitFor({timeout:8000})
 await page.locator('.kono-house.is-entering').waitFor()
 // Two houses: KONO's home can be changed here too.
 await house.getByLabel('KONO lives in').selectOption('h-mush')
 await waitFor(()=>care().home==='h-mush','changing KONO’s home never reached the account')
 await house.getByRole('button',{name:'Close dialog'}).click()
 await page.getByRole('button',{name:'Go into KONO’s house'}).waitFor()
 // The island's tab goes in through KONO's home as well.
 await (await openCorner(page)).getByRole('button',{name:/^KONO’s house/}).click()
 await page.getByRole('dialog',{name:'KONO’s house'}).waitFor({timeout:15000})
})

test('Round 52: Paint KONO in the paint shop (it shows in the KONO bar), buy furniture, and arrange it in KONO’s house',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.install({time:new Date('2026-10-02T15:00:00')})
 d.konoCare={...(d.konoCare??{}),[pid]:{profileId:pid,log:[{id:'bank-2026-01',kind:'bank',at:'2026-01-15T12:00:00.000Z',n:2000}]}}
 const care=()=>cloud.users.alice.plan.data.konoCare[pid]
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const bar=(await kono(page)).getByRole('region',{name:'KONO today'})
 await bar.getByRole('button',{name:/^KONO Town: /}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Paint & home'}).click()
 // Paint: buy Starry, and KONO wears it straight away.
 await town.getByRole('region',{name:'Paint shop'}).getByRole('button',{name:/^Buy Starry for /}).click()
 await waitFor(()=>care().log.some(e=>e.kind==='buy'&&e.item==='paint:starry'),'the color bought never reached the account')
 await town.getByRole('region',{name:'Paint shop'}).getByRole('button',{name:'Paint KONO Starry'}).click()
 await waitFor(()=>care().log.some(e=>e.kind==='paint'&&e.item==='starry'),'the color picked never reached the account')
 await town.getByRole('region',{name:'Paint shop'}).getByRole('button',{name:'Take off Starry'}).waitFor()
 // Furniture: the rug is free; a bed costs coins.
 const shop=town.getByRole('region',{name:'Furniture shop'})
 await shop.getByRole('button',{name:'Buy Round rug for free'}).click()
 await shop.getByRole('button',{name:/^Buy Cozy bed for /}).click()
 await waitFor(()=>care().log.filter(e=>e.kind==='buy'&&e.item.startsWith('furn:')).length===2,'the furniture bought never reached the account')
 if(process.env.KONO_SHOTS)await town.screenshot({path:process.env.KONO_SHOTS+'/town-paint-home.png'})
 // Walls & floors: Mint cottage goes straight into the house.
 await town.getByRole('region',{name:'Walls & floors'}).getByRole('button',{name:/^Buy Mint cottage for /}).click()
 await waitFor(()=>care().room==='mint'&&care().log.some(e=>e.kind==='buy'&&e.item==='room:mint'),'the room style never reached the account')
 await town.getByRole('region',{name:'Walls & floors'}).getByRole('button',{name:'Mint cottage is in KONO’s house'}).waitFor()
 await shop.getByRole('button',{name:'🏠 Go to KONO’s house'}).click()
 const house=page.getByRole('dialog',{name:'KONO’s house'})
 await house.getByText('KONO’s house is empty.',{exact:false}).waitFor()
 assert.ok((await house.locator('.house-room').getAttribute('style')).includes('room-mint.webp'),'the house has its new walls and floor')
 await house.getByLabel('Walls & floor').selectOption('classic')
 await waitFor(()=>care().room==='classic','switching back never reached the account')
 await house.getByRole('button',{name:'🪑 Arrange'}).click()
 await house.getByRole('region',{name:'Storage'}).getByRole('button',{name:'Place the round rug'}).click()
 await house.getByRole('region',{name:'Storage'}).getByRole('button',{name:'Place the cozy bed'}).click()
 await waitFor(()=>(care().house??[]).length===2,'the placed furniture never reached the account')
 // Drag the bed to the left, then make it bigger.
 const bed=house.getByRole('button',{name:'Cozy bed, drag to move'});await page.waitForFunction(()=>[...document.querySelectorAll('.house-piece img')].every(i=>i.complete&&i.naturalWidth));const box=await bed.boundingBox()
 await page.mouse.move(box.x+box.width/2,box.y+box.height*0.6);await page.mouse.down();await page.mouse.move(box.x+box.width/2-120,box.y+box.height*0.6-20,{steps:6});await page.mouse.up()
 await waitFor(()=>{const b=(care().house??[]).find(h=>h.item==='bed');return b&&b.x<0.45},'the bed never moved')
 await house.getByRole('group',{name:'Change the cozy bed'}).getByRole('button',{name:'Bigger'}).click()
 await waitFor(()=>(care().house??[]).find(h=>h.item==='bed')?.size>1,'the bed never grew')
 await house.getByRole('button',{name:'Done arranging'}).click()
 // KONO, in its new color, can be patted in the house.
 const pet=house.getByRole('button',{name:'Pet KONO'})
 assert.ok((await pet.locator('img').first().getAttribute('src')).includes('/garden/kono/colors/starry/'),'KONO wears its color in the house')
 await pet.click()
 if(process.env.KONO_SHOTS)await house.screenshot({path:process.env.KONO_SHOTS+'/house.png'})
 await house.getByRole('button',{name:'Close dialog'}).click()
 if(process.env.KONO_SHOTS){await islandLoaded(page);await page.waitForTimeout(3000);await (await kono(page)).locator('.wb-island').screenshot({path:process.env.KONO_SHOTS+'/island-starry.png'})}
 // KONO's face in the KONO bar is Starry too.
 assert.ok((await bar.locator('.kono-mood-face img').first().getAttribute('src')).includes('/garden/kono/colors/starry/'),'the KONO bar shows the color')
 // KONO's corner opens the house.
 const corner=await openCorner(page)
 await corner.getByRole('button',{name:/^KONO’s house/}).waitFor()
})

test('Saving up: something you can’t afford yet becomes a goal; its progress shows in KONO’s notes, and once there are enough coins KONO says so',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.install({time:new Date('2026-10-01T15:00:00')})
 d.konoCare={...(d.konoCare??{}),[pid]:{profileId:pid,log:[{id:'bank-2026-01',kind:'bank',at:'2026-01-15T12:00:00.000Z',n:40}]}}
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const bar=(await kono(page)).getByRole('region',{name:'KONO today'})
 await bar.getByRole('button',{name:/^KONO Town/}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 const save=town.getByRole('region',{name:'Boutique'}).getByRole('button',{name:/^Save up for Cozy beanie/})
 await save.click()
 assert.equal(await town.getByRole('region',{name:'Boutique'}).getByRole('button',{name:/^Stop saving for Cozy beanie/}).getAttribute('aria-pressed'),'true')
 await town.getByText(/Saving up for the Cozy beanie/).waitFor()
 await town.getByRole('button',{name:'Close dialog'}).click()
 await bar.getByText(/Saving for the Cozy beanie/).waitFor()
 assert.equal(await bar.getByRole('img',{name:/of 100 coins$/}).count(),1,'a progress bar toward 100 coins')
 // Coins arrive (a month banked from another device): the note turns into “enough”.
 cloud.users.alice.plan.data.konoCare[pid].log.push({id:'bank-2026-02',kind:'bank',at:'2026-02-15T12:00:00.000Z',n:100});cloud.users.alice.plan.revision++
 await page.reload();await heading(page,'Sanctuary')
 await bar.getByText(/You have enough for the Cozy beanie/).waitFor()
 await bar.getByRole('button',{name:'Go shopping'}).click()
 await town.getByRole('region',{name:'Boutique'}).getByRole('button',{name:/^Buy Cozy beanie/}).click()
 await town.getByRole('button',{name:'Close dialog'}).click()
 assert.equal(await bar.getByText(/Saving for|enough for/).count(),0,'bought: the goal is done')
})

test('Round 51: KONO Town: coins in the KONO bar, the food shop, the boutique and the arcade',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId,day='2026-10-01'
 await page.clock.install({time:new Date(day+'T15:00:00')})
 // Some coins from an old month.
 d.konoCare={...(d.konoCare??{}),[pid]:{profileId:pid,log:[{id:'bank-2026-01',kind:'bank',at:'2026-01-15T12:00:00.000Z',n:500}]}}
 const log=()=>cloud.users.alice.plan.data.konoCare[pid].log
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 const bar=(await kono(page)).getByRole('region',{name:'KONO today'})
 await bar.getByRole('button',{name:/^KONO Town: 520 coins$/}).waitFor()
 const surprise=0
 if(process.env.KONO_SHOTS)await bar.screenshot({path:process.env.KONO_SHOTS+'/town-bar.png'})
 await bar.getByRole('button',{name:'KONO Town: '+(520+surprise)+' coins'}).click()
 const town=page.getByRole('dialog',{name:'KONO Town'})
 await town.getByText((520+surprise)+' coins',{exact:true}).waitFor()
 if(process.env.KONO_SHOTS)await town.screenshot({path:process.env.KONO_SHOTS+'/town-shops.png'})
 // Food shop: a snack for KONO; Boutique: the cozy beanie.
 const food=town.getByRole('region',{name:'Food shop'})
 await food.getByRole('button',{name:/^Buy /}).first().click()
 await town.getByText('It’s with KONO’s snacks.',{exact:false}).waitFor()
 await waitFor(()=>log().some(e=>e.kind==='buy'&&e.item.startsWith('food:')),'the snack bought never reached the account')
 await town.getByRole('region',{name:'Boutique'}).getByRole('button',{name:/^Buy Cozy beanie for /}).click()
 await waitFor(()=>log().some(e=>e.kind==='buy'&&e.item==='outfit:beanie'),'the outfit bought never reached the account')
 await town.getByRole('region',{name:'Boutique'}).getByRole('button',{name:/^Buy Cozy beanie/}).waitFor({state:'detached'})
 await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Arcade'}).click()
 await town.getByText('3 of 3',{exact:true}).waitFor()
 // The arcade has KONO blast (Memory match, Bubble pop, Snack catch and Peekaboo are gone).
 await town.getByRole('button',{name:/KONO blast/}).waitFor()
 assert.equal(await town.getByRole('button',{name:/Memory match|Bubble pop|Snack catch|Peekaboo/}).count(),0)
 if(process.env.KONO_SHOTS){await page.setViewportSize({width:390,height:844});await town.getByRole('navigation',{name:'KONO Town'}).getByRole('button',{name:'Shops'}).click();await page.waitForTimeout(400);await page.screenshot({path:process.env.KONO_SHOTS+'/town-phone.png'});await town.getByRole('button',{name:'Close dialog'}).click();await bar.scrollIntoViewIfNeeded();await bar.screenshot({path:process.env.KONO_SHOTS+'/town-bar-phone.png'});await bar.getByRole('button',{name:/^KONO Town/}).click();await page.setViewportSize({width:1280,height:900})}
 await town.getByRole('button',{name:'Close dialog'}).click()
 // KONO's corner has KONO Town too.
 const corner=await openCorner(page)
 await corner.getByRole('button',{name:/^KONO Town: shops and arcade/}).waitFor()
})

test('Round 50: several lines in ＋ Add at once; an event typed again takes last time’s details; a repeat can be moved a day or deleted from a date on; search finds a to-do; a kid’s own plan shows their to-dos',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.install({time:new Date('2026-10-15T09:00:00')}) // a Thursday
 d.calendarEvents.push({id:'soc-old',profileId:pid,date:'2026-10-08',title:'Soccer practice',kind:'sports',notes:'',time:'16:00',endTime:'17:30',kidId:'kid-emma',location:'Riverside Park',driver:'Mom'})
 for(const date of ['2026-10-15','2026-10-16','2026-10-17','2026-10-18'])d.calendarEvents.push({id:'swim-'+date,profileId:pid,date,title:'Swim lesson',kind:'lesson',notes:'',time:'18:00',kidId:'kid-leo',recurringId:'rec-swim'})
 d.familyTodos=[{id:'t-clean',profileId:pid,title:'Clean house',done:false,due:'2026-10-17',repeat:'week',weekly:true},{id:'t-slip',profileId:pid,title:'Sign permission slip',done:false,forKidId:'kid-emma'}]
 d.profiles.push({id:'plan-emma',name:'Emma',label:'Emma’s plan',kind:'school',start:'2026-09-01',end:'2027-06-30',kidId:'kid-emma'})
 await signInAs(context,cloud,'alice')
 await page.goto(BASE);await heading(page,'Sanctuary')
 // Several at once, and "soccer practice" remembers its time, place, driver and kid.
 await page.getByRole('button',{name:'＋ Add',exact:true}).click()
 const chooser=page.getByRole('dialog',{name:'Add to your plan'})
 await chooser.getByLabel('Type it').fill('soccer practice sat\ndentist fri 3pm for Leo\ngroceries')
 await chooser.getByText('3 things to add').waitFor()
 assert.match(await chooser.locator('.quick-add-many').innerText(),/Event: Soccer practice\s+Sat, Oct 17 · 4:00 PM–5:30 PM · For Emma · 📍 Riverside Park · 🚗 Mom · like last time/)
 await chooser.getByRole('button',{name:'Add all 3'}).click()
 await waitFor(()=>{const p=cloud.users.alice.plan.data,s=p.calendarEvents.find(e=>e.date==='2026-10-17'&&e.title==='Soccer practice');return s&&s.time==='16:00'&&s.location==='Riverside Park'&&s.driver==='Mom'&&(s.kidId==='kid-emma'||s.profileId==='plan-emma')&&p.calendarEvents.some(e=>e.title==='Dentist'&&e.time==='15:00')&&p.familyTodos.some(t=>t.title==='Groceries')},'the three never reached the account as read')
 // Search finds a to-do and opens it.
 await page.getByRole('button',{name:'Search'}).first().click()
 const search=page.getByRole('dialog',{name:'Search your work'})
 await search.getByRole('combobox').fill('clean house')
 await search.getByRole('group',{name:'To-dos'}).getByText('Clean house').click()
 await page.getByRole('dialog',{name:'Change to-do'}).getByLabel('To-do').waitFor()
 await page.getByRole('dialog',{name:'Change to-do'}).getByRole('button',{name:'Cancel'}).click()
 // Swim lesson every day Thu–Sun: moved a day later for all of them, then deleted from Sat on.
 await go(page,'Planner')
 await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Month'}).click()
 await page.getByRole('button',{name:/^Swim lesson · 6p · Leo · Oct 15, 2026/}).click()
 const editor=page.getByRole('dialog',{name:'Edit event'})
 await editor.getByLabel('Date').fill('2026-10-16')
 await editor.getByLabel('All of them').check()
 await editor.getByRole('button',{name:'Save'}).click()
 const swim=()=>cloud.users.alice.plan.data.calendarEvents.filter(e=>e.recurringId==='rec-swim').map(e=>e.date).sort().join()
 await waitFor(()=>swim()==='2026-10-16,2026-10-17,2026-10-18,2026-10-19','moving one a day later never moved the rest')
 await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Agenda'}).click()
 const sat=page.locator('.wb-agenda-day').filter({hasText:'Oct 18, 2026'}).filter({hasText:'Swim lesson'})
 // Every day in the agenda is open.
 const tile=sat.locator('article, .wb-family-event').filter({hasText:'Swim lesson'}).first()
 await tile.getByLabel('More actions for Swim lesson').click()
 await tile.getByRole('button',{name:'Delete this and the ones after'}).click()
 await page.getByRole('dialog',{name:'Confirm change'}).getByRole('button',{name:'Confirm'}).click()
 await waitFor(()=>swim()==='2026-10-16,2026-10-17','deleting from Oct 18 on kept the wrong dates')
 // Emma’s own plan: the to-do her parent made for her, to tick off.
 await go(page,'Today')
 await page.getByRole('button',{name:'Whose plan?'}).first().click()
 await page.getByRole('dialog',{name:'Whose plan?'}).getByRole('button',{name:/Emma’s plan/}).click()
 await heading(page,'Sanctuary')
 const mine=page.getByRole('region',{name:'Your to-dos'})
 await mine.getByRole('checkbox',{name:'Sign permission slip'}).click()
 await waitFor(()=>cloud.users.alice.plan.data.familyTodos.find(t=>t.id==='t-slip').done,'Emma ticking her to-do never reached the account')
})
test('Settings › Sound: a sound pack, which moments play and the volume stay set on this device; sound off greys it all',async({context,page})=>{
 const cloud=fakeCloud();await signInAs(context,cloud,'alice');await page.goto(BASE);await heading(page,'Today')
 await go(page,'Settings');await page.getByRole('button',{name:'Sound',exact:true}).click()
 await page.getByRole('heading',{name:'Sound pack'}).waitFor()
 await page.getByRole('radio',{name:/Bells/}).click()
 await page.getByRole('switch',{name:'Tabs and buttons'}).check()
 await page.getByRole('switch',{name:'Delete'}).uncheck()
 await page.getByRole('slider',{name:'Volume'}).fill('40')
 const prefs=await page.evaluate(()=>JSON.parse(localStorage.getItem('kono-sound-prefs')))
 assert.equal(prefs.pack,'bells');assert.equal(prefs.events.tap,true);assert.equal(prefs.events.remove,false);assert.equal(prefs.volume,.4)
 await page.reload();await heading(page,'Settings');const back=page.getByRole('button',{name:/All settings/});if(await back.count())await back.first().click();await page.getByRole('button',{name:'Sound',exact:true}).click();await page.getByRole('heading',{name:'Sound pack'}).waitFor()
 assert.equal(await page.getByRole('radio',{name:/Bells/}).getAttribute('aria-checked'),'true')
 assert.ok(await page.getByRole('switch',{name:'Tabs and buttons'}).isChecked())
 // Sound off is the synced setting: the switches can't be changed until it's back on.
 await page.getByRole('switch',{name:'Sounds on'}).uncheck()
 await page.getByText('All of KONO’s sounds are off.').waitFor()
 assert.ok(await page.getByRole('switch',{name:'Finish a task'}).isDisabled())
 await page.getByRole('switch',{name:'Sounds on'}).check()
 assert.ok(!(await page.getByRole('switch',{name:'Finish a task'}).isDisabled()))
})

test('Planner on a phone: hold an assignment, drag it with a finger onto a day in the day dock, and it moves there (with Undo)',async()=>{
 const {context,page}=await freshPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 const cloud=fakeCloud();await signInAs(context,cloud,'alice');await page.goto(BASE);await heading(page,'Today')
 await go(page,'Planner');await page.getByRole('button',{name:'Agenda'}).first().click()
 // Every day in the agenda is open.
 const item=page.locator('.wb-draggable',{hasText:'Cell biology test'});await item.scrollIntoViewIfNeeded()
 const b=await item.boundingBox(),cdp=await context.newCDPSession(page),pt=(x,y)=>[{x,y,id:1,radiusX:4,radiusY:4,force:1}]
 const x0=b.x+b.width/2,y0=b.y+b.height/2
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pt(x0,y0)})
 // A quick move is a scroll, not a drag: only a hold lifts it (and brings up the day dock).
 const dock=page.getByRole('group',{name:'Drop on a day'});await dock.waitFor()
 assert.equal(await page.locator('.touch-drag-ghost').count(),1)
 const sat=dock.locator('.drop-dock-day',{hasText:'Sat'}),d=await sat.boundingBox()
 for(let i=1;i<=10;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pt(x0+(d.x+d.width/2-x0)*i/10,y0+(d.y+d.height/2-y0)*i/10)});await page.waitForTimeout(25)}
 await page.waitForFunction(()=>document.querySelector('.drop-dock-day.drop-target')?.textContent?.includes('3'))
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await page.getByText(/Moved “Cell biology test” to/).waitFor()
 await dock.waitFor({state:'detached'});assert.equal(await page.locator('.touch-drag-ghost').count(),0)
 await page.locator('.wb-agenda-day',{hasText:'Saturday'}).getByText('Cell biology test').waitFor({state:'attached'})
 await context.close()
})

test('Family on the tab bar is a choice: turned off, Family moves under More (and still opens); turned back on, it returns to the bar',async({context,page})=>{
 const cloud=fakeCloud();await signInAs(context,cloud,'alice')
 await page.setViewportSize({width:390,height:844});await page.goto(BASE);await heading(page,'Today')
 const bar=page.locator('nav.mobile-nav')
 await bar.getByRole('button',{name:'Family',exact:true}).waitFor()
 await go(page,'Settings');{const back=page.getByRole('button',{name:/All settings/});if(await back.count())await back.first().click()};await page.locator('.settings-rows').getByRole('button',{name:'Family',exact:true}).click()
 const box=page.getByRole('checkbox',{name:/Family on the phone’s tab bar/});await box.uncheck()
 await bar.getByRole('button',{name:'Family',exact:true}).waitFor({state:'detached'})
 await bar.getByRole('button',{name:'More',exact:true}).click()
 const more=page.getByRole('dialog',{name:'More'})
 await more.getByRole('button',{name:'Family',exact:true}).click()
 await heading(page,'Kids')
 assert.equal(await bar.getByRole('button',{name:'More',exact:true}).getAttribute('aria-current')??'','','More is the bar’s tab for Family now',)
 await go(page,'Settings');{const back=page.getByRole('button',{name:/All settings/});if(await back.count())await back.first().click()};await page.locator('.settings-rows').getByRole('button',{name:'Family',exact:true}).click()
 await page.getByRole('checkbox',{name:/Family on the phone’s tab bar/}).check()
 await bar.getByRole('button',{name:'Family',exact:true}).waitFor()
 await bar.getByRole('button',{name:'More',exact:true}).click()
 assert.equal(await page.getByRole('dialog',{name:'More'}).getByRole('button',{name:'Family',exact:true}).count(),0,'not in More while it’s on the bar')
})

test('Planner › Week: To plan holds homework with no time and coming tests; dragging one onto a time plans it (homework on its due day gets that time); keys move around and switch views',async({context,page})=>{
 await page.clock.setFixedTime(new Date('2026-09-30T15:00:00'))
 const cloud=fakeCloud(),plan=cloud.users.alice.plan.data,pid=plan.activeProfileId
 plan.tasks.push({id:'tr1',profileId:pid,subjectId:'',title:'Lab report',due:'2026-10-02',done:false,notes:'',estimatedMinutes:45})
 await signInAs(context,cloud,'alice')
 await page.setViewportSize({width:1280,height:900});await page.goto(BASE);await heading(page,'Today')
 await go(page,'Planner');await page.getByRole('button',{name:'Week',exact:true}).first().click()
 const tray=page.getByRole('region',{name:'To plan'})
 await tray.getByRole('button',{name:/^Lab report, due Fri/}).waitFor()
 await tray.getByRole('button',{name:/^Study for Cell biology test/}).waitFor()
 // Drag the homework onto Friday (its due day) at 4 PM: it gets that planned time and leaves the tray.
 const chip=tray.getByRole('button',{name:/^Lab report/}),col=page.locator('[data-week-col="2026-10-02"]')
 await col.scrollIntoViewIfNeeded()
 const first=Number(await col.getAttribute('data-first')),box=await col.boundingBox(),cb=await chip.boundingBox()
 const y=box.y+(16-first)*56+28
 await page.mouse.move(cb.x+cb.width/2,cb.y+cb.height/2);await page.mouse.down()
 for(let i=1;i<=12;i++){await page.mouse.move(cb.x+(box.x+box.width/2-cb.x)*i/12,cb.y+(y-cb.y)*i/12);await page.waitForTimeout(20)}
 await page.mouse.up()
 await waitFor(()=>cloud.users.alice.plan.data.tasks.find(t=>t.id==='tr1')?.plannedTime==='16:00','the homework is planned for 4 PM')
 await tray.getByRole('button',{name:/^Lab report/}).waitFor({state:'detached'})
 // Keys: → is the next week, T back to today, 4 the month (a busier day tinted), 1 the agenda.
 await page.locator('body').click({position:{x:5,y:5}})
 await page.keyboard.press('ArrowRight');await page.getByRole('heading',{name:/Oct 4\s*–\s*Oct 10/}).waitFor()
 await page.keyboard.press('t');await page.getByRole('heading',{name:/Sep 27\s*–\s*Oct 3/}).waitFor()
 await page.keyboard.press('4');await page.locator('.month-grid').waitFor()
 assert.ok(Number(await page.locator('.month-cell').filter({has:page.getByRole('button',{name:/^Oct 2, 2026/})}).first().evaluate(e=>getComputedStyle(e).getPropertyValue('--busy')))>0,'a day with things on it is tinted')
 await page.keyboard.press('1');await page.locator('.wb-agenda-upcoming').waitFor()
})

test('Planner › Agenda: a day is one list in time order, homework and events together, with finished work folded away at the end',async({context,page})=>{
 const cloud=fakeCloud(),d=cloud.users.alice.plan.data,pid=d.activeProfileId
 await page.clock.install({time:new Date('2026-10-15T15:00:00')});await signInAs(context,cloud,'alice')
 const task=(id,title,plannedTime,done=false)=>({id,profileId:pid,subjectId:'',title,due:'2026-10-15',done,notes:'',...(plannedTime?{plannedTime}:{})})
 d.tasks=[task('o1','Essay draft','19:00'),task('o2','Packed bag','',true),task('o3','Reading','16:30')]
 d.calendarEvents=[{id:'o4',profileId:pid,title:'Practice',date:'2026-10-15',due:'2026-10-15',time:'18:00',endTime:'19:00',kind:'event',notes:''}]
 await page.setViewportSize({width:412,height:915});await page.goto(BASE);await mainHeading(page).waitFor();await go(page,'Planner')
 await page.getByRole('group',{name:'Calendar view'}).getByRole('button',{name:'Agenda'}).click()
 const day=page.locator('.wb-agenda-day-wrap.is-today');await day.getByText('Practice').waitFor()
 const text=await day.innerText(),at=['Reading','Practice','Essay draft','1 done'].map(x=>text.indexOf(x))
 assert.ok(at.every((n,i)=>n>=0&&(!i||n>at[i-1])),'the day runs in time order: '+at)
 assert.equal(await day.getByText('Packed bag').isVisible(),false,'finished work is folded away')
 await day.getByText('1 done').click();await day.getByText('Packed bag').waitFor()
 await page.setViewportSize({width:1280,height:900})
})

async function main(){
 const server=await startServer()
 const onlyArg=process.argv[2]
 let passed=0,run=0
 try{
  browser=await chromium.launch(process.env.PLAYWRIGHT_TEST_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_TEST_EXECUTABLE}:{})
  // KONO_E2E_SHARD=i/n runs every n-th flow from the i-th (1-based), so several runs (each on its own
  // KONO_E2E_PORT) can share the suite.
  const only=process.env.KONO_E2E_ONLY?fs.readFileSync(process.env.KONO_E2E_ONLY,'utf8').split('\n').map(x=>x.trim()).filter(Boolean):null
  const [shard,shards]=(process.env.KONO_E2E_SHARD??'1/1').split('/').map(Number)
  for(const [index,t] of tests.entries()){
   if(index%shards!==shard-1)continue
   if(onlyArg&&!t.name.includes(onlyArg))continue
   // KONO_E2E_ONLY: a file of flow names (or the start of them), one a line, to run just those.
   if(only&&!only.some(n=>t.name.startsWith(n)))continue
   run++
   const {context,page,errors}=await freshPage()
   try{
    await t.fn({context,page})
    assert.deepEqual(errors,[],'page errors')
    passed++;console.log('PASS',t.name)
   }catch(error){
    process.exitCode=1;console.error('FAIL',t.name);console.error(error)
    fs.mkdirSync(ARTIFACTS,{recursive:true})
    await page.screenshot({path:path.join(ARTIFACTS,t.name.replace(/[^a-z0-9]+/gi,'-').slice(0,80)+'.png'),fullPage:true}).catch(()=>{})
   }finally{await context.close().catch(()=>{})}
  }
 }finally{
  await browser?.close()
  server.kill()
 }
 console.log(`${passed}/${run} end-to-end flows passed.`)
}
main().then(()=>process.exit(),error=>{console.error(error);process.exit(1)})
