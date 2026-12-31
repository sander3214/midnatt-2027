// All positions are proportional to one square portrait. The two edges share
// the same contour so the photographs meet exactly until the pull starts.
let reveal
function revealMarkup(index){
 return `<div class="reveal" data-state="loading">
 <h3>Miks ${index+1}</h3>
 <div class="theatre">
  <div class="portrait"></div><div class="portrait"></div>
  <canvas aria-hidden="true"></canvas><div class="message" role="status">Henter miksen …</div>
 </div>
 <div class="bar"><div class="actions controls"><button disabled>Vis fasit</button></div>
 ${paging()}</div></div>`
}
function stopReveal(){
 if(!reveal)return
 cancelAnimationFrame(reveal.frame)
 reveal.observer.disconnect()
 reveal.morphs?.forEach(m=>m?.dispose())
 reveal=null
}
async function setupReveal(index){
 const stage=$('.theatre'),canvas=stage.querySelector('canvas')
 // Per-round crop offsets (x%, y%, rotation, zoom) are used only in the split.
 const crops=index===0?[[-2.2,-4,-3,.16],[-12,-5,5,.32]]:[[0,0,0,.08],[0,0,0,.08]]
 const r=reveal={crops,stage,canvas,ctx:canvas.getContext('2d'),faces:[...stage.querySelectorAll('.portrait')],
  root:$('.reveal'),controls:$('.controls'),message:$('.message'),t:0,frame:0}
 r.observer=new ResizeObserver(()=>{
  r.width=stage.clientWidth
  const scale=Math.min(devicePixelRatio,1.25,1600/r.width)
  canvas.width=Math.round(canvas.clientWidth*scale)
  canvas.height=Math.round(canvas.clientHeight*scale)
  r.size=Math.floor(Math.min(stage.clientHeight*.95,stage.clientWidth*.446))
  r.intro=Math.min(stage.clientHeight*.95,stage.clientWidth*.92)/r.size
  stage.style.setProperty('--size',r.size+'px')
  drawReveal(r,r.t)
 })
 r.observer.observe(stage)
 const load=async id=>{
  const img=new Image()
  img.src=await unlock(id)
  await img.decode()
  return img
 }
 const id='m'+(counts.order?.[index]??index)
 try{
  const mix=await load(id)
  if(reveal!==r)return
  mix.alt='Miks '+(index+1)
  r.faces[0].append(mix)
  const copy=mix.cloneNode();copy.alt=''
  r.faces[1].append(copy)
  r.message.textContent=''
  if(index>=counts.mixes){
   r.bonus=true
   setControls('ready',btn('Vis fasit','reveal',true))
   return
  }
  const [portraits,marks]=await Promise.all([
   Promise.all([load(id+'a0'),load(id+'a1')]),
   index===0?fits[0]:decryptAsset(id+'fit').then(data=>JSON.parse(new TextDecoder().decode(data))).catch(()=>null)
  ])
  if(reveal!==r)return
  portraits.forEach((img,i)=>{
   img.className='source';img.alt='Person '+(i+1)
   r.faces[i].append(img)
  })
  r.morphs=portraits.map((img,i)=>{
   try{return makeMorph(r.faces[i],mix,img,marks,i)}
   catch(error){console.warn('Using portrait fallback',error.message);return null}
  })
  resetReveal()
 }catch{
  if(reveal!==r)return
  r.message.textContent='Kunne ikke åpne bildene. Sjekk at du bruker hele festlenken.'
  r.controls.innerHTML=btn('Prøv igjen','mix')
 }
}
function setControls(state,html){
 const r=reveal,focused=r.controls.contains(document.activeElement)
 r.root.dataset.state=state
 r.controls.innerHTML=html
 if(focused)r.controls.firstElementChild.focus({preventScroll:true})
}
function resetReveal(){
 const r=reveal
 if(!r.faces[0].querySelector('.source'))return start(round)
 cancelAnimationFrame(r.frame)
 drawReveal(r,0)
 setControls('ready',btn('Vis fasit','reveal',true))
}
function finishReveal(){
 const r=reveal
 cancelAnimationFrame(r.frame)
 drawReveal(r,1)
 setControls('done',btn('Vis miksen','mix')+btn('Spill av igjen','reveal',true))
}
async function bonusAnswer(r){
 const id='m'+(counts.order?.[round]??round)
 r.controls.firstElementChild.disabled=true
 try{
  const [src,bytes]=await Promise.all([unlock(id+'a0'),decryptAsset(id+'name')])
  const guest=new Image()
  guest.alt='Gjesten i miksen'
  guest.src=src
  await guest.decode()
  if(reveal!==r)return
  const name=document.createElement('strong')
  name.className='celebrity'
  name.textContent=JSON.parse(new TextDecoder().decode(bytes))
  guest.className='guest'
  r.stage.replaceChildren(guest,name)
  r.observer.disconnect()
  setControls('done',btn('Vis miksen','retry',true))
 }catch{
  if(reveal===r)r.controls.innerHTML=btn('Prøv igjen','reveal')
 }
}
function playReveal(){
 const r=reveal
 if(r.bonus)return bonusAnswer(r)
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return finishReveal()
 setControls('running',btn('Hopp over','skip'))
 // Drop excess wall time after a missed frame instead of jumping over the split.
 let previous=performance.now(),elapsed=0
 function animate(now){
  if(reveal!==r)return
  elapsed+=Math.max(0,Math.min(34,now-previous))
  previous=now
  const t=elapsed/5250
  if(t>=1)return finishReveal()
  drawReveal(r,t)
  r.frame=requestAnimationFrame(animate)
 }
 animate(previous)
}
function ease(t,a,b){
 const v=Math.max(0,Math.min(1,(t-a)/(b-a)))
 return v*v*(3-2*v)
}
function drawReveal(r,t){
 r.t=t
 if(!r.size)return
 const pull=ease(t,.35,.85),settle=ease(t,.85,.98)
 const travel=.555*pull-.017*settle
 const bloom=Math.sin(Math.PI*pull)
 const scale=r.intro+(1-r.intro)*pull+.018*Math.sin(Math.PI*ease(t,0,.5))-.035*bloom
 const open=ease(t,.365,.845)
 r.faces.forEach((face,i)=>{
  const side=i?1:-1
  const appearance=ease(t,i ? .12 : .025,i ? .63 : .54)
  const shape=.16*ease(t,.02,.38)+.84*ease(t,.36,.84)
  r.morphs?.[i]?.draw(appearance,shape,side*bloom*.35)
  face.style.visibility=i&&t===0?'hidden':'visible'
  face.style.transform='translateX('+side*travel*100+'%) rotateY('+(-side*12*bloom)+'deg) rotateZ('+(side*1.4*bloom)+'deg) scale('+scale+')'
  // Keep one continuous contour while the inner cheeks and ears emerge.
  const feather=.145*(1-ease(t,.30,.56))
  face.style.maskImage=i&&feather?'linear-gradient(94deg, transparent '+(50-feather*100)+'%, black '+(50+feather*100)+'%)':'none'
  if(t>0&&open<1){
   const edge=i?'100%':'0%',points=[]
   for(let k=0;k<=32;k++){
    const y=k/32
    const curve=(.50-y)*.034+.009*Math.sin(y*12)
    const bow=.09*bloom*Math.sin(Math.PI*y)
    const x=(.5+curve)*(1-open)+(1-i)*open-side*(bow+.003+feather*1.3)
    points.push((100*x)+'% '+(y*100)+'%')
   }
   face.style.clipPath='polygon('+edge+' 0,'+points.join(',')+','+edge+' 100%)'
  }else face.style.clipPath='none'
  const img=face.querySelector('.source')
  if(img){
   img.style.opacity=r.morphs?.[i]&&!r.morphs[i].lost()?(shape>=1?'1':'0'):appearance
   img.setAttribute('aria-hidden',t<1)
   face.firstChild.setAttribute('aria-hidden',t===1||i===1)
   // Move from an eye-aligned crop to the unmodified square crop.
   const align=r.morphs?.[i]&&!r.morphs[i].lost()?0:1-open,[x,y,angle,zoom]=r.crops[i]
   img.style.transform='translate('+x*align+'%,'+y*align+'%) rotate('+angle*align+'deg) scale('+(1+zoom*align)+')'
  }
 })
 const c=r.ctx,w=r.canvas.width,h=r.canvas.height
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h)
 if(t===0)return
 const unit=r.size*w/r.width
 c.setTransform(unit,0,0,unit,w/2,h/2)
 c.globalCompositeOperation='lighter'
 // A restrained rim of light follows the moving silhouettes.
 const shine=Math.sin(Math.PI*ease(t,.28,.72))
 if(shine>0){
  for(const sign of [-1,1]){
   const x=sign*travel+scale*(.5-open*.5-.5)*sign
   const y=sign*(ease(t,.28,.72)-.5)*scale
   glint(c,x,y,.084,shine*.86)
  }
 }
 // Seeded ballistic paths keep sparks stable at any frame rate.
 for(let j=1;j<=130&&t<1;j++){
  const f=(j*.618034)%1
  const age=(t-.445-.14*f)/(.21+.19*((j*.317)%1))
  if(age<=0||age>=1)continue
  const velocity=.12+((j*.4127)%1)*1.08
  const angle=j*2.39996
  const x=Math.cos(angle)*velocity*age
  const y=(f-.5)*.77+Math.sin(angle)*velocity*age*.69+.26*age*age
  const alpha=Math.sin(Math.PI*Math.sqrt(age))
  c.globalAlpha=alpha;c.fillStyle=j%3?'#ffb446':'#fff6d1'
  const radius=.001+.003*((j*.791)%1)
  c.fillRect(x,y,radius,radius*1.45)
  if(j%13===0)glint(c,x,y,.022,alpha)
 }
 c.globalAlpha=1
 const star=ease(t,.68,.82)
 if(star)glint(c,0,0,.035+.042*Math.sin(Math.PI*star),star)
}
function glint(c,x,y,radius,opacity){
 c.save();c.globalAlpha=opacity;c.translate(x,y);c.scale(radius,radius)
 const glow=c.createRadialGradient(0,0,0,0,0,1)
 glow.addColorStop(0,'#fff7df');glow.addColorStop(.18,'#ffbe53aa');glow.addColorStop(1,'#ff851000')
 c.fillStyle=glow;c.fillRect(-1,-1,2,2)
 c.fillStyle='#fff0bd'
 for(let k=0;k<4;k++){
  c.rotate(Math.PI/2);c.beginPath();c.moveTo(-.2,0);c.quadraticCurveTo(0,-.08,0,-1)
  c.quadraticCurveTo(0,-.08,.2,0);c.fill()
 }
 c.restore()
}
