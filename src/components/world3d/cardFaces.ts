import * as THREE from 'three'
import * as paint from '../cardPaint'

/** The pictures of components/cardPaint, ready to go on the cards, the cloth and the stickers of the 3D table. */
export {artKey,LAMP_TINT,nightKey,type Art,type TableGame} from '../cardPaint'
const sheet=(c:HTMLCanvasElement,sharp=8)=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=sharp;return t}
export const paintFace=(a:paint.Art)=>sheet(paint.paintFace(a))
export const paintNight=(s:Parameters<typeof paint.paintNight>[0])=>sheet(paint.paintNight(s))
export const paintBack=(game:paint.TableGame)=>sheet(paint.paintBack(game))
export const paintCloth=(game:paint.TableGame)=>sheet(paint.paintCloth(game))
export const paintSticker=(...a:Parameters<typeof paint.paintSticker>)=>sheet(paint.paintSticker(...a),4)
