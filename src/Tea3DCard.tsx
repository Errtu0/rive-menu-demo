import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState, type RefObject, type ComponentRef, type ReactNode } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer, OrbitControls, useGLTF } from '@react-three/drei'
import { Color, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Vector3 } from 'three'
import { Check, Pipette, Plus, Rotate3D, Moon, Citrus, Blend } from 'lucide-react'
import { TeaEffects, type TeaEffectProps } from './TeaEffects'

const palette = [
  {name:'Tavşan kanı',hex:'#7A1508'},
  {name:'Açık çay',hex:'#A94B0C'},
  {name:'Yeşil çay',hex:'#67751D'},
  {name:'Adaçayı',hex:'#85813A'},
  {name:'Ihlamur',hex:'#B47A12'},
]
const presets = [
  {name:'Genel',target:[0,.053,0],position:[.12,.166,.30]},
  {name:'Bardak',target:[0,.068,0],position:[.052,.137,.174]},
  {name:'Tabak',target:[0,.014,0],position:[.065,.219,.15]},
] as const

function TeaCamera({request,cancel}:{request:{index:number},cancel:()=>void}) {
  const orbit=useRef<ComponentRef<typeof OrbitControls>>(null!)
  const moving=useRef(false)
  const target=useMemo(()=>new Vector3(),[])
  const position=useMemo(()=>new Vector3(),[])
  useEffect(()=>{
    target.fromArray(presets[request.index].target)
    position.fromArray(presets[request.index].position)
    moving.current=true
  },[request,target,position])
  useFrame(({camera},dt)=>{
    if(!moving.current || !orbit.current) return
    const a=1-Math.exp(-7*dt)
    orbit.current.target.lerp(target,a)
    camera.position.lerp(position,a)
    orbit.current.update()
    if(camera.position.distanceToSquared(position)<1e-8 && orbit.current.target.distanceToSquared(target)<1e-8) moving.current=false
  })
  return <OrbitControls ref={orbit} target={[0,.053,0]} enablePan={false} enableDamping
    minDistance={.115} maxDistance={.48} minPolarAngle={.25} maxPolarAngle={Math.PI/2}
    zoomSpeed={.55} onStart={()=>{moving.current=false;cancel()}}/>
}

