import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode, type ComponentRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, OrbitControls, useGLTF } from '@react-three/drei'
import { Color, CanvasTexture, Group, Mesh, MeshStandardMaterial, Vector3, MathUtils } from 'three'
import { Check, Pipette, Plus, Rotate3D, Wind, Moon, Snowflake, CookingPot } from 'lucide-react'

import { Head, Particles, type Effects } from './ShishaEffects'

import { pulse } from './puff'

const presets = ['Genel','Lüle','Şişe']
function CameraRig({request, cancel}:{request:{index:number},cancel:()=>void}) {
  const orbit = useRef<ComponentRef<typeof OrbitControls>>(null!)
  const moving = useRef(false)
  const target = useMemo(()=>new Vector3(),[])
  const position = useMemo(()=>new Vector3(),[])
  useEffect(()=>{
    const y = [.25,.451,.084][request.index]
    target.set(0,y,0)
    position.set(0,y+[.145,.079,.047][request.index],[.89,.216,.354][request.index])
    moving.current = true
  },[request,target,position])
  useFrame(({camera},dt)=>{
    if(!moving.current) return
    const a = 1-Math.exp(-7*dt)
    orbit.current.target.lerp(target,a)
    camera.position.lerp(position,a)
    orbit.current.update()
    if(camera.position.distanceToSquared(position)<1e-8) moving.current=false
  })
  return <OrbitControls ref={orbit} enablePan={false} enableDamping minDistance={.18} maxDistance={1.15}
    minPolarAngle={.55} maxPolarAngle={Math.PI/2} zoomSpeed={.55}
    onStart={()=>{moving.current=false;cancel()}}/>
}

const white = new Color(0xffffff)
const glass = ['#89e5dd','#669bd8','#b491ce','#e28165','#606f77']
const metals = ['#ecba77','#c5ced5','#c57c56','#827868','#434951']

function Palette({label, colors, value, change}:{
  label:string, colors:string[], value:string, change:(hex:string)=>void
}) {
  return <div className="row">{label}
    <div className="palette">{colors.map(hex =>
      <button key={hex} style={{background:hex}} aria-label={label+' '+hex}
        aria-pressed={hex===value} onClick={()=>change(hex)}>{hex===value && <Check/>}</button>)}
      <label className="picker" style={colors.includes(value)?{}:{background:value,color:'white'}}>
        <Pipette/><input type="color" aria-label={label+' özel renk'} value={value} onChange={e=>change(e.target.value)}/>
      </label>
    </div>
  </div>
}

function smokeTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(32,32,0,32,32,32)
  gradient.addColorStop(0,'#ffffff')
  gradient.addColorStop(0.5,'#ffffff66')
  gradient.addColorStop(1,'#ffffff00')
  ctx.fillStyle = gradient
  ctx.fillRect(0,0,64,64)
  return new CanvasTexture(canvas)
}

