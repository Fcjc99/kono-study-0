/** The lie of the land on KONO's 3D island: its shores, the terrace, the jetty, the lighthouse islet over its bridge,
 * where everything stands, and the way from one place to another. Plain sums, nothing drawn (see world.ts). */
export type Spot={x:number;z:number}

export const R=15,BEACH=1.7
export const islandR=(a:number,r=R)=>r*(1+.06*Math.sin(3*a+.6)+.04*Math.sin(5*a+2.1)+.02*Math.sin(9*a+.3))
export const ring=(r:number,n=96)=>Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2,rr=islandR(a,r);return {x:Math.cos(a)*rr,z:Math.sin(a)*rr}})
export const inside=(p:Spot,poly:Spot[])=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)hit=!hit}return hit}
/** The terrace at the back */
export const PLATEAU_C={x:-0.5,z:-6.4},PLATEAU_TOP=1.3
export const PLATEAU=Array.from({length:64},(_,i)=>{const a=i/64*Math.PI*2,r=4.3*(1+.07*Math.sin(2*a+1)+.04*Math.sin(4*a+.4));return {x:PLATEAU_C.x+Math.cos(a)*r*1.4,z:PLATEAU_C.z+Math.sin(a)*r*.6}})
const aboutTerrace=(kx:number,kz:number)=>PLATEAU.map(p=>({x:PLATEAU_C.x+(p.x-PLATEAU_C.x)*kx,z:PLATEAU_C.z+(p.z-PLATEAU_C.z)*kz}))
/** Where KONO can stand up on the terrace, the bank it can't walk through, and the steps that join the two */
const TERRACE=aboutTerrace(.9,.88),BANK=aboutTerrace(1.12,1.3)
export const STEPS={x:-.4,half:.8,low:-1.9,high:-3.6},SAND=-.42
/** The jetty: out from the front shore along this angle */
export const JETTY={a:1.2,from:R-1.4,to:R+4.1,half:.6},jx=Math.cos(JETTY.a),jz=Math.sin(JETTY.a),jr=islandR(JETTY.a,1)
export const alongJetty=(p:Spot)=>p.x*jx+p.z*jz
export const onJetty=(p:Spot)=>{const d=alongJetty(p);return Math.abs(p.x*jz-p.z*jx)<JETTY.half&&d>JETTY.from*jr&&d<R*jr+3.55}
/** The lighthouse islet off the east shore, round, and the bridge out to it */
export const ISLET={x:26.3,z:3.3,r:4.2,beach:1.1},LIGHTHOUSE={x:27.2,z:1.9},LOOKOUT={x:24.9,z:1.1}
const BA=Math.atan2(ISLET.z,ISLET.x),bx=Math.cos(BA),bz=Math.sin(BA)
export const BRIDGE={a:BA,from:islandR(BA)-.7,to:Math.hypot(ISLET.x,ISLET.z)-ISLET.r+.7,half:.7,rise:.6}
const alongBridge=(p:Spot)=>p.x*bx+p.z*bz
export const onBridge=(p:Spot,wide=0)=>{const d=alongBridge(p);return Math.abs(p.x*bz-p.z*bx)<BRIDGE.half+wide&&d>BRIDGE.from-wide&&d<BRIDGE.to+wide}
export const bridgeY=(p:Spot)=>{const t=(alongBridge(p)-BRIDGE.from)/(BRIDGE.to-BRIDGE.from);return .06+BRIDGE.rise*Math.sin(Math.PI*Math.min(1,Math.max(0,t)))}
export const onSteps=(p:Spot)=>Math.abs(p.x-STEPS.x)<STEPS.half-.12&&p.z<STEPS.low&&p.z>STEPS.high-.9
/** How far past the edge of the grass a spot is, on whichever island is nearer (less than nothing: on the grass) */
const past=(p:Spot)=>{const r=Math.hypot(p.x,p.z);return Math.min((r/islandR(Math.atan2(p.z,p.x),1)-R),Math.hypot(p.x-ISLET.x,p.z-ISLET.z)-ISLET.r)}
export const heightAt=(p:Spot)=>onSteps(p)?PLATEAU_TOP*Math.min(1,(STEPS.low-p.z)/(STEPS.low-STEPS.high)):inside(p,TERRACE)?PLATEAU_TOP:onJetty(p)?0:onBridge(p)?bridgeY(p):SAND*Math.min(1,Math.max(0,(past(p)-.05)/.6))
/** Dry land (or the planks over the water), whatever may be standing on it */
export const dry=(p:Spot)=>onJetty(p)||onBridge(p)||Math.hypot(p.x-ISLET.x,p.z-ISLET.z)<ISLET.r+ISLET.beach-.3||past(p)<BEACH-.35&&Math.hypot(p.x,p.z)<R*1.2+BEACH&&(onSteps(p)||!inside(p,BANK)||inside(p,TERRACE))
export const ashore=(p:Spot)=>past(p)<BEACH-.35
/** Water KONO can swim in: off any shore, though not out of sight of it */
export const afloat=(p:Spot)=>{const q=past(p);return q>=BEACH-.35&&q<9.5&&!onJetty(p)&&!onBridge(p)&&Math.hypot(p.x-ISLET.x,p.z-ISLET.z)>=ISLET.r+ISLET.beach-.3}
/** Where today's traveller may have set down, and where snow lies ready to roll */
export const CAMPS:readonly Spot[]=[{x:6.4,z:9.8},{x:-6.9,z:9},{x:11.4,z:-1.1}],SNOWBALLS:readonly Spot[]=[{x:-2.2,z:9.3},{x:1.6,z:10.7}]

