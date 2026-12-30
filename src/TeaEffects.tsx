import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, Group, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, Object3D, Quaternion, Shape, Vector3 } from 'three'

const SURFACE = .091
const RIM = .104
const clamp = (x:number) => MathUtils.clamp(x,0,1)
const ease = (x:number) => MathUtils.smoothstep(clamp(x),0,1)

function steamTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(32,32,1,32,32,32)
  g.addColorStop(0,'rgba(255,255,255,.92)')
  g.addColorStop(.4,'rgba(255,255,255,.5)')
  g.addColorStop(1,'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0,0,64,64)
  return new CanvasTexture(canvas)
}

function wedge(radius:number,start:number,end:number,inner=0) {
  const shape = new Shape()
  shape.moveTo(inner*Math.cos(start),inner*Math.sin(start))
  shape.lineTo(radius*Math.cos(start),radius*Math.sin(start))
  shape.absarc(0,0,radius,start,end,false)
  shape.lineTo(inner*Math.cos(end),inner*Math.sin(end))
  if(inner>0) shape.absarc(0,0,inner,end,start,true)
  else shape.lineTo(0,0)
  shape.closePath()
  return shape
}

function Lemon({active,squeezed}:{active:boolean,squeezed:RefObject<number>}) {
  const group = useRef<Group>(null!)
  const progress = useRef(0)
  const shapes = useMemo(()=>({
    rind:wedge(.018,0,Math.PI,.0164),
    pith:wedge(.0165,0,Math.PI,.0152),
    segments:Array.from({length:8},(_,i)=>{
      const start=i*Math.PI/8+.019, end=(i+1)*Math.PI/8-.019
      const shape=wedge(.01535,start,end,.0016)
      // Leave a slot in the two central lobes for the rolled rim.
      if(i===3||i===4){
        const sign=i===3?1:-1
        const lobe=new Shape()
        lobe.moveTo(sign*.00165,.0008)
        lobe.lineTo(sign*.00165,.005)
        lobe.lineTo(sign*.00045,.006)
        lobe.absarc(0,0,.01535,i===3?end:start,i===3?start:end,i===3)
        lobe.closePath()
        return lobe
      }
      return shape
    })
  }),[])
  useFrame((_,dt)=>{
    progress.current=MathUtils.damp(progress.current,active?1:0,7,dt)
    const p=progress.current
    group.current.visible=p>.004
    group.current.position.set(.0338+(1-p)*.014,RIM-.003+(1-p)*.05,0)
    group.current.rotation.z=-.05+(1-p)*.7
    const k=Math.sin(Math.PI*clamp((performance.now()-squeezed.current)/740))**2
    group.current.scale.setScalar(Math.max(.001,ease(p)))
    group.current.scale.x*=1-.32*k
    group.current.position.x-=.014*k
    group.current.position.y+=.013*k
  })
  return <group ref={group} visible={false} rotation-y={.25}>
    <mesh position-z={-.00135}>
      <extrudeGeometry args={[shapes.rind,{depth:.0027,bevelSize:.00018,bevelThickness:.00015,bevelSegments:2,curveSegments:24}]}/>
      <meshStandardMaterial color="#e99800" roughness={.5}/>
    </mesh>
    <mesh position-z={-.0013}>
      <extrudeGeometry args={[shapes.pith,{depth:.0026,bevelEnabled:false}]}/>
      <meshStandardMaterial color="#fff4ba"/>
    </mesh>
    <mesh position-z={-.0012}>
      <extrudeGeometry args={[shapes.segments,{depth:.0024,bevelSize:.00009,bevelThickness:.00012,bevelSegments:2}]}/>
      <meshPhysicalMaterial color="#ffc400" transmission={.16} thickness={.0024} ior={1.36}
        roughness={.19} clearcoat={.55} clearcoatRoughness={.085}/>
    </mesh>
  </group>
}

export type TeaEffectProps = {
  steamOpacity:number, hasLemon:boolean, nightMode:boolean,
  poured:RefObject<number>, squeezed:RefObject<number>,
  added:RefObject<number>, stirred:RefObject<number>
}

