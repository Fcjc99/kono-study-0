import {createContext,type ReactNode} from 'react'
import type {Skin} from '../themes/skins'
/** Which drawn icon set components/Icon uses: the usual one, or a theme's own (themes/skins). A theme's set is
 * loaded with the theme and registered here before the context switches to it. */
export type IconSetName='base'|Skin
export const IconSetContext=createContext<IconSetName>('base')
export const iconSets:Partial<Record<IconSetName,Record<string,ReactNode>>>={}
