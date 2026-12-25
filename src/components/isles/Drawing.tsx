import {PENCILS,SHEET,strokePath,type Art} from './strokes'

/** A drawing made on an isle (strokes.ts), shown at whatever size it's given. */
export default function Drawing({art,label}:{art:Art;label?:string}){
 return <svg className="drawing" viewBox={`0 0 ${SHEET.w} ${SHEET.h}`} {...(label?{role:'img','aria-label':label}:{'aria-hidden':true})}>{art.map((s,i)=><path key={i} d={strokePath(s.p)} stroke={PENCILS[s.c]?.[1]??PENCILS[0][1]}/>)}</svg>
}
