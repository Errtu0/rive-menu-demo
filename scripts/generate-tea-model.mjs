import { writeFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// GLTFExporter's browser Blob reader, backed by Node's native Blob API.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(buffer => { this.result = buffer; this.onloadend?.() })
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then(buffer => {
      this.result = 'data:' + blob.type + ';base64,' + Buffer.from(buffer).toString('base64')
      this.onloadend?.()
    })
  }
}

const scene = new THREE.Scene()
scene.name = 'Turkish tea service'
const material = (name, args) => new THREE.MeshPhysicalMaterial({ name, ...args })
const glass = material('Clear glass', {
  color: 0xf1fcff, metalness: 0, roughness: .07, opacity: .18, transparent: true,
  ior: 1.48, clearcoat: 1, clearcoatRoughness: .04, depthWrite: false, side: THREE.DoubleSide
})
const rim = material('Glass polished edges', {
  color: 0xf3fdff, metalness: 0, roughness: .065, transmission: .85, thickness: .0018, ior: 1.48,
  clearcoat: 1, depthWrite: false
})
const liquid = material('Amber tea', {
  color: 0xa92e0c, metalness: 0, roughness: .04, transparent:true, opacity:.82, transmission:.12,
  thickness: .025, ior: 1.333, attenuationColor: 0xaa320c, attenuationDistance: .035,
  clearcoat: 1, vertexColors: true
})
const porcelain = material('Glazed ivory porcelain', { color: 0xfffcf4, roughness: .15, clearcoat: 1, clearcoatRoughness: .08 })
const gold = material('Polished brass', { color: 0xd7ac61, metalness: 1, roughness: .23 })
const steel = material('Polished stainless steel', { color: 0xc9d2d7, metalness: 1, roughness: .15 })

function mesh(name, geo, mat) {
  const part = new THREE.Mesh(geo, mat)
  part.name = name
  scene.add(part)
  return part
}
function lathe(points, segments = 64) {
  return new THREE.LatheGeometry(points.map(([r,y]) => new THREE.Vector2(r,y)),segments)
}
function smoothProfile(points) {
  // Centripetal interpolation preserves the narrow waist and soft shoulders.
  const path = new THREE.CatmullRomCurve3(points.map(([r,y]) => new THREE.Vector3(r,y,0)),false,'centripetal')
  return path.getPoints(36).map(p=>[Math.max(0,p.x),p.y])
}
function ring(name, radius, thickness, height, mat) {
  const geo = new THREE.TorusGeometry(radius, thickness, 8, 64)
  geo.rotateX(-Math.PI/2)
  geo.translate(0,height,0)
  mesh(name,geo,mat)
}

// Proper closed porcelain body: foot, underside, raised rim, and recessed cup seat.
mesh('tea_saucer',lathe([
  [0,.003],[.029,.003],[.031,.001],[.039,.001],[.041,.003],
  [.055,.004],[.065,.006],[.073,.010],[.0735,.012],[.072,.014],
  [.068,.0145],[.060,.012],[.047,.008],[.036,.007],[.031,.008],
  [.028,.010],[.023,.010],[0,.010]
]),porcelain)
ring('saucer_gold_outer',.0718,.00065,.014,gold)
ring('saucer_gold_inner',.063,.00036,.0128,gold)

// Continuous thick shell: outer wall, rolled lip, inner wall and heavy glass foot.
const wall = smoothProfile([[.026,.020],[.029,.025],[.030,.031],[.028,.039],[.021,.050],[.0178,.059],[.0186,.066],[.023,.076],[.0295,.091],[.0328,.103]])
const outer = [[.026,.013],[.028,.017],...wall.map(([r,y])=>[r+.002,y])]
const inner = [...wall].reverse()
mesh('tea_glass',lathe([[0,.0105],[.023,.0105],[.026,.011],...outer,[.0348,.104],[.0343,.105],[.0333,.105],[.0328,.104],...inner,[.024,.019],[0,.019]]),glass)
ring('glass_rim',.0338,.00105,.104,rim)
ring('glass_foot',.026,.0011,.013,rim)

