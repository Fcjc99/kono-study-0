import {useState} from 'react'
import {albumBooks,albumCount,albumSections,type AlbumInput} from '../store/konoAlbum'
import {islandYear} from '../store/islandYear'
import KonoFace from './KonoFace'

/** KONO Town › Books: the Visitor Book and the Island Album. What's collected shows its picture, what
 * isn't yet shows as a soft shadow with how to find it. Counts only go up. */
export default function KonoBooks({input}:{input:AlbumInput}){
 const books=albumBooks(albumSections(input))
 const [open,setOpen]=useState<'visitors'|'island'|'year'>('visitors')
 const book=books.find(b=>b.id===open)??books[0]
 const year=open==='year'?islandYear(input.today):[]
 return <section className="kono-books" aria-label="Collection books">
  <div className="kono-books-pick" role="tablist" aria-label="Books">{books.map(b=>{const c=albumCount(b.sections);return <button type="button" role="tab" key={b.id} aria-selected={b.id===open} onClick={()=>setOpen(b.id)}><span aria-hidden="true">{b.emoji}</span> {b.title} <small>{c.owned}/{c.total}</small></button>})}<button type="button" role="tab" aria-selected={open==='year'} onClick={()=>setOpen('year')}><span aria-hidden="true">📅</span> Island year</button></div>
  {open==='year'?<div role="tabpanel" aria-label="Island year"><ul className="island-year">{year.map(e=><li key={e.id} className={e.now?'is-now':''}><span className="island-year-icon" aria-hidden="true">{e.emoji}</span><div><strong>{e.label}</strong><small>{e.dates} · {e.brings}</small></div><b>{e.now?'On now':e.inDays===1?'Tomorrow':'In '+e.inDays+' days'}</b></li>)}</ul><p className="wb-muted">Every season comes back each year, and what you collect stays yours.</p></div>:
  <div role="tabpanel" aria-label={book.title}>
   {book.id==='island'&&input.perks&&<section className="kono-book-page kono-perks" aria-label="Island perks"><h3>Island perks <small>Decor that does something</small></h3><ul>{input.perks.map(p=><li key={p.id} className={p.active?'is-owned':'is-missing'}><span className="kono-book-pic" aria-hidden="true">{p.icon}</span><strong>{p.title}{p.active?' ✓':''}</strong><small>{p.active?p.what:p.how+' '+p.what}</small></li>)}</ul></section>}
   {book.sections.map(s=>{const c=albumCount([s]);return <section key={s.id} className="kono-book-page" aria-label={s.title}>
    <h3>{s.title} <small>{c.owned} of {c.total}</small></h3>
    <ul>{s.items.map(i=><li key={i.id} className={i.owned?'is-owned':'is-missing'} title={i.owned?i.name:i.how}>
     <span className="kono-book-pic" aria-hidden="true">{i.img?<img src={i.img} alt="" loading="lazy"/>:i.outfit?<span className="kono-book-face"><KonoFace pose="/garden/kono/happy.webp" outfit={i.outfit} size={48}/></span>:i.emoji}</span>
     <strong>{i.owned?i.name:'???'}</strong>{!i.owned&&<small>{i.how}</small>}
    </li>)}</ul>
   </section>})}
  </div>}
 </section>
}