export function TeaEffects({steamOpacity,hasLemon,nightMode,added,stirred,spoon,poured,squeezed,fluid}:TeaEffectProps & {spoon:Mesh,fluid:Mesh}) {
  useSpoonMotion(spoon,stirred)
  const steam = useRef<InstancedMesh>(null!)
  const sugar = useRef<InstancedMesh>(null!)
  const droplets = useRef<InstancedMesh>(null!)
  const ripple = useRef<Mesh>(null!)
  const dummy=useMemo(()=>new Object3D(),[])
  const q=useMemo(()=>new Quaternion(),[])
  const texture=useMemo(()=>steamTexture(),[])
  const phase=useRef(0)
  useEffect(()=>()=>texture.dispose(),[texture])
  useFrame(({camera,clock},dt)=>{
    const age=(performance.now()-added.current)/1000
    const stirAge=(performance.now()-stirred.current)/1000
    const burst=.55*Math.sin(Math.PI*clamp((performance.now()-poured.current)/2600))+Math.exp(-Math.max(0,age)*2.6)
    const stirring=stirAge>.65 && stirAge<2.8 ? Math.sin(Math.PI*clamp((stirAge-.65)/2.15)) : 0
    phase.current+=dt*(.31+burst*.42+stirring*.2)
    steam.current.parent!.getWorldQuaternion(q)
    dummy.quaternion.copy(q.invert()).multiply(camera.quaternion)
    for(let i=0;i<32;i++){
      const t=(phase.current*(1+(i%5)*.045)+i/32)%1
      const angle=i*2.399+clock.elapsedTime*.95
      const size=(.009+.023*t)*(1+burst*.42)*Math.sin(Math.PI*t)**.6
      dummy.position.set(.013*Math.cos(angle)+.016*t*Math.sin(5*t+angle),RIM+.004+t*(.07+.023*burst),.013*Math.sin(angle)+.009*t*Math.cos(angle))
      dummy.scale.set(size,size*1.35,1)
      dummy.updateMatrix()
      steam.current.setMatrixAt(i,dummy.matrix)
    }
    steam.current.instanceMatrix.needsUpdate=true
    ;(steam.current.material as MeshBasicMaterial).opacity=.15*steamOpacity+.18*burst+.07*stirring
    sugar.current.visible=stirAge<.95
    for(let i=0;i<2;i++){
      const t=clamp((stirAge-i*.10)/.38)
      const melt=1-ease((stirAge-.42-i*.10)/.42)
      dummy.position.set(i===0?-.007:.009,SURFACE+.072*(1-t*t)-.023*ease((stirAge-.38-i*.10)/.43),i===0?.003:-.005)
      dummy.rotation.set(i+.6*t,t*2+i,.5+t)
      dummy.scale.setScalar(stirAge>=i*.10?.007*melt:0)
      dummy.updateMatrix()
      sugar.current.setMatrixAt(i,dummy.matrix)
    }
    sugar.current.instanceMatrix.needsUpdate=true
    const wave=clamp((stirAge-.38)/.58)
    const waveStrength=Math.sin(Math.PI*wave)
    ripple.current.visible=waveStrength>.005
    ripple.current.scale.setScalar(.24+.72*wave)
    ;(ripple.current.material as MeshBasicMaterial).opacity=.60*waveStrength
    droplets.current.visible=stirAge>=.38 && stirAge<.8
    for(let i=0;i<8;i++){
      const t=clamp((stirAge-.38-(i%2)*.08)/.31)
      const r=.004+.018*t
      dummy.position.set(r*Math.cos(i*2.4),SURFACE+.055*t*(1-t),r*Math.sin(i*2.4))
      dummy.quaternion.identity()
      dummy.scale.setScalar(.0012*Math.sin(Math.PI*t))
      dummy.updateMatrix()
      droplets.current.setMatrixAt(i,dummy.matrix)
    }
    droplets.current.instanceMatrix.needsUpdate=true
  })
  return <>
    <instancedMesh ref={steam} args={[undefined,undefined,32]} frustumCulled={false} renderOrder={12}>
      <planeGeometry/><meshBasicMaterial map={texture} transparent depthWrite={false} color={nightMode?'#fff5df':'#8c8178'}/>
    </instancedMesh>
    <instancedMesh ref={sugar} args={[undefined,undefined,2]} frustumCulled={false} visible={false}>
      <boxGeometry/><meshStandardMaterial color="#fffdf3" roughness={.94}/>
    </instancedMesh>
    <mesh ref={ripple} rotation-x={-Math.PI/2} position={[0,SURFACE+.00055,0]} visible={false} renderOrder={8}>
      <ringGeometry args={[.023,.024,48]}/><meshBasicMaterial color="#ffd18a" transparent depthWrite={false} side={2}/>
    </mesh>
    <instancedMesh ref={droplets} args={[undefined,undefined,8]} frustumCulled={false} visible={false}>
      <sphereGeometry args={[1,8,6]}/><meshPhysicalMaterial color="#b76a2a" roughness={.12} clearcoat={1}/>
    </instancedMesh>
    <Lemon active={hasLemon} squeezed={squeezed}/>
    <Pour fluid={fluid} poured={poured} squeezed={squeezed}/>
  </>
}