// Include the exact meniscus height by interpolating between adjacent wall rings.
const fill = wall.filter(([,y])=>y<.091).map(([r,y])=>[r-.00018,y])
const [r0,y0]=fill.at(-1)
const [r1,y1]=wall[fill.length]
const edge=r0+(r1-.00018-r0)*(.091-y0)/(y1-y0)
fill.push([edge,.091])
const liquidGeo=lathe([[0,.020],...fill,[edge-.001,.09065],[edge-.003,.09045],[.019,.0904],[.008,.0904],[0,.0904]])
const pos = liquidGeo.attributes.position
const colors = []
for(let i=0;i<pos.count;i++){
  const h = THREE.MathUtils.smoothstep(pos.getY(i), .02,.091)
  const edge = Math.min(1,Math.hypot(pos.getX(i),pos.getZ(i))/.03)
  const tone = .45+.47*h+.08*edge
  colors.push(tone,tone*.9,tone*.72)
}
liquidGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
mesh('tea_liquid',liquidGeo,liquid).userData.profile=fill

// Single spoon mesh with a concave, thick oval bowl and tapered curved handle.
// The local origin is the top of the handle, allowing simple stirring animation.
const bowl = lathe([
  [0,-.0031],[.003,-.0029],[.006,-.0021],[.0085,-.0008],[.0094,.0008],
  [.0092,.0014],[.0083,.0009],[.006,-.0009],[.003,-.0019],[0,-.0022]
],64)
bowl.rotateX(Math.PI/2)
bowl.scale(1,1.58,1)
bowl.translate(0,-.087,0)
const sections = [
  [0,.0027,.0011,0],[-.003,.004,.0013,0],[-.012,.0038,.0012,0],
  [-.030,.0027,.0010,-.0007],[-.048,.0021,.00085,-.001],
  [-.062,.0025,.0010,-.0003],[-.074,.0037,.0011,-.0003]
]
const vertices=[], indices=[]
const sides=20
for(const [y,w,d,z] of sections){
  for(let i=0;i<sides;i++){
    const a=2*Math.PI*i/sides
    vertices.push(w*Math.cos(a),y,z+d*Math.sin(a))
  }
}
for(let j=0;j<sections.length-1;j++){
  for(let i=0;i<sides;i++){
    const a=j*sides+i,b=j*sides+(i+1)%sides,c=b+sides,d=a+sides
    indices.push(a,b,d,b,c,d)
  }
}
for(let i=1;i<sides-1;i++){
  indices.push(0,i+1,i)
  const end=(sections.length-1)*sides
  indices.push(end,end+i,end+i+1)
}
const handle=new THREE.BufferGeometry()
handle.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
handle.setIndex(indices)
handle.computeVertexNormals()
const spoonGeo=mergeGeometries([handle.toNonIndexed(),bowl.toNonIndexed().deleteAttribute('uv')])
spoonGeo.computeBoundingBox()
const spoon=mesh('tea_spoon',spoonGeo,steel)
spoon.position.set(.047,.016,-.048)
spoon.rotation.x=-Math.PI/2

// Remove axis-degenerate triangles and normalize normals before GLB export.
const a=new THREE.Vector3(), b=new THREE.Vector3(), c=new THREE.Vector3()
for(const part of scene.children){
  const g=part.geometry, p=g.attributes.position, n=g.attributes.normal
  const indices=g.index?.array??Array.from({length:p.count},(_,i)=>i)
  const clean=[]
  for(let i=0;i<indices.length;i+=3){
    a.fromBufferAttribute(p,indices[i])
    b.fromBufferAttribute(p,indices[i+1]).sub(a)
    c.fromBufferAttribute(p,indices[i+2]).sub(a)
    if(b.cross(c).lengthSq()>1e-22) clean.push(indices[i],indices[i+1],indices[i+2])
  }
  g.setIndex(clean)
  for(let i=0;i<n.count;i++){
    a.fromBufferAttribute(n,i)
    if(a.lengthSq()<1e-12)a.set(0,p.getY(i)<.02?-1:1,0)
    else a.normalize()
    n.setXYZ(i,a.x,a.y,a.z)
  }
}
scene.updateMatrixWorld(true)
const exporter=new GLTFExporter()
const buffer=await exporter.parseAsync(scene,{binary:true,onlyVisible:true})
writeFileSync(new URL('../public/models/tea.glb',import.meta.url),Buffer.from(buffer))
const triangles=scene.children.reduce((sum,m)=>sum+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0)
console.log(JSON.stringify({bytes:buffer.byteLength,triangles,parts:scene.children.map(m=>({name:m.name,triangles:(m.geometry.index?.count??m.geometry.attributes.position.count)/3}))},null,2))

