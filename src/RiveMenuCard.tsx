import { useEffect, useRef, useState } from 'react'
import { useRive } from '@rive-app/react-canvas'
import { Check, Pipette, Plus } from 'lucide-react'

export type Product = {
  id:string
  name:string
  price:number
  category:number
  machine:string
  range?:'steamOpacity'|'smokeOpacity'
  toggle?:'iceVisible'|'cheeseVisible'
  color?:'cupColor'|'drinkColor'|'teaColor'|'bottleColor'
  palette?:string[]
  names?:string[]
  label?:string
}

export default function RiveMenuCard({product:p, hidden, onAdd}:{
  product:Product, hidden:boolean, onAdd:()=>void
}) {
  const card = useRef<HTMLElement>(null)
  const [color, paint] = useState(p.palette?.[0] ?? '#000000')
  const [amount, adjust] = useState(0.8)
  const [enabled, toggle] = useState(true)
  const [error, fail] = useState(false)
  const [ready, setReady] = useState(false)
  const max = p.range==='smokeOpacity' ? 1 : 1.5
  const {rive, RiveComponent} = useRive({
    src:import.meta.env.BASE_URL+'animations/'+p.id+'.riv',
    stateMachines:p.machine, autoplay:false, autoBind:true,
    onLoadError:()=>fail(true),
  })
  const vm = rive?.viewModelInstance
  const add = vm?.trigger('onAddToCart')

  useEffect(()=>{
    if (!rive || !card.current) return
    let timer: number | undefined
    let revealed = false
    const observer = new IntersectionObserver(([entry])=>{
      window.clearTimeout(timer)
      if (!entry.isIntersecting) {
        rive.pause()
        return
      }
      rive.play(p.machine)
      if (!revealed) {
        timer = window.setTimeout(()=>{
          revealed = true
          setReady(true)
        }, 2500)
      }
    })
    observer.observe(card.current)
    return ()=>{
      observer.disconnect()
      window.clearTimeout(timer)
    }
  },[rive,p.machine])

  useEffect(()=>{
    if (!vm) return
    const rgb = parseInt(color.slice(1),16)
    if (p.color) vm.color(p.color)?.rgb(rgb>>16,(rgb>>8)&255,rgb&255)
    if (p.range) {
      const field = vm.number(p.range)
      if (field) field.value = amount
    }
    if (p.toggle) {
      const field = vm.boolean(p.toggle)
      if (field) field.value = enabled
    }
  },[vm,p,color,amount,enabled])

  return <article ref={card} hidden={hidden} aria-label={p.name}>
    <div className="stage" aria-busy={!ready && !error}>
      {error ? 'Animasyon yüklenemedi' : <>
        <div className="rive-layer"><RiveComponent/></div>
        {!ready && <span className="rive-spinner" role="status" aria-label="Animasyon yükleniyor"/>}
      </>}
    </div>
    <div className="details">
      <h2>{p.name}<span>{p.price} ₺</span></h2>
      {p.palette && <div className="row">{p.label}
        <div className="palette">{p.palette.map((hex,i)=>
          <button key={hex} style={{background:hex}} aria-label={p.names?.[i]??hex} title={p.names?.[i]??hex}
            aria-pressed={color===hex} onClick={()=>paint(hex)}>{color===hex && <Check/>}</button>)}
          <label className="picker" style={p.palette.includes(color)?{}:{background:color,color:'white'}}>
            <Pipette/><input aria-label="Özel renk" type="color" value={color} onChange={e=>paint(e.target.value)}/>
          </label>
        </div>
      </div>}
      {p.toggle && <label className="row">{p.toggle==='iceVisible'?'Buz':'Peynir'}
        <input type="checkbox" role="switch" checked={enabled} onChange={e=>toggle(e.target.checked)}/>
      </label>}
      {p.range && <label className="row">{max===1?'Duman':'Buhar'} yoğunluğu
        <input type="range" min="0" max={max} step="0.01" value={amount} onChange={e=>adjust(+e.target.value)}
          style={{backgroundSize:amount/max*100+'% 100%'}}/>
      </label>}
      <button className="add" disabled={!add} onClick={()=>{add?.trigger();onAdd()}}><Plus/>Sepete Ekle</button>
    </div>
  </article>
}
