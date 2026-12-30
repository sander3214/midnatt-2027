const panel=$('#play')
const rules=[
'Alle skriver 2–3 lapper om noe pinlig eller overraskende som skjedde i 2026. Bland lappene, les én høyt og pek samtidig. De som peker feil, drikker. Blir du avslørt av over halvparten, drikker du også.',
'Skriv ned to navn hver. Også de som er mikset, får gjette. Ett riktig navn gir 1 poeng, begge gir 2. Den som har færrest poeng etter runden, drikker.',
'To deltakere får 60 sekunder hver. Finn på navn og pris, selg produktet og avslutt med et slagord. Publikum kårer vinneren med applaus. Taperen drikker.',
'Velg personen som sendte bildet og én bløffer. Begge forteller hvordan de kjenner personen på bildet. Publikum får tre spørsmål og peker så samtidig. Lurer bløfferen flertallet, deler bløfferen ut 3 slurker. Ellers drikker bløfferen.'
]
let game=-1,round=0,phase=0,end=0,left=0,counts={mixes:1,products:6}
const extras=[[],[],[],[]],cache=new Map()
const pad=n=>String(n).padStart(2,'0')
function tick(){
 const t=Math.ceil((Date.parse('2027-01-01T00:00:00+01:00')-Date.now())/1000)
 $('#clock').textContent=t>0?[Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(pad).join(':'):'2027'
 $('#until').textContent=t>0?'TIL MIDNATT':'GODT NYTT ÅR!'
 if(end){
  left=Math.max(0,Math.ceil((end-Date.now())/1000))
  if(!left){end=0;phase++;render()}
  else $('#time').textContent=left
 }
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
cards.forEach((el,i)=>control(el,games[i],()=>{game=i;start(0)}))
function fit(){
 const narrow=matchMedia('(max-aspect-ratio:1/1)').matches
 $('.scene svg').setAttribute('viewBox',narrow?'0 0 1440 1710':'0 0 1440 810')
 cards.forEach((el,i)=>el.setAttribute('transform',narrow?
 'translate('+(390+i%2*660)+' '+(510+Math.floor(i/2)*558)+') scale(2)':
 'translate('+(224+i*331)+' 494)'))
}
fit();addEventListener('resize',fit)
fetch('counts.json',{cache:'no-store'}).then(r=>r.json()).then(data=>counts=data).catch(()=>{})
async function unlock(id){
 if(cache.has(id))return cache.get(id)
 const secret=location.hash.slice(1).replaceAll('-','+').replaceAll('_','/')
 const raw=Uint8Array.from(atob(secret),x=>x.charCodeAt(0))
 const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
 const res=await fetch(id+'.bin')
 if(!res.ok)throw Error()
 const bytes=new Uint8Array(await res.arrayBuffer())
 const image=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))
 const url=URL.createObjectURL(new Blob([image],{type:'image/png'}))
 cache.set(id,url);return url
}
const photo=id=>'<span data-photo="'+id+'">Henter bilde …</span>'
function loadPhotos(){
 panel.querySelectorAll('[data-photo]').forEach(async el=>{
  try{
   const id=el.dataset.photo,img=new Image()
   img.alt='Rundebilde'
   img.src=id.startsWith('blob:')?id:await unlock(id)
   await img.decode();el.replaceWith(img)
  }catch{el.textContent='Bildet kunne ikke åpnes. Bruk hele festlenken og prøv igjen.'}
 })
}
const btn=(text,action,primary=false)=>`<button data-do="${action}" class="${primary?'primary':''}">${text}</button>`
const actions=(...items)=>'<div class="actions">'+items.join('')+'</div>'
function start(n){round=n;phase=0;end=left=0;render();scrollTo(0,0)}
function home(){
 end=0;game=-1;panel.hidden=true;panel.innerHTML=''
 document.body.classList.remove('playing');$('.scene').inert=false
}
const total=()=>game===1?counts.mixes:game===2?counts.products+extras[2].length:extras[3].length
function paging(){
 return actions(round?btn('← Forrige','prev'):'',round+1<total()?btn('Neste →','next'):btn('Til menyen','home'))
}
let scores=JSON.parse(sessionStorage.getItem('midnatt-scores')||'[]')
function scoreBoard(){
 return '<details open><summary>Poengtavle</summary><div id="scores"></div><form><input required maxlength="25" placeholder="Navn" aria-label="Navn"> <button>Legg til</button></form></details>'
}
function updateScores(){
 sessionStorage.setItem('midnatt-scores',JSON.stringify(scores))
 $('#scores').replaceChildren(...scores.map((s,i)=>{
  const row=document.createElement('div');row.className='row'
  row.innerHTML='<span></span>'+[0,1,2].map(n=>btn(n+' p','score-'+i+'-'+n,s.points[round]===n)).join('')+btn('Fjern','remove-'+i)
  row.firstChild.textContent=s.name+' · '+s.points.reduce((a,b)=>a+b,0)+' p'
  return row
 }))
}
panel.onsubmit=e=>{
 e.preventDefault();const name=$('form input').value.trim()
 if(name){scores.push({name,points:[]});updateScores();e.target.reset()}
}
function content(){
 if(game===0)return '<h3>Lapp '+(round+1)+'</h3><p>'+['Les lappen høyt. Klar til å peke?','Pek nå!','Den som skrev lappen, rekker opp hånden.'][phase]+'</p>'+actions(btn(['Alle klare','Avslør forfatteren','Neste lapp'][phase],phase===2?'next':'advance',true))
 if(game===1){
 const id='m'+round
 return '<h3>Miks '+(round+1)+'</h3>'+(phase?'<div class="pair">'+photo(id+'a0')+' '+photo(id+'a1')+'</div>':photo(id))+
 actions(btn(phase?'Vis miksen':'Vis fasit','toggle',true))+paging()+(phase?scoreBoard():'')
 }
 const upload='<details '+(!total()?'open':'')+'><summary>Legg til bilder</summary><p>Velg ett eller flere bilder. De brukes bare i denne fanen frem til du laster siden på nytt.</p><input type="file" accept="image/*" multiple></details>'
 if(!total())return upload
 const image=game===2&&round<counts.products?'p'+round:extras[game][round-(game===2?counts.products:0)]
 let body='<div class="stage"><div>'+photo(image)+'</div><div><p>Runde '+(round+1)+' av '+total()+'</p>'
 if(game===2){
 body+=phase===2?'<h3>Hvem får mest applaus?</h3>':
 '<p>Selger '+(phase+1)+' · Avslutt med et slagord!</p><div id="time">'+(left||60)+'</div>'+
 actions(btn(end?'Pause':left?'Fortsett':'Start 60 sekunder','timer',true),btn('Nullstill','reset'),btn(phase?'Til avstemning':'Neste selger','advance'))
 }else{
 body+='<h3>'+(['Fortell hver deres historie','Spørsmål 1 av 3','Spørsmål 2 av 3','Spørsmål 3 av 3','Pek på den dere tror på!','Den som kjenner personen, rekker opp hånden.'][phase])+'</h3>'
 if(phase<5)body+=actions(btn(['Start spørsmål','Neste spørsmål','Neste spørsmål','Stem nå','Avslør svaret'][phase],'advance',true))
 }
 return body+paging()+'</div></div>'+upload
}
function render(){
 document.body.classList.add('playing');$('.scene').inert=true;panel.hidden=false
 panel.innerHTML='<nav>'+btn('← Alle leker','home')+'<strong>✦　MIDNATT 2027　✦</strong>'+btn('Fullskjerm','full')+'</nav><h1>'+games[game]+'</h1><details '+(game===0?'open':'')+'><summary>Spilleregler</summary><p>'+rules[game]+'</p></details><article>'+content()+'</article>'
 loadPhotos();if($('#scores'))updateScores()
}
panel.onchange=e=>{
 if(e.target.type!=='file')return
 const first=total()
 for(const f of e.target.files)if(f.type.startsWith('image/'))extras[game].push(URL.createObjectURL(f))
 if(total()>first)start(first)
}
panel.onclick=e=>{
 const action=e.target.dataset.do
 if(!action)return
 const [op,i,n]=action.split('-')
 switch(op){
 case 'score':scores[i].points[round]=+n;return updateScores()
 case 'remove':if(confirm('Fjerne denne spilleren og poengene?'))scores.splice(i,1);return updateScores()
 case 'home':return home()
 case 'full':return fullscreen()
 case 'prev':return start(round-1)
 case 'next':return start(round+1)
 case 'toggle':phase=1-phase;break
 case 'advance':phase++;end=left=0;break
 case 'reset':end=left=0;break
 case 'timer':end=end?0:Date.now()+(left||60)*1000;break
 }
 render()
}
