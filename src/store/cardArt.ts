/** The pictures on KONO's special cards and on the ways to play, drawn once as layers in a 48×48 box and used both on
 * screen (components/CardArt) and painted onto the 3D cards (world3d/cardFaces). Each layer: a path, its fill, and the
 * width (and color) of its line. */
export type Layer=[d:string,fill:string|null,line?:number,ink?:string]
const INK='#4a2f27',CREAM='#fff6e2',SUN='#ffcb3d',CORAL='#ff7d78',WAVE='#55b4f0',LEAF='#7ccf5a',PLUM='#9a78e6'
const o=(x:number,y:number,r:number)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${r*2} 0a${r} ${r} 0 1 0 ${-r*2} 0z`
const moon=(x:number,y:number,k:number)=>`M${x+8*k} ${y-12*k}a${13*k} ${13*k} 0 1 0 ${6*k} ${19*k}a${11*k} ${11*k} 0 0 1 ${-6*k} ${-19*k}z`
const star=(x:number,y:number,r:number)=>'M'+Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.48:r;return (x+Math.cos(a)*q).toFixed(1)+' '+(y+Math.sin(a)*q).toFixed(1)}).join('L')+'z'
const wedge=(x:number,y:number,r:number,i:number,n:number)=>{const a=-Math.PI/2+i/n*Math.PI*2,b=a+Math.PI*2/n;return `M${x} ${y}L${(x+Math.cos(a)*r).toFixed(1)} ${(y+Math.sin(a)*r).toFixed(1)}A${r} ${r} 0 0 1 ${(x+Math.cos(b)*r).toFixed(1)} ${(y+Math.sin(b)*r).toFixed(1)}z`}
const lantern=(x:number,y:number,k:number,c:string):Layer[]=>[[`M${x-5*k} ${y-13*k}q${5*k} ${-9*k} ${10*k} 0`,null,2.4],[`M${x-7*k} ${y-8*k}h${14*k}l${5*k} ${12*k}l${-4*k} ${10*k}h${-16*k}l${-4*k} ${-10*k}z`,c],[`M${x-8*k} ${y-13*k}h${16*k}v${5*k}h${-16*k}zM${x-9*k} ${y+12*k}h${18*k}v${5*k}h${-18*k}z`,'#a9703f'],[`M${x} ${y-6*k}q${6*k} ${8*k} 0 ${13*k}q${-6*k} ${-5*k} 0 ${-13*k}z`,'#fff3b8',1.4]]
const card=(x:number,y:number,turn:string,c:string):Layer=>[`M${x} ${y}${turn}`,c]
const bubble=(x:number,y:number,r:number,c:string):Layer[]=>[[o(x,y,r),c],[`M${x-r*.55} ${y-r*.1}a${r*.6} ${r*.6} 0 0 1 ${r*.45} ${-r*.5}`,null,2,'#ffffff']]
const cannon:Layer[]=[['M12 22L33 9q6-1 9 5t-2 9L20 36q-8 3-11-3t3-11z',PLUM],['M31 10l8 14M19 18l8 14',null,4.6],['M31 10l8 14M19 18l8 14',null,2.2,SUN],[o(17,36,8),'#c98a4e'],[o(17,36,2.6),SUN,1.8]]
const cloud='M13 27q-9-1-8-9t9-7q3-8 12-7t11 8q8 0 8 8t-8 7z'
const broom:Layer[]=[['M33 4L22 24',null,6],['M33 4L22 24',null,3,'#d79a5b'],['M15 22l14 7-3 16q-13 1-21-7z',SUN],['M15 22l14 7',null,4.6],['M15 22l14 7',null,2,CORAL],['M15 30l-4 10M22 33l-4 11',null,1.8],[star(39,33,6),CREAM,1.8]]
const sunMoon:Layer[]=[[o(24,24,19),'#2a2150'],['M24 5a19 19 0 0 0 0 38z','#ffdf70'],[moon(31,25,.62),'#d9ccff',1.8],['M12 18v4M10 27h4M18 33l-2 3M18 13l-2-2',null,2.2]]
const rainbow:Layer[]=[['M4 36a20 20 0 0 1 40 0h-7a13 13 0 0 0-26 0z',CORAL],['M9 36a15 15 0 0 1 30 0',null,4.4,SUN],['M13.500 36a10.500 10.500 0 0 1 21 0',null,4.4,WAVE],['M4 36a20 20 0 0 1 40 0M17 36a7 7 0 0 1 14 0',null],['M3 42q-2-7 5-7 3-4 7 0 5 1 3 7zM30 42q-2-7 5-7 3-4 7 0 5 1 3 7z',CREAM]]
export const CARD_ART={
 nap2:[[moon(17,19,.92),SUN],[moon(33,33,.78),'#c7b2f7'],['M33 7h8l-8 8h8',null,2.8]],
 napall:[[moon(18,26,1.28),SUN],['M29 9h7l-7 7h7M37 20h7l-7 7h7',null,2.8]],
 flip:sunMoon,
 turn:[['M7 20Q10 7 25 7q9 0 14 7l5-4v16H28l6-6q-4-5-10-5-7 0-9 7z',WAVE],['M41 28Q38 41 23 41q-9 0-14-7l-5 4V22h16l-6 6q4 5 10 5 7 0 9-7z',CORAL]],
 until:[['M30 30L42 42',null,8],['M30 30L42 42',null,4,'#c98a4e'],[o(20,20,15),CREAM],...[CORAL,SUN,LEAF,WAVE].map((c,i):Layer=>[wedge(20,20,10.5,i,4),c,1.6])],
 dump:broom,
 swap:[card(6,10,'h13q2 0 2 2v18q0 2-2 2h-13q-2 0-2-2v-18q0-2 2-2z',CORAL),card(29,16,'h13q2 0 2 2v18q0 2-2 2h-13q-2 0-2-2v-18q0-2 2-2z',WAVE),['M17 6q9-4 16 4M34 4v7h-7M31 43q-9 3-16-4M14 45v-7h7',null,3]],
 target:[[o(22,26,18),CORAL],[o(22,26,12),CREAM],[o(22,26,6),CORAL],['M22 26L40 8M34 7v7h7l4-5-5-1-1-5z',SUN]],
 roulette:[...[CORAL,SUN,LEAF,WAVE,PLUM,'#ff9f5a'].map((c,i):Layer=>[wedge(24,26,18,i,6),c,2]),[o(24,26,5),CREAM],['M24 2l6 2-6 9-6-9z',CREAM]],
 fire:[...cannon,['M37 5l3-4M43 9l4-2M44 15h3',null,2.6,'#ff8a3d']],
 fireall:[[star(24,24,22),'#ff9f5a'],[star(24,24,14),'#ffe07a',1.8],[o(24,25,6.5),'#4b3a66'],['M21 22.500a4 4 0 0 1 3-1.500',null,1.8,'#ffffff']],
 bubbles:[...bubble(17,28,13,'#9adcff'),...bubble(35,15,9,'#ffb3d0'),...bubble(36,36,6.500,'#ffe491')],
 point:[['M5 26q0-9 9-10l7-1 18-7q6-1 6 4 0 3-4 5l-11 4 3 1q3 2 1 5l1 1q2 3-1 5-1 6-7 6H18Q6 39 5 26z','#ffd9b0'],['M26 27h7M25 33h6',null,2],['M3 20l10-4 3 21-9 2z',WAVE]],
 link:[['M20 15l5-5q7-6 13 0t0 13l-6 6q-6 5-12-1',null,9],['M28 33l-5 5q-7 6-13 0t0-13l6-6q6-5 12 1',null,9],['M20 15l5-5q7-6 13 0t0 13l-6 6q-6 5-12-1',null,4,SUN],['M28 33l-5 5q-7 6-13 0t0-13l6-6q6-5 12 1',null,4,CORAL]],
 heap:[['M6 33l18-7 18 7-18 9z',LEAF],['M6 27l18-7 18 7-18 9z',WAVE],['M6 21l18-7 18 7-18 9z',SUN],['M6 15l18-8 18 8-18 9z',CORAL],[o(24,15,4),CREAM,1.8]],
 mate:[['M24 42C6 31 3 20 7 13q7-9 17 0 10-9 17 0c4 7 1 18-17 29z',CORAL],['M16 25l6 6 11-12',null,7],['M16 25l6 6 11-12',null,3.600,CREAM]],
 pair2:[card(5,13,'h14q2 0 2 2v20q0 2-2 2h-14q-2 0-2-2v-20q0-2 2-2z',CORAL),card(29,13,'h14q2 0 2 2v20q0 2-2 2h-14q-2 0-2-2v-20q0-2 2-2z',WAVE),['M12 20v10M7 25h10M36 20v10M31 25h10',null,5.4],['M12 20v10M7 25h10M36 20v10M31 25h10',null,2.800,'#ffffff']],
 grab1:lantern(24,24,1.18,CORAL),
 grab2:[...lantern(14,20,.84,LEAF),...lantern(33,28,.84,SUN)],
 // KONO Seven's specials
 tide:[[moon(25,17,1.1),SUN],['M3 34q5-5 10 0t11 0 11 0 10 0v10H3z',WAVE],['M8 40q4-3 8 0M28 40q4-3 8 0',null,2,'#ffffff']],
 waves:[['M3 25Q5 8 22 7q14 0 14 11-5-6-10-2t2 9q8 5 17-1v20H3z',WAVE],['M9 27Q11 15 21 13',null,2.600,'#ffffff'],['M3 36q6-5 11 0t11 0 11 0 9-1v9H3z','#2f8fd0'],[o(39,9,2.400),CREAM,1.8],[o(33,4,1.600),CREAM,1.6]],
 ring:[[o(24,24,19),CREAM],[wedge(24,24,19,0,8)+wedge(24,24,19,2,8)+wedge(24,24,19,4,8)+wedge(24,24,19,6,8),CORAL,1.8],[o(24,24,19),null],[o(24,24,8),'#bfeaff']],
 // The ways to play
 /** KONO's face, in the middle of the color petals */
 classicFace:[[o(24,24,19),'#f6d59a'],['M17 21v3M31 21v3',null,4.200],['M19 30q5 5 10 0',null,2.800],[o(13,28,2),'#ff9fb4',.1,'#ff9fb4'],[o(35,28,2),'#ff9fb4',.1,'#ff9fb4']],
 classic:[['M9 13l12-4q2-1 3 1l7 22q1 2-1 3l-12 4q-2 1-3-1L8 16q-1-2 1-3z',CORAL],['M20 9h13q2 0 2 2v24q0 2-2 2H20q-2 0-2-2V11q0-2 2-2z',SUN],['M32 11l12 4q2 1 1 3l-7 22q-1 2-3 1l-12-4q-2-1-1-3l7-22q1-2 3-1z',WAVE],[o(33.500,26,5),CREAM,2]],
 party:[['M5 43L15 17q13 2 17 16z',PLUM],['M12 25q9 4 11 12M9 33q5 2 7 6',null,4.400],['M12 25q9 4 11 12M9 33q5 2 7 6',null,2,SUN],['M15 17q9-4 15 3t2 13q-8 1-14-5T15 17z','#7a5bc4'],['M27 17q-1-8 5-11M33 23q6-3 11 1',null,2.800,CORAL],[star(40,11,5),SUN,1.8],[o(20,7,2.400),WAVE,1.6],[o(42,34,2.400),LEAF,1.6]],
 team:[[o(15,18,8),'#6fb7e8'],[o(33,18,8),CORAL],['M3 42q0-14 12-14 7 0 9 5 2-5 9-5 12 0 12 14z',SUN],['M12 18v1M18 18v1M30 18v1M36 18v1',null,3.200],['M24 42q-7-5-5-9 3-3 5 1 2-4 5-1 2 4-5 9z',CORAL,1.8]],
 pop:[...bubble(20,28,15,'#9adcff'),...bubble(37,13,8.500,'#ffb3d0'),['M38 30l5-2M39 36l5 2M34 41l1 5',null,2.600]],
 storm:[[cloud,'#b9a8e8'],['M26 21L15 35h8l-3 11 14-16h-8l4-9z',SUN]],
 wild:rainbow,
 golf:[['M4 39q20-11 40 0v5H4z',LEAF],['M20 38V5',null,3.400],['M20 5l20 7-20 8z',CORAL],['M15 38.500a5 2 0 0 0 10 0',INK,1],[o(33,35,4),CREAM,2]],
 cannon:[...cannon,[o(41,8,5),'#4b3a66',2]],
 grab:lantern(24,24,1.18,SUN),
} satisfies Record<string,Layer[]>
export type ArtName=keyof typeof CARD_ART
export const artOf=(k:unknown):Layer[]|undefined=>(CARD_ART as Record<string,Layer[]>)[String(k)]
/** Paints a picture with its corner at `x`,`y`, `k` times its size. */
export function paintArt(g:CanvasRenderingContext2D,layers:Layer[],x:number,y:number,k:number){
 g.save();g.translate(x,y);g.scale(k,k);g.lineCap=g.lineJoin='round'
 for(const [d,fill,line=2.6,ink=INK] of layers){const p=new Path2D(d);if(fill){g.fillStyle=fill;g.fill(p)}g.lineWidth=line;g.strokeStyle=ink;g.stroke(p)}
 g.restore()
}
