// Draws the Lantern Isles' small pictures (public/garden/isles/3d) from the same 3D figures that stand on the isles,
// so what's in the journal and on the cards looks like what's out there. Needs `npx vite --port 4193` running.
//   node tools/draw_isle_pictures.cjs [name …]
const fs=require('fs'),path=require('path'),{chromium}=require('playwright'),PORT=process.env.PORT||4193,OUT=path.join(__dirname,'../public/garden/isles/3d'),only=process.argv.slice(2)
;(async()=>{
 fs.mkdirSync(OUT,{recursive:true});const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:800,height:800}});p.on('pageerror',e=>console.log(e.message))
 await p.route('**/blank',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body>'}));await p.goto(`http://127.0.0.1:${PORT}/blank`)
 const made=await p.evaluate(async only=>{
  const src='/src/components/world3d/',[st,cr,fr,pr,life,isl,store]=await Promise.all([import(src+'studio.ts'),import(src+'creatures.ts'),import(src+'friends.ts'),import(src+'isleProps.ts'),import(src+'lifeFigures.ts'),import(src+'isles3d.ts'),import('/src/store/lanternIsles.ts')]),url=performance.getEntriesByType('resource').map(r=>r.name).find(n=>/deps\/three\.js/.test(n)),T=await import(url)
  class S extends st.Studio{}
  const s=new S(),cv=document.createElement('canvas'),r=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true,preserveDrawingBuffer:true}),kit=s.kit;r.setSize(640,640,false);r.setClearColor(0,0);r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.NeutralToneMapping
  const sky=st.SKY.afternoon;s.scene.background=null;s.scene.add(new T.HemisphereLight(0xe2f2ff,0xe9dcc0,sky.hemi));const sun=new T.DirectionalLight(sky.sun,sky.sunI);sun.position.set(6,14,12);s.scene.add(sun);st.bendUniform.value.set(0,0,0)
  const put=(g,geo,c,at,o={},turn)=>{const m=kit.mesh(geo,c,{ink:.02,...o});m.position.set(...at);if(turn)m.rotation.set(...turn);g.add(m);return m},box=(x,y,z)=>new T.BoxGeometry(x,y,z)
  const lines=(g,n,w,y0,z,c)=>{for(let i=0;i<n;i++)put(g,box(w*(i===n-1?.6:1),.035,.01),c,[i===n-1?-w*.2:0,y0-i*.15,z],{ink:false})}
  const own={
   pencil(){const g=new T.Group();put(g,new T.CylinderGeometry(.16,.16,1.3,6),0xf2933c,[0,0,0]);put(g,new T.CylinderGeometry(.165,.165,.14,12),0xc9c4d4,[0,.72,0]);put(g,new T.SphereGeometry(.16,14,10),0xf08a9a,[0,.82,0]);put(g,new T.ConeGeometry(.16,.34,6),0xf6dcae,[0,-.82,0],{},[Math.PI,0,0]);put(g,new T.ConeGeometry(.07,.14,6),0x4a3d4c,[0,-.94,0],{ink:.012},[Math.PI,0,0]);g.rotation.z=-.7;return g},
   page(){const g=new T.Group();put(g,box(1.05,1.35,.04),0xf8ecd0,[0,0,0]);lines(g,6,.72,.4,.03,0xb79c78);put(g,new T.CylinderGeometry(.09,.09,1.15,14),0xe9d3a4,[0,.7,.04],{},[0,0,Math.PI/2]);put(g,new T.CylinderGeometry(.09,.09,1.15,14),0xe9d3a4,[0,-.7,.04],{},[0,0,Math.PI/2]);g.rotation.z=-.1;return g},
   journal(){const g=new T.Group();for(const q of [-1,1]){const side=new T.Group();put(side,box(1,1.35,.08),0xb5573f,[q*.52,0,-.07]);put(side,box(.92,1.22,.14),0xfdf5e2,[q*.48,0,.03],{ink:.014});side.rotation.y=-q*.28;g.add(side)}const l=new T.Group();lines(l,5,.6,.32,.2,0xc3ab88);l.position.x=-.48;l.rotation.y=.28;g.add(l);const f=cr.critterFigure('ladybug',kit,false);f.scale.setScalar(.95);f.position.set(.46,-.25,.22);f.rotation.x=.7;g.add(f);put(g,box(.12,.62,.03),0xf2b23c,[.02,-.62,.06],{ink:.012});return g},
   map(){const g=new T.Group();for(let i=0;i<3;i++){const m=put(g,box(.62,1.15,.03),i%2?0x8fd0dc:0xa6dde4,[(i-1)*.58,0,i%2?.06:0]);m.rotation.y=(i%2?-1:1)*(i===1?0:.35)*(i?-1:1)}const isle=(x,y,r,c)=>{const m=put(g,new T.SphereGeometry(r,16,10),c,[x,y,.12],{ink:.014});m.scale.set(1.2,1,.35)};isle(-.5,.18,.2,0xf3d998);isle(.02,-.2,.24,0xa9cf5e);isle(.52,.25,.2,0xfbfcff);const dot=(x,y)=>put(g,new T.SphereGeometry(.03,8,6),0xe2574c,[x,y,.17],{ink:false});dot(-.3,.02);dot(-.2,-.08);dot(.26,-.04);dot(.36,.07);return g},
   'lantern-lit':()=>{const l=pr.lanternFigure(kit,false);l.glass.visible=false;l.glow.visible=true;return l.g},'lantern-out':()=>{const l=pr.lanternFigure(kit,false);l.glow.visible=false;return l.g},
   boat:()=>{const g=isl.boatFigure(kit);g.rotation.y=.9;return g}}
  const all={...own};for(const c of store.CRITTERS)all[c.id]=()=>{const g=cr.critterFigure(c.id,kit,false);g.rotation.y=['reef-fish','snail','caterpillar'].includes(c.id)?.95:.5;return g}
  for(const k of ['otter','beaver','penguin'])all[k]=()=>{const g=cr.keeperFigure(k,kit);g.rotation.y=.35;return g};for(const m of [...new Set(store.ISLES.flatMap(i=>i.materials))])all['m-'+m]=()=>pr.pickFigure(kit,m)
  for(const f of ['cat','duck','frog','bunny','hedgehog','turtle','fox','owl'])all['f-'+f]=()=>{const g=fr.friendFigure(f,kit);g.rotation.y=.4;return g}
  const out={};for(const [name,make] of Object.entries(all)){if(only.length&&!only.includes(name))continue
   let g;s.inkW=.03;try{g=make()}catch{continue}
   const hold=new T.Group();hold.add(g);s.scene.add(hold);hold.updateMatrixWorld(true);const b=new T.Box3().setFromObject(hold),c=b.getCenter(new T.Vector3()),size=b.getBoundingSphere(new T.Sphere()).radius;if(!size||!isFinite(size)){s.scene.remove(hold);continue}
   const flatly=/^(pencil|page|journal|map)$/.test(name),above=/^(winter-moth|ladybug|beetle|m-fern)$/.test(name),cam=new T.PerspectiveCamera(24,1,.1,100),d=size/Math.sin(Math.PI*12/180)*1.06;cam.position.copy(c).add(new T.Vector3(0,flatly?d*.12:above?d*.95:d*.3,d));cam.lookAt(c);r.render(s.scene,cam)
   const a=document.createElement('canvas');a.width=a.height=640;const x=a.getContext('2d',{willReadFrequently:true});x.drawImage(cv,0,0);const px=x.getImageData(0,0,640,640).data;let l=640,t=640,R=0,B=0;for(let j=0;j<640;j++)for(let i=0;i<640;i++)if(px[(j*640+i)*4+3]>12){l=Math.min(l,i);R=Math.max(R,i);t=Math.min(t,j);B=Math.max(B,j)}
   const w=R-l+5,h=B-t+5,k=Math.min(1,280/Math.max(w,h)),e=document.createElement('canvas');e.width=Math.round(w*k);e.height=Math.round(h*k);const q=e.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(a,l-2,t-2,w,h,0,0,e.width,e.height);out[name]=e.toDataURL('image/webp',.86);s.scene.remove(hold)}
  return out
 },only)
 let total=0;for(const [n,u] of Object.entries(made)){const d=Buffer.from(u.split(',')[1],'base64');total+=d.length;fs.writeFileSync(path.join(OUT,n+'.webp'),d)}
 // The build only ships what's listed
 const list=path.join(__dirname,'public-allowlist.json'),all=JSON.parse(fs.readFileSync(list,'utf8')).filter(f=>!f.startsWith('/garden/isles/3d/')),at=all.indexOf('/garden/isles/crab.webp');all.splice(at,0,...fs.readdirSync(OUT).sort().map(f=>'/garden/isles/3d/'+f));fs.writeFileSync(list,JSON.stringify(all,null,1)+'\n')
 console.log(Object.keys(made).length+' pictures, '+Math.round(total/1024)+' KB: '+Object.keys(made).join(' '))
 await b.close()
})().catch(e=>{console.error(e.message.slice(0,600));process.exit(1)})
