import type {ReactNode} from 'react'

/** Ocean Tide's icons: rounded outlines on a 32px grid, most with a small wave along the bottom. */
const wave='M4 25q3-2.6 6 0t6 0 6 0 6 0'
const ICONS:Record<string,ReactNode>={
 today:<><path d="M9 18a7 7 0 0 1 14 0"/><path d="M16 5v3M6 9l2.3 2.3M26 9l-2.3 2.3"/><path d={wave}/></>,
 planner:<><rect x={4.5} y={6} width={23} height={21} rx={6}/><path d="M4.5 13q2.9-2.2 5.75 0t5.75 0 5.75 0 5.75 0M11 4v4M21 4v4"/></>,
 add:<path d="M16 7v18M7 16h18" strokeWidth={2.6}/>,
 kono:<><path d="M4 16q8-9 17 0-9 9-17 0z"/><path d="M21 16l7-5v10z"/><circle cx={9.5} cy={15} r={1.4} fill="currentColor" stroke="none"/></>,
 more:<><circle cx={8} cy={19} r={3}/><circle cx={16} cy={12.5} r={3.8}/><circle cx={24} cy={19.5} r={2.5}/></>,
 check:<><circle cx={16} cy={16} r={12}/><path d="M10 16.5l4 4 8-8.5"/></>,
 classes:<><path d="M4 8q6-2.5 12 0v16q-6-2.5-12 0zM28 8q-6-2.5-12 0v16q6-2.5 12 0z"/></>,
 study:<><path d="M5 12l11-5 11 5-11 5z"/><path d="M10 14.5v5c0 2 3 3.5 6 3.5s6-1.5 6-3.5v-5"/></>,
 notes:<><rect x={8} y={4} width={16} height={24} rx={4}/><path d="M12 12h8M12 17h8M8 22q2-1.6 4 0t4 0 4 0 4 0"/></>,
 settings:<><circle cx={16} cy={16} r={4.5}/><path d="M16 4v4M16 24v4M4 16h4M24 16h4M7.5 7.5l2.8 2.8M21.7 21.7l2.8 2.8M7.5 24.5l2.8-2.8M21.7 10.3l2.8-2.8"/></>,
 search:<><circle cx={14} cy={14} r={8}/><path d="M20 20l6.5 6.5M9.5 14q2.2-2 4.5 0t4.5 0"/></>,
 trash:<><path d="M7 9h18M12 9V6h8v3M9 9l1.5 18h11L23 9"/><path d="M10.5 19q1.4-1.2 2.8 0t2.7 0 2.7 0 2.8 0"/></>,
 family:<><circle cx={12} cy={11} r={4}/><circle cx={22} cy={13} r={3}/><path d="M4.5 24q1-6 7.5-6t7.5 6M18.5 23q.8-4.5 4.5-4.5t4.5 4.5"/><path d={wave}/></>,
 tests:<><rect x={8} y={4} width={16} height={24} rx={4}/><path d="M12 11h8M12 15.5l2.5 2.5 5-5"/><path d="M8 23q2-1.6 4 0t4 0 4 0 4 0"/></>,
 kquiz:<><path d="M5 8a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H15l-6 5v-5H8a3 3 0 0 1-3-3z"/><path d="M13.5 11a2.5 2.5 0 1 1 3.3 2.4c-.7.3-.8.7-.8 1.4M16 17.5v.1"/></>,
 clock:<><circle cx={16} cy={16} r={11.5}/><path d="M16 9v7l4.5 3"/></>,
 sets:<><circle cx={8} cy={23} r={3}/><circle cx={16} cy={16} r={3.5}/><circle cx={24} cy={9} r={4}/></>,
 palette:<><path d="M16 6c-6 0-10.5 4.4-10.5 9.6S9.8 25 14.6 25c1.9 0 2.2-1.5 1.4-2.8-.8-1.4.2-2.8 2-2.8h3.7c3 0 4.8-1.9 4.8-4.7C26.5 9.6 22 6 16 6z"/><circle cx={11} cy={13.5} r={1.5} fill="currentColor" stroke="none"/><circle cx={16.5} cy={10.5} r={1.5} fill="currentColor" stroke="none"/><circle cx={21.5} cy={14} r={1.5} fill="currentColor" stroke="none"/></>,
 sound:<><path d="M5 11h4l6-5v14l-6-5H5z"/><path d="M19.5 9q2.5 3 0 6M23 7q4.5 5 0 10"/><path d={wave}/></>,
 bell:<><path d="M10 19v-6a6 6 0 0 1 12 0v6M7 19h18M16 4v3"/><path d={wave}/></>,
 school:<><path d="M13 21l1.2-11h3.6L19 21zM12 10h8M16 5v5M6 8l4 1.5M26 8l-4 1.5"/><path d={wave}/></>,
 transfer:<><path d="M6 9h17l-3.5-3.5M26 17H9l3.5 3.5"/><path d={wave}/></>,
 user:<><circle cx={16} cy={9.5} r={4.5}/><path d="M7 21q9-9 18 0"/><path d={wave}/></>,
 info:<><circle cx={16} cy={16} r={11.5}/><path d="M16 14.5v7.5"/><circle cx={16} cy={10.3} r={1.5} fill="currentColor" stroke="none"/></>,
}
export default ICONS
