import {useState} from 'react'
import {useLocalSetting} from '../hooks/useLocalSetting'
import {babble,BABBLE_SETTING} from '../konoBabble'
import {SOUND_EVENTS,SOUND_PACKS} from '../sound/prefs'
import {useSoundPrefs} from '../sound/useSoundPrefs'
import {readHaptics,saveHaptics,haptic} from '../game/haptics'
import './sound-studio.css'

const engine=()=>import('../sound/engine')

/** Settings › Sound: on or off, how loud, which sound pack, which moments make a sound, the
 * Focus soundscape, KONO's chatter and haptics. */
export default function SoundStudio({on,setOn,ambient,setAmbient}:{on:boolean;setOn:(v:boolean)=>void;ambient:boolean;setAmbient:(v:boolean)=>void}){
 const [p,set]=useSoundPrefs()
 const [chatter,setChatter]=useLocalSetting(BABBLE_SETTING,'off')
 const [buzz,setBuzz]=useState(readHaptics)
 return <div className={'sound-studio'+(on?'':' is-muted')}>
  <section className="wb-panel sound-hero">
   <div className="sound-hero-top">
    <span className="sound-hero-icon" aria-hidden="true">{!on||p.volume===0?'🔇':p.volume<.4?'🔈':p.volume<.75?'🔉':'🔊'}</span>
    <div><h2>Sound</h2><p>{on?'KONO plays sounds for the moments you pick.':'All of KONO’s sounds are off.'}</p></div>
    <label className="sound-switch"><input type="checkbox" role="switch" checked={on} aria-label="Sounds on" onChange={e=>setOn(e.target.checked)}/><span aria-hidden="true"/></label>
   </div>
   <label className="sound-volume"><span>Volume</span><input type="range" min={0} max={100} value={Math.round(p.volume*100)} disabled={!on} aria-label="Volume" onChange={e=>set(x=>({...x,volume:Number(e.target.value)/100}))} onPointerUp={()=>void engine().then(m=>m.playEvent('add'))}/><b>{Math.round(p.volume*100)}%</b></label>
  </section>

  <section className="wb-panel">
   <h2>Sound pack</h2><p className="wb-muted">How every sound in the app feels. Tap one to hear it.</p>
   <div className="sound-packs" role="radiogroup" aria-label="Sound pack">{SOUND_PACKS.map(pk=><button type="button" role="radio" key={pk.id} aria-checked={p.pack===pk.id} className={'sound-pack is-'+pk.id} disabled={!on} onClick={()=>{set(x=>({...x,pack:pk.id}));void engine().then(m=>m.previewPack(pk.id,p.volume))}}>
    <span className="sound-pack-wave" aria-hidden="true"><i/><i/><i/><i/><i/></span><b>{pk.name}</b><small>{pk.note}</small>
   </button>)}</div>
  </section>

  <section className="wb-panel">
   <h2>When to play a sound</h2>
   <ul className="sound-events">{SOUND_EVENTS.map(ev=><li key={ev.id}>
    <button type="button" className="sound-try" aria-label={'Hear: '+ev.name} disabled={!on} onClick={()=>void engine().then(m=>m.playEvent(ev.id,{...p,events:{...p.events,[ev.id]:true}}))}>▶</button>
    <span><b>{ev.name}</b><small>{ev.note}</small></span>
    <label className="sound-switch is-small"><input type="checkbox" role="switch" checked={p.events[ev.id]} disabled={!on} aria-label={ev.name} onChange={e=>set(x=>({...x,events:{...x.events,[ev.id]:e.target.checked}}))}/><span aria-hidden="true"/></label>
   </li>)}</ul>
  </section>



  <section className="wb-panel">
   <h2>KONO, the island and your phone</h2>
   <label className="sound-row"><span><b>Island sounds</b><small>Soft piano and sanctuary ambience on KONO’s island</small></span><span className="sound-switch is-small"><input type="checkbox" role="switch" checked={ambient} aria-label="Island sounds" onChange={e=>setAmbient(e.target.checked)}/><span aria-hidden="true"/></span></label>
   <label className="sound-row"><span><b>KONO’s chatter</b><small>Soft little blips when KONO says something to you</small></span><span className="sound-switch is-small"><input type="checkbox" role="switch" checked={chatter==='on'} aria-label="KONO’s chatter" onChange={e=>{setChatter(e.target.checked?'on':'off');if(e.target.checked)babble('Hi there, friend!')}}/><span aria-hidden="true"/></span></label>
   <label className="sound-row"><span><b>Haptics</b><small>A little tap you can feel in games and when you finish things</small></span><span className="sound-switch is-small"><input type="checkbox" role="switch" checked={buzz} aria-label="Haptics" onChange={e=>{saveHaptics(e.target.checked);setBuzz(e.target.checked);if(e.target.checked)haptic('success')}}/><span aria-hidden="true"/></span></label>
  </section>
 </div>
}
