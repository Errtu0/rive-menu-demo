import { pulse } from './puff'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, CanvasTexture, Group, InstancedMesh, MathUtils, MeshBasicMaterial, Object3D, Sprite, type Texture } from 'three'

export type Effects = {
  hasHmd:boolean
  iceHose:boolean
  nightMode:boolean
  added:RefObject<number>
  puff:RefObject<number>
}

// Dimensions in metres, relative to the GLB origin at the base.
function vents() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'white'
  ctx.fillRect(0,0,1024,128)
  ctx.fillStyle = 'black'
  for(let i=0;i<16;i++){
    ctx.beginPath()
    ctx.roundRect(i*64+12,27,40,74,20)
    ctx.fill()
  }
  return new CanvasTexture(canvas)
}

export function Head({hasHmd,added,puff,texture,nightMode}:Effects & {texture:Texture}) {
  const cover = useRef<Group>(null!)
  const glow = useRef<Sprite>(null!)
  const hot = useRef<MeshBasicMaterial>(null!)
  const mask = useMemo(()=>vents(),[])
  useEffect(()=>()=>mask.dispose(),[mask])
  const openness = useRef(1)
  useFrame(({clock},dt)=>{
    const age = (performance.now()-added.current)/1000
    const lift = age < .57 ? Math.min(1,age*12,(.57-age)*5) : 0
    openness.current = MathUtils.damp(openness.current,hasHmd?0:1,9,dt)
    const open = openness.current
    cover.current.visible = open < .999
    cover.current.position.y = .445+.09*open+.083*lift
    cover.current.rotation.y = open*.8
    cover.current.scale.setScalar(1-MathUtils.smoothstep(open,.65,1))
    const heat = pulse(puff.current)+Math.max(0,1-Math.abs(age-.39)*4)
    hot.current.color.setRGB(1.7+heat*2,.14+.05*Math.sin(clock.elapsedTime*3),.006)
    glow.current.material.opacity = (nightMode?.65:.27)+heat*.15+.05*Math.sin(clock.elapsedTime*6)
    glow.current.scale.setScalar(.132+.005*Math.sin(clock.elapsedTime*8)+heat*.04)
  })
  return <>
    <sprite ref={glow} position={[0,.464,0]}>
      <spriteMaterial map={texture} color="#ff6a17" blending={AdditiveBlending} depthWrite={false}/>
    </sprite>
    <group ref={cover} visible={false}>
      <mesh position-y={.016}>
        <cylinderGeometry args={[.044,.045,.032,64,1,true]}/>
        <meshStandardMaterial color="#b1b2b0" metalness={.85} roughness={.31} alphaMap={mask} alphaTest={.5}/>
      </mesh>
      <mesh position-y={.016}>
        <cylinderGeometry args={[.041,.042,.029,64,1,true]}/>
        <meshBasicMaterial ref={hot} toneMapped={false}/>
      </mesh>
      <mesh position-y={.033}>
        <cylinderGeometry args={[.037,.045,.006,64]}/>
        <meshStandardMaterial color="#83888b" metalness={.82} roughness={.35}/>
      </mesh>
      <mesh position-y={.037}>
        <cylinderGeometry args={[.029,.031,.003,64]}/>
        <meshStandardMaterial color="#484948" metalness={.7}/>
      </mesh>
      <mesh position={[.035,.04,0]}>
        <boxGeometry args={[.048,.006,.012]}/>
        <meshStandardMaterial color="#272a2a" roughness={.65}/>
      </mesh>
    </group>
  </>
}

