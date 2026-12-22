import type {ReactNode} from 'react'

/** Stone Garden's icons: as few ink-brush strokes as each idea needs, on a 32px grid. */
const ICONS:Record<string,ReactNode>={
 today:<path d="M23.5 9.6A9.5 9.5 0 1 0 25.5 17.5" strokeWidth={2.6}/>,
 planner:<path d="M7 9h18M7 16h13M7 23h8" strokeWidth={2.4}/>,
 add:<path d="M16 7v18M7 16h18" strokeWidth={2.2}/>,
 kono:<><ellipse cx={16} cy={20} rx={10} ry={5.5} fill="currentColor" stroke="none"/><path d="M11 12q5-4 10 0" strokeWidth={2}/></>,
 more:<path d="M5 17q11-4 22 0" strokeWidth={2.2}/>,
 check:<path d="M7 16.5l5.5 5.5L25 9.5" strokeWidth={2.6}/>,
 classes:<path d="M5 9q5.5-2 11 0 5.5-2 11 0v15q-5.5-2-11 0-5.5-2-11 0zM16 9v15" strokeWidth={2}/>,
 study:<path d="M9 25q2-10 14-18" strokeWidth={2.6}/>,
 notes:<path d="M10 5v22M15 9h8M15 14h8M15 19h5" strokeWidth={2.2}/>,
 settings:<><circle cx={16} cy={16} r={4.5} strokeWidth={2.2}/><path d="M16 5v3M16 24v3M5 16h3M24 16h3" strokeWidth={2.2}/></>,
 search:<path d="M20.5 20.5a8 8 0 1 0-2 1.6L26 27" strokeWidth={2.4}/>,
 trash:<path d="M7 9h18M10 9l1.5 17h9L22 9" strokeWidth={2.2}/>,
 family:<><circle cx={12} cy={11} r={4} fill="currentColor" stroke="none"/><circle cx={22} cy={13} r={3} fill="currentColor" stroke="none"/><path d="M5 26q7-7 14 0M18 25q4-5 9 0" strokeWidth={2}/></>,
 tests:<path d="M9 5h14v22H9zM13 21l2 2 4-4" strokeWidth={2}/>,
 kquiz:<path d="M12 11a4.5 4.5 0 1 1 6 4.2c-1.2.5-2 1.4-2 2.8M16 23v.1" strokeWidth={2.6}/>,
 clock:<path d="M27 16A11 11 0 1 1 16 5M16 10v6l4 3" strokeWidth={2.2}/>,
 sets:<path d="M6 25q8-2 10-9t10-9" strokeWidth={2.4}/>,
}
export default ICONS
