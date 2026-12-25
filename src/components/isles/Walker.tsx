import {useEffect,useImperativeHandle,useRef,useState,type Ref} from 'react'
import KonoFace from '../KonoFace'
import {paintPose,type LookId} from '../../store/konoLooks'

export type Way='down'|'up'|'left'|'right'
export type WalkerHandle={walk:(way:Way|null)=>void;pose:(name:string|null)=>void}
const FRAMES:Record<Way,string[]>={down:['walk-down-01','walk-down-02','walk-down-03','walk-down-02'],up:['walk-up-01','walk-up-02','walk-up-03','walk-up-02'],left:['walk-left-01','walk-left-02'],right:['walk-right-01','walk-right-02']}
/** KONO on its feet, in its color and hat: walking frames on the way somewhere, a pose once it's there. */
export default function Walker({ref,paint,outfit,size}:{ref:Ref<WalkerHandle>;paint:LookId|null;outfit:string|null;size:number}){
 const [name,setName]=useState('idle'),timer=useRef(0),way=useRef<Way|null>(null)
 useImperativeHandle(ref,()=>({
  walk(next){
   if(way.current===next)return
   way.current=next;window.clearInterval(timer.current)
   if(!next){setName('idle');return}
   let i=0;setName(FRAMES[next][0]);timer.current=window.setInterval(()=>{i=(i+1)%FRAMES[next].length;setName(FRAMES[next][i])},150)
  },
  pose(next){if(!way.current)setName(next??'idle')},
 }),[])
 useEffect(()=>{for(const list of Object.values(FRAMES))for(const f of list){const i=new Image();i.src=paintPose('/garden/kono/'+f+'.webp',paint)}return()=>window.clearInterval(timer.current)},[paint])
 return <span className="walker" style={{width:size,height:size}}><KonoFace pose={paintPose('/garden/kono/'+name+'.webp',paint)} outfit={outfit} size={size}/></span>
}
