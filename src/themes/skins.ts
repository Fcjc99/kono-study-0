import type {ReactNode} from 'react'

/** Themes with a world of their own: each palette below brings its own Today hero (themes/*Hero), icon set
 * (themes/icons*) and stylesheet (themes/*.css), all loaded only once that palette is chosen in Look & feel.
 * The palette ids stay as they were saved; only what they look like changed. */
export type Skin='sakura'|'starry'|'matcha'|'honey'|'stone'|'berry'|'ocean'
const SKIN_OF:Partial<Record<string,Skin>>={sakura:'sakura',lavender:'starry',mint:'matcha',honey:'honey',zen:'stone',floral:'berry',ocean:'ocean'}
export const skinOf=(palette:string):Skin|undefined=>SKIN_OF[palette]

type Icons={default:Record<string,ReactNode>}
/** Each skin's stylesheet and icon set (separate files, so a theme costs nothing until it's chosen). */
export const SKIN_FILES:Record<Skin,{css:()=>Promise<unknown>;icons:()=>Promise<Icons>}>={
 sakura:{css:()=>import('./sakura.css'),icons:()=>import('../components/iconsSakura')},
 starry:{css:()=>import('./starry.css'),icons:()=>import('./iconsStarry')},
 matcha:{css:()=>import('./matcha.css'),icons:()=>import('./iconsMatcha')},
 honey:{css:()=>import('./honey.css'),icons:()=>import('./iconsHoney')},
 stone:{css:()=>import('./stone.css'),icons:()=>import('./iconsStone')},
 berry:{css:()=>import('./berry.css'),icons:()=>import('./iconsBerry')},
 ocean:{css:()=>import('./ocean.css'),icons:()=>import('./iconsOcean')},
}
/** How many drifting things each skin's ambient layer draws (petals, stars, steam, bubbles…); 0 for none. */
export const AMBIENT:Record<Skin,number>={sakura:4,starry:10,matcha:0,honey:2,stone:0,berry:0,ocean:6}
