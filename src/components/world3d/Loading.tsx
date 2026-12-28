import {paintPose,type LookId} from '../../store/konoLooks'
import type {Season} from './paint'

const INK={stroke:'#7a4130',strokeWidth:3,strokeLinejoin:'round',strokeLinecap:'round'} as const
/** Shown while the 3D island is drawn: KONO, in its own colour, walking past trees and lanterns in the season's colours. */
export default function Loading({look,season}:{look:LookId|null;season:Season}){
 const snow=season==='winter',[leaf,sun,round]={spring:['#a6cf5c','#c9e58a','#f4a9b8'],summer:['#9cbf4f','#c9da74','#f4a9b8'],autumn:['#e0a03f','#f0c765','#cf6a45'],winter:['#86a86a','#fbfcff','#86a86a']}[season],ground=snow?'#f3f5fc':season==='autumn'?'#d9c76d':'#b9d168',path=snow?'#e3dfe6':'#ecc98d'
 const tree=(x:number,s:number,c:string)=><g transform={`translate(${x} 186) scale(${s})`} {...INK}><path d="M-7 0c3-14 3-26 1-40h13c-2 14-1 26 2 40z" fill="#a87048"/><path d="M-44-52c-12-22 8-42 24-38 6-22 38-22 44-2 20-4 34 20 20 38 8 18-12 30-26 24-12 12-32 10-38-1-14 5-30-6-24-21z" fill={c}/><path d="M-26-74c6-10 16-12 22-8M8-96c8-2 14 2 16 8M22-62c8 0 12-4 14-10" fill="none" stroke={sun} strokeWidth="7"/></g>
 const pine=(x:number,s:number)=><g transform={`translate(${x} 186) scale(${s})`} {...INK}><path d="M-5 0v-18H6V0z" fill="#a87048"/><path d="M0-112-24-72h12l-22 32h16L-40-14h80L18-40h16L12-72h12z" fill="#5c9a5e"/><path d="M-12-74 0-98l12 24M-16-42 0-62l16 20" fill="none" stroke={snow?'#fbfcff':'#86b878'} strokeWidth="7"/></g>
 const lantern=(x:number)=><g transform={`translate(${x} 188)`} {...INK}><path d="M-3 0v-58h6V0z" fill="#9a6540"/><path d="M-11-58h22v-24h-22z" fill="#ffdf94"/><path d="M-17-82 0-98l17 16z" fill="#b06a44"/></g>
 const flower=(x:number,c:string)=>snow?<path key={x} d={`M${x-20} 190c4-14 34-14 40 0z`} fill="#fbfcff" {...INK}/>:<g key={x} transform={`translate(${x} 188)`}><path d="M0 0v-13" stroke="#7d9a44" strokeWidth="3"/><g fill={c} stroke="#7a4130" strokeWidth="2"><circle cx="-5" cy="-16" r="4.500"/><circle cx="5" cy="-16" r="4.500"/><circle cx="0" cy="-21" r="4.500"/></g><circle cx="0" cy="-17" r="3" fill="#ffd25e"/></g>
 const strip=(key:number)=><svg key={key} viewBox="0 0 800 230">
  <path d="M0 184c60-9 120 4 200-2s140 6 200 0 140-7 200 0 140 7 200 2v46H0z" fill={ground}/><path d="M0 184c60-9 120 4 200-2s140 6 200 0 140-7 200 0 140 7 200 2" fill="none" {...INK}/>
  <path d="M0 200c100-7 200 5 400 0s300-5 400 0v15c-100 5-200-4-400 1s-300 3-400-1z" fill={path}/>{[60,210,330,470,620,730].map((x,i)=><path key={x} d={`M${x} ${205+i%3*3}h${24+i%2*14}`} stroke={snow?'#c9cfe6':'#cf9f68'} strokeWidth="3" strokeLinecap="round"/>)}
  {tree(90,.95,leaf)}{flower(190,'#fffaf0')}{pine(286,.95)}{lantern(384)}{flower(440,'#f59aa8')}{tree(542,1.080,round)}{flower(640,'#b9a4e0')}{pine(712,.72)}
 </svg>
 return <div className="w3-loading" role="status"><div className="w3-road" aria-hidden="true"><div className="w3-strip-art">{[0,1].map(strip)}</div><div className="w3-stroll">{['01','02'].map(n=><img key={n} src={paintPose('/garden/kono/walk-right-'+n+'.webp',look)} alt=""/>)}</div></div><p>Drawing the island…</p></div>
}
