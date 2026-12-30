import { lazy, Suspense, useState } from 'react'
import { Coffee, Layers, ShoppingBag, Utensils, Wind, LayoutGrid } from 'lucide-react'
import { RuntimeLoader } from '@rive-app/react-canvas'
import wasm from '@rive-app/canvas/rive.wasm?url'
import RiveMenuCard, { type Product } from './RiveMenuCard'
import './App.css'

const Shisha3DCard = lazy(() => import("./Shisha3DCard"))
const Tea3DCard = lazy(() => import("./Tea3DCard"))

RuntimeLoader.setWasmUrl(wasm)

const categories = [['Tümü', LayoutGrid], ['İçecekler', Coffee], ['Yiyecekler', Utensils], ['Nargile', Wind]] as const
const products: Product[] = [
  { id:'hot-coffee', name:'Sıcak Kahve', price:120, category:1, machine:'CoffeeSM',
    color:'cupColor', label:'Fincan rengi', palette:['#df6841','#346b5a','#7399ce','#eab452','#343740'], range:'steamOpacity' },
  { id:'iced-coffee', name:'Buzlu Kahve', price:145, category:1, machine:'IcedCoffeeSM',
    color:'drinkColor', label:'İçecek rengi', palette:['#b97743','#69412e','#e7b77e','#91aa67','#e49299'], toggle:'iceVisible' },
  { id:'burger', name:'Cheeseburger', price:285, category:2, machine:'BurgerSM',
    toggle:'cheeseVisible', range:'steamOpacity' },
  { id:'tea', name:'Türk Çayı', price:45, category:1, machine:'TeaSM',
    color:'teaColor', label:'Çay rengi', palette:['#bd310e','#741409','#e28019','#82ac36','#c53c65'], names:['Kırmızı çay','Demli','Açık çay','Yeşil oralet','Kuşburnu'], range:'steamOpacity' },
  { id:'shisha', name:'Nargile', price:450, category:3, machine:'ShishaSM',
    color:'bottleColor', label:'Şişe rengi', palette:['#308d86','#477acd','#9c73bf','#d36a57','#343740'], range:'smokeOpacity' },
]

export default function App() {
  const [show3D, set3D] = useState(false)
  const [category, select] = useState(0)
  const [count, setCount] = useState(0)
  return <>
    <header><div className="wrap">
      <div className="brand"><span><Coffee size={23}/></span>Mola</div>
      <div className="bag" role="status"><ShoppingBag/>Sepetim <b>{count}</b></div>
    </div></header>
    <main className="wrap">
      <div className="intro">
        <div><h1>QR Menü</h1><small><Layers/>{show3D ? '2 model · 2,99 MB' : '5 animasyon · 115 KB'}</small></div>
        <nav hidden={show3D} aria-label="Kategoriler">{categories.map(([name, Icon], index) =>
          <button key={name} aria-pressed={category===index} onClick={()=>select(index)}><Icon/>{name}</button>)}</nav>
      </div>
      <div className="modes" role="group" aria-label="Önizleme">
        <button aria-pressed={!show3D} onClick={()=>set3D(false)}>2.5D Rive</button>
        <button aria-pressed={show3D} onClick={()=>set3D(true)}>3D GLB</button>
      </div>
      {show3D && <section className="glb-grid" aria-label="3D modeller">
        <Suspense fallback={<div role="status">3D nargile yükleniyor…</div>}>
          <Shisha3DCard price={products.find(p=>p.id==='shisha')!.price} onAdd={()=>setCount(n=>n+1)}/>
        </Suspense>
        <Suspense fallback={<div role="status">3D çay yükleniyor…</div>}>
          <Tea3DCard price={products.find(p=>p.id==='tea')!.price} onAdd={()=>setCount(n=>n+1)}/>
        </Suspense>
      </section>}
      <section hidden={show3D}>{products.map(product =>
        <RiveMenuCard key={product.id} product={product} hidden={!!category && category!==product.category} onAdd={()=>setCount(n=>n+1)}/>
      )}</section>
    </main>
  </>
}
