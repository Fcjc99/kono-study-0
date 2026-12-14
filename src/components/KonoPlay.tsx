import Icon from './Icon'

/** KONO's page (the Sanctuary), under the island: everything to play, three big tiles (just KONO Town when the island
 * above already has the other two as buttons): KONO Town (the shops), the Arcade (KONO Beat and the rest) and
 * Decorate (the island and KONO's things). */
export default function KonoPlay({onTown,onArcade,onDecorate,onBooks,coins,townOnly=false}:{onTown:()=>void;onArcade:()=>void;onDecorate:()=>void;onBooks:()=>void;coins:number;townOnly?:boolean}){
 const tiles:[string,string,string,string,()=>void][]=[
  ['town','KONO Town','Shops · 🪙 '+Math.max(0,coins).toLocaleString(),'town',onTown],
  ['arcade','Arcade','KONO Beat and more','arcade',onArcade],
  ['decorate','Decorate','The island, furniture, stickers','decorate',onDecorate],
  ['books','Books','Visitor Book, Island Album, Island year','notes',onBooks],
 ]
 // While the island shows its own Decorate and Arcade buttons, only KONO Town and the Books are here.
 const shown=townOnly?tiles.filter(t=>t[0]==='town'||t[0]==='books'):tiles
 return <section className={'kono-play'+(townOnly?' is-town-only':'')} aria-label="Play">
  {!townOnly&&<h2>Play</h2>}
  <div className="kono-play-grid">{shown.map(([id,name,detail,emoji,open])=><button type="button" key={id} className={'kono-play-tile is-'+id} onClick={open}><b>{name}</b><small>{detail}</small><span><Icon name={emoji} size={44}/></span></button>)}</div>
 </section>
}
