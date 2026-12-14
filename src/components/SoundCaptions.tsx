import {useEffect,useState} from 'react'
import {CAPTION_EVENT} from '../sound/prefs'

/** Sound captions (Settings › Look & feel › Accessibility): a short line for each sound, read out by screen
 * readers too. Shows for two seconds. */
export default function SoundCaptions(){
 const [text,setText]=useState<{text:string;at:number}|null>(null)
 useEffect(()=>{
  let timer=0
  const on=(e:Event)=>{const t=(e as CustomEvent<string>).detail;setText({text:t,at:Date.now()});window.clearTimeout(timer);timer=window.setTimeout(()=>setText(null),2000)}
  window.addEventListener(CAPTION_EVENT,on)
  return ()=>{window.removeEventListener(CAPTION_EVENT,on);window.clearTimeout(timer)}
 },[])
 return <div className="sound-caption-live" role="status" aria-live="polite">{text&&<span key={text.at} className="sound-caption">{text.text}</span>}</div>
}
