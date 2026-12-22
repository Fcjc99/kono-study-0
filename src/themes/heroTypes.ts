/** What every theme's Today hero is given: today's homework as tags (done ones last), KONO's greeting, and the
 * same actions as the usual hero (KONO's face opens the island, the coins open KONO Town). */
export type HangTag={id:string;title:string;time?:string;done:boolean}
export type HeroProps={today:string;tags:HangTag[];hello:string;line:string;pose:string;onKono:()=>void;coins:number;coinLabel:string;onTown:()=>void;progress?:{due:number;done:number}}
