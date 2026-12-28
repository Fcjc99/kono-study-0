import {useEffect,useRef} from 'react'
import type {HouseItem} from '../../store/konoCare'
import {FURNITURE,furnitureSrc,inStorage,ROOM_STYLES,SIZES} from '../../store/konoFurniture'
import type {Phase} from './world'

/** The drawer for decorating KONO's house in 3D: what's in storage, what's in the room, changes to the picked
 * piece, and the room's style. */
export default function Decorator({house,owned,picked,phase,rooms,room,onRoom,onPick,onPlace,onSize,onTurn,onAway,onShop,onDone}:{
 house:HouseItem[];owned:Map<string,number>;picked:string|null;phase:Phase;rooms:string[];room:string
 onRoom:(id:string)=>void;onPick:(id:string|null)=>void;onPlace:(item:string)=>void
 onSize:(step:number)=>void;onTurn:()=>void;onAway:()=>void;onShop:()=>void;onDone:()=>void
}){
 const storage=inStorage(owned,house),sel=house.find(h=>h.id===picked),name=(id:string)=>FURNITURE.find(f=>f.id===id)?.name??'Piece',size=sel?.size??1
 const strip=useRef<HTMLUListElement>(null)
 // The picked piece stays in view in the strip
 useEffect(()=>{strip.current?.querySelector<HTMLElement>('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'center'})},[picked])
 return <section className="w3-drawer" aria-label="Decorate KONO’s house">
  <div className="w3-drawer-top">
   {sel?<div className="w3-tools" role="group" aria-label={'Change the '+name(sel.item).toLowerCase()}>
    <b>{name(sel.item)}</b>
    <button type="button" onClick={()=>onSize(-1)} disabled={size<=SIZES[0]} aria-label="Smaller">−</button>
    <button type="button" onClick={()=>onSize(1)} disabled={size>=SIZES.at(-1)!} aria-label="Bigger">+</button>
    <button type="button" onClick={onTurn}>Turn</button>
    <button type="button" onClick={onAway}>Put away</button>
   </div>:<p>{house.length?'Drag a piece to move it. Tap one to change it.':storage.length?'Tap a piece to put it in the room.':'No furniture yet. The shop has a free rug to start.'}</p>}
   <button type="button" className="w3-done" onClick={onDone}>Done</button>
  </div>
  {(storage.length>0||house.length>0)&&<ul ref={strip} className="w3-strip">
   {storage.map(({furniture:f,count})=><li key={f.id}><button type="button" aria-label={'Place the '+f.name.toLowerCase()} onClick={()=>onPlace(f.id)}><img src={furnitureSrc(f.id,phase)} alt=""/><small>{f.name}</small><i aria-hidden="true">{count>1?'×'+count:'+'}</i></button></li>)}
   {storage.length>0&&house.length>0&&<li className="w3-gap" aria-hidden="true"/>}
   {house.map(h=><li key={h.id}><button type="button" aria-pressed={h.id===picked} aria-label={name(h.item)+', in the room'} onClick={()=>onPick(h.id===picked?null:h.id)}><img src={furnitureSrc(h.item,phase)} alt=""/><small>{name(h.item)}</small></button></li>)}
  </ul>}
  <div className="w3-drawer-foot">
   {rooms.length>1&&<div className="w3-styles" role="group" aria-label="Walls and floor">{ROOM_STYLES.filter(r=>rooms.includes(r.id)).map(r=><button type="button" key={r.id} aria-pressed={r.id===room} onClick={()=>onRoom(r.id)}>{r.name}</button>)}</div>}
   <button type="button" onClick={onShop}>Furniture shop</button>
  </div>
 </section>
}
