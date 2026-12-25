import {useEffect,useRef,type ReactNode} from 'react'

/** What someone (or something) on the isles says: a name, a few words, and what you can do about it. */
export default function Talk({who,art,children,actions,close,diary=false}:{who:string;art?:string;children:ReactNode;actions?:{label:string;onClick:()=>void;main?:boolean}[];close:()=>void;diary?:boolean}){
 const main=useRef<HTMLButtonElement>(null)
 useEffect(()=>{main.current?.focus({preventScroll:true})},[children])
 return <div className={'talk'+(diary?' is-diary':'')} role="group" aria-label={who}>
  <p className="talk-name">{art&&<img src={art} alt=""/>}{who}</p>
  <div className="talk-says" aria-live="polite">{children}</div>
  <p className="talk-do">
   {actions?.map(a=><button type="button" key={a.label} className={a.main?'is-main':''} onClick={a.onClick}>{a.label}</button>)}
   <button type="button" ref={main} className={actions?.some(a=>a.main)?'':'is-main'} onClick={close}>{actions?.length?'Not now':'Okay'}</button>
  </p>
 </div>
}
