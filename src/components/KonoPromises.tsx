/** KONO's promises: the things this app will never do to get more time out of anyone. Shown in
 * Settings (Overview and Notifications) so families can hold us to them. Each one is enforced in code:
 * meters with floors (store/konoCare › FLOOR), good-news-only notes and quiet hours
 * (store/pushReminders), the weekly rhythm instead of a breakable streak (store/studyRhythm),
 * arcade coins capped below study (store/konoCoins), and no late-night focus finds (Workspace › focusDone). */
const PROMISES:[string,string][]=[
 ['💛','KONO never gets sad, sick or upset because of schoolwork. Late work goes in a calm catch-up pile.'],
 ['🍙','KONO never goes hungry. It finds a snack every day on its own; snacks from your work are a treat on top.'],
 ['🔔','No guilt notifications. KONO only sends good news (a snack you earned, a seashell), never “KONO misses you”.'],
 ['🌙','Quiet hours: no study or KONO notifications from 9:30 PM to 6:30 AM, and no rewards for studying late at night.'],
 ['📅','No streak to lose. Your rhythm is days this week, rest days count, and your total never goes down.'],
 ['⏳','No countdown timers, no “offer ends soon”, and no game that starts another round by itself.'],
 ['🪙','Nothing costs real money and there are no mystery boxes. Coins come from your work and a little from games, and studying always earns more.'],
 ['🏆','No leaderboards and no comparing kids. Family goals are shared, never a race.'],
]
export default function KonoPromises(){
 return <section className="card settings-list kono-promises" aria-labelledby="kono-promises-h"><h3 id="kono-promises-h">KONO’s promises</h3>
  <p className="kono-promises-lead"><small>Things this app will never do to keep you on it longer.</small></p>
  <ul>{PROMISES.map(([icon,text])=><li key={icon}><span aria-hidden="true">{icon}</span><span>{text}</span></li>)}</ul>
 </section>
}