// Animate the named GLB mesh. Spoon geometry extends down from the handle origin.
function useSpoonMotion(spoon:Mesh, stirred:RefObject<number>) {
  const rest=useMemo(()=>({position:spoon.position.clone(),rotation:spoon.quaternion.clone()}),[spoon])
  const p=useMemo(()=>new Vector3(),[])
  const upright=useMemo(()=>new Quaternion(),[])
  const tilted=useMemo(()=>new Quaternion(),[])
  const yAxis=useMemo(()=>new Vector3(0,1,0),[])
  const zAxis=useMemo(()=>new Vector3(0,0,1),[])
  const lift=useMemo(()=>new Vector3(.048,.215,-.015),[])
  const above=useMemo(()=>new Vector3(0,.215,0),[])
  const inside=useMemo(()=>new Vector3(0,.153,0),[])
  useFrame(()=>{
    const t=(performance.now()-stirred.current)/1000
    if(t>=3.65){
      spoon.position.copy(rest.position)
      spoon.quaternion.copy(rest.rotation)
      return
    }
    if(t<.52){
      const k=ease(t/.52)
      p.copy(rest.position).lerp(lift,k)
      spoon.quaternion.copy(rest.rotation).slerp(upright,k)
    }else if(t<.85){
      p.copy(lift).lerp(above,ease((t-.52)/.33))
      spoon.quaternion.copy(upright)
    }else if(t<1.17){
      p.copy(above).lerp(inside,ease((t-.85)/.32))
      spoon.quaternion.copy(upright)
    }else if(t<2.63){
      const k=(t-1.17)/1.46, angle=k*Math.PI*4
      const radius=.006*Math.sin(Math.PI*k)**2
      p.set(radius*Math.cos(angle),.153,radius*Math.sin(angle))
      spoon.quaternion.setFromAxisAngle(yAxis,-angle)
      tilted.setFromAxisAngle(zAxis,-.035*Math.sin(Math.PI*k))
      spoon.quaternion.multiply(tilted)
    }else if(t<3.12){
      p.copy(inside).lerp(above,ease((t-2.63)/.24)).lerp(lift,ease((t-2.87)/.25))
      spoon.quaternion.copy(upright)
    }else{
      const k=ease((t-3.12)/.53)
      p.copy(lift).lerp(rest.position,k)
      spoon.quaternion.copy(upright).slerp(rest.rotation,k)
    }
    spoon.position.copy(p)
  })
}