function TeaModel({teaColor,ready,...effects}:TeaEffectProps & {teaColor:string,ready:()=>void}) {
  const {scene}=useGLTF(`${import.meta.env.BASE_URL}models/tea.glb`)
  const pivot=useRef<Group>(null!)
  const {object,liquid,spoon,materials}=useMemo(()=>{
    const object=scene.clone(true)
    const materials:MeshStandardMaterial[]=[]
    object.traverse(node=>{
      if(node instanceof Mesh && node.material instanceof MeshStandardMaterial){
        const material=node.material.clone()
        node.material=material
        materials.push(material)
        if(node.name==='tea_spoon'){
          material.color.set('#b8c0c8')
          material.metalness=.92
          material.roughness=.2
          material.envMapIntensity=1
        }
        if(node.name==='tea_saucer'){
          material.envMapIntensity=1.35
          // Project a soft amber crescent onto the curved porcelain itself.
          material.onBeforeCompile=shader=>{
            shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`

              vec2 uvTea = vec2(sin(vTeaUv.x*6.2831853),cos(vTeaUv.x*6.2831853));
              float band = exp(-pow(abs((vTeaUv.y-.705-.018*uvTea.x)*12.),2.));
              outgoingLight += vec3(.32,.102,.008)*band*max(0.,dot(uvTea,vec2(.8,.6)));
              #include <opaque_fragment>
            `)
            shader.vertexShader='varying vec2 vTeaUv;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTeaUv=uv;')
            shader.fragmentShader='varying vec2 vTeaUv;\n'+shader.fragmentShader
          }
        }
        if(node.name==='tea_liquid' && material instanceof MeshPhysicalMaterial){
          material.emissiveIntensity=0
          material.vertexColors=false
          material.transparent=true
          material.opacity=.90
          material.transmission=0
          material.depthWrite=true
          material.roughness=.06
          material.metalness=0
          material.clearcoat=1
          material.clearcoatRoughness=.055
          material.envMapIntensity=.35
          node.renderOrder=1
        }
        if(node.name==='tea_glass' && material instanceof MeshPhysicalMaterial){
          material.color.set('#ffffff')
          material.transparent=true
          material.opacity=.16
          material.transmission=0
          material.depthWrite=false
          material.roughness=.04
          material.clearcoat=1
          material.clearcoatRoughness=.025
          material.envMapIntensity=1
          node.renderOrder=2
        }
        if(node.name==='glass_rim'||node.name==='glass_foot'){
          material.depthWrite=false
          material.envMapIntensity=2.2
          material.roughness=.02
          if(material instanceof MeshPhysicalMaterial){
            material.clearcoat=1
            material.clearcoatRoughness=.025
            material.specularIntensity=1
          }
          node.renderOrder=4
        }
      }
    })
    const liquid=object.getObjectByName('tea_liquid') as Mesh
    const spoon=object.getObjectByName('tea_spoon') as Mesh
    if(!liquid||!spoon) throw new Error('Tea model is missing the liquid or spoon mesh')
    // Two-point contact with the saucer before useSpoonMotion captures the rest pose.
    spoon.position.y=.015472
    spoon.rotation.x=-Math.PI/2-.01229
    return {object,liquid:liquid.material as MeshPhysicalMaterial,spoon,materials}
  },[scene])
  const color=useMemo(()=>new Color(),[])
  const tint=useMemo(()=>new Color('#ff940f'),[])
  useEffect(()=>{
    ready()
    return ()=>materials.forEach(material=>material.dispose())
  },[materials,ready])
  useFrame(({scene},dt)=>{
    for(const m of materials) if(m.envMap!==scene.environment) m.setValues({envMap:scene.environment})
    const age=(performance.now()-effects.added.current)/1000
    const kick=Math.sin(Math.PI*Math.min(1,age/.78))**2
    pivot.current.rotation.y=.42*kick
    pivot.current.position.y=.006*kick
    pivot.current.scale.setScalar(1+.045*kick)
    color.set(teaColor)
    const squeezeAge=(performance.now()-effects.squeezed.current)/1000
    if(squeezeAge>.4) color.lerp(tint,.32*Math.exp(-3*(squeezeAge-.4)))
    if(effects.hasLemon) color.lerp(tint,.07)
    const stirAge=(performance.now()-effects.stirred.current)/1000
    if(stirAge>.38 && stirAge<2.8) color.lerp(tint,.04*Math.sin(Math.PI*(stirAge-.38)/2.42))
    const a=1-Math.exp(-8*dt)
    liquid.color.lerp(color,a)
    liquid.setValues({clearcoatRoughness:.055+.018*Math.sin(performance.now()*.002)})
    liquid.emissive.set('#ed4906')
    liquid.setValues({emissiveIntensity:liquid.emissiveIntensity+((effects.nightMode?.085:.016)-liquid.emissiveIntensity)*a})
  })
  return <group ref={pivot}>
    <primitive object={object}/>
    <TeaEffects {...effects} spoon={spoon} fluid={object.getObjectByName("tea_liquid") as Mesh}/>
    <pointLight position={[-.11,.16,.12]} intensity={effects.nightMode?.012:0} distance={.45} color="#ffc17d"/>
  </group>
}

class TeaSceneBoundary extends Component<{children:ReactNode,onError:()=>void}> {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  componentDidCatch(){this.props.onError()}
  render(){return this.state.failed?'3D çay modeli yüklenemedi.':this.props.children}
}

