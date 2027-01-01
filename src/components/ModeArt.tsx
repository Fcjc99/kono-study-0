import CardArt from './CardArt'
import {GiftArt} from './PowerTray'
import type {ModeInfo} from '../store/lastCard'

/** The picture for a way to play KONO Last Card, or for its surprise boxes. */
export default function ModeArt({id}:{id:ModeInfo['id']|'box'}){return id==='box'?<GiftArt/>:<CardArt name={id}/>}
