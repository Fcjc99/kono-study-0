/** What KONO looks like just now (its color and what it's wearing), for the places that only need to draw it: it drops
 * in at the card tables when you win. Set by the app, kept nowhere. */
export const konoNow:{look:string|null;outfit:string|null}={look:null,outfit:null}
export const konoLooksNow=(look:string|null,outfit:string|null)=>{konoNow.look=look;konoNow.outfit=outfit}
