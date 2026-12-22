import type {ReactNode} from 'react'

/** Starry Night's icons: fine lines on a 32px grid whose corners and ends are small four-point stars. */
const s=(x:number,y:number,r=2.2)=><path d={`M${x} ${y-r*1.6}l${r*.38} ${r*1.22} ${r*1.22} ${r*.38}-${r*1.22} ${r*.38}-${r*.38} ${r*1.22}-${r*.38}-${r*1.22}-${r*1.22}-${r*.38} ${r*1.22}-${r*.38}z`} fill="currentColor" stroke="none"/>
const big=<path d="M16 3l3.2 9.8L29 16l-9.8 3.2L16 29l-3.2-9.8L3 16l9.8-3.2z" fill="currentColor" stroke="none"/>
const ICONS:Record<string,ReactNode>={
 today:<><circle cx={16} cy={16} r={5.5}/>{s(16,4)}{s(16,28)}{s(4,16)}{s(28,16)}</>,
 planner:<><path d="M6 9l10-4 10 4-10 18z"/>{s(6,9,2.4)}{s(16,5,2.4)}{s(26,9,2.4)}{s(16,27,2.8)}</>,
 add:big,
 kono:<><path d="M20.5 4.5a11.5 11.5 0 1 0 7 17 9.5 9.5 0 0 1-7-17z"/>{s(24,8,1.8)}</>,
 more:<>{s(7,16,2.4)}<circle cx={16} cy={16} r={2} fill="currentColor" stroke="none"/>{s(25,16,2.4)}</>,
 check:<><path d="M10 16.5l4 4 8-9"/>{s(16,3.5,1.6)}{s(28,16,1.6)}</>,
 classes:<><path d="M5 8q5.5-2.5 11 0v18q-5.5-2.5-11 0zM27 8q-5.5-2.5-11 0v18q5.5-2.5 11 0z"/>{s(5,8,1.8)}{s(27,8,1.8)}</>,
 study:<><path d="M5 12l11-5 11 5-11 5z"/><path d="M10 14.5v6c0 2 3 3.5 6 3.5s6-1.5 6-3.5v-6"/>{s(27,12,2)}</>,
 notes:<><path d="M9 5h11l4 4v18H9z"/><path d="M13 14h7M13 19h7M13 24h4"/>{s(20,5,1.8)}</>,
 settings:<><circle cx={16} cy={16} r={4.5}/><path d="M16 5v3M16 24v3M5 16h3M24 16h3M8.2 8.2l2.1 2.1M21.7 21.7l2.1 2.1M8.2 23.8l2.1-2.1M21.7 10.3l2.1-2.1"/></>,
 search:<><circle cx={14} cy={14} r={8}/><path d="M20 20l6 6"/>{s(26,26,2)}</>,
 trash:<><path d="M7 9h18M12 9V6h8v3M9 9l1.5 18h11L23 9"/>{s(25,9,1.6)}</>,
 family:<><circle cx={12} cy={11} r={4}/><path d="M4.5 26q1-7 7.5-7t7.5 7"/>{s(23,10,2.2)}{s(27,20,1.6)}</>,
 tests:<><path d="M9 4h14v24H9z"/><path d="M13 10h6M13 15h6"/>{s(16,22,2.4)}</>,
 kquiz:<><path d="M6 7h20v14H15l-5 5v-5H6z"/>{s(16,14,2.6)}</>,
 clock:<><circle cx={16} cy={16} r={11}/><path d="M16 9v7l4.5 3"/>{s(16,5,1.4)}</>,
 sets:<><path d="M7 25l9-6 9-9"/>{s(7,25,2)}{s(16,19,2)}{s(25,10,2.4)}</>,
 palette:<><path d="M16 5c-6.5 0-11 4.6-11 10.4 0 5.6 4.3 10.6 9.6 10.6 2 0 2.4-1.6 1.6-3.1-.8-1.5.2-3.1 2-3.1H22c3 0 5-2 5-5C27 9.3 22 5 16 5z"/>{s(11,13,1.6)}{s(17,10,1.6)}{s(22,14,1.6)}</>,
 sound:<><path d="M5 13h5l6-5v16l-6-5H5z"/>{s(23,10,1.8)}{s(26.5,17,1.4)}{s(22,23,1.6)}</>,
 bell:<><path d="M9 22v-7a7 7 0 0 1 14 0v7M6 22h20M14 26h4"/>{s(16,5,1.8)}</>,
 school:<><path d="M4 12l12-6 12 6-12 6z"/><path d="M9 15v6q7 4 14 0v-6"/>{s(28,20,1.6)}</>,
 transfer:<><path d="M6 11h16M26 21H10"/>{s(25,11,2)}{s(7,21,2)}</>,
 user:<><circle cx={16} cy={11} r={5}/><path d="M6 27q10-11 20 0"/>{s(25,6,1.6)}</>,
 info:<><circle cx={16} cy={16} r={11}/><path d="M16 15v8"/>{s(16,10,1.6)}</>,
}
export default ICONS
