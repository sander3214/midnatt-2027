import fs from 'node:fs'
import {randomBytes,createCipheriv} from 'node:crypto'
const file='private/key'
if(!fs.existsSync(file)) fs.writeFileSync(file,randomBytes(32),{mode:0o600})
const key=fs.readFileSync(file)
const dir=process.env.HOME+'/.t3/userdata/attachments/'
const source=id=>/^guest[0-9]+$/.test(id)?'private/'+id+'.png':dir+fs.readdirSync(dir).find(n=>n.endsWith('.png')&&n.includes('-'+id+'-'))
const {mixes,products,people=[],order}=JSON.parse(fs.readFileSync('private/assets.json'))
const bonus=fs.existsSync('private/bonus.json')?JSON.parse(fs.readFileSync('private/bonus.json')):[]
const pairs=new Set(mixes.map(pair=>pair.slice().sort().join(':')))
if(pairs.size!==mixes.length||mixes.some(pair=>pair.length!==2||pair[0]===pair[1]))throw Error('Duplicate or invalid mix pair')
function encrypt(path,name){
 if(fs.existsSync("docs/"+name+".bin") && !process.argv.includes("--replace") && !process.argv.includes("--replace="+name))return
 const nonce=randomBytes(12), cipher=createCipheriv('aes-256-gcm',key,nonce)
 const bytes=Buffer.concat([nonce,cipher.update(Buffer.isBuffer(path)?path:fs.readFileSync(path)),cipher.final(),cipher.getAuthTag()])
 fs.writeFileSync('docs/'+name+'.bin',bytes)
}
// Keep existing encrypted URLs stable when inserting rounds before the bonus.
const slots=order??Array.from({length:mixes.length+bonus.length},(_,i)=>i)
if(slots.length!==mixes.length+bonus.length||new Set(slots).size!==slots.length)throw Error('Invalid round order')
mixes.forEach((pair,index)=>{
 const i=slots[index]
 encrypt('private/mix'+(i+1)+'.png','m'+i)
 const fit='private/fit'+(i+1)+'.json'
 if(fs.existsSync(fit))encrypt(fit,'m'+i+'fit')
 pair.forEach((id,j)=>encrypt(source(id),'m'+i+'a'+j))
})
bonus.forEach(([id,name],j)=>{
 const i=slots[mixes.length+j]
 encrypt('private/mix'+(i+1)+'.png','m'+i)
 encrypt(source(id),'m'+i+'a0')
 encrypt(Buffer.from(JSON.stringify(name).padEnd(128)),'m'+i+'name')
})
products.forEach((id,i)=>encrypt(source(id),'p'+i))
const guests=JSON.parse(fs.readFileSync('private/guests.json'))
if(new Set(guests).size!==guests.length||guests.length<2||people.some(([,name])=>!guests.includes(name)))throw Error('Check guest list')
encrypt(Buffer.from(JSON.stringify(guests)),'guests')
people.forEach(([id,answer],i)=>{
 encrypt(source(id),'g'+i)
 encrypt(Buffer.from(JSON.stringify(answer).padEnd(128)),'g'+i+'a')
})
fs.writeFileSync('docs/counts.json',JSON.stringify({order:slots,mixes:mixes.length,bonus:bonus.length,products:products.length,people:people.length}))
fs.writeFileSync('private/festlenke.txt','https://sander3214.github.io/midnatt-2027/#'+key.toString('base64url'),{mode:0o600})
