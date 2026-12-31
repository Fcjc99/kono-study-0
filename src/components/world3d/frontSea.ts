import {ISLES,type IsleId} from '../../store/lanternIsles'
import type {Light} from '../../store/konoWorld'
import {SeaChart} from './isles3d'

const ROUND=['beach','forest','snow','home'] as const
/** The sea on the front page: every isle clear of fog, every lantern lit, KONO sailing from one to the next, and the
 * view swinging slowly round it all (and a little after the pointer, `lean` -1 to 1). */
export class FrontSea extends SeaChart{
 lean={x:0,y:0}
 private at_={x:0,y:0}
 private leg=0
 private next=0
 private born=performance.now()
 constructor(canvas:HTMLCanvasElement,light:Light,still:boolean,tall:boolean){super(canvas,light,still,null,null,tall);const all=new Set<IsleId>(ISLES.map(i=>i.id));this.know(all,all);this.sail('home',0)}
 protected look(t:number,now:number){
  if(!this.still&&now>this.next){if(this.next)this.sail(ROUND[this.leg++%ROUND.length],5200);this.next=now+(this.next?6800:2200)}
  const slim=this.tall,k=this.at_;k.x+=(this.lean.x-k.x)*.05;k.y+=(this.lean.y-k.y)*.05
  // Swoops down out of the sky to begin with
  const e=this.still?1:Math.min(1,(now-this.born)/2600),in_=Math.pow(1-e,3),turn=Math.sin(t*.13)*.17+k.x*.13+in_*.7,far=(slim?37:28)*(1+in_*.55),up=(slim?17.5:12.5)+k.y*1.6+in_*12
  this.focus.set(0,0,slim?-2:-1.6);this.camera.position.set(Math.sin(turn)*far,up,Math.cos(turn)*far-3);this.camera.lookAt(0,slim?.4:.8,slim?-3:-2)
  if(slim)this.camera.setViewOffset(this.w,this.h,0,Math.round(this.h*.185),this.w,this.h);else this.camera.setViewOffset(this.w,this.h,-Math.round(this.w*.2),Math.round(this.h*.02),this.w,this.h)
  this.camera.updateMatrixWorld()
 }
 protected fit(a:number){this.camera.fov=a<.8?38:a<1.4?38:33}
}
