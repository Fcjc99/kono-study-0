import type {Isle,Point} from '../../store/lanternIsles'
import type {Spot} from './land'

/** The Lantern Isles' lie of the land, worked out from the same corners KONO walks between in the store: where a
 * share of the picture is in the 3D world, how far the shore reaches each way, and the hill at the back. */
export const WIDE=26,DEEP=24.4,N=96,CURVE=.0058
export const world=(q:Point):Spot=>({x:(q.x-.5)*WIDE,z:(q.y-.6)*DEEP})
export const share=(p:Spot):Point=>({x:p.x/WIDE+.5,y:p.z/DEEP+.6})
export type Land={c:Spot;r:number[];hill:{x:number;z:number;rx:number;rz:number;h:number};ground:Spot[]}
const turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
export const reach=(l:Pick<Land,'c'|'r'>,a:number)=>{const f=((a/(Math.PI*2))%1+1)%1*l.r.length,i=Math.floor(f),n=l.r.length;return l.r[i%n]+(l.r[(i+1)%n]-l.r[i%n])*(f-i)}
/** How far past the edge of the grass a spot is (less than nothing: on it). */
export const past=(l:Pick<Land,'c'|'r'>,p:Spot)=>Math.hypot(p.x-l.c.x,p.z-l.c.z)-reach(l,Math.atan2(p.z-l.c.z,p.x-l.c.x))
export const onHill=(l:Land,p:Spot,by=1)=>((p.x-l.hill.x)/(l.hill.rx*by))**2+((p.z-l.hill.z)/(l.hill.rz*by))**2<1
export const inside=(p:Spot,g:Spot[])=>{let hit=false;for(let i=0,j=g.length-1;i<g.length;j=i++)if((g[i].z>p.z)!==(g[j].z>p.z)&&p.x<(g[j].x-g[i].x)*(p.z-g[i].z)/(g[j].z-g[i].z)+g[i].x)hit=!hit;return hit}
export function landOf(isle:Isle):Land{
 const ground=isle.ground.map(world),c={x:ground.reduce((a,p)=>a+p.x,0)/ground.length,z:ground.reduce((a,p)=>a+p.z,0)/ground.length}
 const top=Math.min(...ground.map(p=>p.z)),hill={x:(Math.min(...ground.filter(p=>p.z<top+3).map(p=>p.x))+Math.max(...ground.filter(p=>p.z<top+3).map(p=>p.x)))/2,z:top-2.7,rx:6.2,rz:1.9,h:1.15}
 const at=(i:number)=>i/N*Math.PI*2,edge=Array.from({length:N},(_,i)=>{const dx=Math.cos(at(i)),dz=Math.sin(at(i));let far=0;for(let k=0,j=ground.length-1;k<ground.length;j=k++){const a=ground[j],b=ground[k],ex=b.x-a.x,ez=b.z-a.z,den=dx*ez-dz*ex;if(Math.abs(den)<1e-9)continue;const t=((a.x-c.x)*ez-(a.z-c.z)*ex)/den,u=((a.x-c.x)*dz-(a.z-c.z)*dx)/den;if(t>0&&u>=0&&u<=1)far=Math.max(far,t)}return far})
 let r=edge.map(d=>d+1.5)
 // Room for what stands past the walking ground: things to look at, the stall, and the hill
 const need=[...isle.curios.map(q=>world(q.at)),world(isle.stall),...[-1,-.6,0,.6,1].map(k=>({x:hill.x+k*hill.rx*.9,z:hill.z-hill.rz*Math.sqrt(1-k*k*.8)}))]
 for(const p of need){const a=Math.atan2(p.z-c.z,p.x-c.x),d=Math.hypot(p.x-c.x,p.z-c.z)+1.5;r=r.map((v,i)=>{const off=Math.abs(turn(at(i)-a));return off<.5?Math.max(v,d*(1-off*off*.9)):v})}
 for(let k=0;k<4;k++)r=r.map((v,i)=>(r[(i+N-1)%N]+v*2+r[(i+1)%N])/4)
 r=r.map((v,i)=>Math.max(v,edge[i]+.7)*(1+.015*Math.sin(at(i)*7+c.x)))
 // …but the animals in the water stay in it
 for(const q of isle.water){const p=world(q),a=Math.atan2(p.z-c.z,p.x-c.x),d=Math.hypot(p.x-c.x,p.z-c.z)-1.5;r=r.map((v,i)=>{const off=Math.abs(turn(at(i)-a));return off<.42?Math.max(edge[i]+.35,Math.min(v,d+off*off*9)):v})}
 return {c,r,hill,ground}
}
export const shore=(l:Pick<Land,'c'|'r'>,out:number):Spot[]=>l.r.map((v,i)=>{const a=i/l.r.length*Math.PI*2;return {x:l.c.x+Math.cos(a)*(v+out),z:l.c.z+Math.sin(a)*(v+out)}})
