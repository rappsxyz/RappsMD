const enc=new TextEncoder();
const cors=o=>({"Access-Control-Allow-Origin":o,"Access-Control-Allow-Headers":"Content-Type, Authorization","Access-Control-Allow-Methods":"GET,POST,PUT,OPTIONS","Vary":"Origin"});
const reply=(d,s,o)=>new Response(JSON.stringify(d),{status:s,headers:{"Content-Type":"application/json; charset=utf-8",...cors(o)}});
function toB64(bytes){return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");}
function fromB64(s){return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));}
async function mac(secret,s){const k=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return toB64(await crypto.subtle.sign("HMAC",k,enc.encode(s)));}
async function passHash(pass,salt){const k=await crypto.subtle.importKey("raw",enc.encode(pass),"PBKDF2",false,["deriveBits"]);const b=await crypto.subtle.deriveBits({name:"PBKDF2",salt:fromB64(salt),iterations:210000,hash:"SHA-256"},k,256);return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");}
async function newPass(pass){const salt=toB64(crypto.getRandomValues(new Uint8Array(16)));return {salt,hash:await passHash(pass,salt),iterations:210000};}
function gh(env){return {Authorization:"Bearer "+env.GITHUB_TOKEN,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"RappsMD-Worker"};}
async function read(env,file){const u="https://api.github.com/repos/"+env.DB_OWNER+"/"+env.DB_REPO+"/contents/"+file;const r=await fetch(u,{headers:gh(env)});if(r.status===404)return [];if(!r.ok)throw Error("GitHub read failed "+r.status);const x=await r.json(),bin=atob(x.content.replace(/\n/g,""));return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0))));}
async function write(env,file,value){const u="https://api.github.com/repos/"+env.DB_OWNER+"/"+env.DB_REPO+"/contents/"+file;for(let n=0;n<4;n++){const g=await fetch(u,{headers:gh(env)});let sha;if(g.ok)sha=(await g.json()).sha;else if(g.status!==404)throw Error("GitHub metadata "+g.status);const bytes=enc.encode(JSON.stringify(value,null,2));let bin="";for(let i=0;i<bytes.length;i+=8192)bin+=String.fromCharCode(...bytes.subarray(i,i+8192));const p=await fetch(u,{method:"PUT",headers:{...gh(env),"Content-Type":"application/json"},body:JSON.stringify({message:"RappsMD database update: "+file,content:btoa(bin),branch:env.DB_BRANCH||"main",...(sha?{sha}:{})})});if(p.ok)return;if(p.status!==409&&p.status!==422)throw Error("GitHub write "+p.status);await new Promise(r=>setTimeout(r,200*(n+1)));}throw Error("Database sedang sibuk, coba lagi.");}
async function tokenFor(user,secret){const p=toB64(enc.encode(JSON.stringify({sub:user.id,exp:Date.now()+604800000})));return p+"."+await mac(secret,p);}
async function getUser(req,env){const t=(req.headers.get("Authorization")||"").replace(/^Bearer\s+/i,""),[p,s]=t.split(".");if(!p||!s||s!==await mac(env.APP_SECRET,p))return null;try{const v=JSON.parse(new TextDecoder().decode(fromB64(p)));if(v.exp<Date.now())return null;return (await read(env,"database/users.json")).find(x=>x.id===v.sub)||null;}catch{return null;}}
const safe=u=>({id:u.id,username:u.username,email:u.email,avatar:u.avatar||"",role:u.role||"member",createdAt:u.createdAt});
const uid=()=>crypto.randomUUID(),time=()=>new Date().toISOString();
const validName=s=>/^[a-zA-Z0-9_]{3,24}$/.test(s||"");
const can=(r,u)=>r&&(r.visibility==="public"||r.ownerId===u.id||(r.members||[]).includes(u.id));
export default {async fetch(req,env){
 const origin=req.headers.get("Origin")||"",allowed=(env.ALLOWED_ORIGINS||"").split(",").map(x=>x.trim()).filter(Boolean),o=allowed.includes(origin)?origin:(allowed[0]||"*");
 if(origin&&!allowed.includes(origin))return reply({error:"Origin not allowed"},403,o);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors(o)});
 try{
  if(!env.GITHUB_TOKEN||!env.DB_OWNER||!env.DB_REPO||!env.APP_SECRET)return reply({error:"Worker belum dikonfigurasi."},503,o);
  const url=new URL(req.url),path=url.pathname.replace(/\/$/,"")||"/";
  if(path==="/health")return reply({ok:true,service:"RappsMD API"},200,o);
  let rooms=await read(env,"database/rooms.json");
  if(!rooms.some(r=>r.id==="general")){rooms.push({id:"general",name:"general",description:"Obrolan umum komunitas RappsMD.",visibility:"public",ownerId:"system",members:[],createdAt:time()});await write(env,"database/rooms.json",rooms);}
  if(path==="/api/register"&&req.method==="POST"){
   const b=await req.json(),username=String(b.username||"").trim(),email=String(b.email||"").trim().toLowerCase(),password=String(b.password||"");
   if(!validName(username))return reply({error:"Username 3–24 karakter, gunakan huruf, angka, underscore."},400,o);
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>160)return reply({error:"Email tidak valid."},400,o);
   if(password.length<10||password.length>128)return reply({error:"Password harus 10–128 karakter."},400,o);
   const users=await read(env,"database/users.json");if(users.some(u=>u.username.toLowerCase()===username.toLowerCase()))return reply({error:"Username sudah digunakan."},409,o);if(users.some(u=>u.email===email))return reply({error:"Email sudah terdaftar."},409,o);
   const isAdmin=!!env.ADMIN_EMAIL&&email===env.ADMIN_EMAIL.trim().toLowerCase();const u={id:uid(),username,email,password:await newPass(password),role:isAdmin?"admin":"member",createdAt:time()};users.push(u);await write(env,"database/users.json",users);if(isAdmin){const general=rooms.find(r=>r.id==="general");if(general){general.ownerId=u.id;await write(env,"database/rooms.json",rooms);}}return reply({token:await tokenFor(u,env.APP_SECRET),user:safe(u)},201,o);
  }
  if(path==="/api/login"&&req.method==="POST"){
   const b=await req.json(),login=String(b.login||"").trim().toLowerCase(),password=String(b.password||""),users=await read(env,"database/users.json"),u=users.find(x=>x.email===login||x.username.toLowerCase()===login);
   if(!u?.password||await passHash(password,u.password.salt)!==u.password.hash)return reply({error:"Username/email atau password salah."},401,o);
   return reply({token:await tokenFor(u,env.APP_SECRET),user:safe(u)},200,o);
  }
  const user=await getUser(req,env);if(!user)return reply({error:"Silakan login kembali."},401,o);
  if(path==="/api/me"&&req.method==="GET")return reply({user:safe(user)},200,o);
  if(path==="/api/rooms"&&req.method==="GET")return reply({rooms:rooms.filter(r=>can(r,user)).map(r=>({...r,members:undefined,inviteCode:r.ownerId===user.id?r.inviteCode:undefined,isOwner:r.ownerId===user.id}))},200,o);
  if(path==="/api/rooms"&&req.method==="POST"){
   const b=await req.json(),name=String(b.name||"").trim(),visibility=b.visibility==="private"?"private":"public";if(name.length<2||name.length>40)return reply({error:"Nama room 2–40 karakter."},400,o);
   if(rooms.filter(r=>r.ownerId===user.id).length>=10)return reply({error:"Maksimal 10 room per akun."},429,o);
   const room={id:uid(),name,description:String(b.description||"Room komunitas RappsMD.").slice(0,140),visibility,ownerId:user.id,members:[user.id],inviteCode:visibility==="private"?crypto.randomUUID().replace(/-/g,"").slice(0,10).toUpperCase():null,createdAt:time()};rooms.push(room);await write(env,"database/rooms.json",rooms);return reply({room:{...room,isOwner:true}},201,o);
  }
  if(path==="/api/rooms/join"&&req.method==="POST"){const b=await req.json(),code=String(b.code||"").trim().toUpperCase(),r=rooms.find(x=>x.visibility==="private"&&x.inviteCode===code);if(!r)return reply({error:"Kode undangan tidak ditemukan."},404,o);r.members=[...new Set([...(r.members||[]),user.id])];await write(env,"database/rooms.json",rooms);return reply({room:{...r,isOwner:r.ownerId===user.id}},200,o);}
  const roomId=url.searchParams.get("room")||"general",room=rooms.find(r=>r.id===roomId);
  if(path==="/api/messages"&&req.method==="GET"){if(!can(room,user))return reply({error:"Kamu bukan anggota room."},403,o);const after=Number(url.searchParams.get("after")||0),msgs=await read(env,"database/messages.json");return reply({messages:msgs.filter(m=>m.roomId===roomId&&m.seq>after).slice(-100)},200,o);}
  if(path==="/api/messages"&&req.method==="POST"){if(!can(room,user))return reply({error:"Kamu bukan anggota room."},403,o);const b=await req.json(),content=String(b.content||"").trim();if(!content||content.length>1000)return reply({error:"Pesan harus 1–1000 karakter."},400,o);const msgs=await read(env,"database/messages.json"),m={id:uid(),seq:Date.now(),roomId,userId:user.id,username:user.username,content,createdAt:time()};msgs.push(m);if(msgs.length>10000)msgs.splice(0,msgs.length-10000);await write(env,"database/messages.json",msgs);return reply({message:m},201,o);}
  if(path==="/api/watch"&&req.method==="GET"){if(!can(room,user))return reply({error:"Kamu bukan anggota room."},403,o);const states=await read(env,"database/watchparty.json");return reply({state:states.find(s=>s.roomId===roomId)||null},200,o);}
  if(path==="/api/watch"&&req.method==="PUT"){if(!can(room,user))return reply({error:"Kamu bukan anggota room."},403,o);if(room.ownerId!==user.id)return reply({error:"Hanya host yang dapat mengatur video."},403,o);const b=await req.json(),videoId=String(b.videoId||"");if(videoId&&!/^[\w-]{11}$/.test(videoId))return reply({error:"Video ID tidak valid."},400,o);const states=await read(env,"database/watchparty.json"),state={roomId,videoId,currentTime:Math.max(0,Math.min(Number(b.currentTime)||0,86400)),isPlaying:!!b.isPlaying,updatedAt:time()};const i=states.findIndex(s=>s.roomId===roomId);if(i<0)states.push(state);else states[i]=state;await write(env,"database/watchparty.json",states);return reply({state},200,o);}
  return reply({error:"Endpoint tidak ditemukan."},404,o);
 }catch(e){return reply({error:e.message||"Internal error"},500,o);}
}};
