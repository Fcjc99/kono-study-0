import type {ReactNode} from 'react'

/** The Sakura theme's icons: one fine brush line each on a 32px grid, a few with a small red seal dot. They stand
 * in for components/Icon's drawn set while Sakura is the palette; any name missing here keeps the usual icon. */
const seal=(x:number,y:number)=><circle cx={x} cy={y} r={2.2} fill="var(--sk-beni,#c3313f)" stroke="none"/>
const SAKURA_ICONS:Record<string,ReactNode>={
 today:<><path d="M16 9.5a6.5 6.5 0 1 1-6.2 4.6"/><path d="M16 3v2.6M16 26.4V29M3 16h2.6M26.4 16H29M6.8 6.8l1.8 1.8M23.4 23.4l1.8 1.8M6.8 25.2l1.8-1.8M23.4 8.6l1.8-1.8"/>{seal(16,16)}</>,
 planner:<><path d="M8 4.5v23M24 4.5v23M6 4.5h20M6 27.5h20"/><path d="M12 10h8M12 15h8M12 20h5"/></>,
 add:<path d="M16 7q.3 9 0 18M7 16q9-.3 18 0"/>,
 kono:<><path d="M16 5c2.5 3.6 8 4 8 11a8 8 0 0 1-16 0c0-7 5.5-7.4 8-11z"/><path d="M12.6 20q3.4 2.4 6.8 0"/>{seal(16,15)}</>,
 more:<path d="M6 16h20M9 11h14M9 21h14"/>,
 check:<path d="M7 16.5l5.5 5.5L25 9.5"/>,
 classes:<path d="M4 8q6-2.5 12 0v18q-6-2.5-12 0zM28 8q-6-2.5-12 0v18q6-2.5 12 0z"/>,
 study:<><path d="M23 5q-6 4-9 11t-1 12"/><path d="M23 5q2 5-1 9t-8 5"/><path d="M13 28q-2-1-4-4"/></>,
 notes:<><path d="M9 4h12l4 4v20H9z"/><path d="M21 4v4h4M13 14h8M13 19h8M13 24h5"/></>,
 settings:<><circle cx={16} cy={16} r={4}/><path d="M16 4v4M16 24v4M4 16h4M24 16h4M7.5 7.5l2.8 2.8M21.7 21.7l2.8 2.8M7.5 24.5l2.8-2.8M21.7 10.3l2.8-2.8"/></>,
 search:<><circle cx={14} cy={14} r={8}/><path d="M20 20l7 7"/></>,
 trash:<path d="M7 9h18M12 9V6h8v3M9 9l1.5 18h11L23 9"/>,
 family:<><circle cx={12} cy={11} r={4}/><path d="M4.5 26q1-7 7.5-7t7.5 7"/><circle cx={22} cy={13} r={3}/><path d="M20 19.5q6 0 7.5 6.5"/></>,
 tests:<><path d="M9 4h14v24H9z"/><path d="M13 10h6M13 15h6"/><path d="M13 21l2 2 4-4"/></>,
 kquiz:<><path d="M6 7h20v14H15l-5 5v-5H6z"/><path d="M14 12.5a2 2 0 1 1 2.6 1.9c-.6.2-.6.6-.6 1.2M16 18.5v.1"/></>,
 clock:<><circle cx={16} cy={16} r={11}/><path d="M16 9v7l4.5 3"/></>,
 sets:<><path d="M7 26q4-6 9-6t9-6"/><circle cx={7} cy={26} r={1.6} fill="currentColor" stroke="none"/><circle cx={16} cy={20} r={1.6} fill="currentColor" stroke="none"/><circle cx={25} cy={14} r={1.6} fill="currentColor" stroke="none"/></>,
 palette:<><path d="M16 5c-6.5 0-11 4.6-11 10.4 0 5.6 4.3 10.6 9.6 10.6 2 0 2.4-1.6 1.6-3.1-.8-1.5.2-3.1 2-3.1H22c3 0 5-2 5-5C27 9.3 22 5 16 5z"/>{seal(11,13)}<circle cx={17} cy={10.5} r={1.4} fill="currentColor" stroke="none"/><circle cx={22} cy={14} r={1.4} fill="currentColor" stroke="none"/></>,
 sound:<><path d="M10 15a6 6 0 0 1 12 0H10z"/><path d="M16 4v5M16 15v5"/><path d="M13.5 20h5l-.8 7h-3.4z"/>{seal(16,9)}</>,
 bell:<><path d="M10 22v-8a6 6 0 0 1 12 0v8M7 22h18M16 4v4"/>{seal(16,26)}</>,
 school:<path d="M4 8q12-3 24 0M7 13h18M10 8.5V27M22 8.5V27"/>,
 transfer:<path d="M6 11h18l-4-4M26 21H8l4 4"/>,
 user:<><circle cx={16} cy={11} r={5}/><path d="M6 27q10-11 20 0"/></>,
 info:<><circle cx={16} cy={16} r={11}/><path d="M16 14.5v8"/>{seal(16,10)}</>,
}
export default SAKURA_ICONS
