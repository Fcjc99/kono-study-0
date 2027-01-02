/** Which of a place's three pictures it is now: by day, in the evening or at night (dark mode is always night; Starry Night
 * never has a bright day). */
export type Phase='day'|'eve'|'night'
export const phaseAt=(hour:number,dark:boolean,palette=''):Phase=>dark?'night':hour>=18||hour<6||palette==='lavender'?'eve':'day'