export default function Tea3DCard({price,onAdd}:{price:number,onAdd:()=>void}) {
  const [teaColor,setTeaColor]=useState(palette[0].hex)
  const [steamOpacity,setSteamOpacity]=useState(.65)
  const [hasLemon,setHasLemon]=useState(false)
  const [nightMode,setNightMode]=useState(false)
  const [loaded,setLoaded]=useState(false)
  const [mixing,setMixing]=useState(false)
  const [request,focus]=useState({index:0})
  const [manual,setManual]=useState(false)
  const added=useRef(-Infinity)
  const timeout=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
  const poured=useRef(-Infinity)
  const squeezed=useRef(-Infinity)
  const [busy,setBusy]=useState(false)
  const trigger=(event:RefObject<number>,duration:number)=>{
    event.current=performance.now()
    setBusy(true)
    timeout.current=setTimeout(()=>setBusy(false),duration)
  }
  const onPour=()=>trigger(poured,2600)
  const onSqueezeLemon=()=>trigger(squeezed,1150)
  const stirred=useRef(-Infinity)
  const ready=useCallback(()=>setLoaded(true),[])
  const failed=useCallback(()=>setLoaded(false),[])
  useEffect(()=>()=>clearTimeout(timeout.current),[])
  const addSugar=()=>{
    if(mixing)return
    stirred.current=performance.now()
    setMixing(true)
    timeout.current=setTimeout(()=>setMixing(false),3650)
  }
  return <article className="preview tea-preview" aria-label="3D Türk Çayı">
    <div className="stage" data-night={nightMode}>
      <TeaSceneBoundary onError={failed}>
        <Canvas dpr={[1,1.5]} camera={{position:[.12,.166,.30],fov:36,near:.005,far:5}}
          fallback={<span>WebGL kullanılamıyor.</span>}>
          <color attach="background" args={[nightMode?'#2a211c':'#FAF8F5']}/>
          <ambientLight intensity={nightMode?.15:.75} color={nightMode?'#ffdab3':'#ffffff'}/>
          <directionalLight position={[.5,1,.6]} intensity={nightMode?.7:2.1} color={nightMode?'#ffbf82':'#fff9ef'}/>
          <Environment key={nightMode?'cafe':'studio'} resolution={256} environmentIntensity={nightMode?.5:1}>
            <Lightformer position={[0,1,3]} rotation-y={Math.PI} scale={[5,3,1]} intensity={1.2}/>
            <Lightformer position={[0,-3,0]} rotation-x={Math.PI/2} scale={7} intensity={.68}/>
            <Lightformer position={[-2,.3,2]} rotation-y={-Math.PI/4} scale={[.17,5,1]} intensity={7}/>
            <Lightformer position={[0,2,-3]} scale={[6,5,1]} intensity={2} color={nightMode?'#c79362':'#ffffff'}/>
            <Lightformer position={[-3,1,0]} rotation-y={Math.PI/2} scale={[2,6,1]} intensity={3.5} color={nightMode?'#ffcd93':'#ffffff'}/>
            <Lightformer position={[3,0,1]} rotation-y={-Math.PI/2} scale={[1,5,1]} intensity={3}/>
            <Lightformer position={[0,4,0]} rotation-x={Math.PI/2} scale={5} intensity={2}/>
          </Environment>
          <Suspense fallback={null}>
            <TeaModel {...{teaColor,steamOpacity,hasLemon,nightMode,added,stirred,poured,squeezed,ready}}/>
            <ContactShadows frames={1} position={[0,-.0005,0]} scale={.29} blur={2.5} opacity={.55} far={.08} resolution={256}/>
          </Suspense>
          <TeaCamera request={request} cancel={()=>setManual(true)}/>
        </Canvas>
        <div className="views" role="group" aria-label="Çay kamera açısı">
          {presets.map(({name},index)=><button key={name} aria-pressed={!manual&&request.index===index}
            onClick={()=>{focus({index});setManual(false)}}>{name}</button>)}
        </div>
        <small><Rotate3D/>{loaded?'Çevirmek için sürükle':'Model yükleniyor…'}</small>
      </TeaSceneBoundary>
    </div>
    <div className="details">
      <h2>Türk Çayı<span>{price} ₺</span></h2>
      <div className="extras">
        <button disabled={!loaded||busy||mixing} onClick={onPour}>Çay doldur</button>
        {hasLemon&&<button disabled={!loaded||busy||mixing} onClick={onSqueezeLemon}>Limon sık</button>}
        <button disabled={busy} aria-pressed={hasLemon} onClick={()=>setHasLemon(v=>!v)}><Citrus/>Limon</button>
        <button aria-pressed={nightMode} onClick={()=>setNightMode(v=>!v)}><Moon/>Kafe modu</button>
      </div>
      <div className="row">Çay rengi
        <div className="palette">
          {palette.map(({name,hex})=><button key={hex} style={{background:hex}} aria-label={name} title={name}
            aria-pressed={teaColor===hex} onClick={()=>setTeaColor(hex)}>{teaColor===hex&&<Check/>}</button>)}
          <label className="picker" style={palette.some(p=>p.hex===teaColor)?{}:{background:teaColor,color:'white'}}>
            <Pipette/><input type="color" aria-label="Özel çay rengi" value={teaColor} onChange={e=>setTeaColor(e.target.value)}/>
          </label>
        </div>
      </div>
      <label className="row">Buhar yoğunluğu
        <input type="range" min="0" max="1" step=".01" value={steamOpacity} onChange={e=>setSteamOpacity(+e.target.value)}
          style={{backgroundSize:steamOpacity*100+'% 100%'}}/>
      </label>
      <div className="actions">
        <button className="draw" disabled={!loaded||mixing||busy} onClick={addSugar}><Blend/>{mixing?'Karışıyor…':'Şeker & karıştır'}</button>
        <button className="add" disabled={!loaded} onClick={()=>{added.current=performance.now();onAdd()}}><Plus/>Sepete Ekle</button>
      </div>
    </div>
  </article>
}
