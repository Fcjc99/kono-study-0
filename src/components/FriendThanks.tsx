import './island-friends.css'
import Modal from './Modal'
import {chapter,HEARTS,OLD_FRIENDS,VOICES} from '../store/friendStories'
import {findSrc,type Find} from '../store/konoFinds'
import {friendSrc,type Friend} from '../store/konoFriends'

/** A friend's thank-you: the keepsake, the next part of their story, and the friendship so far. */
export default function FriendThanks({friend,keep,fresh,count,close}:{friend:Friend;keep:Find;fresh:boolean;count:number;close:()=>void}){
 const name=friend.name.split(' ')[0],part=chapter(friend.id,count),of=VOICES[friend.id].story.length,hearts=Math.min(HEARTS,count)
 return <Modal title={name+' says thank you'} close={close} className="isl-thanks">
  <div className="isl-thanks-top"><img src={friendSrc(friend.id)} alt=""/><div>
   <p className="isl-who"><b>{friend.name}</b>{VOICES[friend.id].who}</p>
   <p className="isl-hearts" role="img" aria-label={'Friendship: '+hearts+' of '+HEARTS+' hearts'}>{'♥'.repeat(hearts)}<span>{'♥'.repeat(HEARTS-hearts)}</span></p>
  </div></div>
  <blockquote><p>{part??OLD_FRIENDS[count%OLD_FRIENDS.length]}</p>{part&&<footer>{name}’s story, part {count} of {of}</footer>}</blockquote>
  <div className="isl-keep"><img src={findSrc(keep.id)} alt=""/><p><b>{keep.name}</b><span>{fresh?'A new keepsake! It’s in Decorate › Finds.':'Another one for the collection.'}</span></p></div>
  <button type="button" className="primary" onClick={close}>{part&&count<of?'Tell me more next time':'Thank you, '+name}</button>
 </Modal>
}
