/* 라라라 R.I.P. 서버 — 설치할 패키지 없이 Node.js 18 이상이면 실행됩니다.  node server.js */
'use strict';
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const E=require('./engine.js'),C=require('./content.js');
const PORT=+process.env.PORT||3000,DIR=process.env.DATA_DIR||path.join(__dirname,'data'),FILE=path.join(DIR,'state.json');
fs.mkdirSync(path.join(DIR,'backup'),{recursive:true});
let S;
if(fs.existsSync(FILE)){
  try{S=E.migrate(JSON.parse(fs.readFileSync(FILE,'utf8')),C)}
  catch(e){console.error('\n저장 파일을 읽지 못했어요. 덮어쓰지 않도록 멈춥니다:',FILE,'\ndata/backup 안의 가장 최근 파일을 state.json 으로 복사한 뒤 다시 실행해 주세요.\n');process.exit(1)}
}else{S=E.create(C);if(process.env.GM_CODE)S.users[0].code=process.env.GM_CODE.trim().toUpperCase()}
S.sess=S.sess||{};
/* 저장: 임시 파일에 쓰고 바꿔치기해서 중간에 꺼져도 깨지지 않게 */
let dirty=null;
function write(){clearTimeout(dirty);dirty=null;const t=FILE+'.tmp';fs.writeFileSync(t,JSON.stringify(S));fs.renameSync(t,FILE);
  const b=path.join(DIR,'backup',`${S.date}.json`);if(!fs.existsSync(b)){fs.copyFileSync(FILE,b);const o=fs.readdirSync(path.join(DIR,'backup')).filter(f=>f.endsWith('.json')).sort();const size=f=>fs.statSync(path.join(DIR,'backup',f)).size;let sum=o.reduce((n,f)=>n+size(f),0);
    /* 최근 30일, 합계 150MB까지만 보관 (체험판 저장 공간 0.5GB를 넘지 않게). 최소 3개는 남김 */
    while(o.length>30||(sum>150e6&&o.length>3)){sum-=size(o[0]);fs.unlinkSync(path.join(DIR,'backup',o.shift()))}}}
