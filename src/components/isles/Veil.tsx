import {paintPose,type LookId} from '../../store/konoLooks'

/** Over a place while it's being drawn: open water, with KONO on its way. Fades once there's something to see. */
export default function Veil({up,paint}:{up:boolean;paint:LookId|null}){
 return <div className={'veil'+(up?' is-up':'')} aria-hidden="true"><img src={paintPose('/garden/kono/happy.webp',paint)} alt=""/><i/><i/><i/></div>
}