function Pour({fluid,poured,squeezed}:{fluid:Mesh,poured:RefObject<number>,squeezed:RefObject<number>}) {
  const stream=useRef<Mesh>(null!)
  const beads=useRef<InstancedMesh>(null!)
  const wave=useRef<Mesh>(null!)
  const dummy=useMemo(()=>new Object3D(),[])
  const source=useMemo(()=>fluid.geometry,[fluid])
  const geometry=useMemo(()=>source.clone(),[source])
  useEffect(()=>{
    Object.assign(fluid,{geometry})
    return ()=>{Object.assign(fluid,{geometry:source});geometry.dispose()}
  },[fluid,geometry,source])
  const profile=fluid.userData.profile as [number,number][]
  const stride=profile.length+6
  useFrame(({clock})=>{
    const t=(performance.now()-poured.current)/1000
    const squeeze=(performance.now()-squeezed.current)/1000
    const time=clock.elapsedTime
    const strength=ease((t-.35)/.2)*(1-ease((t-2.05)/.33))
    const level=SURFACE-.036*ease(t/.35)*(1-ease((t-.5)/1.8))
    const original=source.attributes.position
    const pos=geometry.attributes.position
    let j=1
    while(j<profile.length-1 && profile[j][1]<level) j++
    const [r0,y0]=profile[j-1], [r1,y1]=profile[j]
    const radius=r0+(r1-r0)*(level-y0)/(y1-y0)
    const full=profile[profile.length-1][0]
    // Fold unused wall rings onto the moving rim, keeping the meniscus intact.
    for(let i=0;i<pos.count;i++){
      const row=i%stride
      const x=original.getX(i),z=original.getZ(i),y=original.getY(i)
      if(row>profile.length){
        const scale=radius/full
        const height=(.00028+.0012*strength)*Math.sin(time*2.1+x*130+strength*time*3)*(1-Math.hypot(x,z)/full)
        pos.setXYZ(i,x*scale,level+y-SURFACE+height,z*scale)
      }else if(row && profile[row-1][1]>level){
        const scale=radius/profile[row-1][0]
        pos.setXYZ(i,x*scale,level,z*scale)
      }else pos.setXYZ(i,x,y,z)
    }
    Object.assign(pos,{needsUpdate:true})
    const length=(.197-level)*ease((t-.25)/.28)
    stream.current.visible=t>.25 && t<2.38
    stream.current.scale.set(strength,Math.max(.0001,length),strength)
    stream.current.position.y=.197-length/2
    wave.current.visible=strength>0
    wave.current.position.y=level+.0005
    wave.current.scale.setScalar(.006+.008*((time*2)%1))
    for(let i=0;i<23;i++){
      const a=i*2.4+time
      const phase=(time*.65+i*.37)%1
      if(i<3){
        const u=clamp((squeeze-.21-.105*i)/.34)
        dummy.position.set(.019-.012*u,.117-.027*u*u,(i-1)*.003)
        dummy.scale.setScalar(.0019*Math.sin(Math.PI*u))
      }else if(i<15){
        const r=.004+.009*phase
        dummy.position.set(r*Math.cos(a),level+.0002,r*Math.sin(a))
        dummy.scale.setScalar(.0016*strength*Math.sin(Math.PI*phase))
      }else{
        dummy.position.set(.011*Math.cos(a),level-.022*(1-phase),.011*Math.sin(a))
        dummy.scale.setScalar(.00065*Math.sin(Math.PI*phase))
      }
      dummy.updateMatrix()
      beads.current.setMatrixAt(i,dummy.matrix)
    }
    beads.current.instanceMatrix.needsUpdate=true
  })
  return <>
    <mesh ref={stream}>
      <cylinderGeometry args={[.0028,.0018,1,16,24]} onUpdate={g=>{
        const p=g.attributes.position
        for(let i=0;i<p.count;i++) p.setX(i,p.getX(i)-.023*(p.getY(i)+.5)**2)
        g.computeVertexNormals()
      }}/>
      <meshPhysicalMaterial color="#b34206" roughness={.05} clearcoat={1} transparent opacity={.88}/>
    </mesh>
    <mesh ref={wave} rotation-x={-Math.PI/2} renderOrder={7}>
      <ringGeometry args={[.91,1,40]}/><meshBasicMaterial transparent opacity={.44} color="#ffcd82" depthWrite={false}/>
    </mesh>
    <instancedMesh ref={beads} args={[undefined,undefined,23]} frustumCulled={false} renderOrder={6}>
      <sphereGeometry args={[1,8,6]}/><meshPhysicalMaterial color="#ffdf58" transparent opacity={.74} roughness={.09} clearcoat={1}/>
    </instancedMesh>
  </>
}
