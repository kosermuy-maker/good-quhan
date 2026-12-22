// Copy the frame synchronously, before WebGL discards the back buffer.
export async function souvenir(canvas, night) {
  const copy=document.createElement('canvas')
  copy.width=canvas.width
  copy.height=canvas.height
  const ctx=copy.getContext('2d')
  ctx.drawImage(canvas,0,0)
  ctx.globalCompositeOperation='destination-over'
  const bay=canvas.closest('.study-model').querySelector('.bay-sky')
  if(bay)ctx.drawImage(bay,0,0,copy.width,copy.height)
  const sky=canvas.closest('.study-model').querySelector('.study-model-sky svg')
  if(sky){
    const clone=sky.cloneNode(true)
    const style=getComputedStyle(sky)
    const source=new XMLSerializer().serializeToString(clone).replace(/var\((--[\w-]+)\)/g,(_,k)=>style.getPropertyValue(k))
    const img=new Image()
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(source)
    try{await img.decode();ctx.drawImage(img,0,0,copy.width,copy.height)}catch{/* keep the sky wash */}
  }
  const wash=ctx.createLinearGradient(0,0,0,copy.height)
  wash.addColorStop(0,night?'#46537d':'#91c8de')
  wash.addColorStop(.6,night?'#a9aacb':'#ffe5ba')
  wash.addColorStop(1,night?'#434d78':'#71adc9')
  ctx.fillStyle=wash
  ctx.fillRect(0,0,copy.width,copy.height)
  copy.toBlob(blob=>{
    if(!blob)return
    const a=document.createElement('a')
    a.download='月光小屋-'+Date.now()+'.png'
    a.href=URL.createObjectURL(blob)
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  })
}