export function Particles({added,puff,iceHose,nightMode,smoke,texture,hasHmd}:Effects & {smoke:number,texture:Texture}) {
  const bubbles = useRef<InstancedMesh>(null!)
  const sparks = useRef<InstancedMesh>(null!)
  const cloud = useRef<InstancedMesh>(null!)
  const mist = useRef<InstancedMesh>(null!)
  const dummy = useMemo(()=>new Object3D(),[])
  const flow = useRef(0)
  const smokeFlow = useRef(0)
  const write = (mesh:InstancedMesh,i:number,x:number,y:number,z:number,size:number)=>{
    dummy.position.set(x,y,z)
    dummy.scale.setScalar(size)
    dummy.updateMatrix()
    mesh.setMatrixAt(i,dummy.matrix)
  }
  useFrame(({clock,camera},dt)=>{
    const time = clock.elapsedTime
    const age = (performance.now()-added.current)/1000
    const draw = pulse(puff.current)
    const burst = Math.max(0,1-Math.abs(age-.46)*2)
    flow.current += dt*(.34+draw*1.35)
    smokeFlow.current += dt*(.33+draw*.55+burst*.42)
    dummy.quaternion.identity()
    for(let i=0;i<54;i++){
      const t = (flow.current*(1+i%7*.07)+i*.618)%1
      const angle = i*2.4+.24*Math.sin(time*3+i)
      const r = .012+t*(.01+.004*(i%9))
      const size = (.001+.0018*(.5+.5*Math.sin(i*42)))*Math.sin(Math.PI*t)**.5
      write(bubbles.current,i,r*Math.cos(angle),.027+.027*t,r*Math.sin(angle),size*(i<12?1:draw))
    }
    bubbles.current.instanceMatrix.needsUpdate = true
    sparks.current.visible = age>=.36 && age<.87
    if(sparks.current.visible){
      for(let i=0;i<8;i++){
        const t = MathUtils.clamp((age-.36-i%3*.03)/.44,0,1)
        const r = .023+t*(.036+i%3*.012)
        write(sparks.current,i,r*Math.cos(i*2.4),.462+t*(1-t)*(.11+i%4*.035),r*Math.sin(i*2.4),.0017*Math.sin(Math.PI*t)**.4)
      }
      sparks.current.instanceMatrix.needsUpdate = true
    }
    dummy.quaternion.copy(cloud.current.parent!.quaternion).invert().multiply(camera.quaternion)
    for(let i=0;i<32;i++){
      const t = (smokeFlow.current*(1+.06*(i%5))+i/32)%1
      const phase = i*2.4+time*1.3
      const size = (.023+.064*t)*(1+.57*draw+.35*burst)*Math.sin(Math.PI*t)**.45
      write(cloud.current,i,.009*Math.cos(phase)+t*.028*Math.sin(phase+t*4),
        (hasHmd?.481:.469)+t*(.105+.04*draw),.012*Math.sin(phase),size)
    }
    cloud.current.instanceMatrix.needsUpdate = true
    ;(cloud.current.material as MeshBasicMaterial).opacity = .11*smoke+.19*draw+.14*burst
    if(iceHose){
      for(let i=0;i<18;i++){
        const t = (time*.43+i/18)%1
        const r = .033+.024*t
        write(mist.current,i,r*Math.sin(i*2.4),.158-.083*t,r*Math.cos(i*2.4),.048*Math.sin(Math.PI*t)**.5)
      }
      mist.current.instanceMatrix.needsUpdate = true
    }
  })
  return <>
    <instancedMesh ref={bubbles} args={[undefined,undefined,54]} frustumCulled={false} renderOrder={-1}>
      <sphereGeometry args={[1,10,7]}/>
      <meshStandardMaterial color="#dcffff" roughness={.1} transparent opacity={.63} depthWrite={false}/>
    </instancedMesh>
    <instancedMesh ref={sparks} args={[undefined,undefined,8]} frustumCulled={false}>
      <sphereGeometry args={[1,6,4]}/>
      <meshBasicMaterial color="#ff8b23" toneMapped={false}/>
    </instancedMesh>
    <instancedMesh ref={cloud} args={[undefined,undefined,32]} frustumCulled={false}>
      <planeGeometry/>
      <meshBasicMaterial map={texture} transparent depthWrite={false} color={nightMode?'#c3d1db':'#797774'}/>
    </instancedMesh>
    <instancedMesh ref={mist} visible={iceHose} args={[undefined,undefined,18]} frustumCulled={false}>
      <planeGeometry/>
      <meshBasicMaterial map={texture} transparent opacity={.28} depthWrite={false} color="#9bdfff"/>
    </instancedMesh>
  </>
}
