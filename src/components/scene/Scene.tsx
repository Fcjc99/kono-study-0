import type {CSSProperties} from 'react'
import {seasonOf,type Phase} from './phase'
import './scene.css'

type Shape='p'|'h'|'w'|'s'|'v'
/** KONO's island, photographed: a place of its own for every palette, by day, in the evening and at night. The pictures
 * are of the 3D island itself (components/world3d), tall for a phone (p, h) and wide for a big screen (w), and low ones of somewhere else for the Planner (s, v). */
/** Where KONO stands in each picture: the middle and the top of KONO's box, and how wide it is, in percent. */
const SPOT:Record<string,[number,number,number]>={corals:[70.79,59.61,26.06],coralh:[45.75,61.73,29.86],coralw:[30.07,61.19,13.46],coralv:[70.19,55.54,11.04],sakurah:[45.75,61.73,29.86],sakuras:[70.79,59.61,26.06],sakuraw:[30.07,61.19,13.46],sakurav:[70.19,55.54,11.04],lavenderh:[45.75,61.73,29.86],lavenders:[70.79,59.61,26.06],lavenderw:[30.07,61.19,13.46],lavenderv:[70.19,55.54,11.04],minth:[45.75,61.73,29.86],mints:[70.79,59.61,26.06],mintw:[30.07,61.19,13.46],mintv:[70.19,55.54,11.04],honeyh:[45.75,61.73,29.86],honeys:[70.79,59.61,26.06],honeyw:[30.07,61.19,13.46],honeyv:[70.19,55.54,11.04],zenh:[45.75,61.73,29.86],zens:[70.79,59.61,26.06],zenw:[30.07,61.19,13.46],zenv:[70.19,55.54,11.04],floralh:[45.75,61.73,29.86],florals:[70.79,59.61,26.06],floralv:[70.19,55.54,11.04],floralw:[30.07,61.19,13.46],oceans:[58.92,59.62,26.09],oceanh:[45.75,61.73,29.86],oceanv:[70.19,55.54,11.04],coralp:[68.87,65.9,30.3],oceanw:[30.07,61.19,13.46],sakurap:[68.87,65.9,30.3],lavenderp:[68.87,65.9,30.3],mintp:[68.87,65.9,30.3],honeyp:[68.87,65.9,30.3],zenp:[68.87,65.9,30.3],floralp:[68.87,65.9,30.3],oceanp:[68.87,65.9,30.3],studyv:[70.19,55.54,11.04],studys:[70.79,59.61,26.06],familys:[70.79,59.61,26.06],familyv:[70.19,55.54,11.04],classess:[70.79,59.61,26.06],classesv:[70.19,55.54,11.04],settingss:[70.79,59.61,26.06],settingsv:[70.19,55.54,11.04]}
/** What drifts through the air there. */
const AIR:Record<string,string>={coral:'seed',sakura:'petal',lavender:'star',mint:'seed',honey:'leaf',zen:'snow',floral:'petal',ocean:'glint'}
const src=(palette:string,shape:Shape,phase:Phase)=>`/garden/scenes/${palette}-${shape}-${phase}.webp`
const look=()=>{try{const kept=localStorage.getItem('kono-splash-look');return kept&&/^[a-z-]+$/.test(kept)?kept:'cream'}catch{return 'cream'}}

/** Places that are the same for every palette, in its season: a page's own corner of the island. */
export type Spot='classes'|'study'|'family'|'settings'
/** `cheer` goes up when there's something to cheer about (work finished): KONO jumps for joy. */
export default function Scene({palette,phase,shape,spot,cheer=0}:{palette:string;spot?:Spot;phase:Phase;shape:Shape;cheer?:number}){
 const place=SPOT[palette+'p']?palette:'coral',at=spot??place,[x,y,w]=SPOT[at+shape]
 return <span className={'scene is-'+shape+' is-'+phase} data-air={phase==='night'&&AIR[place]!=='snow'?'star':AIR[place]} aria-hidden="true">
  <span className="scene-pic" key={at+shape+phase} style={{'--kx':x+'%'} as CSSProperties}><img src={src(spot?spot+'-'+seasonOf(palette):place,shape,phase)} alt="" draggable={false} decoding="async"/><span className={'scene-kono'+(cheer?' is-glad':'')} key={cheer} style={{left:x+'%',top:y+'%',width:w+'%'}}><u style={{backgroundImage:`url(/garden/scenes/big-${look()}.webp)`}}/></span></span>
  {[0,1,2,3,4,5,6].map(i=><i key={i} style={{'--i':i} as CSSProperties}/>)}
 </span>
}
