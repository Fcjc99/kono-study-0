import Icon from './Icon'

/** KONO's page (the Sanctuary), under the island: everything to play, three big tiles (just KONO Town when the island
 * above already has the other two as buttons): KONO Town (the shops), the Arcade (KONO Beat and the rest) and
 * Decorate (the island and KONO's things). */
export default function KonoPlay({onTown,onArcade,onDecorate,coins,townOnly=false}:{onTown:()=>void;onArcade:()=>void;onDecorate:()=>void;coins:number;townOnly?:boolean}){
 const tiles:[string,string,string,string,()=>void][]=[
  ['town','KONO Town','Shops · 🪙 '+Math.max(0,coins).toLocaleString(),'town',onTown],
  ['arcade','Arcade','KONO Beat and more','arcade',onArcade],
  ['decorate','Decorate','The island, furniture, stickers','decorate',onDecorate],
 ]
 // While the island shows its own Decorate and Arcade buttons, only KONO Town (which has none) is here.
 const shown=townOnly?tiles.slice(0,1):tiles
 return <section className={'kono-play'+(townOnly?' is-town-only':'')} aria-label="Play">
  {!townOnly&&<h2>Play</h2>}
  <div className="kono-play-grid">{shown.map(([id,name,detail,emoji,open])=><button type="button" key={id} className={'kono-play-tile is-'+id} onClick={open}><b>{name}</b><small>{detail}</small><span><Icon name={emoji} size={44}/></span></button>)}</div>
 </section>
}
