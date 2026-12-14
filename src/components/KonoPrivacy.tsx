/** Your data, in plain words (Settings › Plans & account). Each line matches what the app actually does;
 * keep it in step with the code: the plan is in localStorage and, signed in, the KONO account
 * (store/repository); live weather (store/weather*, Open-Meteo); the AI helper with your own key
 * (store/aiProvider); Canvas and linked calendars; visit counts (main.tsx, Vercel Web Analytics); error
 * reports (store/errorReporter). */
const SAVED:[string,string][]=[
 ['📱','Your plan is saved on this device. Signed in, a copy is kept in your KONO account so your other devices see it.'],
 ['👪','Who can see it: you. In a family plan, the parent and the kids in it. A share link shows only what you chose to share.'],
 ['🐾','KONO’s island, coins and collections are part of your plan. Nothing about them is shared with anyone else.'],
]
const OUTSIDE:[string,string][]=[
 ['🌦️','Live weather (only if you turn it on): the town you type is sent to Open-Meteo to look up the weather.'],
 ['✨','The AI helper (only if you add your own key): the notes or photo you ask about go to the AI company you picked, with your key.'],
 ['🎓','Canvas and linked calendars (only if you connect them): KONO reads your assignments or events from them.'],
 ['🔤','Fonts: the app’s letters are loaded from Google Fonts.'],
 ['📊','Visit counts: how many visits the app gets, with no cookies and nothing that says who you are.'],
 ['🛠️','Error reports: if something breaks, the error message and the page it happened on go to KONO support. Never your plan.'],
]
const NEVER=['No ads, ever.','Your plan is never sold or given away.','No tracking you around other websites.']
export default function KonoPrivacy(){
 return <section className="card settings-list kono-privacy" aria-labelledby="kono-privacy-h"><h3 id="kono-privacy-h">Your data &amp; privacy</h3>
  <h4>What’s saved</h4><ul>{SAVED.map(([i,t])=><li key={t}><span aria-hidden="true">{i}</span><span>{t}</span></li>)}</ul>
  <h4>What leaves the app</h4><ul>{OUTSIDE.map(([i,t])=><li key={t}><span aria-hidden="true">{i}</span><span>{t}</span></li>)}</ul>
  <h4>Never</h4><ul>{NEVER.map(t=><li key={t}><span aria-hidden="true">🚫</span><span>{t}</span></li>)}</ul>
  <p className="kono-privacy-do"><small>To keep a copy of everything, use Settings › Import &amp; export › Export backup. To erase your account’s copy, use “Delete cloud study data” in Account &amp; data above (when you’re signed in).</small></p>
 </section>
}
