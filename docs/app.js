const panel=$('#play')
const rules=[
'Alle skriver 2–3 lapper om noe pinlig eller overraskende som skjedde i 2026. Bland lappene, les én høyt og pek samtidig. De som peker feil, drikker. Blir du avslørt av over halvparten, drikker du også.',
'Skriv ned to navn hver og før poengene på papir. Også de som er mikset, får gjette. Ett riktig navn gir 1 poeng, begge gir 2. Den som har færrest poeng etter runden, drikker.',
'To deltakere deler to minutter per produkt. Finn på navn og pris, selg produktet og avslutt med et slagord. Publikum kårer vinneren med applaus. Taperen drikker.',
'To navn vises før hver runde. Én kjenner personen på bildet, den andre bløffer. Dere har to minutter til å fortelle hvordan dere kjenner personen på bildet. Publikum får tre spørsmål og peker så samtidig. Lurer bløfferen flertallet, deler bløfferen ut 3 slurker. Ellers drikker bløfferen.'
]
let game=-1,round=0,phase=0,timer=0,counts={"order":[0,1,2,3,4,5,6,7,8,9,10,16,17,11,12,13,14,15],"mixes":13,"bonus":5,"products":6,"people":5}
const extras=[[],[],[],[]],cache=new Map()
const pad=n=>String(n).padStart(2,'0')
function tick(){
 const t=Math.ceil((Date.parse('2027-01-01T00:00:00+01:00')-Date.now())/1000)
 $('#clock').textContent=t>0?[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(pad).join(':'):'2027'
 $('#until').textContent=t>0?'TIL MIDNATT':'GODT NYTT ÅR!'
}
tick();setInterval(tick,150)
function fullscreen(){
 if(document.fullscreenElement)document.exitFullscreen()
 else if(document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(()=>alert('Bruk fullskjerm i nettleseren.'))
 else alert('Bruk fullskjerm i nettleseren.')
}
function control(el,label,fn){
 el.setAttribute('role','button');el.setAttribute('tabindex','0');el.setAttribute('aria-label',label)
 el.onclick=fn;el.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();fn()}}
}
control($('#full'),'Fullskjerm',fullscreen)
const cards=[...document.querySelectorAll('#goldmenu>g')]
cards.forEach((el,i)=>control(el,games[i],()=>{game=i;intro()}))
function fit(){
 const narrow=matchMedia('(max-aspect-ratio:1/1)').matches
 $('.scene svg').setAttribute('viewBox',narrow?'0 0 1440 1710':'0 0 1440 810')
 cards.forEach((el,i)=>el.setAttribute('transform',narrow?
 'translate('+(390+i%2*660)+' '+(510+Math.floor(i/2)*558)+') scale(2)':
 'translate('+(224+i*331)+' 494)'))
}
fit();addEventListener('resize',fit)
fetch('counts.json?v=8',{cache:'no-store'}).then(r=>r.json()).then(data=>Object.assign(counts,data)).catch(()=>{})
async function decryptAsset(id){
 const secret=location.hash.slice(1).replaceAll('-','+').replaceAll('_','/')
 const raw=Uint8Array.from(atob(secret),x=>x.charCodeAt(0))
 const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
 const res=await fetch(id+'.bin',id==='guests'?{cache:'no-store'}:{})
 if(!res.ok)throw Error()
 const bytes=new Uint8Array(await res.arrayBuffer())
 return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))
}
async function unlock(id){
 if(cache.has(id))return cache.get(id)
 const image=await decryptAsset(id)
 const url=URL.createObjectURL(new Blob([image],{type:'image/png'}))
 cache.set(id,url);return url
}
const btn=(text,action,primary=false)=>`<button data-do="${action}" class="${primary?'primary':''}">${text}</button>`
const actions=(...items)=>'<div class="actions">'+items.join('')+'</div>'
function icon(action,label,path){
 return `<button class="icon" data-do="${action}" title="${label}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`
}
const nav='<nav>'+icon('home','Alle leker','M20 12H4m7-7-7 7 7 7')+icon('full','Fullskjerm','M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6')+'</nav>'
const total=()=>game===1?counts.mixes+counts.bonus:game===2?counts.products+extras[2].length:counts.people+extras[3].length
function stopGame(){
 clearInterval(timer)
 stopReveal()
}
function show(layout,html){
 stopGame()
 document.body.classList.add('playing')
 $('.scene').inert=true
 panel.hidden=false
 panel.className=layout
 panel.innerHTML=nav+html
 scrollTo(0,0)
}
function home(){
 stopGame()
 game=-1;panel.hidden=true;panel.innerHTML='';panel.className=''
 document.body.classList.remove('playing');$('.scene').inert=false
}
const localOwners=new Map()
let guests
async function readPrivate(id){
 return JSON.parse(new TextDecoder().decode(await decryptAsset(id)))
}
async function loadGuests(){
 return guests??=await readPrivate('guests')
}
async function setupOwner(select){
 try{
  const names=await loadGuests()
  if(!select.isConnected)return
  for(const name of names)select.add(new Option(name,name))
 }catch{
  select.options[0].textContent='Åpne hele festlenken for å hente navn'
 }
}
function intro(){
 const upload=game>=2?`<details ${total()?'':'open'}><summary>Legg til bilder</summary>
 <p>Velg ett eller flere bilder. De blir bare i denne fanen til du laster siden på nytt.</p>
 ${game===3?'<p>Velg hvem som kjenner personen før du legger til bilder fra samme gjest.</p><select aria-label="Hvem kjenner personen?"><option value="">Velg gjest</option></select>':''}
 <input aria-label="Velg bilder" ${game===3?'disabled':''} type="file"  accept="image/*" multiple></details>
 <small>${total()} ${total()===1?'bilde klart':'bilder klare'}</small>`:''
 show('intro',`<small>✦　 MIDNATT 2027　 ✦</small><h1>${games[game]}</h1>
 <article><small>SPILLEREGLER</small><p>${rules[game]}</p>${upload}
 ${actions(game===3&&!total()?'<button disabled>Start</button>':btn('Start','start',true),game===1&&counts.bonus?btn('Start kjendismiks','bonus'):'')}</article>`)
 if(game===3)setupOwner(panel.querySelector('select'))
}
function paging(){
 return (round||round+1<total())?actions(round?btn('← Forrige','prev'):'',round+1<total()?btn('Neste →','next'):''):''
}
function start(n){
 round=n;phase=0
 if(game===3)return callPlayers()
 if(game===0)return note()
 if(game===1){
  show('faces',revealMarkup(round))
  setupReveal(round)
 }else timedRound()
}
function note(){
 const text=['Les lappen høyt. Klar til å peke?','Pek nå!','Den som skrev lappen, rekker opp hånden.'][phase]
 show('notes','<h3>Lapp '+(round+1)+'</h3><p>'+text+'</p>'+actions(btn(['Alle klare','Avslør forfatteren','Neste lapp'][phase],phase===2?'next':'advance',true)))
}
function picture(n){
 const included=game===2?counts.products:counts.people
 return n<included?(game===2?'p':'g')+n:extras[game][n-included]
}
function ownerOf(id){
 return localOwners.get(id)??readPrivate(id+'a')
}
function drawPair(names,owner){
 const others=names.filter(name=>name!==owner)
 if(!others.length||!names.includes(owner))throw Error('Missing guest')
 const other=others[Math.floor(Math.random()*others.length)]
 return Math.random()<.5?[owner,other]:[other,owner]
}
async function callPlayers(){
 const id=picture(round)
 show('lineup','<section aria-live="polite">Trekker deltakere …</section>')
 const stage=panel.querySelector('section')
 try{
  const [names,owner]=await Promise.all([loadGuests(),ownerOf(id)])
  if(!stage.isConnected)return
  const pair=drawPair(names,owner)
  stage.innerHTML=`<small>RUNDE ${round+1} AV ${total()}</small>
   <p>Kom frem!</p><h1><span></span><i> &amp; </i><span></span></h1>
   ${actions(btn('Begge er klare','ready',true))}`
  stage.querySelectorAll('span').forEach((el,i)=>el.textContent=pair[i])
  if(!id.startsWith('blob:'))unlock(id).catch(()=>{})
 }catch{
  stage.innerHTML='<p>Kunne ikke hente deltakerne. Sjekk at du bruker hele festlenken.</p>'+actions(btn('Prøv igjen','retry'))
 }
}
async function timedRound(){
 const id=picture(round),cue=game===2?'PITCH!':'FORTELL!'
 show('screen','<div class="slide"></div><div class="cue" role="status"><span>Henter bilde …</span></div>')
 const slide=$('.slide'),overlay=$('.cue')
 const img=new Image()
 img.alt=game===2?'Produkt '+(round+1):'Person '+(round+1)
 try{
  img.src=id.startsWith('blob:')?id:await unlock(id)
  await img.decode()
 }catch{
  overlay.innerHTML='<p>Kunne ikke åpne bildet. Kontroller festlenken eller velg et annet bilde.</p>'+actions(btn('Prøv igjen','retry'),btn('Til oppsett','intro'))
  return
 }
 if(!slide.isConnected)return
 slide.append(img)
 const next=round+1<total()?btn('Neste →','next',true):btn('Avslutt','intro',true)
 const answer=game===3?btn('Vis fasit','answer'):''
 const began=performance.now()
 let last=-1
 function update(){
  const elapsed=performance.now()-began
  const step=Math.floor(elapsed/1000)
  if(step===last)return
  last=step
  if(step<4){
   overlay.innerHTML='<b>'+(step===3?cue:3-step)+'</b>'
   return
  }
  if(overlay.isConnected){
   overlay.remove()
   panel.insertAdjacentHTML('beforeend','<footer><time id="time" role="timer"></time>'+answer+next+'</footer>')
   if(round+1<total()&&!picture(round+1).startsWith('blob:'))unlock(picture(round+1)).catch(()=>{})
  }
  const left=Math.max(0,124-step)
  $('#time').textContent=pad(Math.floor(left/60))+':'+pad(left%60)
  $('#time').classList.toggle('low',left<=10)
  if(!left)clearInterval(timer)
 }
 update()
 timer=setInterval(update,40)
}
async function showAnswer(button){
 const slide=$('.slide')
 button.disabled=true
 try{
  const owner=await ownerOf(picture(round))
  if(!slide.isConnected)return
  const label=document.createElement('strong')
  label.className='answer'
  label.setAttribute('role','status')
  label.textContent=owner+' kjenner personen!'
  slide.append(label)
  clearInterval(timer)
  button.remove()
 }catch{
  button.disabled=false
  button.textContent='Prøv fasit igjen'
 }
}
panel.onchange=e=>{
 if(e.target.matches('select')){
  panel.querySelector('input[type=file]').disabled=!e.target.value
  return
 }
 if(e.target.type!=='file')return
 for(const f of e.target.files)if(f.type.startsWith('image/')){
  const url=URL.createObjectURL(f)
  if(game===3)localOwners.set(url,panel.querySelector('select').value)
  extras[game].push(url)
 }
 intro()
}
panel.onclick=e=>{
 switch(e.target.closest('button')?.dataset.do){
 case 'ready':return timedRound()
 case 'answer':return showAnswer(e.target.closest('button'))
 case 'bonus':return start(counts.mixes)
 case 'start':return start(0)
 case 'intro':return intro()
 case 'retry':return start(round)
 case 'reveal':return playReveal()
 case 'skip':return finishReveal()
 case 'mix':return resetReveal()
 case 'home':return home()
 case 'full':return fullscreen()
 case 'prev':return start(round-1)
 case 'next':return start(round+1)
 case 'advance':phase++;return note()
 }
}