export const DOOR={x:4.75,z:-2.18},REST={x:-5.75,z:3.35}
/** The museum, up on the terrace; and the way in */
export const HALL={x:-3.2,z:-6.05},HALL_DOOR={x:-3.2,z:-4.75}
/** The study tree, on the terrace where the house doesn't hide it */
export const STUDY={x:3,z:-5.9}
export const POND={x:4.3,z:4.8,rx:1.75,rz:1.25}
/** The great oak with its swing, the clearing in the pine wood, the orchard, and the sunny bit of beach */
export const OAK={x:-11.6,z:4.7},WOOD={x:-10.1,z:-4.6},ORCHARD={x:10.7,z:6.6},SUN={x:-4.4,z:15.05}
export const PATHS=[[[.6,13.6],[-.2,9.6],[-.5,6.4],[.1,3.6],[-.4,.6],[-.4,-2.2]],[[-.3,-.1],[2.4,.3],[5.1,-1.7]],[[-.3,6.6],[1.6,7.7],[3.7,10],[4.9,12.7]],[[0,2.9],[-2.2,2.3],[-4.3,2.9]],[[-.4,5.6],[-1.6,5.2],[-3.2,5.4]],
 [[2.4,.3],[6,.45],[9.6,.55],[13,1.3],[16,2]],[[-2.2,2.3],[-5,.15],[-8.4,.9],[-10.6,2.9]],[[-8.4,.9],[-9.5,-1.6],[-10.1,-4.4]],[[1.6,7.7],[4.7,8.7],[7.9,8.5],[10.5,6.7]]] as const

/** The way from one spot to another: the corners to go by, the last of them where it's going (or as near as can be).
 * Looks ahead over a grid (A*), then straightens out every corner it can see past. */
