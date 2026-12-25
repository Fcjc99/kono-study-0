import type {CareEvent} from './konoCare'

/** Who KONO's friends are (components/IslandFriends, loaded with the island): how each one talks, and a small
 * story told one part at a time, a part for each favor done (store/islandFriends). Nothing here is locked or
 * timed: the next part simply waits. How far a story has come is counted from the favors kept in the log. */
export type Voice={who:string;chats:string[];story:string[]}
export const VOICES:Record<string,Voice>={
 cat:{who:'Naps on warm stones and notices everything.',chats:['I was not asleep. I was listening with my eyes shut.','That sunny spot? Mine. You may share it.','You look like you could use a stretch.'],story:[
  'I wasn’t born here, you know. I came on a fishing boat, asleep in a box of nets. When I woke up, there was this island.',
  'I told the captain I’d just look around for an hour. The grass was very warm. The boat left. I pretended that was the plan.',
  'The first night was so quiet I couldn’t sleep. Then KONO sat down beside me and didn’t say a thing. It was exactly right.',
  'The boat came by again last spring. The captain waved. I waved too. Then I went back to my stone.',
  'I used to think home was where you start. Now I think it’s where somebody saves you the warm spot. Here. I saved you one.']},
 duck:{who:'Cheerful, never on time, always kind.',chats:['Oh! Hello! I was going somewhere. It’ll come back to me.','Puddles are just ponds that are starting small.','I made a list today. Then I floated on it.'],story:[
  'I’m not a very good swimmer. Don’t tell anyone! I mostly go in circles.',
  'All my cousins flew south one autumn. I missed it. I was looking at a really nice puddle.',
  'I thought I’d be sad all winter. But Mochi shared a blanket, and it turns out snow is only a pond that’s resting.',
  'I practiced every morning. A tiny bit. Yesterday I swam the whole way round the island! It took until lunch.',
  'My cousins asked if I’d go with them this year. I said I’d think about it. Then I said, “Come and see my island first.”']},
 frog:{who:'Loves rain and terrible jokes.',chats:['What’s a frog’s favorite drink? Croak-a-cola. I’ll see myself out.','Smells like rain. Lovely, lovely rain.','I jumped nine lily pads today. Well. Eight and a splash.'],story:[
  'I tell jokes because I used to be scared of talking. If they’re laughing, you’ve already said hello.',
  'My first joke here was so bad that nobody made a sound. Then Bramble snorted. BRAMBLE.',
  'I’ve kept a notebook ever since. Three hundred and twelve jokes. Eleven of them are good.',
  'On a grey day I read one to KONO, and it rolled right off the bench. That’s number one in the notebook now.',
  'Here’s a secret: I still get nervous. I just do it nervous. Hop hop.']},
 bunny:{who:'Gardener, worrier, very good hugger.',chats:['I planted something! I forgot what! Isn’t that exciting?','Have you had some water? The daisies have.','Slow is fine. Carrots are slow and look at them.'],story:[
  'I planted my first garden in a very straight line. I measured it. Twice. Nothing came up.',
  'I was sure I’d done it wrong. I nearly dug it all up to check. Shelly said, “Give it a week, dear.”',
  'It was the longest week of my life. I sang to the dirt. I apologized to the dirt.',
  'Then one tiny green loop came up. ONE! I ran round the whole island to tell everyone, and forgot to breathe.',
  'Now I plant in wiggly lines. I still worry a bit. But things are usually growing before you can see them.']},
 hedgehog:{who:'Grumbles a lot and means almost none of it.',chats:['Hmph. You again. …You can stay.','Too sunny. Too breezy. It’s fine, I suppose.','I’m not smiling. That’s just my face.'],story:[
  'I like being on my own. I want that written down. Don’t make it a whole thing.',
  'People see the spikes and step back. Fine by me. Saves on conversation.',
  'Hop tells me a joke every morning. They’re dreadful. This Tuesday he had a cold and didn’t come. …It was too quiet.',
  'So I took him some soup and read him one of his own jokes. I did the voice. If you tell anyone, I’ll deny it.',
  'Listen. I still like being on my own. I just like it better when I know you’re all over there. Hmph. That’s it. Go away. …Come back tomorrow.']},
 turtle:{who:'Has been everywhere, slowly.',chats:['No rush, dear. There’s plenty of today left.','I’ve seen bigger waves. They all came down.','Tell me one good thing. I’ve got time.'],story:[
  'I once set out to see the whole ocean. I packed a sandwich.',
  'After forty years I’d seen quite a lot of it. The ocean was lovely about it. It didn’t seem to mind that I never finished.',
  'People ask which place was best. It was always the one where somebody said, “Oh, stay for tea.”',
  'I drew a map of everywhere I’d been. All the lines wobble. Do you know, they all wobble toward here?',
  'I was going to leave you the map. But you don’t need it, dear. You’re going the right way, and you’re going at a good speed.']},
 fox:{who:'Dramatic, brave and secretly shy.',chats:['Behold! I have arrived! …Did anyone see?','I wasn’t hiding. I was making an entrance slowly.','Every great adventure starts with a snack.'],story:[
  'You’ve heard of me, of course. Ember the Bold! …No? Not even a little?',
  'I may have added “the Bold” myself. On the way over. In the boat.',
  'The truth is, I walked round this island for three days before I said hello. I practiced it on a rock.',
  'When I finally did, my voice squeaked. And everybody just said, “Hello, Ember.” Like I’d always been here.',
  'So I dropped “the Bold.” Turns out you don’t need it if your friends know your name. …You may still say it sometimes.']},
 owl:{who:'Stays up reading and knows a bit of everything.',chats:['Did you know? No? Splendid. Neither did I until last night.','One page is a perfectly good amount of reading.','Sleep is when the day gets put away on its shelves.'],story:[
  'I have read every book on this island. There are four. One is about soup.',
  'When I was small I was told that clever owls know the answers. So I never asked anything. I knew very little, very quietly.',
  'Then Puddle asked me why the moon follows us. I opened my beak, and what came out was, “I don’t know.”',
  'Puddle was DELIGHTED. “Let’s find out!” We were up half the night. We never quite did. It was the best night of my life.',
  'I’m writing the island’s fifth book. It’s all questions. I’ve left the last page blank, for one of yours.']},
}
/** How many favors have been done for a friend, ever. */
export const favorsFor=(log:CareEvent[],friend:string)=>new Set(log.filter(e=>e.kind==='find'&&e.id.startsWith('errand-')&&e.id.endsWith('-'+friend)).map(e=>e.id)).size
export const HEARTS=5
/** The part of the story the `count`th favor tells (1 is the first), or null once it's all been told. */
export const chapter=(friend:string,count:number)=>VOICES[friend]?.story[count-1]??null
export const OLD_FRIENDS=['You didn’t have to do that. You never have to. Thank you.','I told the others you’d come. I’m glad you’re here.','Some days are just better with you in them.']
