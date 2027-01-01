import type {TableSound} from '../tableSounds'
/** What trails behind a card or tile you throw, and what happens where it lands. Kept on this device. */
export type ThrowId='stars'|'flame'|'frost'|'petals'|'bubbles'|'bolt'|'hearts'|'rainbow'
export const THROWS:{id:ThrowId;name:string}[]=[{id:'stars',name:'Stars'},{id:'flame',name:'Flame'},{id:'frost',name:'Frost'},{id:'petals',name:'Petals'},{id:'bubbles',name:'Bubbles'},{id:'bolt',name:'Lightning'},{id:'hearts',name:'Hearts'},{id:'rainbow',name:'Rainbow'}]
const KEY='kono-card-throw'
export const readThrow=():ThrowId=>{try{const v=localStorage.getItem(KEY);return THROWS.find(t=>t.id===v)?.id??'stars'}catch{return 'stars'}}
export const saveThrow=(id:ThrowId)=>{try{localStorage.setItem(KEY,id)}catch{/* not kept */}}
/** What it sounds like when it lands, softly, on top of the card's own sound. */
export const THROW_SOUND:Partial<Record<ThrowId,TableSound>>={flame:'flare',frost:'snow',petals:'whoosh',bubbles:'bubble',bolt:'spark',hearts:'ding',rainbow:'magic'}
/** A hard flick slams it down: the table jumps with it. */
let slammed=-1e9
export const slam=()=>{slammed=performance.now()}
export const slamming=()=>performance.now()-slammed<2600
