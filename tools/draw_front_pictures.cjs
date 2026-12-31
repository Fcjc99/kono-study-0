// Draws the pictures the opening screen, the front page and Today share (public/landing) from the same 3D figures as
// the island: KONO in eight poses side by side on a sheet for each look it can have, and the island on its own with nothing behind it.
// Needs `npx vite --port 4193` running.
const fs=require('fs'),path=require('path'),{chromium}=require('playwright'),PORT=process.env.PORT||4193,OUT=path.join(__dirname,'../public/landing')
;(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}),p=await b.newPage({viewport:{width:800,height:800}});p.on('pageerror',e=>console.log(e.message))
 await p.route('**/blank',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body>'}));await p.goto(`http://127.0.0.1:${PORT}/blank`)
 const made=await p.evaluate(async()=>{
  const src='/src/components/world3d/',[st,gait,isl,camp,looks]=await Promise.all([import(src+'studio.ts'),import(src+'gait.ts'),import(src+'isles3d.ts'),import(src+'campfire.ts'),import(src+'looks.ts')]),url=performance.getEntriesByType('resource').map(r=>r.name).find(n=>/deps\/three\.js/.test(n)),T=await import(url),out={}
  // ── KONO, in every look
  class S extends st.Studio{}
  for(const look of Object.keys(looks.LOOKS)){
  const s=new S(),cv=document.createElement('canvas'),r=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true,preserveDrawingBuffer:true});r.setSize(720,720,false);r.setClearColor(0,0);r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.NeutralToneMapping
  const sky=st.SKY.afternoon;s.scene.add(new T.HemisphereLight(0xe2f2ff,0xe9dcc0,sky.hemi));const sun=new T.DirectionalLight(sky.sun,sky.sunI);sun.position.set(6,14,12);s.scene.add(sun);st.bendUniform.value.set(0,0,0);s.inkW=.03
  const k=s.buildKono(look==='classic'?null:look,null,false),cam=new T.PerspectiveCamera(20,1,.1,50);cam.position.set(0,1.35,5.35);cam.lookAt(0,.66,0);k.at={x:0,z:0};k.yaw=0
  const eyes=q=>{for(const b of s.blinkers)for(const e of b.eyes)e.scale.y=e.userData.sy*q},S_=360,sheet=document.createElement('canvas');sheet.width=S_*8;sheet.height=S_;const g=sheet.getContext('2d');g.imageSmoothingQuality='high'
  const shot=(i,o,eye=1,set)=>{const G=new gait.Gait();G.nextFidget=1e12;if(o.wave)G.waveAt=1000-o.wave;for(let j=0;j<3;j++)G.pose(k,{now:1000+j*.01,dt:.0001,still:!o.wave,ground:0,jump:0,glad:false,holds:null,look:0,...o});if(set)set();eyes(eye);r.render(s.scene,cam);g.drawImage(cv,i*S_,0,S_,S_)}
  shot(0,{});shot(1,{},.12);shot(2,{glad:true},.12);shot(3,{wave:380});shot(4,{wave:620});shot(5,{holds:'cup'});shot(6,{asleep:true},.12);
  const book=new T.Group();s.inkW=.02;for(const q of [-1,1]){const cover=s.mesh(new T.BoxGeometry(.27,.32,.035),0x4f7d4a);cover.position.set(q*.12,0,0);cover.rotation.y=q*.4;const leaf=s.mesh(new T.BoxGeometry(.23,.28,.02),0xfff6e2,{ink:false,shadow:false});leaf.position.set(q*.115,0,-.022);leaf.rotation.y=q*.4;book.add(cover,leaf)}book.position.set(0,.34,.66);book.rotation.x=.5;k.body.add(book);shot(7,{holds:'book'});out[look==='classic'?'kono':'kono/'+look]=sheet.toDataURL('image/webp',.84);r.dispose();r.forceContextLoss()}
  // ── The island
  const c2=document.createElement('canvas'),sea=new isl.SeaChart(c2,'day',true,null,null,false);sea.know(new Set(),new Set());const R=sea.renderer;R.setPixelRatio(1);R.setSize(1200,900,false);sea.scene.background=null;sea.scene.fog=null;R.setClearColor(0,0)
  const home=sea.isles.get('home');for(const o of sea.scene.children)o.visible=o===home||!!o.isLight;home.position.set(0,0,0);const c=new T.PerspectiveCamera(24,4/3,.1,100);c.position.set(0,6.4,17.6);c.lookAt(0,.45,.1);st.bendUniform.value.set(0,0,0);R.render(sea.scene,c)
  const a=document.createElement('canvas');a.width=1200;a.height=900;const x=a.getContext('2d',{willReadFrequently:true});x.drawImage(c2,0,0);const px=x.getImageData(0,0,1200,900).data;let l=1200,t=900,rr=0,bb=0;for(let j=0;j<900;j++)for(let i=0;i<1200;i++)if(px[(j*1200+i)*4+3]>12){l=Math.min(l,i);rr=Math.max(rr,i);t=Math.min(t,j);bb=Math.max(bb,j)}
  const w=rr-l+3,h=bb-t+3,q=Math.min(1,820/w),e=document.createElement('canvas');e.width=Math.round(w*q);e.height=Math.round(h*q);const z=e.getContext('2d');z.imageSmoothingQuality='high';z.drawImage(a,l-1,t-1,w,h,0,0,e.width,e.height);out['home-island']=e.toDataURL('image/webp',.84);out.size=[e.width,e.height]
  // ── The campfire in Focus, with everybody there
  {const c3=document.createElement('canvas');document.body.append(c3);const f=new camp.Campfire(c3,'night',true,null,null,['cat','duck','bunny','hedgehog'],5);f.tell('studying',4,true);f.renderer.setPixelRatio(1);f.w=1120;f.h=760;f.renderer.setSize(1120,760,false);f.camera.aspect=1120/760;f.camera.fov=33;f.lift=.05;f.camera.updateProjectionMatrix();f.tick=0;for(let i=0;i<3;i++)f.move(performance.now()+i*20,.02);f.renderer.render(f.scene,f.camera);const e2=document.createElement('canvas');e2.width=840;e2.height=570;const g2=e2.getContext('2d');g2.imageSmoothingQuality='high';g2.drawImage(c3,0,0,840,570);out.campfire=e2.toDataURL('image/webp',.8)}
  return out
 })
 const names=Object.keys(made).filter(n=>n!=='size');fs.mkdirSync(path.join(OUT,'kono'),{recursive:true})
 for(const n of names){const d=Buffer.from(made[n].split(',')[1],'base64');fs.writeFileSync(path.join(OUT,n+'.webp'),d);console.log(n,Math.round(d.length/1024)+' KB')}
 // The build only ships what's listed
 const list=path.join(__dirname,'public-allowlist.json'),files=names.map(n=>'/landing/'+n+'.webp'),all=JSON.parse(fs.readFileSync(list,'utf8')).filter(f=>!files.includes(f));all.splice(all.indexOf('/landing/island.webp')+1,0,...files);fs.writeFileSync(list,JSON.stringify(all,null,1)+'\n')
 await b.close()
})().catch(e=>{console.error(e.message.slice(0,600));process.exit(1)})
