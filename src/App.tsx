import { useState } from 'react'
import { Coffee, Layers, ShoppingBag, Utensils, Wind, LayoutGrid } from 'lucide-react'
import { RuntimeLoader } from '@rive-app/react-canvas'
import wasm from '@rive-app/canvas/rive.wasm?url'
import RiveMenuCard, { type Product } from './RiveMenuCard'
import './App.css'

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
  const [category, select] = useState(0)
  const [count, setCount] = useState(0)
  return <>
    <header><div className="wrap">
      <div className="brand"><span><Coffee size={23}/></span>Mola</div>
      <div className="bag" role="status"><ShoppingBag/>Sepetim <b>{count}</b></div>
    </div></header>
    <main className="wrap">
      <div className="intro">
        <div><h1>QR Menü</h1><small><Layers/>5 animasyon <i/> 115 KB</small></div>
        <nav aria-label="Kategoriler">{categories.map(([name, Icon], index) =>
          <button key={name} aria-pressed={category===index} onClick={()=>select(index)}><Icon/>{name}</button>)}</nav>
      </div>
      <section>{products.map(product =>
        <RiveMenuCard key={product.id} product={product} hidden={!!category && category!==product.category} onAdd={()=>setCount(n=>n+1)}/>
      )}</section>
    </main>
  </>
}
