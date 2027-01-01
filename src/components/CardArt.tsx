import {artOf,type ArtName} from '../store/cardArt'

/** One of the card games' own pictures (store/cardArt). */
export default function CardArt({name}:{name:ArtName}){
 return <svg className="card-art" viewBox="0 0 48 48" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">{artOf(name)!.map(([d,fill,line=2.6,ink='#4a2f27'],i)=><path key={i} d={d} fill={fill??'none'} stroke={ink} strokeWidth={line}/>)}</svg>
}
