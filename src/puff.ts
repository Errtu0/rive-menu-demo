export function pulse(start:number) {
  const age = (performance.now()-start)/1500
  return age >= 1 ? 0 : Math.min(1,age*10,(1-age)*4)
}

