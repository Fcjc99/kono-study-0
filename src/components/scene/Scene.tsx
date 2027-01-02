import type {CSSProperties} from 'react'
import './scene.css'

/** KONO's island, photographed: a place of its own for every palette, by day, in the evening and at night. The pictures
 * are of the 3D island itself (components/world3d), tall for a phone (p, h) and wide for a big screen (w), and low ones of somewhere else for the Planner (s, v). */
export type Phase='day'|'eve'|'night'
export const phaseAt=(hour:number,dark:boolean,palette=''):Phase=>dark?'night':hour>=18||hour<6||palette==='lavender'?'eve':'day'
/** Where KONO's face is in each picture (left, top and width, in percent), so KONO can blink. */
const FACE:Record<string,[number,number,number]>={coralp:[41.3,72.91,16.48],coralw:[25.87,73.67,5.3],sakurap:[41.11,73.02,16.48],sakuraw:[25.66,73.88,5.3],lavenderp:[21.3,75.93,16.11],lavenderw:[25.77,73.88,5.3],mintp:[40.93,73.14,16.48],mintw:[25.77,73.88,5.3],honeyp:[40.93,73.02,16.48],honeyw:[25.87,73.88,5.19],zenp:[45.74,71.51,15.37],zenw:[25.66,73.67,5.3],floralp:[54.26,72.67,16.48],floralw:[26.49,73.27,5.09],oceanp:[42.59,70.12,18.7],oceanw:[26.39,74.08,5.3],coralh:[38.4,73.6,11.43],sakurah:[39.05,73.07,11.22],lavenderh:[38.83,73.42,11.43],minth:[39.27,73.6,11.43],honeyh:[39.05,73.6,11.65],zenh:[38.83,73.07,11.43],floralh:[38.83,73.42,11.43],oceanh:[38.83,73.42,11.65],corals:[66.88,73.45,10.36],sakuras:[66.88,72.98,10.36],lavenders:[66.67,73.22,10.36],mints:[66.45,73.22,10.14],honeys:[66.24,73.22,10.36],zens:[66.67,73.22,10.36],florals:[66.02,72.98,10.14],oceans:[54.37,73.45,10.36],coralv:[69.09,70.98,4.47],sakurav:[69.09,70.68,4.47],lavenderv:[68.78,70.38,4.36],mintv:[68.88,70.38,4.36],honeyv:[68.78,70.68,4.47],zenv:[68.47,70.98,4.57],floralv:[69.09,70.08,4.36],oceanv:[68.88,70.08,4.36]}
/** What drifts through the air there. */
const AIR:Record<string,string>={coral:'seed',sakura:'petal',lavender:'star',mint:'seed',honey:'leaf',zen:'snow',floral:'petal',ocean:'glint'}
const src=(palette:string,shape:'p'|'h'|'w'|'s'|'v',phase:Phase,blink=false)=>`/garden/scenes/${palette}-${shape}-${phase}${blink?'-b':''}.webp`

export default function Scene({palette,phase,shape}:{palette:string;phase:Phase;shape:'p'|'h'|'w'|'s'|'v'}){
 const place=FACE[palette+'p']?palette:'coral',[x,y,w]=FACE[place+shape]
 return <span className={'scene is-'+shape+' is-'+phase} data-air={phase==='night'&&AIR[place]!=='snow'?'star':AIR[place]} aria-hidden="true">
  <span className="scene-pic" key={place+shape+phase} style={{'--kx':x+w/2+'%'} as CSSProperties}><img src={src(place,shape,phase)} alt="" draggable={false} decoding="async"/><img className="scene-blink" src={src(place,shape,phase,true)} alt="" draggable={false} style={{left:x+'%',top:y+'%',width:w+'%'}}/></span>
  {[0,1,2,3,4,5,6].map(i=><i key={i} style={{'--i':i} as CSSProperties}/>)}
 </span>
}