const save=()=>{if(!dirty)dirty=setTimeout(()=>{try{write()}catch(e){console.error('저장 실패',e);dirty=null;save()}},250)};
write();
for(const s of['SIGINT','SIGTERM'])process.on(s,()=>{try{write()}catch(e){console.error(e)}process.exit(0)});
const live=new Set(),ping=()=>{for(const r of live)r.write('data: 1\n\n')};
setInterval(()=>{for(const r of live)r.write(': \n\n');if(E.tick(S,Date.now())){save();ping()}},25000);
const hash=t=>crypto.createHash('sha256').update(t).digest('hex');
const who=q=>{const m=/(?:^|;\s*)larala=([a-f0-9]{48})/.exec(q.headers.cookie||'');const u=m&&S.sess[hash(m[1])];return u&&S.users.find(x=>x.id===u)?{uid:u,tok:hash(m[1])}:null};
const tries=new Map(),done=new Map();
const TYPE={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png'};
const send=(r,c,o,h)=>{r.writeHead(c,Object.assign({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'},h));r.end(JSON.stringify(o))};
const body=q=>new Promise((ok,no)=>{let n=0;const a=[];q.on('data',d=>{n+=d.length;if(n>4e6){no(Object.assign(new Error('내용이 너무 커요.'),{user:true}));q.destroy()}else a.push(d)});q.on('end',()=>{try{ok(JSON.parse(Buffer.concat(a).toString()||'{}'))}catch(e){no(Object.assign(new Error('요청을 읽을 수 없어요.'),{user:true}))}});q.on('error',no)});
const eq=(a,b)=>{const x=Buffer.from(hash(a)),y=Buffer.from(hash(b));return crypto.timingSafeEqual(x,y)};
http.createServer(async(q,r)=>{
  r.setHeader('X-Content-Type-Options','nosniff');r.setHeader('Referrer-Policy','no-referrer');r.setHeader('X-Frame-Options','DENY');
  const p=decodeURIComponent((q.url||'/').split('?')[0].replace(/%(?![0-9a-fA-F]{2})/g,'%25'));
  try{
    if(p.startsWith('/api/')){
      if(p==='/api/live'||p==='/api/backup'){const w=who(q);if(!w)return send(r,401,{error:'다시 입장해 주세요.'});
        if(p==='/api/backup'){if(!S.users.find(u=>u.id===w.uid).gm)return send(r,403,{error:'GM만 할 수 있어요.'});const o=Object.assign({},S);delete o.sess;return send(r,200,o,{'Content-Disposition':`attachment; filename="larala-backup-${S.date}.json"`})}
        r.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Accel-Buffering':'no'});r.write(': ok\n\n');live.add(r);q.on('close',()=>live.delete(r));return}
      if(q.method!=='POST'||!/^application\/json/.test(q.headers['content-type']||''))return send(r,405,{error:'잘못된 요청이에요.'});
      const b=await body(q);
      if(p==='/api/login'){const ip=q.socket.remoteAddress,now=Date.now(),t=(tries.get(ip)||[]).filter(x=>now-x<6e4);if(t.length>=20)return send(r,429,{error:'잠시 뒤에 다시 시도해 주세요.'});
        const c=String(b.code||'').trim().toUpperCase(),u=S.users.find(x=>eq(x.code,c));if(!u){t.push(now);tries.set(ip,t);return send(r,403,{error:'입장 코드가 맞지 않아요.'})}
        const k=crypto.randomBytes(24).toString('hex');S.sess[hash(k)]=u.id;save();const sec=(q.headers['x-forwarded-proto']||'').includes('https')?'; Secure':'';
        return send(r,200,{ok:1},{'Set-Cookie':`larala=${k}; HttpOnly; SameSite=Lax; Path=/; Max-Age=7776000${sec}`})}
      const w=who(q);if(!w)return send(r,401,{error:'다시 입장해 주세요.'});
      if(p==='/api/logout'){delete S.sess[w.tok];save();return send(r,200,{ok:1},{'Set-Cookie':'larala=; HttpOnly; Path=/; Max-Age=0'})}
      if(p==='/api/view'){if(E.tick(S,Date.now()))save();return send(r,200,E.view(S,w.uid,b))}
      if(p==='/api/act'){const k=w.uid+':'+b.op;let res;
        if(b.op&&done.has(k))res=done.get(k);  /* 같은 요청이 두 번 와도 한 번만 처리 */
        else{const back=JSON.stringify(S);
          try{res=E.act(S,w.uid,b.type,b.p)}catch(e){S=JSON.parse(back);if(!e.user)console.error(e);return send(r,400,{error:e.user?e.message:'처리하지 못했어요. 입력을 확인해 주세요.'})}
          if(b.type==='gm.newCode')for(const t in S.sess)if(S.sess[t]===b.p.uid)delete S.sess[t];
          if(b.op){done.set(k,res);if(done.size>500)done.delete(done.keys().next().value)}save();ping()}
        return send(r,200,{r:res,v:E.view(S,w.uid,b.o||{})})}
      return send(r,404,{error:'없는 주소예요.'})}
    if(p.startsWith('/img/')){const id=p.slice(5),w=who(q),d=Object.prototype.hasOwnProperty.call(S.imgs,id)&&S.imgs[id];if(!w||!d){r.writeHead(404);return r.end()}
      const m=/^data:(image\/[a-z]+);base64,(.+)$/.exec(d);r.writeHead(200,{'Content-Type':m[1],'Cache-Control':'private, max-age=31536000, immutable'});return r.end(Buffer.from(m[2],'base64'))}
    const f=path.join(__dirname,'public',p==='/'?'index.html':p);
    if(!f.startsWith(path.join(__dirname,'public')+path.sep)||!TYPE[path.extname(f)]||!fs.existsSync(f)){r.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});return r.end('없는 주소예요.')}
    r.writeHead(200,{'Content-Type':TYPE[path.extname(f)],'Cache-Control':'no-cache'});fs.createReadStream(f).pipe(r)
  }catch(e){if(!e.user)console.error(e);if(!r.headersSent)send(r,e.user?400:500,{error:e.user?e.message:'서버에서 문제가 생겼어요.'});else r.end()}
}).listen(PORT,()=>{
  console.log(`\n라라라 R.I.P. 서버가 열렸어요 → http://localhost:${PORT}\n저장 위치: ${FILE}\n\n입장 코드`);
  S.users.forEach(u=>console.log(`  ${u.gm?'GM':u.name}  ${u.code}`));console.log('\n플레이어 코드는 GM 콘솔 > 참가자에서도 볼 수 있어요.\n')});
