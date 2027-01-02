import type {CSSProperties} from 'react'
import './scene.css'

/** KONO's island, photographed: a place of its own for every palette, by day, in the evening and at night. The pictures
 * are of the 3D island itself (components/world3d), tall for a phone and wide for a big screen. */
export type Phase='day'|'eve'|'night'
export const phaseAt=(hour:number,dark:boolean,palette=''):Phase=>dark?'night':hour>=18||hour<6||palette==='lavender'?'eve':'day'
/** Where KONO's face is in each picture (left, top and width, in percent), so KONO can blink. */
const FACE:Record<string,[number,number,number]>={coralp:[41.3,72.91,16.48],coralw:[19.53,75.51,7.9],sakurap:[41.11,73.02,16.48],sakuraw:[19.84,76.53,8.21],lavenderp:[21.3,75.93,16.11],lavenderw:[9.35,77.14,8.42],mintp:[40.93,73.14,16.48],mintw:[19.12,75.92,8],honeyp:[40.93,73.02,16.48],honeyw:[19.43,75.71,8],zenp:[45.74,71.51,15.37],zenw:[22.96,73.88,7.48],floralp:[54.26,72.67,16.48],floralw:[25.04,77.14,8.42],oceanp:[42.59,70.12,18.7],oceanw:[14.65,81.63,9.35],coralh:[45.09,67.02,9.92],sakurah:[45.09,67.2,9.92],lavenderh:[22.65,69.87,9.92],minth:[45.31,67.02,9.92],honeyh:[44.88,67.38,9.92],zenh:[48.76,66.49,9.49],floralh:[52.21,66.84,9.92],oceanh:[44.44,64.18,10.79]}
/** What drifts through the air there. */
const AIR:Record<string,string>={coral:'seed',sakura:'petal',lavender:'star',mint:'seed',honey:'leaf',zen:'snow',floral:'petal',ocean:'glint'}
const src=(palette:string,shape:'p'|'h'|'w',phase:Phase,blink=false)=>`/garden/scenes/${palette}-${shape}-${phase}${blink?'-b':''}.webp`

export default function Scene({palette,phase,shape}:{palette:string;phase:Phase;shape:'p'|'h'|'w'}){
 const place=FACE[palette+'p']?palette:'coral',[x,y,w]=FACE[place+shape]
 return <span className={'scene is-'+shape+' is-'+phase} data-air={phase==='night'&&AIR[place]!=='snow'?'star':AIR[place]} aria-hidden="true">
  <span className="scene-pic" key={place+shape+phase} style={{'--kx':x+w/2+'%'} as CSSProperties}><img src={src(place,shape,phase)} alt="" draggable={false} decoding="async"/><img className="scene-blink" src={src(place,shape,phase,true)} alt="" draggable={false} style={{left:x+'%',top:y+'%',width:w+'%'}}/></span>
  {[0,1,2,3,4,5,6].map(i=><i key={i} style={{'--i':i} as CSSProperties}/>)}
 </span>
}
