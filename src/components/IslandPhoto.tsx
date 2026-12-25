import {useEffect,useState} from 'react'
import Modal from './Modal'

/** Photo mode: a clean picture of the island, with no buttons in it. The island itself is a canvas; what's
 * placed in Decorate is drawn in it too, or (until the game has) sits on top as pictures, drawn in at the same spots. */
async function capture(stage:HTMLElement,frame:boolean):Promise<Blob>{
 const canvas=stage.querySelector('canvas')
 if(!canvas)throw Error('The island is still opening. Try again in a moment.')
 const box=canvas.getBoundingClientRect(),out=document.createElement('canvas')
 out.width=canvas.width;out.height=canvas.height
 const g=out.getContext('2d');if(!g)throw Error('Could not make the picture.')
 g.drawImage(canvas,0,0)
 const sx=canvas.width/box.width,sy=canvas.height/box.height
 for(const img of stage.querySelectorAll<HTMLImageElement>('.build-hotspot-layer:not(.is-drawn) img')){
  if(!img.complete||!img.naturalWidth)continue
  const r=img.getBoundingClientRect()
  try{g.drawImage(img,(r.left-box.left)*sx,(r.top-box.top)*sy,r.width*sx,r.height*sy)}catch{/* one picture can't stop the photo */}
 }
 const pic=frame?postcard(out):out
 return new Promise((resolve,reject)=>pic.toBlob(b=>b?resolve(b):reject(Error('Could not make the picture.')),'image/png'))
}
/** The postcard frame: a cream border, thicker at the bottom, with the day written on it. */
function postcard(src:HTMLCanvasElement):HTMLCanvasElement{
 const pad=Math.round(src.width*0.04),foot=Math.round(src.width*0.12),c=document.createElement('canvas')
 c.width=src.width+pad*2;c.height=src.height+pad+foot
 const g=c.getContext('2d');if(!g)return src
 g.fillStyle='#fbf6ee';g.fillRect(0,0,c.width,c.height)
 g.drawImage(src,pad,pad)
 g.fillStyle='#5a4650';g.textAlign='center';g.textBaseline='middle'
 g.font='600 '+Math.round(foot*0.32)+'px ui-rounded, system-ui, sans-serif'
 g.fillText('My KONO island · '+new Date().toLocaleDateString(undefined,{month:'long',day:'numeric',year:'numeric'}),c.width/2,src.height+pad+foot/2)
 return c
}

export default function IslandPhoto({stage,close}:{stage:HTMLElement;close:()=>void}){
 const [url,setUrl]=useState(''),[file,setFile]=useState<File|null>(null),[error,setError]=useState(''),[frame,setFrame]=useState(false)
 useEffect(()=>{
  let made=''
  capture(stage,frame).then(blob=>{const f=new File([blob],'kono-island.png',{type:'image/png'});made=URL.createObjectURL(blob);setFile(f);setUrl(made)}).catch(e=>setError(e instanceof Error?e.message:'Could not make the picture.'))
  return()=>{if(made)URL.revokeObjectURL(made)}
 },[stage,frame])
 const canShare=!!file&&typeof navigator.canShare==='function'&&navigator.canShare({files:[file]})
 return <Modal title="Island photo" close={close}><div className="island-photo">
  {error?<p role="alert">{error}</p>:url?<img src={url} alt="Your island"/>:<p className="lazy-panel-loading" aria-live="polite">Taking the picture…</p>}
  {url&&<label className="wb-check island-photo-frame"><input type="checkbox" checked={frame} onChange={e=>setFrame(e.target.checked)}/>Postcard frame (with today’s date)</label>}
  {url&&<div className="wb-toolbar"><a className="button-link primary" href={url} download="kono-island.png">⬇ Save picture</a>{canShare&&<button type="button" onClick={()=>void navigator.share({files:[file!],title:'My KONO island'}).catch(()=>undefined)}>Share</button>}</div>}
  <p className="wb-muted">Saved pictures make a nice phone or desktop wallpaper.</p>
 </div></Modal>
}
