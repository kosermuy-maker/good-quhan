import * as T from 'three'
import { FLOWERS } from '../../data/greenhouse.js'

const {sin,cos,PI,pow}=Math
const tau=PI*2
const point=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const radial=(a,r,h)=>point(r*cos(a),h,r*sin(a))

// Parametric sheets share one indexed mesh. Local y is the axis of a flower.
export function moonFlower(key,level=4,variant=0,animate=false) {
  const vertices=[], colors=[], indices=[]
  const folded=animate && level===4 ? [] : null
  const tint=FLOWERS[key]?.colors[variant] ?? '#c1db90'
  function sheet(rows,cols,color,position,contrast=.38,star=false,fold=null) {
    const start=vertices.length/3, c=new T.Color(color)
    for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++){
      const t=i/rows,u=j/cols
      const p=position(t,u)
      vertices.push(p.x,p.y,p.z)
      if(folded){
        const bud=fold ? fold(p,t) : p
        folded.push(bud.x,bud.y,bud.z)
      }
      const shade=1-contrast*(1-t)+.09*cos(u*tau)
      const vein=star ? (.14+.61*(1-t))*pow(Math.max(0,cos(5*tau*u)),8)+.22*(1-t)**3 : 0
      colors.push(c.r*shade+vein,c.g*shade+vein,c.b*shade+vein)
      if(i && j){
        const k=start+i*(cols+1)+j
        indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)
      }
    }
  }
  function oval(o,r,h,c){
    // Small pollen tips and lavender buds occupy only a few screen pixels.
    const small = r < .03
    sheet(small?4:6,small?6:9,c,(t,u)=>radial(u*tau,r*sin(PI*t),-h*cos(PI*t)).add(o),
      .38,false,p=>p.clone().lerp(o,.52))
  }
  function stem(a,b,r=.012){
    const axis=b.clone().sub(a)
    const q=new T.Quaternion().setFromUnitVectors(point(0,1),axis.clone().normalize())
    sheet(1,6,'#77a460',(t,u)=>radial(u*tau,r*(1-.25*t),axis.length()*t).applyQuaternion(q).add(a))
  }
  function leaf(base,a,len,width,rise,curve){
    sheet(10,6,key==='lavender'?'#89b69e':a%2>1?'#81b55f':'#549663',(t,u)=>{
      const side=2*u-1
      const w=width*pow(sin(PI*t),key==='iris'?.95:.65)
      return radial(a,len*t,rise*t+curve*sin(PI*t)+w*Math.abs(side)*.32)
        .add(radial(a+PI/2,w*side,0)).add(base)
    },.55)
  }
  function floret(o,normal,r,n,width,lift,c=tint,offset=0,drop=0){
    const q=new T.Quaternion().setFromUnitVectors(point(0,1),normal.clone().normalize())
    const axis=normal.clone().normalize()
    for(let i=0;i<n;i++){
      const a=i*tau/n+offset
      sheet(r<.1?4:10,6,c,(t,u)=>{
        const side=u*2-1
        const notch=key==='primrose'?.15*Math.exp(-side*side*16)*t**4:0
        const w=width*pow(sin(PI*t**1.5),.58)
        const h=lift*t+drop*sin(PI*t)+w*(.23*side**2+.09*side)+.045*sin(a*3)*t
        return radial(a,t-notch,h).add(radial(a+PI/2,w*side,0)).multiplyScalar(r).applyQuaternion(q).add(o)
      },.46,false,(p,t)=>p.clone().lerp(o,.74).addScaledVector(axis,r*t*.8))
    }
  }
  function trumpet(o,size,bell){
    sheet(12,bell?40:80,tint,(t,u)=>{
      const a=u*tau, ripple=cos(a*5)
      const radius=bell ? .32*sin(t*PI*.78)+.115*t**7 : .09+.88*t**2*(1+.105*ripple)
      const y=bell ? -t+.07*ripple*t**7 : .85*t+.07*ripple*t**5
      return radial(a,size*radius,size*y).applyAxisAngle(point(1),bell?0:.64).add(o)
    },.32,!bell,(p,t)=>p.clone().lerp(o,.65).addScaledVector(
      bell ? point(0,-1) : point(0,cos(.64),sin(.64)),size*t*.58))
    if(bell) oval(o.clone().add(point(0,-size,0)),size*.11,size*.16,'#f6c356')
    else for(let i=0;i<5;i++){
      const tip=radial(i*tau/5,.085*size,.55*size).applyAxisAngle(point(1),.64).add(o)
      stem(o,tip,.002)
      oval(tip,.006,.01,'#ffe591')
    }
  }
  const origin=point()
  const slender=['iris','lavender','hyacinth'].includes(key)
  if(!level) oval(point(0,.027),.062,.05,'#e6ba78')
  else {
    const leaves=level===1?2:slender?11:7
    for(let i=0;i<leaves;i++){
      const a=level===1?i*PI:i*2.4
      const scale=level===1?.45:level===2?.78:1
      leaf(origin,a,scale*(.28+.1*sin(i*4)),scale*(slender?.034:.098),
        scale*((slender?.54:.27)+.14*cos(i*3)),.13*scale)
    }
    if(level===1) stem(origin,point(0,.16))
    if(level>=3){
      const stems=({lavender:9,hyacinth:2,lily:3,hydrangea:1,rose:3,iris:3})[key]??5
      for(let i=0;i<stems;i++){
        const a=i*2.4
        const top=radial(a,i===0?0:.21+i*.018,.78-(i===0?0:.12+.1*sin(i*4)))
        if(key==='hyacinth'||key==='lavender') top.y-=.18
        stem(origin,top)
        for(let j=0;j<3;j++) leaf(top.clone().multiplyScalar(.28+j*.18),a+j*2.8,
          .19,slender?.022:.065,.12,.055)
        const normal=radial(a,.52,.85)
        normal.z+=.48
        normal.normalize()
        if(level===3){
          oval(top,.052,.102,tint)
          for(let k=0;k<4;k++) leaf(top.clone().add(point(0,-.08)),k*PI/2,.048,.023,.12,.01)
        } else if(key==='lily'){
          let prev=top
          for(let k=1;k<=5;k++){
            const hook=radial(a,.071*k,.22*sin(k*.48)).add(top)
            stem(prev,hook,.007)
            const bud=hook.clone().add(point(0,-.05,0))
            stem(hook,bud,.004)
            trumpet(bud,.126-.008*k,true)
            prev=hook
          }
        } else if(key==='hydrangea'){
          for(let k=0;k<74;k++){
            const y=1-k/58, dir=radial(k*2.4,Math.sqrt(1-y*y),y)
            const o=top.clone().addScaledVector(dir,.286)
            stem(top,o,.005)
            floret(o,dir,.078,4,.58,.27,k%4?tint:'#d4caff',k)
            oval(o,.015,.014,'#fff4ca')
          }
        } else if(key==='lavender'||key==='hyacinth'){
          const small=key==='lavender'
          stem(top,top.clone().add(point(0,.34)),.008)
          for(let k=0;k<26;k++){
            const dir=radial(k*2.4,1,.42)
            const r=(small?.029:.067)*(1-k/74)
            const o=top.clone().add(point(0,k*.013)).addScaledVector(dir,r*.76)
            if(small) oval(o,r,r*1.42,k%4?tint:'#cfbcff')
            else floret(o,dir,r,6,.33,.71,tint,k)
          }
        } else if(key==='moon') trumpet(top,.176,false)
        else if(key==='rose'){
          for(let k=0;k<5;k++) floret(top,normal,.173-k*.029,6-k%3,.76,.62+k*.68,tint,k*.64,-.19)
          oval(top.clone().addScaledVector(normal,.115),.031,.038,tint)
        } else if(key==='iris'){
          floret(top,normal,.205,3,.48,-.38,tint,0,.43)
          floret(top,normal,.119,3,.52,1.64,tint,PI/3)
          floret(top,normal,.117,3,.13,.55,'#ffcf64',0,.32)
        } else {
          const daisy=key==='daisy'
          floret(top,normal,.157,daisy?17:4,daisy?.143:.73,daisy?.14:.47,tint,i,.07)
          oval(top.clone().addScaledVector(normal,.025),daisy?.049:.027,.04,'#ffb536')
          for(let k=0;k<10;k++) oval(radial(k*2.4,.026,.006*sin(k)).add(top).addScaledVector(normal,.056),.009,.012,'#ffdb67')
        }
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  if(folded) geo.morphAttributes.position=[new T.Float32BufferAttribute(folded,3)]
  geo.computeVertexNormals()
  return new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
    roughness:.72,emissive:key==='moon'?0x162e63:0x0d0910}))
}