export function route(from:Spot,to:Spot,open:(p:Spot,margin:number)=>boolean,step=.5):Spot[]{
 const clear=(a:Spot,b:Spot,m=.1)=>{const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.2);for(let i=1;i<n;i++)if(!open({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n},m))return false;return true}
 if(clear(from,to,0))return [to]
 const W=128,H=96,cx=(from.x+to.x)/2,cz=(from.z+to.z)/2,x0=cx-W*step/2,z0=cz-H*step/2
 const at=(i:number):Spot=>({x:x0+(i%W)*step,z:z0+Math.floor(i/W)*step}),cell=(p:Spot)=>Math.round((p.z-z0)/step)*W+Math.round((p.x-x0)/step)
 const start=cell(from),goal=cell(to),known=new Int8Array(W*H),cost=new Float32Array(W*H).fill(Infinity),back=new Int32Array(W*H).fill(-1),shut=new Uint8Array(W*H)
 const free=(i:number)=>{if(!known[i])known[i]=open(at(i),.12)?1:2;return known[i]===1},left=(i:number)=>{const p=at(i),dx=Math.abs(p.x-to.x),dz=Math.abs(p.z-to.z);return Math.max(dx,dz)+.414*Math.min(dx,dz)}
 const heap:[number,number][]=[],push=(f:number,i:number)=>{let k=heap.push([f,i])-1;while(k){const up=(k-1)>>1;if(heap[up][0]<=heap[k][0])break;[heap[up],heap[k]]=[heap[k],heap[up]];k=up}}
 const pop=()=>{const top=heap[0],last=heap.pop()!;if(heap.length){heap[0]=last;for(let k=0;;){let s=k;for(const c of [k*2+1,k*2+2])if(c<heap.length&&heap[c][0]<heap[s][0])s=c;if(s===k)break;[heap[s],heap[k]]=[heap[k],heap[s]];k=s}}return top[1]}
 cost[start]=0;push(left(start),start);let best=start
 while(heap.length){
  const i=pop();if(shut[i])continue;shut[i]=1;if(left(i)<left(best))best=i;if(i===goal)break
  const x=i%W,z=Math.floor(i/W)
  for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
   if(!dx&&!dz||x+dx<0||x+dx>=W||z+dz<0||z+dz>=H)continue
   const j=i+dz*W+dx;if(shut[j]||!free(j)||dx&&dz&&(!free(i+dx)||!free(i+dz*W)))continue
   const c=cost[i]+step*(dx&&dz?1.414:1);if(c<cost[j]-1e-4){cost[j]=c;back[j]=i;push(c+left(j),j)}}}
 const way:Spot[]=[];for(let i=best;i!==-1&&i!==start;i=back[i])way.unshift(at(i))
 way.push(to)
 const out:Spot[]=[];let here=from
 for(let k=0;k<way.length;){let far=k;for(let j=way.length-1;j>k;j--)if(clear(here,way[j])){far=j;break}out.push(way[far]);here=way[far];k=far+1}
 return out
}

/** Big toadstools that fling KONO into the air */
export const PADS:readonly Spot[]=[{x:WOOD.x-1.8,z:WOOD.z+.2},{x:WOOD.x+1.35,z:WOOD.z-1.3},{x:-8.4,z:11.2},{x:-4.2,z:11.9},{x:25,z:6.2}]
/** Where a sparkle run begins */
export const START:Spot={x:-1.5,z:12.9}
/** Where the glimmers hide, and how high off the ground: some want a hop, some a toadstool. Remembered by their place in line. */
export const GLIMS:readonly (Spot&{up:number})[]=[
 {x:-12.6,z:-6,up:.6},{...PADS[0],up:2.5},{x:3.6,z:-11.6,up:.6},{x:-13.1,z:3.2,up:.6},{x:jx*(R*jr+3.2),z:jz*(R*jr+3.2),up:.7},{x:28.2,z:.55,up:.6},{x:7.1,z:-5.7,up:.6},{x:4,z:-6.7,up:.6},{x:13.7,z:6.4,up:.6},
 {x:Math.cos(BRIDGE.a)*(BRIDGE.from+BRIDGE.to)/2,z:Math.sin(BRIDGE.a)*(BRIDGE.from+BRIDGE.to)/2,up:1.7},{...PADS[2],up:2.6},{x:-14.6,z:1,up:.6},{x:15.9,z:-3.1,up:.6},{x:4.3,z:2.75,up:.55},{x:-4,z:-13.7,up:.6}]

/** Rocks to chip, in the order they're remembered */
export const ROCKS=[[-6.2,1.4,.55],[4.9,1.6,.42],[-2.4,7.0,.38],[12.3,-3.2,.6],[-8.6,-6.4,.45],[24,5.2,.45]] as const
