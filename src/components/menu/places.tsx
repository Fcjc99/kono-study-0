import type {ReactNode} from 'react'

/** The places on the menu's map, each drawn 120 wide and 104 tall, standing on its foot (y 98). What moves (a flag, a
 * lamp, a wheel) has a class of its own for main-menu.css. */
export type PlaceId='family'|'classes'|'study'|'arcade'|'shops'|'books'|'island'|'settings'|'trash'
const C='#fffaf0',WOOD='#c98a54',DARK='#8a5532'
const door=(x:number,y:number,w:number,h:number,c=DARK)=><path d={`M${x} ${y+h}V${y+w/2}a${w/2} ${w/2} 0 0 1 ${w} 0V${y+h}z`} fill={c}/>
const pane=(x:number,y:number,s=13)=><g className="mm-pane"><rect x={x} y={y} width={s} height={s} rx="3" fill="#ffe9a3"/><path d={`M${x+s/2} ${y}v${s}M${x} ${y+s/2}h${s}`} strokeWidth="1.800"/></g>
export const PLACE:Record<PlaceId,ReactNode>={
 family:<>
  <path d="M83 30V14h13v28" fill={WOOD}/><g className="mm-smoke"><circle cx="90" cy="7" r="4.500" fill={C}/><circle cx="97" cy="-1" r="3.200" fill={C}/></g>
  <path d="M22 52h76v46H22z" fill={C}/><path d="M12 56L60 16l48 40-7 7-41-34-41 34z" fill="var(--roof)"/>
  {door(50,66,20,32)}<circle cx="65" cy="84" r="1.200" fill="#ffcb57"/>{pane(29,66)}{pane(78,66)}
  <path d="M60 56c-9-6-8-13-3.500-13 2 0 3.500 2 3.500 2s1.500-2 3.500-2c4.500 0 5.500 7-3.500 13z" fill="#ff8fa6"/>
 </>,
 classes:<>
  <path d="M60 22V3" strokeWidth="3.400"/><path className="mm-flag" d="M61 4q9-4 17 0t12 0v11q-6 4-13 0t-16 0z" fill="#ffcb57"/>
  <path d="M10 56h100v42H10z" fill={C}/><path d="M5 58l11-17h88l11 17z" fill="var(--roof)"/>
  <path d="M42 98V40l18-17 18 17v58z" fill="#ffeccb"/><path d="M36 44l24-24 24 24-5 5-19-19-19 19z" fill="var(--roof)"/>
  <circle cx="60" cy="48" r="8.500" fill={C}/><path d="M60 43v5l3.500 2" strokeWidth="2.200"/>{door(50,68,20,30)}<path d="M60 70v28" strokeWidth="2"/>{pane(18,68)}{pane(89,68)}
 </>,
 study:<>
  <path d="M51 98c3-12 2-22-4-32h26c-6 10-7 20-4 32z" fill={WOOD}/><path d="M54 78l-12-9M67 76l11-10" strokeWidth="3.400"/>
  <circle cx="34" cy="50" r="21" fill="var(--leaf)"/><circle cx="86" cy="50" r="21" fill="var(--leaf)"/><circle cx="60" cy="31" r="26" fill="var(--leaf2)"/>
  <path d="M37 71V45h46v26z" fill="#ffeccb"/><path d="M31 48l29-22 29 22-4 5H35z" fill="var(--roof)"/><g className="mm-pane"><circle cx="60" cy="59" r="8" fill="#ffe28a"/><path d="M60 51v16M52 59h16" strokeWidth="1.800"/></g><path d="M33 71h54v5H33z" fill={WOOD}/>
  <path d="M44 76v20M52 76v22M44 82h8M44 89h8" strokeWidth="2.400"/>
 </>,
 arcade:<>
  <path d="M60 15V2" strokeWidth="3.200"/><path className="mm-flag" d="M61 3l17 5-17 6z" fill="#8fdcff"/>
  <path d="M16 54h88v44H16z" fill="#6a4ca8"/><path d="M8 54q30-10 52-40 22 30 52 40-5 11-13 11t-13-9q-5 9-13 9t-13-9q-5 9-13 9t-13-9q-5 9-13 9T8 54z" fill="#ff7d9c"/>
  <path d="M60 14q-8 24-26 42M60 14q8 24 26 42" fill="none" strokeWidth="2"/><path d="M60 14q-8 24-26 42 6 9 13 9t13-9z" fill={C}/><path d="M60 14q8 24 26 42 6 9 13 9" fill="none"/>
  <rect x="43" y="68" width="34" height="30" rx="5" fill="#2b2150"/><rect x="48" y="73" width="24" height="13" rx="3" fill="#8fe0c0"/><path d="M54 80h.1M60 77h.1M66 81h.1" strokeWidth="3.400" stroke="#2b2150"/><path d="M52 92h5M66 92h.1" stroke="#ffcb57" strokeWidth="3.200"/>
  <g className="mm-bulbs" stroke="none">{[22,31,89,98].map((x,i)=><circle key={x} cx={x} cy="76" r="2.800" fill={['#ffe07a','#8fdcff','#ffb3d1','#a6e07a'][i]}/>)}</g>
 </>,
 shops:<>
  <path d="M20 50h80v48H20z" fill="#ffeccb"/><path d="M14 72h92v26H14z" fill={WOOD}/><path d="M14 80h92" strokeWidth="2"/>
  <circle cx="36" cy="67" r="6.500" fill="#ff8a6c"/><circle cx="48" cy="67" r="6.500" fill="#ffb95c"/><path d="M36 60q1-4 4-4" strokeWidth="2"/><path d="M62 72l3-14h12l3 14z" fill="#ffb3d1"/><path d="M65 58q6-7 12 0" strokeWidth="2.200" fill="none"/><path d="M85 72V60h10v12z" fill="#9be4ff"/>
  <path d="M10 34l9-17h82l9 17z" fill="var(--roof)"/><path d="M10 34h20v9a10 10 0 0 1-20 0zM50 34h20v9a10 10 0 0 1-20 0zM90 34h20v9a10 10 0 0 1-20 0z" fill="var(--roof)"/><path d="M30 34h20v9a10 10 0 0 1-20 0zM70 34h20v9a10 10 0 0 1-20 0z" fill={C}/>
  <g className="mm-coin"><circle cx="60" cy="13" r="10" fill="#ffcb57"/><path d="M60 8v10M57 10.500h4.500a2 2 0 0 1 0 4H58" strokeWidth="2"/></g>
 </>,
 books:<>
  <path d="M16 98V76h88v22z" fill="#7aa7e8"/><path d="M104 80v14H30q-4-7 0-14z" fill={C}/><path d="M24 76V56h74v20z" fill="#ff9f7a"/><path d="M24 60v12h66q4-6 0-12z" fill={C}/>
  <path d="M60 52c-10-8-24-9-36-5V17c12-4 26-3 36 5 10-8 24-9 36-5v30c-12-4-26-3-36 5z" fill={C}/><path d="M60 22v30" strokeWidth="2.400"/><path d="M33 24q9-1 18 3M33 32q9-1 18 3M87 24q-9-1-18 3M87 32q-9-1-18 3" strokeWidth="2.200" opacity=".55" fill="none"/>
  <path className="mm-mark" d="M78 15v17l5-4 5 4V14z" fill="#ff7d9c"/>
 </>,
 island:<>
  <path d="M6 84q12-9 54-9t54 9q-14 14-54 14T6 84z" fill="#f6dfa6"/><path d="M18 80q14-16 44-16t40 15q-16 7-42 7t-42-6z" fill="var(--leaf2)"/>
  <path d="M52 76l5-48h16l5 48z" fill={C}/><path d="M55.500 44h19M54 59h22" stroke="#ff7d6b" strokeWidth="8"/><path d="M52 76l5-48h16l5 48z" fill="none"/>
  <path d="M55 28V15h20v13z" fill="#ffe28a" className="mm-pane"/><path d="M52 16l13-12 13 12z" fill="var(--roof)"/><path d="M52 28h26" strokeWidth="3.400"/>
  <path className="mm-beam" d="M55 21L8 8v24zM75 21l38-12v25z" fill="#fff2a8" stroke="none" opacity=".6"/>
  <path d="M30 78c0-9-1-14-5-20" strokeWidth="3.600"/><path d="M25 58c-8-4-14 0-16 6 6-2 11-3 16-6 7-4 13-1 15 5-6-1-10-3-15-5-1-6-6-10-12-9 3 4 7 7 12 9z" fill="var(--leaf)" strokeWidth="2.200"/>
  <path className="mm-wave" d="M4 97q7-4 14 0t14 0 14 0 14 0 14 0 14 0 14 0 14 0" fill="none" stroke="#fff" strokeWidth="2.600"/>
 </>,
 settings:<>
  <path d="M37 98l7-52h32l7 52z" fill={C}/><path d="M39 84h42" strokeWidth="2"/><path d="M40 48q2-20 20-20t20 20z" fill="var(--roof)"/>{door(51,74,18,24)}{pane(54,54,12)}
  <g className="mm-mill"><g fill="#ffeccb">{[0,90,180,270].map(a=><path key={a} transform={`rotate(${a+20} 60 36)`} d="M58 36V2h14v26l-10 6z"/>)}</g><circle cx="60" cy="36" r="6" fill="#ffcb57"/></g>
 </>,
 trash:<>
  <path d="M32 44h56l-6 54H38z" fill="var(--leaf2)"/><path d="M27 34h66v11H27z" fill="var(--leaf)"/><path d="M49 34v-8h22v8" fill="none"/>
  <path d="M60 56l8 13H52zM50 74l-4 9h10M70 74l4 9H64" fill="none" stroke={C} strokeWidth="4.200"/>
  <path className="mm-leaf" d="M84 24c8-10 18-8 20-6-1 9-9 14-20 6z" fill="#ffcb57"/><path d="M84 24q9 0 20-6" strokeWidth="1.800" fill="none"/>
 </>,
}
