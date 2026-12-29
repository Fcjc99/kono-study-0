import type {MouseEvent} from 'react'
import {BRIDGE,DOOR,HALL,ISLET,jr,jx,jz,LIGHTHOUSE,OAK,PADS,PATHS,PLATEAU,POND,R,ring,START,SUN,type Spot} from './land'

/** The island drawn on paper, from the same shapes the 3D one is made of. Tap anywhere and KONO sets off; the
 * buttons under it do the same for anyone who can't tap a picture, so to them it's only decoration. */
const line=(pts:readonly Spot[],shut=true)=>'M'+pts.map(p=>p.x.toFixed(1)+' '+p.z.toFixed(1)).join('L')+(shut?'z':'')
const X0=-19,Z0=-18.5,W=51.5,H=38,SEA=line(ring(R+1.7,72)),LAND=line(ring(R,72)),HILL=line(PLATEAU)
const tree=(x:number,z:number,c:string,k=1)=><g key={x+','+z} transform={`translate(${x} ${z}) scale(${k})`}><path d="M0 .2v1.1" stroke="#8a5638" strokeWidth=".5"/><circle r="1" cy="-.5" fill={c}/></g>
const pine=(x:number,z:number)=><path key={x+','+z} d={`M${x} ${z-1.9}l1.15 2.5h-2.3z`} fill="#5c9a5e"/>
export default function IslandMap({at,winter,onGo}:{at:Spot;winter:boolean;onGo:(p:Spot)=>void}){
 const tap=(e:MouseEvent<SVGSVGElement>)=>{const m=e.currentTarget.getScreenCTM();if(!m)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());onGo({x:p.x,z:p.y})}
 const grass=winter?'#fbfcff':'#b9d977',hill=winter?'#eaf0fb':'#cde58f',sand=winter?'#e6e0e4':'#f6dfae',leaf=winter?'#cfe0d2':'#9cbf4f',pink=winter?'#dfe6ee':'#f4a9b8',end={x:jx*(R*jr+3.6),z:jz*(R*jr+3.6)}
 return <svg className="w3-map" viewBox={`${X0} ${Z0} ${W} ${H}`} aria-hidden="true" onClick={tap} stroke="#7a4130" strokeWidth=".32" strokeLinejoin="round" strokeLinecap="round">
  <g fill="none" stroke="#fff" strokeWidth=".3" opacity=".7">{[[-17,-13],[17,-11],[25,-7],[14,15],[21,14],[-16.500,14],[28,13]].map(([x,z])=><path key={x} d={`M${x} ${z}q.7-.7 1.4 0t1.4 0`}/>)}</g>
  <path d={SEA} fill={sand}/><circle cx={ISLET.x} cy={ISLET.z} r={ISLET.r+1.1} fill={sand}/><path d={LAND} fill={grass}/><circle cx={ISLET.x} cy={ISLET.z} r={ISLET.r} fill={grass}/>
  <g fill="none" stroke="#ecc98d" strokeWidth="1">{PATHS.map((p,i)=><path key={i} d={line(p.map(([x,z])=>({x,z})),false)}/>)}</g>
  <path d={HILL} fill={hill}/><path d="M-1.2-3.700h1.600v1.700h-1.600z" fill="#dba56c"/>
  <path d={line([{x:Math.cos(BRIDGE.a)*BRIDGE.from,z:Math.sin(BRIDGE.a)*BRIDGE.from},{x:Math.cos(BRIDGE.a)*BRIDGE.to,z:Math.sin(BRIDGE.a)*BRIDGE.to}],false)} stroke="#c98842" strokeWidth="1.5"/><path d={line([{x:jx*(R*jr-.6),z:jz*(R*jr-.6)},end],false)} stroke="#c98842" strokeWidth="1.5"/>
  <ellipse cx={POND.x} cy={POND.z} rx={POND.rx} ry={POND.rz} fill="#7cc3e0"/><path d="M-6.400 5.800h3.400v2.100h-3.400zM-4.800-1.500h3.400v2h-3.400z" fill="#a9724a"/>
  {[[-12,-4.500],[-10.700,-7],[-8.300,-8.900],[-5.400,-11.500],[-1.600,-12.200],[2.400,-11.700],[6.400,-10.100],[-.5,-6.500]].map(([x,z])=>pine(x,z))}
  {tree(-7.600,-1.600,leaf)}{tree(-8,6.300,leaf)}{tree(OAK.x,OAK.z,leaf,2)}{tree(8.200,3.600,pink)}{tree(10.700,4.700,pink)}{tree(13,5,leaf)}{tree(9.300,10.200,leaf)}{tree(12.500,8.200,pink)}
  <g transform={`translate(${HALL.x} ${HALL.z})`}><path d="M-1.600.9V-.6h3.200V.9z" fill="#fff6e6"/><path d="M-1.300-.6a1.300 1.200 0 0 1 2.600 0z" fill="#6fa594"/></g>
  <g transform={`translate(${DOOR.x+.8} ${DOOR.z-1})`}><path d="M-1.400 1V-.6h2.800V1z" fill="#f7e3c4"/><path d="M-2-.4 0-2.300 2-.4z" fill="#e0ae58"/></g>
  <g transform={`translate(${LIGHTHOUSE.x} ${LIGHTHOUSE.z})`}><path d="M-.9 1.200-.55-2.600H.55L.9 1.200z" fill="#fff6e6"/><path d="M-.78 0-.68-1.200H.68L.78 0z" fill="#e2675a"/><path d="M-.75-2.600 0-3.900.75-2.600z" fill="#e2675a"/></g>
  {!winter&&<g transform={`translate(${SUN.x-1} ${SUN.z-.6})`}><path d="M0 1V-1" /><path d="M-1.500-.6a1.500 1.300 0 0 1 3 0z" fill="#ef7f6d"/></g>}
  {PADS.map(p=><path key={p.x} d={`M${p.x-.75} ${p.z}a.75.7 0 0 1 1.5 0z`} fill="#e2574c"/>)}
  <path d={`M${START.x} ${START.z+.6}v-2.200l1.500.6-1.500.6`} fill="#ffd152"/>
  <g transform={`translate(${at.x} ${at.z})`}><circle r="1.900" fill="#fff8e8" stroke="#e2574c" strokeWidth=".55"/><circle r="1.150" fill="#f3e2c4"/><g fill="#2a2030" stroke="none"><circle cx="-.4" cy=".05" r=".19"/><circle cx=".4" cy=".05" r=".19"/></g></g>
 </svg>
}
