/** The four robots KONO Seven and KONO Last Card are played with. */
export const ROBOTS=[
 {name:'Beep',body:'#7cc4ef',dark:'#4f9fd6'},
 {name:'Rusty',body:'#f3a35c',dark:'#cf7a33'},
 {name:'Dot',body:'#f39ab8',dark:'#d36d92'},
 {name:'Moss',body:'#9ccf6a',dark:'#6fa53f'},
]
export const seatName=(i:number)=>i===0?'You':ROBOTS[i-1].name
/** Each number shell's own color. */
export const SHELL_TINT=['#8fa3b8','#e07a5f','#e39a3b','#c9a227','#7fae3f','#3fa66b','#33a3a0','#3c8fce','#5b74d6','#8a63d2','#b956b8','#d6518a','#c8434a']
export const SHELL_NAME={tide:'Low tide',waves:'Three waves',ring:'Life ring'} as const
/** Each color in KONO Last Card has a sign of its own too, so it never rests on color alone (drawn 24 wide). */
export const HUE_SIGN={coral:'M12 21C2 14 3 5 8 5c3 0 4 3 4 3s1-3 4-3c5 0 6 9-4 16z',sun:'M12 2l2.6 5 5.4-1.6L18.4 11 23 14l-5 2 .4 5.5L13 19.5 9 23l-1.6-5L2 17l3-4.5L3 7.5 8.5 8z',leaf:'M4 20C2 9 9 3 21 3c0 12-6 19-15 16M5 20L15 9',wave:'M2 9q4-6 8 0t8 0 4-2M2 16q4-6 8 0t8 0 4-2'}
export const HUE_INK={coral:['#e8604f','#8d2316'],sun:['#f6bd35','#6b4100'],leaf:['#5fae4c','#1f5116'],wave:['#4a97dd','#12406f']} as const
export type RobotMood='idle'|'think'|'happy'|'sad'|'asleep'
/** The night side of KONO Last Card's Flip Side cards. */
export const NIGHT_INK={coral:['#ea5fa8','#ffd9ec'],sun:['#f58a3a','#ffe6cf'],leaf:['#2fbfae','#d3fff8'],wave:['#9a78f0','#ebe1ff']} as const
/** What a special card shows in its middle, when it isn't a number or a sign drawn by hand (nap, turn, rainbow). */
export const FACE_ICON:Record<string,string>={nap2:'💤',napall:'😴',one:'+1',two:'+2',four:'+4',five:'+5',six:'+6',ten:'+10',flip:'🌗',until:'🔎',dump:'🧹',swap:'🔄',target:'🎯',roulette:'🎡',back4:'↺4',fire:'💥',fireall:'🎇',bubbles:'🫧',point:'👉',link:'🔗',heap:'📚',mate:'🤝',pair2:'👥',grab1:'🏮',grab2:'🏮🏮'}
