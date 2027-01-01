import {useState} from 'react'
import {LOOKS,lookPicture,readLook,saveLook} from './mahjongLook'
import {tileUrl} from './tileArt'
import './mahjong.css'

/** Which table to play at, on the start card. */
export default function MahjongTables(){
 const [look,setLook]=useState(readLook)
 return <div className="mah-tables" role="group" aria-label="Table">{LOOKS.map(l=><button type="button" key={l.id} aria-pressed={look===l.id} onClick={()=>{setLook(l.id);saveLook(l.id)}}><span aria-hidden="true" style={{backgroundImage:`url(${lookPicture('cloth',l.id)})`}}><i style={{backgroundImage:`url(${lookPicture('back',l.id)})`}}/><i style={{backgroundImage:`url(${tileUrl(9)})`}}/></span><b>{l.name}</b></button>)}</div>
}
