/** Accessibility choices for this device (Settings › Look & feel › Accessibility), kept in localStorage so
 * nothing in the saved plan changes:
 * - Still: no motion at all (no animations or transitions), on top of the synced Gentle (reduced) setting.
 * - Bigger buttons: every button and tap target at least 48 px.
 * - Sound captions: a short caption shows whenever KONO would play a sound (and even when sound is off).
 * Applied as html[data-still], html[data-big-targets]. */
export type A11yPrefs={still:boolean;bigTargets:boolean;captions:boolean}
const KEY='kono-a11y'
export function readA11y():A11yPrefs{
 try{const v=JSON.parse(localStorage.getItem(KEY)??'{}') as Partial<A11yPrefs>;return {still:v.still===true,bigTargets:v.bigTargets===true,captions:v.captions===true}}catch{return {still:false,bigTargets:false,captions:false}}
}
export function applyA11y(p:A11yPrefs=readA11y()){
 if(typeof document==='undefined')return
 const html=document.documentElement
 if(p.still)html.dataset.still='';else delete html.dataset.still
 if(p.bigTargets)html.dataset.bigTargets='';else delete html.dataset.bigTargets
}
export function saveA11y(p:A11yPrefs){try{localStorage.setItem(KEY,JSON.stringify(p))}catch{/* this device only */}applyA11y(p)}

