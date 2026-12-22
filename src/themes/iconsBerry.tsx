import type {ReactNode} from 'react'

/** Berry Pop's icons: chunky stickers on a 32px grid, each a bright fill with an ink outline and a hard offset
 * shadow behind it (the ink follows dark mode through --bp-ink). */
const ink='var(--bp-ink,#1e0d18)'
const sticker=(shape:ReactNode,fill:string,extra?:ReactNode)=><>
 <g transform="translate(2 2)" fill={ink} stroke="none">{shape}</g>
 <g fill={fill} stroke={ink} strokeWidth={2.2}>{shape}</g>{extra}</>
const ICONS:Record<string,ReactNode>={
 today:sticker(<circle cx={15} cy={15} r={11}/>,'#ffd23f',<circle cx={15} cy={15} r={4.2} fill="#ff3d8b" stroke={ink} strokeWidth={2}/>),
 planner:sticker(<rect x={4} y={5} width={22} height={21} rx={5}/>,'#3ddc97',<><path d="M4 12h22" stroke={ink} strokeWidth={2.2}/><circle cx={10.5} cy={18.5} r={2} fill={ink} stroke="none"/><circle cx={19} cy={18.5} r={2} fill={ink} stroke="none"/></>),
 add:<path d="M16 6v20M6 16h20" strokeWidth={4.2}/>,
 kono:sticker(<path d="M4 17a11 10 0 0 1 22 0v.5a8.5 8.5 0 0 1-8.5 8.5h-5A8.5 8.5 0 0 1 4 17.5z"/>,'#ff9cc4',<><circle cx={11} cy={16.5} r={1.7} fill={ink} stroke="none"/><circle cx={19} cy={16.5} r={1.7} fill={ink} stroke="none"/></>),
 more:<><circle cx={7} cy={16} r={3.4} fill="#ff3d8b" stroke={ink} strokeWidth={2}/><circle cx={16} cy={16} r={3.4} fill="#ffd23f" stroke={ink} strokeWidth={2}/><circle cx={25} cy={16} r={3.4} fill="#3ddc97" stroke={ink} strokeWidth={2}/></>,
 check:sticker(<path d="M15 2.5l3.3 5.3 6.1-.6-1.4 6 4.4 4.2-5.7 2.2-.8 6.1-5.9-3.2-5.9 3.2-.8-6.1-5.7-2.2 4.4-4.2-1.4-6 6.1.6z"/>,'#ffd23f',<path d="M10.5 15.5l3 3 6-6.5" stroke={ink} strokeWidth={2.6} fill="none"/>),
 classes:sticker(<path d="M3 8q6-3 12 0v17q-6-3-12 0zM27 8q-6-3-12 0v17q6-3 12 0z"/>,'#7bd3ff'),
 study:sticker(<path d="M3 12l12-6 12 6-12 6z"/>,'#b58cf0',<path d="M8 15v6c0 2 3 4 7 4s7-2 7-4v-6" stroke={ink} strokeWidth={2.2} fill="none"/>),
 notes:sticker(<path d="M6 4h13l6 6v17H6z"/>,'#fff',<path d="M10 14h11M10 19h11M10 24h6" stroke={ink} strokeWidth={2} fill="none"/>),
 settings:sticker(<circle cx={15} cy={15} r={10}/>,'#3ddc97',<circle cx={15} cy={15} r={4} fill="#fff" stroke={ink} strokeWidth={2}/>),
 search:sticker(<circle cx={13} cy={13} r={8.5}/>,'#7bd3ff',<path d="M19.5 19.5l7 7" stroke={ink} strokeWidth={3.6}/>),
 trash:sticker(<path d="M6 9h18l-2 18H8z"/>,'#ff9cc4',<path d="M4 9h22M11 9V5h8v4" stroke={ink} strokeWidth={2.2} fill="none"/>),
 family:sticker(<><circle cx={11} cy={10} r={5}/><circle cx={21} cy={12} r={4}/><path d="M3 26q1-8 8-8t8 8zM15 26q1-7 6-7t6 7z"/></>,'#ffd23f'),
 tests:sticker(<rect x={6} y={3} width={18} height={24} rx={3}/>,'#fff',<path d="M10.5 18.5l2.5 2.5 5.5-6" stroke={ink} strokeWidth={2.4} fill="none"/>),
 kquiz:sticker(<path d="M3 6h24v15H15l-6 6v-6H3z"/>,'#ff3d8b',<path d="M12.5 11a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.5M15 17.5v.1" stroke="#fff" strokeWidth={2.4} fill="none"/>),
 clock:sticker(<circle cx={15} cy={15} r={11}/>,'#fff',<path d="M15 9v6l4 3" stroke={ink} strokeWidth={2.4} fill="none"/>),
 sets:<><rect x={4} y={18} width={9} height={9} rx={2} fill="#ff3d8b" stroke={ink} strokeWidth={2}/><rect x={11} y={11} width={9} height={9} rx={2} fill="#ffd23f" stroke={ink} strokeWidth={2}/><rect x={18} y={4} width={9} height={9} rx={2} fill="#3ddc97" stroke={ink} strokeWidth={2}/></>,
 palette:sticker(<path d="M15 4C9 4 4 8.5 4 14s4.3 10 9.3 10c2 0 2.3-1.5 1.5-2.9-.8-1.4.2-2.9 2-2.9H21c3 0 5-2 5-5C26 8 21 4 15 4z"/>,'#ffd23f',<><circle cx={10} cy={12} r={2} fill="#ff3d8b" stroke="none"/><circle cx={15.5} cy={9} r={2} fill="#7bd3ff" stroke="none"/><circle cx={20.5} cy={12.5} r={2} fill="#3ddc97" stroke="none"/></>),
 sound:sticker(<path d="M4 11h5l7-6v20l-7-6H4z"/>,'#7bd3ff',<path d="M20 10q3 5 0 10M24 7q5 8 0 16" stroke={ink} strokeWidth={2.4} fill="none"/>),
 bell:sticker(<path d="M8 21v-7a7 7 0 0 1 14 0v7l2 2H6z"/>,'#ffd23f',<circle cx={15} cy={26.5} r={2.2} fill={ink} stroke="none"/>),
 school:sticker(<path d="M3 11l12-6 12 6-12 6z"/>,'#ff3d8b',<path d="M8 14v6q7 4 14 0v-6" stroke={ink} strokeWidth={2.2} fill="none"/>),
 transfer:sticker(<rect x={4} y={6} width={22} height={18} rx={5}/>,'#3ddc97',<path d="M9 12h11l-3-3M21 18H10l3 3" stroke={ink} strokeWidth={2.4} fill="none"/>),
 user:sticker(<><circle cx={15} cy={10} r={5}/><path d="M5 26q10-12 20 0z"/></>,'#ff3d8b'),
 info:sticker(<circle cx={15} cy={15} r={11}/>,'#7bd3ff',<><path d="M15 14v7" stroke={ink} strokeWidth={2.6}/><circle cx={15} cy={9.5} r={1.8} fill={ink} stroke="none"/></>),
}
export default ICONS
