import type {ReactNode} from 'react'

/** Honey Hive's icons: geometric glyphs built from hexagons on a 32px grid. */
const hex=(cx:number,cy:number,r:number)=>`M${cx} ${cy-r}l${r*.87} ${r/2}v${r}l${-r*.87} ${r/2}l${-r*.87} ${-r/2}v${-r}z`
const ICONS:Record<string,ReactNode>={
 today:<><path d={hex(16,16,6.5)} fill="currentColor" fillOpacity={.18}/><path d="M16 3v3M16 26v3M4.7 9.5l2.6 1.5M24.7 21l2.6 1.5M4.7 22.5l2.6-1.5M24.7 11l2.6-1.5"/></>,
 planner:<><path d={hex(10,9,5.5)}/><path d={hex(22,9,5.5)}/><path d={hex(16,20,5.5)} fill="currentColor" fillOpacity={.25}/></>,
 add:<><path d={hex(16,16,12)}/><path d="M16 10.5v11M10.5 16h11"/></>,
 kono:<><ellipse cx={16} cy={18} rx={9} ry={7.5}/><path d="M11.5 11v14M16 10.5v15M20.5 11v14"/><path d="M12.5 10.5q-2.5-5 1-5.5M19.5 10.5q2.5-5-1-5.5"/></>,
 more:<><path d={hex(7,16,2.8)} fill="currentColor"/><path d={hex(16,16,2.8)} fill="currentColor"/><path d={hex(25,16,2.8)} fill="currentColor"/></>,
 check:<><path d={hex(16,16,12)}/><path d="M11 16.5l3.5 3.5L21.5 12"/></>,
 classes:<><path d={hex(10,16,7)}/><path d={hex(22,16,7)}/></>,
 study:<><path d={hex(16,12,8)}/><path d="M9.5 18.5v5.5l6.5 3.5 6.5-3.5v-5.5"/></>,
 notes:<><path d={hex(16,16,12)}/><path d="M11 13h10M11 17h10M11 21h6"/></>,
 settings:<><path d={hex(16,16,5)}/><path d={hex(16,16,11)} strokeDasharray="4 3"/></>,
 search:<><path d={hex(14,14,8)}/><path d="M20 20.5l7 6.5"/></>,
 trash:<><path d="M7 9h18M12 9V6h8v3M9 9l1.5 18h11L23 9"/><path d={hex(16,18,3.5)}/></>,
 family:<><path d={hex(11,11,4.5)}/><path d={hex(21,13,3.5)}/><path d="M4 27q1-7 7-7t7 7M18 26.5q.5-5.5 5-5.5t5 5.5"/></>,
 tests:<><path d={hex(16,16,12)}/><path d="M12 12h8M12 16h8M12 20l2 2 4-4"/></>,
 kquiz:<><path d={hex(16,15,11)}/><path d="M13.5 12.5a2.5 2.5 0 1 1 3.3 2.4c-.7.3-.8.7-.8 1.4M16 19.5v.1"/></>,
 clock:<><path d={hex(16,16,12)}/><path d="M16 9.5V16l4.5 3"/></>,
 sets:<><path d={hex(8,22,3.5)}/><path d={hex(16,16,3.5)}/><path d={hex(24,10,3.5)} fill="currentColor"/></>,
 palette:<><path d={hex(16,16,12)}/><path d={hex(11.5,13.5,2.6)} fill="currentColor"/><path d={hex(20.5,13.5,2.6)}/><path d={hex(16,21,2.6)} fill="currentColor" fillOpacity={.4}/></>,
 sound:<><path d="M5 13h5l6-5v16l-6-5H5z"/><path d={hex(24,16,4)}/></>,
 bell:<><path d="M10 22v-7a6 6 0 0 1 12 0v7M7 22h18M16 5v4"/><path d={hex(16,26,2.2)} fill="currentColor"/></>,
 school:<><path d={hex(16,12,8)}/><path d="M16 12V8.5M16 12l2.8 1.8M8 27h16M11 20v7M21 20v7"/></>,
 transfer:<><path d={hex(9,16,5.5)}/><path d={hex(23,16,5.5)} fill="currentColor" fillOpacity={.25}/><path d="M13 12.5h6l-1.8-1.8M19 19.5h-6l1.8 1.8"/></>,
 user:<><path d={hex(16,11,5.5)}/><path d="M6 27l4-6h12l4 6z"/></>,
 info:<><path d={hex(16,16,12)}/><path d="M16 14v8"/><path d={hex(16,9.8,1.6)} fill="currentColor"/></>,
}
export default ICONS
