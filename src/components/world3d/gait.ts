import type {KonoFigure} from './studio'

/** How KONO moves, on the island and in its house: it gathers speed and slows down, plants one foot while the other
 * lifts, waddles and leans into it, and squashes and springs back when it stops or lands. */
type Pose={
 now:number;dt:number;still:boolean
 /** The ground under it, and how high it is jumping */
 ground:number;jump:number;glad:boolean
 /** Sitting or lying on something: feet out in front */
 seated?:boolean;asleep?:boolean
 /** What its paws hold */
 holds?:'cup'|'book'|null
 /** Turning its head (and the rest of it) to look about */
 look?:number
}
const TOP=4,TAU=Math.PI*2
const smooth=(t:number)=>t*t*(3-2*t)

export class Gait{
 vx=0
 vz=0
 /** A foot came down (0 left, 1 right), with how fast KONO is going; and KONO landed from a drop */
 onStep:(foot:number,pace:number)=>void=()=>undefined
 onLand:()=>void=()=>undefined
 private phase=0
 private lean=0
 private leanV=0
 private spring=0
 private springV=0
 private was=0
 private turn=0
 private drop=0
 private landed=true
 private waveAt=-1e9

 get speed(){return Math.hypot(this.vx,this.vz)}
 /** Still falling in: KONO can't walk yet. */
 falling(now:number){return !this.landed&&now-this.drop<520}
 /** In from above, with a bounce and a wave. */
 arrive(now:number){this.drop=now;this.landed=false;this.waveAt=now+950}
 wave(now:number){this.waveAt=now}
 stop(){this.vx=this.vz=0}
 /** Towards the pace asked for (a share of full speed each way); `top` is full speed. */
 push(dt:number,x:number,z:number,still:boolean,top=TOP){
  const asked=Math.hypot(x,z)>.01;if(asked)this.waveAt=-1e9
  const k=still?1:1-Math.exp(-dt*(asked?9:13));this.vx+=(x*top-this.vx)*k;this.vz+=(z*top-this.vz)*k
  if(!asked&&this.speed<.12)this.stop()
 }
 /** Turns to face the way it's going, and tips into the turn. */
 face(k:KonoFigure,want:number,dt:number,still:boolean){
  let d=want-k.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));const by=still?d:d*(1-Math.exp(-dt*11));k.yaw+=by
  if(dt>0)this.turn+=(Math.max(-1,Math.min(1,by/dt*.09))-this.turn)*Math.min(1,dt*10)
 }
 pose(k:KonoFigure,p:Pose){
  const {now,dt,still}=p,speed=this.speed,go=still||p.seated?0:Math.min(1,speed/(TOP*.8))
  // Feet: half of each step on the ground, moving back under KONO as it passes, half in the air coming forward
  const before=this.phase;this.phase+=speed*dt*4.300
  if(go<=0&&speed===0)this.phase=0
  if(go>.05)for(const foot of [0,1])if(Math.floor(before/TAU+foot*.5)!==Math.floor(this.phase/TAU+foot*.5)){this.springV-=.55*go;this.onStep(foot,go)}
  // Springs, in small steps so a slow frame can't shake them loose
  if(this.was>1.6&&speed<1.6)this.springV-=1.500
  const gained=dt>0?(speed-this.was)/dt:0;this.was=speed
  const aim=.12*go+Math.max(-.16,Math.min(.14,gained*.012)),n=Math.max(1,Math.ceil(dt/.016)),h=dt/n
  for(let i=0;i<n;i++){this.leanV+=((aim-this.lean)*130-this.leanV*13)*h;this.lean+=this.leanV*h;this.springV+=(-this.spring*230-this.springV*13)*h;this.spring+=this.springV*h}
  if(still)this.lean=this.spring=this.leanV=this.springV=0
  if(speed<.1)this.turn*=Math.max(0,1-dt*8)
  // Dropping in: falls a little stretched, lands flat, and springs up
  let up=p.jump,stretch=0
  if(!this.landed){const e=Math.max(0,(now-this.drop)/520);if(e<1&&!still){up=6.500*(1-e*e);stretch=.16*e}else{this.landed=true;this.springV=-6.500;this.onLand()}}
  const air=!this.landed,roll=Math.sin(this.phase),wag=(now-this.waveAt)/1000,waving=!still&&wag>0&&wag<1.500&&!p.holds&&!p.asleep
  const breath=still?0:Math.sin(now/(p.asleep?900:520))*(p.asleep?.03:.018)*(1-go),s=Math.max(-.38,Math.min(.25,this.spring+stretch))+breath+(p.jump?.05:0)
  // Stands a little proud of its feet, so they show under the fur
  const legs=p.seated?0:.06
  k.group.position.set(k.at.x,p.ground+legs+up+(.5-.5*Math.cos(this.phase*2))*.055*go,k.at.z)
  // Going sideways it keeps its face a little towards you
  k.group.rotation.y=k.yaw-Math.sin(k.yaw)*(.6+.1*Math.cos(k.yaw))+(p.look??0)
  k.body.scale.set((p.asleep?1.05:1)*(1-s*.55),(p.asleep?.92:1)*(1+s),1-s*.55)
  const tilt=-roll*.1*go-this.turn*.14+(waving?Math.sin(wag/1.500*Math.PI)*.1:0)
  k.body.rotation.set(p.seated?-.04:this.lean,roll*.09*go,tilt);k.body.position.x=roll*.03*go
  k.feet.forEach((f,i)=>{
   const side=i?1:-1,t=((this.phase/TAU+i*.5)%1+1)%1,reach=.24*go;let z:number,y=0,toe=0
   if(t<.5)z=reach*(1-4*t);else{const q=(t-.5)*2;z=-reach+2*reach*smooth(q);y=Math.sin(q*Math.PI)*.15*go;toe=(q<.45?.55:-.35)*Math.sin(q*Math.PI)*go}
   if(air){z=.04;y=-.03;toe=.5}
   // The feet stay flat while the body rocks over them
   f.position.set(side*.2,.06-legs+y-side*.2*tilt,(p.seated?.42:.14)+z);f.rotation.x=toe-(p.seated?.5:this.lean*.8)})
  k.paws.forEach((q,i)=>{
   const side=i?1:-1,sw=Math.sin(this.phase+(i?Math.PI:0))
   if(p.holds){const book=p.holds==='book';q.position.set(side*(book?.24:.17),(book?.32:.33)+(still||book?0:Math.max(0,Math.sin(now/1500)-.6)*.25),book?.6:.55);return}
   if(air||p.glad){q.position.set(side*.53,.74,.2);return}
   if(waving&&i){q.position.set(.6+Math.sin(now/75)*.09,.84+Math.min(0,(Math.min(1,wag*6,(1.500-wag)*6)-1)*.44),.22);return}
   q.position.set(side*(.5+.035*go),.4+.05*go+Math.abs(sw)*.05*go,.2+sw*.19*go)})
  k.cup.visible=p.holds==='cup';if(p.holds==='cup')k.cup.position.y=k.paws[0].position.y+.01
 }
}
