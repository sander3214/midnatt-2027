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
 <div class="actions controls"><button disabled>Vis fasit</button></div>
 ${paging()}</div>`
}
function stopReveal(){
 if(!reveal)return
 cancelAnimationFrame(reveal.frame)
 reveal.observer.disconnect()
 reveal=null
}
async function setupReveal(index){
 const stage=$('.theatre'),canvas=stage.querySelector('canvas')
 // Per-round crop offsets (x%, y%, rotation, zoom) are used only in the split.
 const crops=index===0?[[-2.2,-4,-3,.16],[-12,-5,5,.32]]:[[0,0,0,.08],[0,0,0,.08]]
 const r=reveal={crops,stage,canvas,ctx:canvas.getContext('2d'),faces:[...stage.querySelectorAll('.portrait')],
  root:$('.reveal'),controls:$('.controls'),message:$('.message'),t:0,frame:0}
 r.observer=new ResizeObserver(()=>{
  const scale=Math.min(devicePixelRatio,2,2400/stage.clientWidth)
  canvas.width=Math.round(canvas.clientWidth*scale)
  canvas.height=Math.round(canvas.clientHeight*scale)
  r.size=r.faces[0].offsetWidth
  r.intro=parseFloat(getComputedStyle(r.root).getPropertyValue('--intro'))
  drawReveal(r,r.t)
 })
 r.observer.observe(stage)
 const load=async id=>{
  const img=new Image()
  img.src=await unlock(id)
  await img.decode()
  return img
 }
 const id='m'+index
 try{
  const mix=await load(id)
  if(reveal!==r)return
  mix.alt='Miks '+(index+1)
  r.faces[0].append(mix)
  const copy=mix.cloneNode();copy.alt=''
  r.faces[1].append(copy)
  r.message.textContent=''
  const portraits=await Promise.all([load(id+'a0'),load(id+'a1')])
  if(reveal!==r)return
  portraits.forEach((img,i)=>{
   img.className='source';img.alt='Person '+(i+1)
   r.faces[i].append(img)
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
function playReveal(){
 const r=reveal
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return finishReveal()
 setControls('running',btn('Hopp over','skip'))
 const startTime=performance.now()
 function animate(now){
  if(reveal!==r)return
  const t=Math.max(0,(now-startTime)/5100)
  if(t>=1)return finishReveal()
  drawReveal(r,t)
  r.frame=requestAnimationFrame(animate)
 }
 animate(startTime)
}
function ease(t,a,b){
 const v=Math.max(0,Math.min(1,(t-a)/(b-a)))
 return v*v*(3-2*v)
}
function seam(y){
 return .516-.048*y+.008*Math.sin(y*16)+.003*Math.sin(y*65)+.0015*Math.sin(y*138)
}
function drawReveal(r,t){
 r.t=t
 if(!r.size)return
 const pull=ease(t,.47,.79),settle=ease(t,.79,.94)
 const travel=.596*pull-.026*settle
 const bloom=Math.sin(Math.PI*pull)
 const scale=r.intro+(1-r.intro)*pull+.055*Math.sin(Math.PI*ease(t,0,.58))-.075*bloom
 const open=ease(t,.475,.805)
 const line=[]
 if(t>0&&open<1){
  for(let k=0;k<=80;k++){
   const y=k/80
   line.push([seam(y),y])
  }
 }
 r.faces.forEach((face,i)=>{
  const side=i?1:-1
  const appearance=ease(t,i ? .185 : .07,i ? .51 : .42)
  face.style.visibility=i&&t===0?'hidden':'visible'
  face.style.transform='translateX('+side*travel*100+'%) rotateY('+(-side*19*bloom)+'deg) rotateZ('+(side*3.5*bloom)+'deg) scale('+scale+')'
  if(line.length){
   const edge=i?'100%':'0%'
   const points=line.map(([x,y])=>((x+(1-i-x)*open)*100)+'% '+(y*100)+'%')
   face.style.clipPath='polygon('+edge+' 0,'+points.join(',')+','+edge+' 100%)'
  }else face.style.clipPath='none'
  const img=face.querySelector('.source')
  if(img){
   img.style.opacity=appearance
   img.setAttribute('aria-hidden',t<1)
   face.firstChild.setAttribute('aria-hidden',t===1||i===1)
   // Move from an eye-aligned crop to the unmodified square crop.
   const align=1-open,[x,y,angle,zoom]=r.crops[i]
   img.style.transform='translate('+x*align+'%,'+y*align+'%) rotate('+angle*align+'deg) scale('+(1+zoom*align)+')'
  }
 })
 const c=r.ctx,w=r.canvas.width,h=r.canvas.height
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h)
 if(t===0)return
 const unit=r.size*w/r.canvas.clientWidth
 c.setTransform(unit,0,0,unit,w/2,h/2)
 c.globalCompositeOperation='lighter'
 // A hot filament grows from the centre and releases the two prints.
 const length=ease(t,.035,.38),light=1-ease(t,.475,.65)
 if(light>0){
  c.save();c.scale(scale,scale)
  c.beginPath()
  for(let k=0;k<=100;k++){
   const y=.5+(k/100-.5)*length
   c.lineTo(seam(y)-.5,y-.5)
  }
  for(const [width,color,alpha] of [[.06,'#ff9427',.12],[.02,'#ffb446',.28],[.005,'#fff4c2',.95]]){
   c.lineWidth=width;c.strokeStyle=color;c.globalAlpha=alpha*light*ease(t,.03,.15);c.stroke()
  }
  for(const sign of [-1,1]){
   const y=.5+sign*length*.5
   glint(c,seam(y)-.5,y-.5,.105,Math.sin(length*Math.PI))
  }
  c.restore()
 }
 const flash=Math.sin(Math.PI*ease(t,.43,.624))
 if(flash>0)glint(c,0,0,.49,flash)
 // Seeded ballistic paths keep sparks stable at any frame rate.
 for(let j=1;j<=300&&t<1;j++){
  const f=(j*.618034)%1
  const age=(t-.445-.14*f)/(.21+.19*((j*.317)%1))
  if(age<=0||age>=1)continue
  const velocity=.18+((j*.4127)%1)*1.08
  const angle=j*2.39996
  const x=Math.cos(angle)*velocity*age
  const y=(f-.5)*.77+Math.sin(angle)*velocity*age*.69+.26*age*age
  const alpha=Math.sin(Math.PI*Math.sqrt(age))
  c.globalAlpha=alpha;c.fillStyle=j%3?'#ffb446':'#fff6d1'
  const radius=.002+.006*((j*.791)%1)
  c.fillRect(x,y,radius,radius*1.45)
  if(j%13===0)glint(c,x,y,.038,alpha)
 }
 c.globalAlpha=1
 const star=ease(t,.68,.82)
 if(star)glint(c,0,0,.062+.08*Math.sin(Math.PI*star),star)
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
