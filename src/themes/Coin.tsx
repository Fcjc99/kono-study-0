/** A drawn coin for the themes' heroes (in place of the coin emoji): a rim, a face and a small K, in
 * currentColor tones so each theme's ink and paper decide how it looks. */
export default function Coin(){
 return <svg className="th-coin" viewBox="0 0 20 20" width={16} height={16} aria-hidden="true">
  <circle cx={10} cy={10} r={8.5} fill="#f2c14e"/><circle cx={10} cy={10} r={8.5} fill="none" stroke="#b9861d" strokeWidth={1.4}/>
  <circle cx={10} cy={10} r={5.6} fill="none" stroke="#b9861d" strokeWidth={.9} opacity={.7}/>
  <path d="M8.3 6.8v6.4M8.3 10l3.4-3.2M9.6 8.8l2.3 4.4" stroke="#8a6010" strokeWidth={1.3} strokeLinecap="round" fill="none"/>
  <path d="M5.5 7.2a5.5 5.5 0 0 1 3-2.6" stroke="#fff" strokeWidth={1.2} strokeLinecap="round" fill="none" opacity={.75}/>
 </svg>
}
