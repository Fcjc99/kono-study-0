/** One of KONO's small painted icons (tools/import_fluent_art.py, ICONS), in place of the phone's own emoji. */
const KonoArt=({e}:{e:string})=><img className="treat-pic" src={'/garden/icons/'+e.codePointAt(0)!.toString(16)+'.webp'} alt=""/>
export default KonoArt
