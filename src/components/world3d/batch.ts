import * as THREE from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** A shared material that takes its colour (and, for ink, the line's weight) from the shape */
export type Pooled={material:THREE.Material;color:THREE.Color;pen?:number}

/** Joins the still pieces under `root` that share a material into one mesh each, so a phone draws the island in a
 * few strokes instead of hundreds. Anything in `keep` (and all it holds) stays its own object, to move by itself.
 * Large scenes are joined by neighbourhood (`cell` units), so what's off screen is still skipped. */
export function batch(root:THREE.Object3D,keep:Set<THREE.Object3D>,pool:(m:THREE.Material)=>Pooled|null,cell=0){
 root.updateMatrixWorld(true)
 const home=root.matrixWorld.clone().invert(),groups=new Map<string,{like:THREE.Mesh;material:THREE.Material;parts:THREE.BufferGeometry[]}>(),done:THREE.Mesh[]=[],at=new THREE.Vector3()
 const visit=(o:THREE.Object3D)=>{
  if(keep.has(o))return
  const m=o as THREE.Mesh
  if(m.isMesh&&!Array.isArray(m.material)&&!m.material.transparent&&!(m.material instanceof THREE.ShaderMaterial)){
   const to=home.clone().multiply(m.matrixWorld);let g=m.geometry.clone()
   if(g.index){const flat=g.toNonIndexed();g.dispose();g=flat}
   for(const name of Object.keys(g.attributes))if(!['position','normal','uv'].includes(name))g.deleteAttribute(name)
   const one=pool(m.material),material=one?.material??m.material
   if(one){
    const n=g.attributes.position.count,c=new Float32Array(n*3);for(let i=0;i<n;i++)one.color.toArray(c,i*3)
    g.setAttribute('color',new THREE.BufferAttribute(c,3));g.deleteAttribute('uv')
    if(one.pen!==undefined)g.setAttribute('pen',new THREE.BufferAttribute(new Float32Array(n).fill(one.pen),1))
   }
   g.applyMatrix4(to);at.setFromMatrixPosition(to)
   const key=[material.uuid,m.castShadow,m.receiveShadow,m.renderOrder,cell?Math.floor(at.x/cell)+','+Math.floor(at.z/cell):''].join('|')
   const into=groups.get(key);if(into)into.parts.push(g);else groups.set(key,{like:m,material,parts:[g]})
   done.push(m)
  }
  for(const c of o.children)visit(c)
 }
 for(const c of [...root.children])visit(c)
 for(const m of done){const kids=m.children.filter(c=>!done.includes(c as THREE.Mesh));for(const k of kids)root.attach(k);m.removeFromParent()}
 for(const {like,material,parts} of groups.values()){
  const g=mergeGeometries(parts);for(const p of parts)p.dispose()
  const m=new THREE.Mesh(g,material);m.castShadow=like.castShadow;m.receiveShadow=like.receiveShadow;m.renderOrder=like.renderOrder;root.add(m)
 }
 for(const m of done)m.geometry.dispose()
}
