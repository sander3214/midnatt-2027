import fs from 'node:fs'
import {randomBytes,createCipheriv} from 'node:crypto'
const file='private/key'
if(!fs.existsSync(file)) fs.writeFileSync(file,randomBytes(32),{mode:0o600})
const key=fs.readFileSync(file)
const dir=process.env.HOME+'/.t3/userdata/attachments/'
const source=id=>dir+fs.readdirSync(dir).find(n=>n.endsWith('.png')&&n.includes('-'+id+'-'))
const {mixes,products,people=[]}=JSON.parse(fs.readFileSync('private/assets.json'))
function encrypt(path,name){
 if(fs.existsSync("docs/"+name+".bin") && !process.argv.includes("--replace"))return
 const nonce=randomBytes(12), cipher=createCipheriv('aes-256-gcm',key,nonce)
 const bytes=Buffer.concat([nonce,cipher.update(Buffer.isBuffer(path)?path:fs.readFileSync(path)),cipher.final(),cipher.getAuthTag()])
 fs.writeFileSync('docs/'+name+'.bin',bytes)
}
mixes.forEach((pair,i)=>{
 encrypt('private/mix'+(i+1)+'.png','m'+i)
 pair.forEach((id,j)=>encrypt(source(id),'m'+i+'a'+j))
})
products.forEach((id,i)=>encrypt(source(id),'p'+i))
people.forEach(([id,answer],i)=>{
 encrypt(source(id),'g'+i)
 encrypt(Buffer.from(JSON.stringify(answer).padEnd(128)),'g'+i+'a')
})
fs.writeFileSync('docs/counts.json',JSON.stringify({mixes:mixes.length,products:products.length,people:people.length}))
fs.writeFileSync('private/festlenke.txt','https://sander3214.github.io/midnatt-2027/#'+key.toString('base64url'),{mode:0o600})