function Model({water, metal, smoke, ready, ...effects}:Effects & {
  water:string, metal:string, smoke:number, ready:()=>void
}) {
  const {added,puff,nightMode,iceHose} = effects
  const {scene} = useGLTF(`${import.meta.env.BASE_URL}models/shisha.glb`)
  const pivot = useRef<Group>(null!)

  const texture = useMemo(()=>smokeTexture(),[])
  const {object, materials, coals, liquid} = useMemo(()=>{
    const object = scene.clone()
    const materials = new Map<MeshStandardMaterial,MeshStandardMaterial>()
    const coals:Mesh[] = []
    const liquid:Mesh[] = []
    object.traverse(node=>{
      if (!(node instanceof Mesh)) return
      const source = node.material
      if (!(source instanceof MeshStandardMaterial)) return
      if (source.name==='Live embers') coals.push(node)
      if (source.name==='Water') liquid.push(node)
      if (!materials.has(source)) materials.set(source,source.clone())
      node.material = materials.get(source)!
      // Keep the embedded ember texture visible through a fine layer of ash.
      if (source.name==='Live embers') {
        node.material.onBeforeCompile = (shader: {fragmentShader:string})=>{
          shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',`
            #include <color_fragment>
            #ifdef USE_EMISSIVEMAP
              vec2 grain = floor(vEmissiveMapUv * 180.);
              float ash = fract(sin(dot(grain,vec2(12.9898,78.233))) * 43758.5453);
              diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.46,.43,.4),smoothstep(.72,1.,ash)*.65);
            #endif
          `)
        }
      }
    })
    return {object, materials, coals, liquid}
  },[scene])

  useEffect(()=>{
    if (import.meta.env.DEV) {
      const rows: {mesh:string, material:string}[] = []
      object.traverse(node=>{
        if (node instanceof Mesh) rows.push({mesh:node.name, material:node.material.name})
      })
      console.table(rows)
    }
    ready()
    return ()=>{
      materials.forEach(m=>m.dispose())
      texture.dispose()
    }
  },[object, materials, texture, ready])

  useEffect(()=>{
    materials.forEach((m,source)=>{
      switch(source.name) {
        case 'Teal crystal': m.color.set(water); break
        case 'Thick aqua rim': m.color.set(water).multiplyScalar(.52); break
        case 'Water': m.color.set(water).multiplyScalar(.78); break
        case 'Satin champagne': m.color.set(metal); break
        case 'Polished edge': m.color.set(metal).lerp(white,.16); break
        case 'Gunmetal': m.color.set(metal).multiplyScalar(.14); break
      }
    })
  },[materials, water, metal])

  useFrame(({clock})=>{
    const time = clock.elapsedTime
    const age = (performance.now()-added.current)/1000
    const kick = Math.sin(Math.PI*Math.min(1,age/.78))**2
    const draw = pulse(puff.current)
    const impact = Math.max(0,1-Math.abs(age-.4)*3)
    pivot.current.rotation.y = .44*kick
    pivot.current.scale.setScalar(1+.036*kick)
    liquid.forEach(mesh=>{
      mesh.position.x = draw*Math.sin(time*46)*.85
      mesh.position.y = draw*Math.sin(time*32)*1.3
    })
    coals.forEach((mesh,i)=>{
      const t = MathUtils.clamp((age-i*.03)/.36,0,1)
      const rebound = MathUtils.clamp((age-.36-i*.03)/.19,0,1)
      // Mesh translations are in millimetres below the scaled GLB root.
      mesh.position.y = 56*(1-t*t)*Math.min(1,age*14)+7*Math.sin(Math.PI*rebound)
    })
    materials.forEach((m,source)=>{
      if (source.name==='Live embers' || source.name==='Radiant core') {
        m.emissive.copy(source.emissive).lerp(red,draw)
        m.emissiveIntensity = source.emissiveIntensity*(1+.23*Math.sin(time*2.7)+3*impact+4*draw)
      }
    })
  })
  return <group ref={pivot}>
    <primitive object={object}/>
    <Head {...effects} texture={texture}/>
    <Particles {...effects} smoke={smoke} texture={texture}/>
    <pointLight position={[0,.012,0]} distance={.19} intensity={nightMode?.024:0} color={iceHose?'#83caff':'#20ffdc'}/>
    <pointLight position={[0,.135,.034]} distance={.105} intensity={iceHose?.007:0} color="#6eccff"/>
    {iceHose && <sprite position={[0,.145,0]} scale={.15}>
      <spriteMaterial map={texture} color="#80dfff" transparent opacity={.55} depthWrite={false}/>
    </sprite>}
  </group>
}

const red = new Color('#ff1605')
class SceneBoundary extends Component<{children:ReactNode}> {
  state = {failed:false}
  static getDerivedStateFromError() { return {failed:true} }
  render() { return this.state.failed ? '3D önizleme yüklenemedi.' : this.props.children }
}

export default function Shisha3DCard({price,onAdd}:{price:number,onAdd:()=>void}) {
  const [water,setWater] = useState(glass[0])
  const [metal,setMetal] = useState(metals[0])
  const [smoke,setSmoke] = useState(.65)
  const [hasHmd,setHmd] = useState(false)
  const [iceHose,setIce] = useState(false)
  const [nightMode,setNight] = useState(false)
  const [request,focus] = useState({index:0})
  const [manual,setManual] = useState(false)
  const puff = useRef(-Infinity)
  const onPuff = ()=>{puff.current=performance.now()}
  const [loaded,setLoaded] = useState(false)
  const ready = useMemo(()=>()=>setLoaded(true),[])
  const added = useRef(-Infinity)
  return <article className="preview" aria-label="3D Nargile">
    <div className="stage" data-night={nightMode}>
      <SceneBoundary>
        <Canvas dpr={[1,1.5]} camera={{position:[0,.395,.89],fov:39,near:.01,far:10}}
          fallback={<span>WebGL kullanılamıyor.</span>}>
          <ambientLight intensity={nightMode?.13:.65}/>
          <directionalLight position={[3,5,4]} intensity={nightMode?.31:1.6}/>
          <Environment environmentIntensity={nightMode?.23:1} resolution={128}>
            <Lightformer position={[0,2,-3]} scale={[6,5,1]} intensity={2}/>
            <Lightformer position={[-3,1,0]} rotation-y={Math.PI/2} scale={[2,6,1]} intensity={4}/>
            <Lightformer position={[3,0,1]} rotation-y={-Math.PI/2} scale={[1,5,1]} intensity={3}/>
            <Lightformer position={[0,4,0]} rotation-x={Math.PI/2} scale={5} intensity={2}/>
          </Environment>
          <Suspense fallback={null}>
            <Model {...{water,metal,smoke,added,ready,hasHmd,iceHose,nightMode,puff}}/>
            <ContactShadows frames={1} position={[0,-.002,0]} scale={.85} blur={2.6} opacity={.5} far={.18} resolution={256}/>
          </Suspense>
          <CameraRig request={request} cancel={()=>setManual(true)}/>
        </Canvas>
        <div className="views" role="group" aria-label="Kamera açısı">
          {presets.map((name,index)=><button key={name} aria-pressed={!manual && request.index===index}
            onClick={()=>{focus({index});setManual(false)}}>{name}</button>)}
        </div>
        <small><Rotate3D/>{loaded?'Çevirmek için sürükle':'Model yükleniyor…'}</small>
      </SceneBoundary>
    </div>
    <div className="details">
      <h2>Nargile<span>{price} ₺</span></h2>
      <div className="extras">
        <button aria-pressed={hasHmd} onClick={()=>setHmd(!hasHmd)}><CookingPot/>HMD</button>
        <button aria-pressed={iceHose} onClick={()=>setIce(!iceHose)}><Snowflake/>Buzlu marpuç</button>
        <button aria-pressed={nightMode} onClick={()=>setNight(!nightMode)}><Moon/>Gece</button>
      </div>
      <Palette label="Cam ve su" colors={glass} value={water} change={setWater}/>
      <Palette label="Metal" colors={metals} value={metal} change={setMetal}/>
      <label className="row">Duman yoğunluğu
        <input type="range" min="0" max="1" step=".01" value={smoke} onChange={e=>setSmoke(+e.target.value)}
          style={{backgroundSize:smoke*100+'% 100%'}}/>
      </label>
      <div className="actions">
      <button className="draw" disabled={!loaded} onClick={onPuff}><Wind/>Çekiş</button>
      <button className="add" disabled={!loaded} onClick={()=>{added.current=performance.now();onAdd()}}>
        <Plus/>Sepete Ekle
      </button>
      </div>
    </div>
  </article>
}
