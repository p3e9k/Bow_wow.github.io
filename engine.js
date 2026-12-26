/* 라라라 R.I.P. 게임 규칙 엔진 — 서버와 브라우저 체험판이 같은 파일을 씁니다.
   act(S, uid, type, payload)  상태를 바꾸는 유일한 통로
   view(S, uid, opt)           그 사람에게 보여도 되는 것만 골라 돌려줌 (GM 비밀·남의 단서 제외) */
(function (root) {
'use strict';
const STATS=['스캔','서칭','예측','근력','무기 응용','유연도','냉철','버티기','수복'];
const POS={'센수스':['스캔','서칭','예측'],'비레스':['근력','무기 응용','유연도'],'오페스':['냉철','버티기','수복']};
const COLL=['places','npcs','acts','finds','items','enemies','events','quests','titles','signals','prizes'];
const ROWS=3,COLS=5,MK=[0,100,150,200,250,300];
const MOODS={'창가':'관측창 근처를 맴돈다','먼바다':'멀리서 헤엄친다','잠듦':'잠들어 있다','장난':'장난을 치고 있다','다른방주':'다른 방주 부근에 있다','실종':'보이지 않는다'};
const TIERS=['낯선 사이','아는 얼굴','가까운 사이','각별한 사이'];
const fail=m=>{const e=new Error(m);e.user=true;throw e};
const need=(c,m)=>{if(!c)fail(m)};
const clone=o=>JSON.parse(JSON.stringify(o));
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
let rnd=Math.random;
const pick=a=>a[Math.floor(rnd()*a.length)];
const lines=t=>String(t||'').split('\n').map(x=>x.trim()).filter(Boolean);
const str=(v,n=200)=>String(v==null?'':v).replace(/\u0000/g,'').slice(0,n);
const kst=t=>new Date(t+9*3600e3).toISOString().slice(0,10);
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const code=()=>{const a='ABCDEFGHJKMNPQRSTUVWXYZ23456789';let s='';
  const c=(typeof crypto!=='undefined'&&crypto.getRandomValues)?crypto.getRandomValues(new Uint32Array(8)):Array.from({length:8},()=>Math.random()*1e9|0);
  for(const x of c)s+=a[x%a.length];return s.slice(0,4)+'-'+s.slice(4)};

function create(content,now=Date.now()){
  const cfg={};for(const k in content.cfg)cfg[k]=content.cfg[k][0];
  const S={ver:1,seq:1,cfg,cfgName:Object.fromEntries(Object.entries(content.cfg).map(([k,v])=>[k,v[1]])),content:{},
    chapter:1,day:1,date:kst(now),sun:true,open:false,prep:true,notice:'',users:[],pcs:{},posts:[],dms:[],reqs:[],battle:null,event:null,evDone:[],
    whale:{mood:'창가',dome:1,manual:false,sig:'s1',nick:''},wsig:{},promises:[],dex:{},shared:[],stash:{},special:[],duels:[],log:[],imgs:{},qs:clone(content.qs)};
  for(const c of COLL)S.content[c]=clone(content[c]);
  for(let i=1;i<=5;i++)S.users.push({id:'u'+i,name:i===1?'GM':'플레이어 '+(i-1),gm:i===1,code:code()});
  stock(S);return S;
}
/* 새 버전 기본 콘텐츠에 추가된 항목만 채워 넣음 (GM이 고친 내용은 건드리지 않음) */
function migrate(S,content){
  S.removed=S.removed||{};
  for(const c of COLL){S.content[c]=S.content[c]||[];const ids=new Set(S.content[c].map(x=>x.id));
    for(const x of content[c])if(!ids.has(x.id)&&!(S.removed[c]||[]).includes(x.id))S.content[c].push(clone(x))}
  /* 기본 콘텐츠가 바뀐 항목: 예전 기본값 그대로일 때만 새 내용으로 교체 */
  for(const c in content.prev||{})for(const i in content.prev[c]){const k=S.content[c].findIndex(x=>x.id===i),n=content[c].find(x=>x.id===i);if(k>=0&&n&&sum(S.content[c][k])===content.prev[c][i])S.content[c][k]=clone(n)}
  if(S.prep===undefined)S.prep=!S.open&&S.day<=1&&!S.evDone.length;
  if(!S.v5){S.v5=1;if(Object.keys(content.cfgPrev).every(k=>+S.cfg[k]===content.cfgPrev[k]))for(const k in content.cfgPrev)S.cfg[k]=content.cfg[k][0]}
  if(!S.v4){S.v4=1;
    S.content.npcs.forEach(n=>{const d=content.npcs.find(x=>x.id===n.id);if(!n.face&&d)n.face=d.face})}
  S.qs=S.qs||clone(content.qs);for(const u in S.pcs)profFix(S.pcs[u]);
  S.content.places.forEach(p=>{if(p.dome==1&&p.zone==='지부')p.zone='회의지부'});
  if(S.event&&!S.event.L){const E=S.event,i=E.i||0;E.L=lines(E.src).map((t,k)=>({id:id(S,'l'),t,s:k<i?1:0}));E.last=i?E.L[Math.min(i,E.L.length)-1].id:'';E.live=true;if(E.vote){let k=i-1;while(k>0&&!E.L[k].t.startsWith('?'))k--;E.vote.at=E.L[k].id}delete E.src;delete E.i;try{evSet(E,i)}catch(x){E.cur=''}}
  for(const k in content.cfg){if(!has(S.cfg,k))S.cfg[k]=content.cfg[k][0];S.cfgName[k]=content.cfg[k][1]}
  return S;
}
const sum=o=>{const t=Object.keys(o).sort().map(k=>k+'='+o[k]).join('\u0001');let h=5381;for(let i=0;i<t.length;i++)h=(h*33^t.charCodeAt(i))>>>0;return h.toString(36)};
const id=(S,p='n')=>p+(S.seq++);
const get=(S,c,i)=>S.content[c].find(x=>x.id===i);
const isOn=(S,x)=>!!x&&x.on!==false&&(+x.ch||1)<=S.chapter;
const live=(S,c)=>S.content[c].filter(x=>isOn(S,x));
const user=(S,u)=>S.users.find(x=>x.id===u);
const maxHp=S=>+S.cfg['hp'+S.chapter]||100;
const maxDp=pc=>MK[pc.mk]||100;
const cap=S=>S.chapter>1?S.cfg.cap2:S.cfg.cap1;
const mem=(S,pc,t)=>{pc.mem.push({at:S.now,day:S.day,t});if(pc.mem.length>300)pc.mem.shift()};
const log=(S,uid,t)=>{S.log.push({at:S.now,who:uid?(user(S,uid)||{}).name:'시스템',t});if(S.log.length>400)S.log.shift()};
const add=(pc,i,n=1)=>{pc.bag[i]=(pc.bag[i]||0)+n;if(pc.bag[i]<=0)delete pc.bag[i]};
const title=(S,pc,t)=>{if(t&&get(S,'titles',t)&&!pc.titles.includes(t)){pc.titles.push(t);mem(S,pc,`칭호 「${get(S,'titles',t).name}」을(를) 얻었다.`);return get(S,'titles',t).name}return''};
const tier=n=>n>=80?3:n>=50?2:n>=20?1:0;
const canUse=(pc,s)=>POS[pc.pos].includes(s)||pc.spec.includes(s);

function bonus(S,pc,st){let b=0;
  for(const g of pc.gear){const it=get(S,'items',g);if(it&&it.stat===st)b+=+it.mod||0}
  const t=get(S,'titles',pc.tAbil);if(t&&t.stat===st)b+=+t.mod||0;
  if(pc.status&&pc.status['혼란'])b-=20;return b}
function check(S,pc,st,mod=0){
  const target=clamp((st?(pc.stats[st]||0)*10+bonus(S,pc,st):0)+(+mod||0),0,100),v=1+Math.floor(rnd()*100);
  return {st,target,v,ok:v<=target}}
/* 결과를 본 뒤 EP로 보정할 수 있으면 필요한 양을 돌려줌 */
const epNeed=(S,pc,r)=>{const n=r.v-r.target;return !r.ok&&n>0&&n<=S.cfg.epMax&&n<=pc.ep&&pc.dp>0?n:0};

function setCard(pc,title,text,r,extra){pc.last=Object.assign({title,text,roll:r?{st:r.st,v:r.v,target:r.target,ok:r.ok,ep:r.ep||0}:null},extra||{});return pc.last}

/* ───── 프로필 ───── 부(1·2·3)마다 한 벌. 아직 열리지 않은 부의 프로필은 본인만 봄 */
const PF={quote:200,nameEn:40,gender:20,age:20,size:40,look:1500,intro:6000};
const profFix=pc=>{if(!pc.prof){pc.prof={1:{quote:pc.line||'',intro:pc.bio||'',face:pc.img||''},2:{},3:{}};delete pc.line;delete pc.bio;delete pc.img}return pc};
const profNow=(S,pc,k)=>{for(let c=S.chapter;c>0;c--)if(pc.prof[c]&&pc.prof[c][k])return pc.prof[c][k];return''};
function profSet(o,d){for(const k in PF)if(k in d)o[k]=str(d[k],PF[k]);if(Array.isArray(d.qa))o.qa=d.qa.slice(0,20).map(x=>({q:str(x&&x.q,200),a:str(x&&x.a,1500)})).filter(x=>x.q)}

/* ───── 하루 넘김 ───── */
function stock(S){
  const pool=live(S,'items').filter(i=>i.shop==='특별'),out=[];
  while(pool.length&&out.length<4)out.push(pool.splice(Math.floor(rnd()*pool.length),1)[0].id);
  S.special=out}
function giveQuests(S,pc){
  const q=live(S,'quests').filter(x=>(+x.ch||1)===S.chapter),old=new Set(pc.quests.map(x=>x.id)),
    c=q.filter(x=>x.kind==='공통'),p=q.filter(x=>x.kind!=='공통'),o=[];
  if(c.length)o.push(c[(S.day-1)%c.length]);
  const fresh=p.filter(x=>!old.has(x.id)),seen=pc.qlog=pc.qlog||[],nw=p.filter(x=>!seen.includes(x.id)),src=(nw.length>=2?nw:fresh.length>=2?fresh:p).slice();
  while(src.length&&o.length<3)o.push(src.splice(Math.floor(rnd()*src.length),1)[0]);
  o.forEach(x=>{if(!seen.includes(x.id))seen.push(x.id)});
  pc.quests=o.map(x=>({id:x.id,status:'진행'}))}
function whaleDay(S){
  if(S.whale.manual)return;
  S.whale.mood=pick(['창가','창가','창가','장난','장난','먼바다','먼바다','잠듦','다른방주']);
  S.whale.dome=S.whale.mood==='다른방주'?2+Math.floor(rnd()*6):1;whaleSig(S)}
function whaleSig(S){const c=S.content.signals.filter(x=>x.on!==false&&x.mood===S.whale.mood);S.whale.sig=c.length?pick(c).id:''}
function newDay(S){
  if(S.open)S.day++;
  for(const u in S.pcs){const pc=S.pcs[u],m=maxHp(S);
    pc.ap=S.cfg.apDaily;pc.used={};pc.healed=0;pc.free=1;pc.fixed=0;pc.talked={};pc.tried={};pc.duelPaid=0;pc.bought={};pc.pend=null;
    if(!inFight(S,u)){pc.hp=Math.min(m,pc.hp+Math.floor(m*S.cfg.regen/100));pc.mp=Math.min(m,pc.mp+Math.floor(m*S.cfg.regen/100));pc.status={}}
    if(!S.prep)giveQuests(S,pc)}
  stock(S);whaleDay(S);log(S,'',`${S.day}일째 아침`)}
function tick(S,now){S.now=now;const d=kst(now);if(d>S.date){const n=Math.min(7,Math.max(1,Math.round((Date.parse(d)-Date.parse(S.date))/864e5)));S.date=d;
  for(let i=0;i<n;i++)newDay(S);return true}return false}
const inFight=(S,u)=>S.battle&&!S.battle.over&&S.battle.cells[u]&&!S.battle.out[u];

/* ───── 게시글 ───── */
const num=i=>+String(i).slice(1);
/* 나에게 온 답글: 내 글에 직접 달린 답글 + 내가 연 타래에 달린 답글 */
function notes(S,uid){const by={};S.posts.forEach(p=>by[p.id]=p);const r=user(S,uid).read||{max:0,ids:[]},ids=new Set(r.ids),ok={},o=[];
  for(const p of S.posts){if(!p.parent||p.uid===uid||p.del||p.sys)continue;const root=by[p.parent],to=by[p.to]||root;if(!root||!(to.uid===uid||root.uid===uid))continue;
    if(!has(ok,p.room))ok[p.room]=roomOk(S,uid,p.room);if(!ok[p.room])continue;const mine=to.uid===uid?to:root;
    o.push({id:p.id,root:root.id,room:p.room,at:p.at,uid:p.uid,as:p.as,text:p.text||(p.card?p.card.title:'(이미지)'),mine:(mine.text||(mine.card?mine.card.title:'(이미지)')).slice(0,80),un:num(p.id)>r.max&&!ids.has(p.id)})}
  return o.reverse()}
function lastOther(S,uid,root){for(let i=S.posts.length-1;i>=0;i--){const p=S.posts[i];if(p.parent===root&&p.uid!==uid&&!p.del)return p.id}return root}
function roomOk(S,uid,r){
  if(r==='sns'||r==='ooc'||r==='stage')return true;
  if(r&&r.startsWith('p:'))return isOn(S,get(S,'places',r.slice(2)))||(user(S,uid).gm&&!!get(S,'places',r.slice(2)));
  if(r&&r.startsWith('dm:')){const d=S.dms.find(x=>x.id===r.slice(3));return !!d&&d.members.includes(uid)}
  return false}
function post(S,o){const p=Object.assign({id:id(S,'p'),at:S.now,room:'sns',uid:'',text:'',parent:'',as:null},o);S.posts.push(p);return p}
const stage=(S,text,as,x)=>post(S,Object.assign({room:'stage',text,as:as||{n:'',k:'지문'}},x));

/* ───── 전투 ───── */
const parseSeq=t=>lines(t).map(l=>{const a=l.split('|').map(x=>x.trim());
  return{name:a[0],area:a[1]||'단일',type:a[2]||'물리',dmg:+a[3]||0,sup:a[4]||'취소',omen:a[5]||'적대자가 움직인다.',st:a[6]||''}});
const alive=(b,u)=>b.cells[u]&&!b.out[u]&&!b.down[u];
const actives=b=>Object.keys(b.cells).filter(u=>alive(b,u));
function startBattle(S,eid,who){
  const e=get(S,'enemies',eid);need(e,'적대자를 찾을 수 없어요.');need(!S.battle||S.battle.over,'이미 진행 중인 전투가 있어요.');
  need(parseSeq(e.seq).length,'이 적대자에게 행동이 하나도 없어요. 콘텐츠에서 행동을 적어 주세요.');
  const us=(who&&who.length?who:Object.keys(S.pcs)).filter(u=>S.pcs[u]);need(us.length,'참가할 캐릭터가 없어요.');
  const b=S.battle={id:id(S,'b'),day:S.day,eid,name:e.name,hp:+e.hp,max:+e.hp,shell:+e.shell||0,shellMax:+e.shell||0,round:1,phase:1,idx:0,
    cells:{},down:{},out:{},subs:{},contrib:{},weak:false,cond:false,done:0,oracle:0,revealed:false,canRun:true,over:'',log:[]};
  const row={'오페스':0,'비레스':0,'센수스':2},used={};
  us.forEach(u=>{const w=get(S,'items',S.pcs[u].weapon);let r=row[S.pcs[u].pos];
    if(S.pcs[u].pos==='비레스'&&w&&w.range==='원거리')r=1;
    let c=[2,1,3,0,4].find(c=>!used[r+','+c]);used[r+','+c]=1;b.cells[u]=[r,c];S.pcs[u].status={};
    if(S.pcs[u].hp<=0)S.pcs[u].hp=1;if(S.pcs[u].mp<=0)S.pcs[u].mp=1});
  S.dex[eid]=S.dex[eid]||{seen:0,kills:0,weak:false,cond:false,done:false,by:[]};S.dex[eid].seen++;
  if(S.dex[eid].weak)b.weak=true;if(S.dex[eid].cond)b.cond=true;
  intent(S);stage(S,`〔전투 개시〕 ${e.name}`,null,{sys:1});log(S,'',`전투 시작: ${e.name}`)}
const curSeq=S=>{const b=S.battle,e=get(S,'enemies',b.eid);const s=parseSeq(b.phase===2?e.seq2:e.seq);return s.length?s:parseSeq(e.seq)};
function intent(S){
  const b=S.battle,seq=curSeq(S),i=b.idx%seq.length,p=seq[i],us=actives(b),t=us.length?pick(us):'',c=t?b.cells[t]:[0,2];
  b.now={i,row:c[0],col:c[1],target:t};b.revealed=b.oracle>0;b.subs={};b.pred={}}
function pat(S){const s=curSeq(S);return s[S.battle.now.i%s.length]}
function danger(S){const b=S.battle,p=pat(S),n=b.now,o=[];
  for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
    if(p.area==='전체'||(p.area==='가로열'&&r===n.row)||(p.area==='세로열'&&c===n.col)||(p.area==='십자'&&Math.abs(r-n.row)+Math.abs(c-n.col)<=1))o.push(r+','+c)}
  return o}
const reach=(pc)=>{if(pc.status&&pc.status['구속'])return 0;const f=pc.stats['유연도'];return f>=8?3:f>=4?2:1};
const RN=['전열','중열','후열'];
function shieldOf(S,pc){return pc.gear.map(g=>get(S,'items',g)).filter(i=>i&&i.type==='방패'&&pc.stats['버티기']>=(+i.need||0)).sort((a,b)=>a.coef-b.coef)[0]}
function submit(S,uid,p){
  const b=S.battle;need(b&&!b.over,'진행 중인 전투가 없어요.');need(alive(b,uid),'지금은 행동할 수 없어요.');
  const pc=S.pcs[uid],m=p.main||{},sub={move:null,main:{t:'대기'},react:{t:'방어'},ep:!!p.ep};
  if(p.move){const[r,c]=p.move.map(Number);need(r>=0&&r<ROWS&&c>=0&&c<COLS,'전장 밖으로는 갈 수 없어요.');
    const[a,d]=b.cells[uid];need(Math.abs(a-r)+Math.abs(d-c)<=reach(pc),`한 번에 ${reach(pc)}칸까지 움직일 수 있어요.`);
    need(!Object.keys(b.cells).some(u=>u!==uid&&!b.out[u]&&b.down[u]&&b.cells[u][0]===r&&b.cells[u][1]===c),'쓰러진 동료가 있는 칸이에요.');
    if(r!==a||c!==d)sub.move=[r,c]}
  if(b.pred[uid])sub.main={t:'예측'};
  else{
    const T=str(m.t,10),ok={공격:1,대기:1,스캔:'스캔',서칭:'서칭',도발:'버티기',제압:'버티기',도구:'무기 응용',수복:'수복',아이템:1,궁극기:1};need(ok[T],'알 수 없는 행동이에요.');
    if(typeof ok[T]==='string')need(canUse(pc,ok[T])&&pc.stats[ok[T]]>0,`${ok[T]} 기능치가 필요해요.`);
    if(T==='도구')need(b.cond,'먼저 완수 조건을 밝혀야 해요. (스캔·서칭)');
    if(T==='수복')need(pc.healed<pc.stats['수복'],'오늘 쓸 수 있는 수복을 다 썼어요.');
    if(T==='아이템'){const it=get(S,'items',m.item);need(it&&pc.bag[m.item],'가방에 없는 물건이에요.');need(it.type==='구조'||it.hp||it.mp,'전투 중에 쓸 수 없는 물건이에요.');
      need(b.cells[m.ally]&&!b.out[m.ally],'대상을 골라 주세요.');if(it.type==='구조')need(b.down[m.ally],'쓰러진 동료에게만 쓸 수 있어요.');else need(!b.down[m.ally],'쓰러진 동료에게는 구조 도구가 필요해요.')}
    if(T==='궁극기'){need(pc.ult&&pc.ult.ok&&pc.mk>=5,'등록된 궁극기가 없어요.');need(pc.ep>=100&&pc.dp>0,'EP 100이 필요해요.');if(pc.ult.kind==='앙코르')need(alive(b,m.ally),'함께할 동료를 골라 주세요.')}
    sub.main={t:T,item:str(m.item,40),ally:str(m.ally,10),what:m.what==='mp'?'mp':m.what==='st'?'st':'hp'}}
  const r=p.react||{},rt=str(r.t,10);need(['방어','회피','저항','보호'].includes(rt),'대응을 골라 주세요.');
  if(rt==='회피')need(canUse(pc,'유연도'),'유연도 기능치가 필요해요.');
  if(rt==='저항')need(canUse(pc,'냉철'),'냉철 기능치가 필요해요.');
  if(rt==='보호'){need(canUse(pc,'버티기'),'버티기 기능치가 필요해요.');need(r.ally!==uid&&alive(b,r.ally),'보호할 동료를 골라 주세요.')}
  sub.react={t:rt,ally:str(r.ally,10)};b.subs[uid]=sub;
  if(actives(b).every(u=>b.subs[u]))resolve(S);
}
function auto(S,uid){ /* 자리를 비운 사람의 대리 행동: 위험을 무릅쓰지 않는 무난한 선택 */
  const b=S.battle,pc=S.pcs[uid],w=get(S,'items',pc.weapon),[r,c]=b.cells[uid],far=w?w.range==='원거리':false,okRow=w&&w.range==='장병기'?1:0;
  let move=null;if(!far&&r>okRow){const to=[okRow,c];if(r-okRow<=reach(pc)&&!Object.keys(b.cells).some(u=>u!==uid&&!b.out[u]&&b.cells[u][0]===to[0]&&b.cells[u][1]===to[1]))move=to}
  let main={t:'공격'};
  const s=pc.stats;
  if(!b.pred[uid]){
    if(s['스캔']>=2&&(!b.weak)&&!b.autoScan){main={t:'스캔'};b.autoScan=1}
    else if(s['무기 응용']>=3&&b.cond&&b.done<(+get(S,'enemies',b.eid).need||1)&&b.weak)main={t:'도구'}
    else if(s['수복']>pc.healed&&pc.hp<maxHp(S)*.35)main={t:'수복',what:'hp'}}
  const react=s['유연도']>=4&&canUse(pc,'유연도')?{t:'회피'}:{t:'방어'};
  submit(S,uid,{move,main,react,ep:true})}
function resolve(S){
  const b=S.battle,e=get(S,'enemies',b.eid),p=pat(S),L=[],N=u=>S.pcs[u].name,say=(t,k)=>L.push({t,k:k||''});
  const subs=b.subs,us=actives(b).filter(u=>subs[u]);b.autoScan=0;
  const roll=(u,st,mod)=>{const pc=S.pcs[u],r=check(S,pc,st,mod);if(!r.ok&&subs[u]&&subs[u].ep){const n=epNeed(S,pc,r);if(n){pc.ep-=n;r.ok=true;r.ep=n}}return r};
  const rs=r=>`[${r.st} ${r.v}/${r.target}${r.ep?` EP ${r.ep}`:''} ${r.ok?'성공':'실패'}]`;
  /* 이동 */
  let mv=us.filter(u=>subs[u].move),prog=true;
  const occ=(c,x)=>Object.keys(b.cells).find(u=>u!==x&&!b.out[u]&&b.cells[u][0]===c[0]&&b.cells[u][1]===c[1]);
  while(mv.length&&prog){prog=false;
    for(const u of mv.slice()){const o=occ(subs[u].move,u);
      if(!o){b.cells[u]=subs[u].move;mv=mv.filter(x=>x!==u);prog=true}
      else if(mv.includes(o)&&subs[o].move[0]===b.cells[u][0]&&subs[o].move[1]===b.cells[u][1]){const t=b.cells[u];b.cells[u]=b.cells[o];b.cells[o]=t;mv=mv.filter(x=>x!==u&&x!==o);prog=true;break}}}
  mv.forEach(u=>say(`${N(u)} — 가려던 칸이 막혀 제자리를 지켰다.`));
  /* 주요 행동 */
  let cancel=false,half=false,wall=false;const twice={},order=['궁극기','스캔','서칭','도발','제압','도구','아이템','수복','공격'];
  const hit=(u,mul,label)=>{const pc=S.pcs[u],w=get(S,'items',pc.weapon),r=b.cells[u][0],range=w?w.range:'근거리';
    if(mul===1&&!(range==='원거리'||r===0||(range==='장병기'&&r===1)))return say(`${N(u)} — 거리가 닿지 않는다. (${range})`);
    let d=(S.cfg.atkBase+pc.stats['근력']*S.cfg.atkStr)*(w?+w.coef||1:1)*mul;if(b.weak&&b.shell<=0)d*=S.cfg.weakMul;
    if(p.area==='방어'&&!cancel)d*=.5;d=Math.round(d);b.contrib[u]=(b.contrib[u]||0)+d;
    if(b.shell>0){b.shell=Math.max(0,b.shell-d);b.hp-=Math.round(d/2);say(`${N(u)} ${label||'공격'} — 외피에 ${d}, 본체에 ${Math.round(d/2)}`,'hit');if(!b.shell)say('외피가 부서졌다! 이제 본체에 온전히 닿는다.','key')}
    else{b.hp-=d;say(`${N(u)} ${label||'공격'} — ${d} 피해${b.weak?' (약점)':''}`,'hit')}};
  for(const t of order)for(const u of us.filter(u=>subs[u].main.t===t)){const pc=S.pcs[u],m=subs[u].main;
    if(t==='궁극기'){pc.ep-=100;say(`${N(u)} — 《${pc.ult.name}》 ${pc.ult.cue||''}`,'key');
      if(pc.ult.kind==='집중 공격')hit(u,4,'궁극기');else if(pc.ult.kind==='방벽')wall=true;
      else if(pc.ult.kind==='간파'){b.weak=b.cond=true;b.oracle=4;say(`약점: ${e.weak} / 완수 조건: ${e.cond}`,'key')}
      else twice[m.ally]=1}
    if(t==='스캔'){const r=roll(u,'스캔');if(!r.ok)say(`${N(u)} ${rs(r)} — 읽어 내지 못했다.`);
      else if(!b.weak){b.weak=true;say(`${N(u)} ${rs(r)} — 약점 발견: ${e.weak}`,'key')}else{b.cond=true;say(`${N(u)} ${rs(r)} — 완수 조건: ${e.cond}`,'key')}}
    if(t==='서칭'){const r=roll(u,'서칭');if(!r.ok)say(`${N(u)} ${rs(r)} — 맞는 기록이 없다.`);
      else if(!b.cond){b.cond=true;say(`${N(u)} ${rs(r)} — 기록 대조. 완수 조건: ${e.cond}`,'key')}else say(`${N(u)} ${rs(r)} — 기록에 따르면 다음 행동은 「${curSeq(S)[(b.now.i+1)%curSeq(S).length].name}」일 것이다.`,'key')}
    if(t==='도발'){if(p.area!=='단일')say(`${N(u)} — 도발했지만 한 사람을 노리는 공격이 아니었다.`);else{const r=roll(u,'버티기');if(r.ok){b.now.target=u;say(`${N(u)} ${rs(r)} — 적의 시선을 붙잡았다!`,'key')}else say(`${N(u)} ${rs(r)} — 적이 돌아보지 않는다.`)}}
    if(t==='제압'){const r=roll(u,'버티기');if(!r.ok)say(`${N(u)} ${rs(r)} — 밀려났다.`);else if(p.sup==='불가')say(`${N(u)} ${rs(r)} — 버텼지만 막을 수 없는 행동이다.`);
      else if(p.sup==='취소'){cancel=true;say(`${N(u)} ${rs(r)} — 「${p.name}」을(를) 끊어 냈다!`,'key')}else{half=true;say(`${N(u)} ${rs(r)} — 「${p.name}」의 기세를 꺾었다.`,'key')}}
    if(t==='도구'){const r=roll(u,'무기 응용');if(r.ok){b.done++;say(`${N(u)} ${rs(r)} — 완수 조건 진행 ${Math.min(b.done,+e.need||1)}/${+e.need||1}`,'key')}else say(`${N(u)} ${rs(r)} — 손이 미끄러졌다.`)}
    if(t==='아이템'){const it=get(S,'items',m.item),a=S.pcs[m.ally],mx=maxHp(S);if(!it||!pc.bag[m.item]){say(`${N(u)} — 가방을 뒤졌지만 없다.`);continue}
      if(it.type==='구조'){if(!b.down[m.ally]){say(`${N(u)} — 이미 일어난 동료다. 도구를 아꼈다.`);continue}
        add(pc,m.item,-1);delete b.down[m.ally];a.hp=Math.max(a.hp,Math.round(mx*.3));a.mp=Math.max(a.mp,Math.round(mx*.3));say(`${N(u)} — ${N(m.ally)}을(를) 일으켰다!`,'key');mem(S,a,`${e.name}과의 전투에서 ${N(u)}이(가) 나를 일으켜 주었다.`)}
      else if(b.down[m.ally])say(`${N(u)} — 쓰러진 동료에게는 듣지 않는다.`);
      else{add(pc,m.item,-1);a.hp=Math.min(mx,a.hp+(+it.hp||0));a.mp=Math.min(mx,a.mp+(+it.mp||0));say(`${N(u)} — ${N(m.ally)}에게 ${it.name} 사용`)}}
    if(t==='수복')say(heal(S,pc,m.what));
    if(t==='공격'){hit(u,1);if(twice[u])hit(u,1,'앙코르')}}
  if(b.hp<=0){b.hp=0;flush();return endBattle(S,'승리')}
  /* 적 행동과 대응 */
  if(p.area==='방어')say(`${e.name} — ${p.name}. ${cancel?'그러나 자세가 무너졌다.':'받는 피해가 절반으로 줄었다.'}`,'foe');
  else if(cancel)say(`${e.name}의 「${p.name}」 — 불발.`,'foe');
  else{
    say(`${e.name}의 「${p.name}」!`,'foe');
    const d=new Set(danger(S)),tg=(p.area==='단일'?[b.now.target]:actives(b).filter(u=>d.has(b.cells[u].join(',')))).filter(u=>alive(b,u));
    if(!tg.length)say('아무도 맞지 않았다.');
    const load={};tg.forEach(u=>load[u]=[u]);
    for(const u of us.filter(u=>alive(b,u)&&subs[u].react.t==='보호')){const sh=shieldOf(S,S.pcs[u]),n=sh?Math.max(1,+sh.cover||1):1;
      const c=[subs[u].react.ally,...tg].filter((x,i,a)=>x!==u&&a.indexOf(x)===i&&load[x]&&load[x].includes(x)).slice(0,n);
      c.forEach(x=>{load[u]=(load[u]||[]).concat(load[x]);delete load[x];say(`${N(u)} — ${N(x)} 앞을 가로막았다!`,'key');mem(S,S.pcs[x],`${N(u)}이(가) ${e.name}의 공격을 대신 막아 주었다.`)})}
    for(const u in load){const pc=S.pcs[u],sub=subs[u]||{react:{t:'방어'}},sh=shieldOf(S,pc);let q=p.dmg*load[u].length*(half?.5:1)*(wall?.2:1)*(pc.status['노출']?1.3:1),t=sub.react.t,txt='';
      if(p.type==='물리'){
        if(t==='회피'){const r=roll(u,'유연도');txt=rs(r);if(r.ok)q=0}
        else if(t==='방어'||t==='보호'){if(sh)q*=+sh.coef||1;const r=roll(u,'버티기');txt=rs(r);q*=r.ok?.3:.7}
        q=Math.round(q);if(!q){say(`${N(u)} ${txt} — 피했다!`);continue}
        const ab=Math.min(pc.dp,q),rest=q-ab;pc.dp-=ab;if(ab)pc.ep=Math.min(100,pc.ep+Math.floor(ab/2));
        const br=ab>0&&pc.dp===0;if(br)pc.ep=0;pc.hp=Math.max(0,pc.hp-rest);
        say(`${N(u)} ${txt} — 기계가 ${ab} 흡수${rest?`, 신체 ${rest} 피해`:''}${br?'. 충격변환기계 파손!':''}`,br?'foe':'')}
      else{if(t==='저항'){const r=roll(u,'냉철');txt=rs(r);if(r.ok)q=0}q=Math.round(q);if(!q){say(`${N(u)} ${txt} — 흔들리지 않았다.`);continue}
        pc.mp=Math.max(0,pc.mp-q);say(`${N(u)} ${txt} — 정신 ${q} 피해`)}
      if(p.st&&q>0){pc.status[p.st]=3;say(`${N(u)} — ${p.st} 상태`)}}}
  /* 정산 */
  for(const u of actives(b)){const pc=S.pcs[u];
    if(pc.status['출혈'])pc.hp=Math.max(0,pc.hp-8);if(pc.status['침식'])pc.mp=Math.max(0,pc.mp-8);
    for(const k in pc.status)if(--pc.status[k]<=0)delete pc.status[k];
    if(pc.hp<=0||pc.mp<=0){b.down[u]=pc.hp<=0?'신체':'정신';say(`${N(u)} — 전투 불능 (${b.down[u]})`,'foe')}}
  if(b.oracle)b.oracle--;
  b.idx=b.now.i+1;
  if(b.phase===1&&+e.p2&&parseSeq(e.seq2).length&&b.hp<=b.max*e.p2/100){b.phase=2;b.idx=0;say(e.p2text||'움직임이 달라졌다!','key')}
  flush();
  if(!actives(b).length)return endBattle(S,Object.keys(b.cells).every(u=>b.out[u])?'철수':'패배');
  b.round++;intent(S);
  function flush(){b.log.unshift({r:b.round,L});b.log.length=Math.min(b.log.length,20)}
}
function heal(S,pc,what){pc.healed++;const n=S.cfg.healBase+pc.stats['수복'],m=maxHp(S);
  if(what==='st'){const k=Object.keys(pc.status||{}).find(x=>x!=='구속');if(k){delete pc.status[k];return`${pc.name} — 수복으로 ${k} 상태를 풀었다.`}return`${pc.name} — 풀 수 있는 이상이 없다.`}
  pc[what]=Math.min(m,pc[what]+n);return`${pc.name} — 수복. ${what==='hp'?'신체':'정신'} +${n}`}
function endBattle(S,res){
  const b=S.battle,e=get(S,'enemies',b.eid)||{},d=S.dex[b.eid];b.over=res;b.reward=0;
  d.weak=d.weak||b.weak;d.cond=d.cond||b.cond;
  const us=Object.keys(b.cells);
  if(res==='승리'){d.kills++;d.by=[...new Set(d.by.concat(us))];b.reward=+e.reward||0;
    if(b.done>=(+e.need||1)){b.full=true;d.done=true}
    us.filter(u=>!b.out[u]).forEach(u=>{S.pcs[u].coin+=b.reward;if(e.item)add(S.pcs[u],e.item);mem(S,S.pcs[u],`${e.name}과(와) 싸워 이겼다.`)})}
  us.forEach(u=>{const pc=S.pcs[u];if(b.down[u]){pc.hp=Math.max(1,pc.hp);pc.mp=Math.max(1,pc.mp)}pc.status={}});
  const T={승리:'쓰러뜨렸다',패배:'긴급 후송되었다. 모두 살아 있다',철수:'물러났다. 다음 기회가 있다',종료:'전투가 멈췄다'}[res];
  stage(S,`〔전투 종료 · ${b.round}라운드〕 ${b.name} — ${T}.${b.reward?` 각자 ${b.reward}코인.`:''}${b.full?' 도감 등록 완료!':''}`,null,{sys:1})}

/* ───── 사건 대본 ─────
   진행 중인 사건은 대본의 사본(E.L)을 씁니다. 줄마다 고유 번호가 있어 진행 중에 고치거나 끼워도 순서가 어긋나지 않습니다.
   E.cur = 다음에 보낼 줄, E.last = 마지막으로 보낸 줄, E.live = 첫 줄이 나갔는지 */
const evAt=(E,i)=>E.L.findIndex(x=>x.id===i);
const evNew=(S,t)=>lines(t).map(x=>({id:id(S,'l'),t:x,s:0}));
const evOn=S=>{const E=S.event;need(E&&!E.end,'진행 중인 사건이 없어요.');return E};
/* 메모·라벨·이동을 지나 다음에 실제로 보낼 줄에 멈춤 */
function evSet(E,i){for(let n=0;n<200;n++){const l=E.L[i];if(!l){E.cur='';return}
    if(l.t.startsWith('//')||/^\[.+\]$/.test(l.t)){i++;continue}
    if(l.t.startsWith('=>')){const to=l.t.slice(2).trim();if(to==='끝'){E.cur='';return}const k=E.L.findIndex(x=>x.t===`[${to}]`);if(k<0){E.cur=l.id;return}i=k+1;continue}
    E.cur=l.id;return}
  E.cur='';fail('대본이 제자리를 돌고 있어요. => 이동을 확인해 주세요.')}
function evBlock(E){const i=evAt(E,E.cur);if(!E.cur||i<0)return[];let j=i+1;if(E.L[i].t.startsWith('?'))while(E.L[j]&&E.L[j].t.startsWith('- '))j++;return E.L.slice(i,j)}
function evStep(S,all){
  const E=evOn(S);need(!E.vote,'투표를 먼저 마감해 주세요.');let n=0;
  if(!E.cur){E.end=true;if(!E.live)return;if(!S.evDone.includes(E.id))S.evDone.push(E.id);stage(S,`〔${E.name} — 끝〕`,null,{sys:1});return}
  const open=()=>{if(!E.live){E.live=true;stage(S,`〔${E.name}〕`,null,{sys:1,head:1})}};
  while(E.cur){
    const B=evBlock(E),l=B[0].t,i=evAt(E,E.cur),next=()=>{B.forEach(x=>x.s=1);E.last=B[B.length-1].id;evSet(E,i+B.length)};
    if(l.startsWith('=>'))fail(`대본에 [${l.slice(2).trim()}] 라벨이 없어요.`);
    if(l.startsWith('?')){need(B.length>1,'질문 아래에 - 로 시작하는 선택지를 적어 주세요.');open();
      E.vote={q:l.slice(1).trim(),at:B[0].id,opts:B.slice(1).map(x=>{const m=x.t.slice(2).split('=>');return{t:m[0].trim(),to:(m[1]||'').trim()}}),by:{}};next();return}
    open();
    if(l.startsWith('+ ')){reward(S,l.slice(2).trim());next();if(all)continue;return}
    if(l.startsWith('! ')){const[a,b]=l.slice(2).trim().split(/\s+/);
      if(a==='전투'){startBattle(S,b);next();return}
      if(a==='고래'){S.whale.manual=b==='실종';S.whale.mood=b==='실종'?'실종':'창가';S.whale.dome=1;whaleSig(S)}
      else if(a==='태양')S.sun=b!=='소등';
      next();if(all)continue;return}
    const m=l.match(/^([^:：]{1,20})[:：]\s*(.+)$/),np=m&&S.content.npcs.find(x=>x.name===m[1].trim());
    stage(S,np?m[2]:l,np?{n:np.name,c:np.color,npc:np.id}:null,{ev:E.id});next();
    if(!all||++n>=12)return}
}
function jump(S,to){const E=S.event;if(to==='끝'){E.cur='';return}const i=E.L.findIndex(x=>x.t===`[${to}]`);need(i>=0,`대본에 [${to}] 라벨이 없어요.`);evSet(E,i+1)}
function reward(S,t){const[k,...r]=t.split(/\s+/),v=r.join(' ');let txt='';
  for(const u in S.pcs){const pc=S.pcs[u];
    if(k==='코인'){pc.coin+=+v||0;txt=`${v}코인`}
    if(k==='아이템'&&get(S,'items',v)){add(pc,v);txt=get(S,'items',v).name}
    if(k==='칭호'&&get(S,'titles',v)){title(S,pc,v);txt=`칭호 「${get(S,'titles',v).name}」`}
    if(k==='기계'){const n=clamp(+v||1,1,5);if(pc.mk<n){pc.mk=n;pc.dp=MK[n]}txt=`충격변환기계 MK.0${n}`}}
  if(txt)stage(S,`〔모두 획득〕 ${txt}`,null,{sys:1})}
function closeVote(S,choice){
  const E=S.event,v=E&&E.vote;need(v,'열린 투표가 없어요.');const c=v.opts.map((o,i)=>Object.values(v.by).filter(x=>x===i).length),mx=Math.max(...c);
  let w=choice;if(w==null){need(mx>0,'아직 아무도 고르지 않았어요. 선택지를 직접 지정해 주세요.');const t=c.map((x,i)=>x===mx?i:-1).filter(i=>i>=0);need(t.length===1,'동률이에요. GM이 선택지를 직접 골라 주세요.');w=t[0]}
  w=+w;need(v.opts[w],'없는 선택지예요.');
  stage(S,v.q,null,{poll:{opts:v.opts.map((o,i)=>({t:o.t,by:Object.keys(v.by).filter(u=>v.by[u]===i)})),win:w}});
  for(const u in v.by)mem(S,S.pcs[u],`「${E.name}」에서 “${v.opts[v.by[u]].t}”를 골랐다.`);
  E.vote=null;if(v.opts[w].to)jump(S,v.opts[w].to)}

/* ───── 플레이어 행동 ───── */
const A={};
function startStats(S,p){need(has(POS,p.pos),'포지션을 골라 주세요.');const st={};let n=0;STATS.forEach(s=>st[s]=0);
  POS[p.pos].forEach(s=>{const v=Math.floor(+((p.stats||{})[s])||0);need(v>=0&&v<=S.cfg.startCap,`한 기능치는 ${S.cfg.startCap}까지예요.`);st[s]=v;n+=v});
  need(n===+S.cfg.startPts,`점수 ${S.cfg.startPts}점을 모두 나눠 주세요. (지금 ${n}점)`);return st}
/* 시작 포지션·기능치를 본인이 다시 등록. 첫 훈련을 하면 잠기고 GM이 풀어 줄 수 있음 */
A.restat=(S,u,p)=>{const pc=PC(S,u);need(!pc.statLock,'훈련을 시작한 뒤에는 바꿀 수 없어요. 필요하면 GM에게 요청해 주세요.');need(!pc.spec.length,'특기를 연 뒤에는 바꿀 수 없어요.');need(!inFight(S,u),'전투 중에는 바꿀 수 없어요.');need(!pc.pend,'방금 판정의 EP 사용 여부를 먼저 정해 주세요.');
  const st=startStats(S,p),old=pc.pos;pc.pos=p.pos;pc.stats=st;
  if(old!==p.pos&&old==='오페스'){if(pc.gear.includes('shield1'))pc.gear=pc.gear.filter(x=>x!=='shield1');else if(pc.bag.shield1)add(pc,'shield1',-1)}
  if(old!==p.pos&&p.pos==='오페스')add(pc,'shield1');
  const base=p.pos==='센수스'?'pistol':'bat',w=get(S,'items',pc.weapon);
  if(!w||pc.weapon==='pistol'||pc.weapon==='bat')pc.weapon=base;else if(st['무기 응용']<(+w.need||0)){add(pc,pc.weapon);pc.weapon=base}
  pc.gear=pc.gear.filter(g=>{const it=get(S,'items',g),s=it&&(it.type==='방패'?'버티기':it.stat);if(it&&(!s||st[s]>=(+it.need||0)))return true;add(pc,g);return false});
  if(pc.bag.shield1&&!pc.gear.includes('shield1')&&pc.gear.length<3&&st['버티기']>=2){add(pc,'shield1',-1);pc.gear.push('shield1')}
  log(S,u,`시작 기능치 등록: ${p.pos} ${POS[p.pos].map(s=>s+' '+st[s]).join(', ')}`);return{msg:`${p.pos}로 기능치를 등록했어요.`}};
A.make=(S,u,p)=>{
  need(!S.pcs[u],'이미 캐릭터가 있어요.');const name=str(p.name,20).trim();need(name,'이름을 적어 주세요.');need(POS[p.pos],'포지션을 골라 주세요.');
  const st=startStats(S,p);
  const m=maxHp(S),mk=S.chapter>1?3:1;
  const pc=S.pcs[u]={uid:u,name,pos:p.pos,stats:st,spec:[],tickets:0,hp:m,mp:m,mk,dp:MK[mk],ep:0,coin:+S.cfg['grant'+S.chapter]||0,ap:S.cfg.apDaily,used:{},healed:0,free:1,fixed:0,blanks:0,bag:{},
    weapon:p.pos==='센수스'?'pistol':'bat',gear:[],titles:[],tDeco:'',tAbil:'',prof:{1:{},2:{},3:{}},color:/^#[0-9a-f]{6}$/i.test(p.color)?p.color:'#8fa8ff',affin:{},talked:{},tried:{},bought:{},clues:[],memos:{},mem:[],status:{},ult:null,quests:[],last:null,pend:null,place:'gate'};
  if(p.prof&&typeof p.prof==='object')profSet(pc.prof[S.chapter],p.prof);
  if(p.pos==='오페스')add(pc,'shield1'),st['버티기']>=2&&(pc.gear.push('shield1'),add(pc,'shield1',-1));
  if(!S.prep)giveQuests(S,pc);mem(S,pc,'솔레이에 입학했다.');post(S,{room:'stage',as:{n:'',k:'지문'},text:`${name}이(가) 솔레이에 입학했습니다. [${p.pos}]`,sys:1,join:u});return{msg:`${name}, 입학을 축하합니다!`}};
const PC=(S,u)=>{const p=S.pcs[u];need(p,'먼저 캐릭터를 만들어 주세요.');return p};
A.profile=(S,u,p)=>{const pc=PC(S,u);if(/^#[0-9a-f]{6}$/i.test(p.color||''))pc.color=p.color;
  if('name'in p){const n=str(p.name,20).trim();need(n,'이름을 적어 주세요.');pc.name=n}
  if('tDeco'in p){need(!p.tDeco||pc.titles.includes(p.tDeco),'보유하지 않은 칭호예요.');pc.tDeco=p.tDeco}
  if('tAbil'in p){need(!p.tAbil||(pc.titles.includes(p.tAbil)&&get(S,'titles',p.tAbil).kind==='능력'),'능력 칭호만 달 수 있어요.');pc.tAbil=p.tAbil}
  return{msg:'저장했어요.'}};
A.prof=(S,u,p)=>{const pc=PC(S,u),c=+p.ch;need([1,2,3].includes(c),'몇 부의 프로필인지 골라 주세요.');const o=pc.prof[c];
  if(p.slot){need(p.slot==='face'||p.slot==='full','그림 자리를 골라 주세요.');const n=p.img?saveImg(S,p.img):'';if(o[p.slot])delete S.imgs[o[p.slot]];o[p.slot]=n}
  if(p.copy){const f=pc.prof[+p.copy];need(f&&+p.copy!==c,'가져올 프로필을 골라 주세요.');for(const k in PF)if(f[k]&&!o[k])o[k]=f[k];if(f.qa&&!(o.qa||[]).some(x=>x.a))o.qa=clone(f.qa)}
  if(p.d&&typeof p.d==='object')profSet(o,p.d);return{msg:c>S.chapter?`${c}부 프로필을 미리 저장했어요. ${c}부가 열리면 공개돼요.`:'프로필을 저장했어요.'}};
A.read=(S,u,p)=>{const x=user(S,u);x.read=x.read||{max:0,ids:[]};if(p.all){x.read={max:S.seq,ids:[]}}else{const N=notes(S,u).filter(n=>n.un&&(p.root?n.root===p.root:n.id===p.id));N.forEach(n=>x.read.ids.push(n.id));x.read.ids=x.read.ids.slice(-400)}return{}};
function saveImg(S,d){need(/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(d||''),'이미지 파일만 올릴 수 있어요.');need(d.length<500000,'이미지가 너무 커요.');
  const i=id(S,'i')+Math.random().toString(36).slice(2,10);S.imgs[i]=d;return i}
A.post=(S,u,p)=>{
  const me=user(S,u),text=str(p.text,6000).trim(),pc=S.pcs[u];need(roomOk(S,u,p.room),'들어갈 수 없는 곳이에요.');need(text||p.img||p.card,'내용을 적어 주세요.');
  let as=null;if(p.as){need(me.gm,'GM만 쓸 수 있어요.');const n=get(S,'npcs',p.as);as=p.as==='지문'?{n:'',k:'지문'}:n?{n:n.name,c:n.color,npc:n.id}:{n:str(p.as,20),c:'#ffffff'}}
  if(!as&&p.room!=='ooc')PC(S,u);
  if(p.parent){const r=S.posts.find(x=>x.id===p.parent);need(r&&r.room===p.room&&!r.parent,'이어 쓸 글을 찾을 수 없어요.');if(p.to)need(S.posts.some(x=>x.id===p.to&&(x.id===r.id||x.parent===r.id)),'답할 글을 찾을 수 없어요.')}
  const card=p.card&&pc?pc.last:null;
  const o=post(S,{room:p.room,uid:u,text,parent:p.parent||'',to:p.parent?p.to||lastOther(S,u,p.parent):'',as,card:card?clone(card):null,img:p.img?saveImg(S,p.img):''});return{id:o.id}};
A.editPost=(S,u,p)=>{const x=S.posts.find(q=>q.id===p.id);need(x&&(x.uid===u||(user(S,u).gm&&x.ev)),'내 글만 고칠 수 있어요.');const t=str(p.text,6000).trim();need(t,'내용을 적어 주세요.');x.text=t;x.edited=1;return{}};
A.delPost=(S,u,p)=>{const x=S.posts.find(q=>q.id===p.id);need(x&&(x.uid===u||(user(S,u).gm&&!x.room.startsWith('dm:'))),'내 글만 지울 수 있어요.');
  if(x.img)delete S.imgs[x.img];if(!x.parent&&S.posts.some(q=>q.parent===x.id)){x.text='';x.del=1;x.card=null;x.img=''}else S.posts=S.posts.filter(q=>q!==x);return{}};
A.roll=(S,u,p)=>{const pc=PC(S,u);need(roomOk(S,u,p.room),'들어갈 수 없는 곳이에요.');if(p.parent)need(S.posts.some(x=>x.id===p.parent&&x.room===p.room&&!x.parent),'이어 쓸 글을 찾을 수 없어요.');
  need(!p.stat||STATS.includes(p.stat),'없는 기능치예요.');const v=1+Math.floor(rnd()*100),t=p.stat?clamp(pc.stats[p.stat]*10+bonus(S,pc,p.stat),0,100):null;
  post(S,{room:p.room,uid:u,parent:p.parent||'',to:p.parent?p.to||lastOther(S,u,p.parent):'',text:'',card:{title:p.stat?`${p.stat} 판정`:'D100',text:'',roll:{st:p.stat||'',v,target:t,ok:t==null?null:v<=t,ep:0}}});return{}};
A.dm=(S,u,p)=>{const m=[...new Set([u,...(p.members||[])])].filter(x=>user(S,x));need(m.length>1,'함께할 사람을 골라 주세요.');const d={id:id(S,'d'),name:str(p.name,30).trim()||m.map(x=>(S.pcs[x]||user(S,x)).name).join(', '),members:m};S.dms.push(d);return{room:'dm:'+d.id}};
A.go=(S,u,p)=>{const pc=PC(S,u),pl=get(S,'places',p.place);need(isOn(S,pl),'아직 갈 수 없는 곳이에요.');pc.place=pl.id;return{}};
function spend(S,pc,k,ap){need((pc.used[k]||0)<S.cfg.repeat,`같은 행동은 하루 ${S.cfg.repeat}번까지예요.`);need(pc.ap>=ap,'오늘의 행동력이 부족해요. 자정에 다시 채워져요.')}
const paid=(pc,k,ap)=>{pc.used[k]=(pc.used[k]||0)+1;pc.ap-=ap};
A.do=(S,u,p)=>{
  const pc=PC(S,u),a=get(S,'acts',p.id);need(isOn(S,a)&&isOn(S,get(S,'places',a.place)),'지금은 할 수 없는 행동이에요.');need(!pc.pend,'방금 판정의 EP 사용 여부를 먼저 정해 주세요.');
  const ap=+a.ap||0;
  if(a.kind==='훈련'){need(canUse(pc,a.stat),`${a.stat}은(는) 아직 배우지 않은 기능치예요.`);need(pc.stats[a.stat]<cap(S),`지금 챕터에서는 ${cap(S)}까지 키울 수 있어요.`)}
  spend(S,pc,a.id,ap);paid(pc,a.id,ap);
  if(a.kind==='훈련'){pc.statLock=1;pc.stats[a.stat]++;pc.coin+=+a.coin||0;return{card:setCard(pc,a.name,pick(lines(a.ok))||'훈련을 마쳤다.',null,{gain:`${a.stat} ${pc.stats[a.stat]} · +${a.coin}코인`})}}
  const r=a.stat?check(S,pc,a.stat,a.diff):null;
  return settle(S,pc,{k:'act',id:a.id},r)};
function settle(S,pc,ref,r){
  if(r&&!r.ok){const n=epNeed(S,pc,r);if(n&&!ref.done){pc.pend={ref,r,n};return{pend:{n,ep:pc.ep,v:r.v,target:r.target,st:r.st}}}}
  pc.pend=null;const x=get(S,ref.k==='act'?'acts':ref.k==='find'?'finds':'signals',ref.id),ok=!r||r.ok,g=[];if(!x)return{};
  if(ref.k==='act'){pc.coin+=+x.coin||0;if(+x.coin)g.push(`+${x.coin}코인`);if(x.item&&ok&&get(S,'items',x.item)){add(pc,x.item);g.push(get(S,'items',x.item).name)}
    const t=title(S,pc,ok?x.tok:x.tng);if(t)g.push(`칭호 「${t}」`);
    return{card:setCard(pc,x.name,pick(lines(ok?x.ok:x.ng))||(ok?'성공했다.':'잘 되지 않았다.'),r,{gain:g.join(' · ')})}}
  if(ref.k==='find'){
    if(!ok){pc.tried[x.id]=key(S,pc,x);return{card:setCard(pc,x.name,x.ng,r)}}
    pc.clues.push({id:x.id,title:x.name,text:x.ok,kind:x.kind||'관찰',at:S.now,day:S.day});
    if(+x.coin){pc.coin+=+x.coin;g.push(`+${x.coin}코인`)}if(x.item&&get(S,'items',x.item)){add(pc,x.item);g.push(get(S,'items',x.item).name)}
    g.push('단서장에 기록');return{card:setCard(pc,x.name,x.ok,r,{gain:g.join(' · '),clue:1})}}
  if(!ok)return{card:setCard(pc,'고래 관찰','커다란 몸짓이 지나갔다. 무언가 뜻이 있었던 것 같은데, 놓쳤다.',r)};
  const w=S.wsig[x.id]=S.wsig[x.id]||{obs:0,by:[],hyp:'',ok:false};w.obs++;if(!w.by.includes(pc.uid))w.by.push(pc.uid);
  return{card:setCard(pc,'고래 관찰',`관찰 기록: 고래가 ${x.name}.`,r,{gain:`같은 행동 관찰 ${w.obs}회`})}}
A.boost=(S,u,p)=>{const pc=PC(S,u),q=pc.pend;need(q,'정할 판정이 없어요.');q.ref.done=1;if(p.use){need(pc.ep>=q.n,'EP가 부족해요.');pc.ep-=q.n;q.r.ok=true;q.r.ep=q.n}return settle(S,pc,q.ref,q.r)};
const fstats=x=>String(x.stats||'').split(',').map(s=>s.trim()).filter(Boolean);
const key=(S,pc,x)=>fstats(x).map(s=>s+(pc.stats[s]*10+bonus(S,pc,s))).join('/');
A.find=(S,u,p)=>{const pc=PC(S,u),x=get(S,'finds',p.id);need(isOn(S,x)&&isOn(S,get(S,'places',x.place)),'지금은 살펴볼 수 없어요.');need(!pc.pend,'방금 판정의 EP 사용 여부를 먼저 정해 주세요.');
  need(!pc.clues.some(c=>c.id===x.id),'이미 알아낸 곳이에요.');need(pc.tried[x.id]!==key(S,pc,x),'같은 방법으로는 오늘 더 알아낼 수 없어요. 성장하거나, 다른 친구에게 부탁하거나, 내일 다시 와요.');
  need(pc.ap>=(+x.ap||0),'오늘의 행동력이 부족해요.');pc.ap-=+x.ap||0;
  const best=fstats(x).sort((a,b)=>(pc.stats[b]*10+bonus(S,pc,b))-(pc.stats[a]*10+bonus(S,pc,a)))[0]||'';
  return settle(S,pc,{k:'find',id:x.id},check(S,pc,best,x.diff))};
A.shareClue=(S,u,p)=>{const pc=PC(S,u),c=pc.clues.find(x=>x.id===p.id);need(c,'없는 단서예요.');need(!S.shared.some(x=>x.id===c.id),'이미 모두가 아는 단서예요.');S.shared.push(Object.assign({by:u},clone(c)));return{msg:'단서를 모두에게 공유했어요.'}};
A.theory=(S,u,p)=>{PC(S,u);const t=str(p.text,1000).trim();need(t,'추리를 적어 주세요.');S.shared.push({id:id(S,'t'),title:'추리',kind:'추리',text:t,by:u,at:S.now,day:S.day});return{msg:'추리를 남겼어요.'}};
A.talk=(S,u,p)=>{const pc=PC(S,u),n=get(S,'npcs',p.npc);need(isOn(S,n)&&isOn(S,get(S,'places',n.place)),'지금은 만날 수 없어요.');
  const all=npcLines(S,n,pc),kw=str(p.kw,30)||'인사',c=all.filter(l=>l.k===kw);
  if(!pc.talked[n.id]){pc.talked[n.id]=1;if(!S.prep)pc.affin[n.id]=clamp((pc.affin[n.id]||0)+3,0,100)}
  if(!c.length)return{npc:n.id,name:n.name,color:n.color,line:'……(대답 대신 고개를 갸웃한다.)',kw};
  const l=pick(c);setCard(pc,n.name,`“${l.t}”`,null,{npc:n.id});return{npc:n.id,name:n.name,color:n.color,line:l.t,kw}};
function chOk(S,c){if(!c)return true;const m=String(c).match(/^(\d)(-)?(\d)?$/);if(!m)return true;return m[2]?S.chapter>=+m[1]&&S.chapter<=(+m[3]||9):S.chapter===+m[1]}
const npcLines=(S,n,pc)=>lines(n.lines).map(l=>{const a=l.split('|').map(x=>x.trim());return{k:a[0],t:a[1]||'',c:a[2],a:+a[3]||0}}).filter(l=>l.t&&chOk(S,l.c)&&l.a<=tier((pc&&pc.affin[n.id])||0));
A.gift=(S,u,p)=>{const pc=PC(S,u),it=get(S,'items',p.item);need(it&&pc.bag[p.item],'가방에 없는 물건이에요.');need(it.type==='선물'||it.type==='수집'||it.type==='회복','선물하기엔 곤란한 물건이에요.');
  if(p.npc){const n=get(S,'npcs',p.npc);need(isOn(S,n),'지금은 만날 수 없어요.');add(pc,p.item,-1);const like=String(n.likes).split(',').map(x=>x.trim()).includes(it.id),first=!pc.talked['g'+n.id];pc.talked['g'+n.id]=1;
    pc.affin[n.id]=clamp((pc.affin[n.id]||0)+(first?(like?10:4):0),0,100);mem(S,pc,`${n.name}에게 ${it.name}을(를) 선물했다.`);
    return{card:setCard(pc,`${n.name}에게 선물`,like?`${it.name}을(를) 받아 든 얼굴이 눈에 띄게 환해진다.`:`${it.name}을(를) 두 손으로 받아 든다.`,null)}}
  const o=S.pcs[p.to];need(o&&p.to!==u,'받을 사람을 골라 주세요.');add(pc,p.item,-1);add(o,p.item);const m=str(p.msg,200);mem(S,o,`${pc.name}에게서 ${it.name}을(를) 받았다.${m?` “${m}”`:''}`);mem(S,pc,`${o.name}에게 ${it.name}을(를) 선물했다.${m?` “${m}”`:''}`);
  o.inbox=(o.inbox||[]).concat({from:u,item:it.id,msg:m,at:S.now}).slice(-20);return{card:setCard(pc,`${o.name}에게 선물`,`${it.name}을(를) 건넸다.${m?` “${m}”`:''}`,null)}};
A.quest=(S,u,p)=>{const pc=PC(S,u),q=pc.quests.find(x=>x.id===p.id),d=get(S,'quests',p.id);need(q&&d&&q.status!=='완료'&&q.status!=='확인 중','제출할 수 없는 과제예요.');const t=str(p.text,4000).trim();need(t,'내용을 적어 주세요.');
  if(+S.cfg.autoQuest){q.status='완료';pc.coin+=+d.coin||0;mem(S,pc,`과제 「${d.name}」 — ${t.slice(0,300)}`);return{msg:`과제를 냈어요. +${d.coin}코인`}}
  q.status='확인 중';S.reqs.push({id:id(S,'r'),uid:u,kind:'과제',ref:d.id,title:d.name,text:t,at:S.now,st:'대기',coin:+d.coin||0});return{msg:'과제를 냈어요. GM이 확인하면 보상이 들어와요.'}};
A.req=(S,u,p)=>{const t=str(p.text,4000).trim();need(t,'내용을 적어 주세요.');const k=['자유 행동','NPC에게 말 걸기','NPC 신청','특기 과제','사건 제안','오류 정정'].includes(p.kind)?p.kind:'자유 행동';S.reqs.push({id:id(S,'r'),uid:u,kind:k,title:str(p.title,60)||k,text:t,at:S.now,st:'대기'});return{msg:'GM에게 보냈어요.'}};
const inShop=(S,i)=>isOn(S,i)&&(i.shop==='상시'||S.special.includes(i.id));
A.buy=(S,u,p)=>{const pc=PC(S,u),i=get(S,'items',p.id);need(i&&inShop(S,i),'지금 팔지 않는 물건이에요.');need(!(+i.limit)||(pc.bought[i.id]||0)<+i.limit,'오늘 살 수 있는 만큼 샀어요.');need(pc.coin>=+i.price,'코인이 부족해요.');
  pc.coin-=+i.price;pc.bought[i.id]=(pc.bought[i.id]||0)+1;add(pc,i.id);return{msg:`${i.name} 구매. 남은 코인 ${pc.coin}`}};
A.spin=(S,u)=>{const pc=PC(S,u),free=pc.free>0;need(free||pc.coin>=S.cfg.spin,'코인이 부족해요.');if(free)pc.free=0;else pc.coin-=S.cfg.spin;
  const P=S.content.prizes.filter(x=>x.on!==false),sum=P.reduce((a,x)=>a+(+x.rate||0),0);need(sum>0,'경품 기계가 비어 있어요.');let r=rnd()*sum,z=P[0];for(const x of P){r-=+x.rate||0;if(r<0){z=x;break}}
  let it=null;if(z.item){if(z.item[0]==='?'){const c=live(S,'items').filter(i=>i.type===z.item.slice(1));it=c.length?pick(c):null}else it=get(S,'items',z.item);if(it)add(pc,it.id)}
  let t='';if(it){pc.blanks=0;t=title(S,pc,z.id==='z5'?'jackpot':'lucky')}else if(++pc.blanks===3)t=title(S,pc,'unlucky');
  return{spin:z.name,card:setCard(pc,`럭키 룰렛 — ${z.name}`,z.text,null,{gain:[it&&it.name,t&&`칭호 「${t}」`].filter(Boolean).join(' · '),icon:it?it.icon:''})}};
A.equip=(S,u,p)=>{const pc=PC(S,u),i=get(S,'items',p.id);need(!inFight(S,u),'전투 중에는 장비를 바꿀 수 없어요.');need(i&&pc.bag[p.id],'가방에 없는 물건이에요.');
  if(i.type==='무기'){need(pc.stats['무기 응용']>=(+i.need||0),`무기 응용 ${i.need} 이상이 필요해요.`);add(pc,i.id,-1);if(pc.weapon)add(pc,pc.weapon);pc.weapon=i.id}
  else{need(i.type==='방패'||i.type==='장비','장착할 수 없는 물건이에요.');const s=i.type==='방패'?'버티기':i.stat;need(!s||pc.stats[s]>=(+i.need||0),`${s} ${i.need} 이상이 필요해요.`);need(pc.gear.length<3,'자유 장비 칸이 가득 찼어요.');need(!pc.gear.includes(i.id),'같은 장비를 두 번 낄 수 없어요.');add(pc,i.id,-1);pc.gear.push(i.id)}return{msg:`${i.name} 장착`}};
A.unequip=(S,u,p)=>{const pc=PC(S,u);need(!inFight(S,u),'전투 중에는 장비를 바꿀 수 없어요.');need(pc.gear.includes(p.id),'장착하지 않은 장비예요.');pc.gear=pc.gear.filter(x=>x!==p.id);add(pc,p.id);return{}};
A.use=(S,u,p)=>{const pc=PC(S,u),i=get(S,'items',p.id);need(!inFight(S,u),'전투 중에는 전투 화면에서 사용해 주세요.');need(i&&pc.bag[p.id]&&(+i.hp||+i.mp),'쓸 수 없는 물건이에요.');add(pc,p.id,-1);const m=maxHp(S);pc.hp=Math.min(m,pc.hp+(+i.hp||0));pc.mp=Math.min(m,pc.mp+(+i.mp||0));return{msg:`${i.name} 사용. HP ${pc.hp} · MP ${pc.mp}`}};
A.stash=(S,u,p)=>{const pc=PC(S,u),i=get(S,'items',p.id);need(i,'없는 물건이에요.');if(p.put){need(pc.bag[p.id],'가방에 없는 물건이에요.');add(pc,p.id,-1);S.stash[p.id]=(S.stash[p.id]||0)+1}else{need(S.stash[p.id],'이미 누군가 가져갔어요.');if(--S.stash[p.id]<=0)delete S.stash[p.id];add(pc,p.id)}log(S,u,`공동 보관함 ${p.put?'보관':'인출'}: ${i.name}`);return{}};
A.heal=(S,u,p)=>{const pc=PC(S,u);need(!inFight(S,u),'전투 중에는 전투 화면에서 사용해 주세요.');need(pc.stats['수복']>0,'수복 기능치가 필요해요.');need(pc.healed<pc.stats['수복'],'오늘 쓸 수 있는 수복을 다 썼어요.');return{msg:heal(S,pc,p.what==='mp'?'mp':'hp')}};
A.fix=(S,u,p)=>{const pc=PC(S,u),m=maxDp(pc);need(!inFight(S,u),'전투 중에는 정비할 수 없어요.');need(pc.dp<m,'손볼 곳이 없어요.');
  if(pc.dp<=0){need(p.paid,'완전히 파손되어 유료 복구가 필요해요.');need(pc.coin>=S.cfg.brokenFee,`복구비 ${S.cfg.brokenFee}코인이 필요해요.`);pc.coin-=S.cfg.brokenFee;pc.dp=Math.round(m/2);return{msg:`파손 복구 완료. DP ${pc.dp}`}}
  if(!p.paid){need(!pc.fixed,'오늘의 무상 정비를 이미 받았어요.');pc.fixed=1;pc.dp=Math.min(m,pc.dp+Math.floor(m*S.cfg.freeFix/100));return{msg:`무상 정비 완료. DP ${pc.dp}`}}
  const c=Math.ceil((m-pc.dp)/S.cfg.fixRate);need(pc.coin>=c,`${c}코인이 필요해요.`);pc.coin-=c;pc.dp=m;return{msg:`정비 완료. DP ${m}`}};
A.upgrade=(S,u)=>{const pc=PC(S,u);need(S.chapter>=2,'개인 개조는 2부부터 할 수 있어요.');need(pc.mk>=3&&pc.mk<5,pc.mk>=5?'이미 최종 개조를 마쳤어요.':'기관 지원 장비(MK.03)를 받은 뒤에 할 수 있어요.');need(!inFight(S,u),'전투 중에는 할 수 없어요.');const c=S.cfg['mk'+(pc.mk+1)];need(pc.coin>=c,`${c}코인이 필요해요.`);pc.coin-=c;pc.mk++;pc.dp=maxDp(pc);mem(S,pc,`충격변환기계를 MK.0${pc.mk}로 개조했다.`);return{msg:`MK.0${pc.mk} 개조 완료!`}};
A.epGive=(S,u,p)=>{const pc=PC(S,u),o=S.pcs[p.to],n=Math.floor(+p.n);need(o&&p.to!==u,'받을 사람을 골라 주세요.');need(!inFight(S,u)&&!inFight(S,p.to),'전투 중에는 할 수 없어요.');need(n>0&&n<=pc.ep,'보낼 EP를 확인해 주세요.');need(o.dp>0,'상대의 기계가 파손되어 있어요.');need(o.ep+n<=100,`상대는 ${100-o.ep}까지만 받을 수 있어요.`);pc.ep-=n;o.ep+=n;mem(S,o,`${pc.name}이(가) EP ${n}을(를) 나눠 주었다.`);return{msg:`${o.name}에게 EP ${n} 이관`}};
A.ult=(S,u,p)=>{const pc=PC(S,u);need(pc.mk>=5,'최종 개조(MK.05) 뒤에 등록할 수 있어요.');need(!(pc.ult&&pc.ult.ok),'이미 등록했어요. 수정은 GM에게 요청해 주세요.');need(['집중 공격','방벽','간파','앙코르'].includes(p.kind),'효과를 골라 주세요.');const n=str(p.name,30).trim();need(n,'기술명을 적어 주세요.');
  pc.ult={name:n,kind:p.kind,cue:str(p.cue,200),concept:str(p.concept,1000),ok:false};S.reqs=S.reqs.filter(r=>!(r.uid===u&&r.kind==='궁극기'&&r.st==='대기'));S.reqs.push({id:id(S,'r'),uid:u,kind:'궁극기',title:n,text:`효과: ${p.kind}\n대사: ${pc.ult.cue}\n${pc.ult.concept}`,at:S.now,st:'대기'});return{msg:'궁극기를 신청했어요. GM이 승인하면 쓸 수 있어요.'}};
const specSlots=(S,pc)=>{let n=pc.tickets||0;if(S.chapter>=2&&POS[pc.pos].every(s=>pc.stats[s]>=10))n=Math.max(n,1);return n-pc.spec.length};
A.spec=(S,u,p)=>{const pc=PC(S,u);need(STATS.includes(p.stat)&&!canUse(pc,p.stat),'고를 수 없는 기능치예요.');need(specSlots(S,pc)>0,'아직 특기를 열 수 없어요.');pc.spec.push(p.stat);pc.stats[p.stat]=1;mem(S,pc,`특기 「${p.stat}」을(를) 열었다.`);return{msg:`특기 「${p.stat}」 개방! 이제부터 훈련할 수 있어요.`}};
A.memo=(S,u,p)=>{const pc=PC(S,u);need(S.pcs[p.to],'상대를 골라 주세요.');pc.memos[p.to]={t:str(p.text,1000),open:!!p.open};return{msg:'메모를 남겼어요.'}};
/* 고래 */
A.observe=(S,u)=>{const pc=PC(S,u);need(!pc.pend,'방금 판정의 EP 사용 여부를 먼저 정해 주세요.');need(S.whale.mood!=='실종','아무리 기다려도 고래는 보이지 않는다.');need(S.whale.sig&&get(S,'signals',S.whale.sig),'오늘은 특별한 몸짓이 보이지 않는다.');spend(S,pc,'observe',1);paid(pc,'observe',1);
  const st=['스캔','예측'].sort((a,b)=>pc.stats[b]-pc.stats[a])[0],r=check(S,pc,st,50),x=settle(S,pc,{k:'sig',id:S.whale.sig},r);if(!x.pend)whaleSig(S);return x};
A.hyp=(S,u,p)=>{PC(S,u);const w=S.wsig[p.id],t=str(p.text,300).trim();need(w&&!w.ok,'가설을 세울 수 없는 신호예요.');need(w.obs>=2,'두 번 이상 관찰한 뒤에 가설을 세울 수 있어요.');need(t,'가설을 적어 주세요.');w.hyp=t;w.hby=u;S.reqs.push({id:id(S,'r'),uid:u,kind:'고래 가설',ref:p.id,title:get(S,'signals',p.id).name,text:t,at:S.now,st:'대기'});return{msg:'가설을 연구 기록에 올렸어요.'}};
const patt=p=>{const s=String(p||'').replace(/[^.-]/g,'').slice(0,8);need(s,'신호를 두드려 주세요.');return s};
A.tap=(S,u,p)=>{const pc=PC(S,u),s=patt(p.pat),k=S.promises.find(x=>x.pat===s&&(x.shared||x.uid===u)),m=S.whale.mood;let t,ok=false;
  if(m==='실종')t='신호가 물속으로 번져 간다. 아무런 응답도 돌아오지 않는다.';else if(m==='다른방주')t='오늘은 이 창 너머에 없다. 신호는 어두운 물에 잠긴다.';else if(m==='잠듦')t='잠결의 고래가 아주 느리게 거품을 하나 올려 보낸다.';
  else if(k&&k.n>=S.cfg.learn){ok=true;t=`고래가 같은 박자로 답한다. 「${k.name}」을(를) 기억하고 있다!`;title(S,pc,'whalefriend')}
  else if(k)t=`고래가 고개를 기울인다. 들어 본 적이 있다는 듯이. (${k.n}/${S.cfg.learn})`;
  else t=m==='먼바다'?'멀리서 낮은 울음이 한 번 돌아온다. 닿기는 한 모양이다.':'고래가 신기한 듯 가까이 다가온다. 아직 뜻은 모르는 것 같다.';
  return{tap:s,ok,card:setCard(pc,'고래에게 신호',t,null,{pat:s})}};
A.teach=(S,u,p)=>{const pc=PC(S,u),s=patt(p.pat);need(['창가','장난'].includes(S.whale.mood),'지금은 가르칠 수 없어요. 고래가 창가에 있거나 장난칠 때 와요.');
  let k=S.promises.find(x=>x.pat===s);if(k)need(k.shared||k.uid===u,'이미 다른 뜻으로 쓰이는 신호예요. 박자를 바꿔 보세요.');else{const n=str(p.name,30).trim(),m=str(p.mean,200).trim();need(n&&m,'새 신호의 이름과 뜻을 적어 주세요.')}
  need(!k||k.n<S.cfg.learn,'이미 고래가 익힌 신호예요.');spend(S,pc,'teach',1);paid(pc,'teach',1);
  if(!k){k={id:id(S,'w'),pat:s,name:str(p.name,30).trim(),mean:str(p.mean,200).trim(),shared:!!p.shared,uid:u,n:0,by:[]};S.promises.push(k)}
  k.n=Math.min(S.cfg.learn,k.n+(S.whale.mood==='장난'?2:1));if(!k.by.includes(u))k.by.push(u);mem(S,pc,`고래에게 「${k.name}」을(를) 가르쳤다.`);
  return{tap:s,card:setCard(pc,'약속 신호 가르치기',k.n>=S.cfg.learn?`고래가 정확히 같은 박자를 돌려보낸다. 「${k.name}」은(는) 이제 우리의 말이다!`:`「${k.name}」을(를) 천천히 되풀이했다. 고래가 박자를 흉내 내다 만다. (${k.n}/${S.cfg.learn})`,null,{pat:s})}};
A.nick=(S,u,p)=>{PC(S,u);const n=str(p.name,20).trim();need(n,'이름을 적어 주세요.');S.nicks=S.nicks||{};S.nicks[u]=n;return{msg:'애칭 후보에 투표했어요.'}};
/* 대련 */
const BEAT={'공격':'견제','견제':'방어','방어':'공격'};
A.duel=(S,u,p)=>{PC(S,u);need(S.pcs[p.to]&&p.to!==u,'상대를 골라 주세요.');need(!S.duels.some(d=>!d.end&&((d.a===u&&d.b===p.to)||(d.b===u&&d.a===p.to))),'이미 진행 중인 대련이 있어요.');S.duels.push({id:id(S,'v'),a:u,b:p.to,am:cards(p.moves),bm:null,end:0,at:S.now});return{msg:'대련을 신청했어요. 상대가 받아들이면 결과가 나와요.'}};
const cards=m=>{need(Array.isArray(m)&&m.length===3&&m.every(x=>BEAT[x]),'세 합의 자세를 모두 골라 주세요.');return m.slice()};
A.duelNo=(S,u,p)=>{const d=S.duels.find(x=>x.id===p.id&&!x.end&&(x.b===u||x.a===u));need(d,'없는 대련이에요.');S.duels=S.duels.filter(x=>x!==d);return{msg:'대련을 물렸어요.'}};
A.duelYes=(S,u,p)=>{const d=S.duels.find(x=>x.id===p.id&&!x.end&&x.b===u);need(d,'없는 대련이에요.');d.bm=cards(p.moves);const a=S.pcs[d.a],b=S.pcs[d.b];let x=0,y=0;d.log=[];
  for(let i=0;i<3;i++){const m=d.am[i],n=d.bm[i],ra=1+Math.floor(rnd()*100)+(BEAT[m]===n?30:0),rb=1+Math.floor(rnd()*100)+(BEAT[n]===m?30:0),w=ra===rb?0:ra>rb?1:2;if(w===1)x++;if(w===2)y++;d.log.push({m,n,ra,rb,w})}
  d.end=1;d.win=x>y?d.a:y>x?d.b:'';[a,b].forEach((q,i)=>{if(!q.duelPaid){q.duelPaid=1;q.coin+=S.cfg.duelCoin}const o=i?a:b;mem(S,q,`${o.name}과(와) 대련 — ${d.win===q.uid?'승리':d.win?'패배':'무승부'} (${i?y:x}:${i?x:y})`)});
  post(S,{room:'sns',uid:'',as:{n:'',k:'지문'},text:'',sys:1,duel:{a:d.a,b:d.b,log:d.log,win:d.win,x,y}});return{msg:'대련 결과가 타임라인에 올라갔어요.'}};
/* 사건·전투 */
A.vote=(S,u,p)=>{PC(S,u);const v=S.event&&S.event.vote;need(v,'열린 투표가 없어요.');need(v.opts[+p.i],'없는 선택지예요.');v.by[u]=+p.i;return{msg:'선택을 제출했어요. 모두 고르면 공개돼요.'}};
A.bt=(S,u,p)=>{submit(S,u,p);return{}};
A.btUndo=(S,u)=>{const b=S.battle;need(b&&!b.over&&b.subs[u],'되돌릴 행동이 없어요.');delete b.subs[u];return{}};
A.predict=(S,u,p)=>{const b=S.battle;need(b&&!b.over&&alive(b,u),'지금은 할 수 없어요.');const pc=S.pcs[u];need(canUse(pc,'예측')&&pc.stats['예측']>0,'예측 기능치가 필요해요.');need(!b.pred[u]&&!b.subs[u],'이번 라운드의 주요 행동을 이미 썼어요.');need(!b.revealed,'이미 공격이 드러났어요.');
  b.pred[u]=1;const r=check(S,pc,'예측');if(!r.ok&&p.ep){const n=epNeed(S,pc,r);if(n){pc.ep-=n;r.ok=true;r.ep=n}}if(r.ok)b.revealed=true;
  b.note={r:b.round,t:`${pc.name} [예측 ${r.v}/${r.target}${r.ep?` EP ${r.ep}`:''}] ${r.ok?'— 다음 공격을 읽어 냈다!':'— 징후만 남았다.'}`};return{msg:r.ok?'예측 성공! 모두에게 공격이 보여요.':'읽어 내지 못했어요.'}};
A.retreat=(S,u)=>{const b=S.battle;need(b&&!b.over&&b.cells[u]&&!b.out[u],'지금은 할 수 없어요.');need(b.canRun,'이 전투에서는 물러날 수 없어요.');b.out[u]=1;delete b.subs[u];if(b.now.target===u){const t=actives(b);b.now.target=t.length?pick(t):''}
  stage(S,`${S.pcs[u].name}이(가) 전장에서 물러났다.`,null,{sys:1});if(!actives(b).length)endBattle(S,'철수');else if(actives(b).every(x=>b.subs[x]))resolve(S);return{}};
A.inboxRead=(S,u)=>{PC(S,u).inbox=[];return{}};

/* ───── GM ───── */
const G={};
G.chapter=(S,u,p)=>{const n=+p.n;need([1,2,3].includes(n),'챕터는 1~3이에요.');const up=n>S.chapter;S.chapter=n;for(const x in S.pcs){const pc=S.pcs[x];if(up){pc.coin+=+S.cfg['grant'+n]||0;pc.hp=pc.mp=maxHp(S);pc.status={};if(n>=2&&pc.mk<3){pc.mk=3;pc.dp=MK[3]}giveQuests(S,pc);mem(S,pc,`${n}부가 시작되었다.`)}else{pc.hp=Math.min(pc.hp,maxHp(S));pc.mp=Math.min(pc.mp,maxHp(S))}}stock(S);stage(S,`〔${n}부 — ${['','아프니까 청춘이다!','고래가 사라졌다!','해를 쏘아 떨어뜨린 자를 찾아라'][n]}〕`,null,{sys:1});return{msg:`${n}부로 바꿨어요.`}};
G.open=(S,u,p)=>{let x='';if(p.on){if(!(+S.cfg.apDaily)){S.cfg.apDaily=5;x=' 0이던 하루 행동력은 5로 되돌렸어요.'}
    if(S.prep){S.prep=false;for(const k in S.pcs){const q=S.pcs[k];q.qlog=[];q.hp=q.mp=maxHp(S)}}}
  S.open=!!p.on;if(p.on&&p.reset){S.day=0;newDay(S);stage(S,'〔1부 1일째 — 공식 일정이 시작되었습니다〕',null,{sys:1})}log(S,u,p.on?'공식 일정 시작·재개':'날짜 멈춤');return{msg:p.on?'공식 일정을 시작했어요. 모든 활동이 열렸어요.'+x:'날짜를 멈췄어요. 역극과 활동은 그대로 할 수 있어요.'}};
G.prep=(S,u,p)=>{need(!S.open,'공식 일정이 진행 중이에요. 날짜를 먼저 멈춰 주세요.');S.prep=!!p.on;log(S,u,S.prep?'준비 기간 제한 켬':'준비 기간 제한 끔');return{msg:S.prep?'역극, 프로필, NPC 대화만 열어 뒀어요.':'시작 전이지만 모든 활동을 열었어요.'}};
G.newDay=S=>{newDay(S);return{msg:`${S.day}일째로 넘겼어요.`}};
G.notice=(S,u,p)=>{S.notice=str(p.text,1000);return{msg:'공지를 바꿨어요.'}};
G.sun=(S,u,p)=>{S.sun=!!p.on;return{}};
G.whale=(S,u,p)=>{need(MOODS[p.mood],'없는 상태예요.');S.whale.mood=p.mood;S.whale.dome=clamp(+p.dome||1,1,7);S.whale.manual=!!p.manual;if('nick'in p)S.whale.nick=str(p.nick,20);whaleSig(S);return{msg:'고래의 상태를 바꿨어요.'}};
G.evStart=(S,u,p)=>{const e=get(S,'events',p.id);need(e,'없는 사건이에요.');need(!S.event||S.event.end||!S.event.live,'진행 중인 사건을 먼저 끝내 주세요.');const E=S.event={id:e.id,name:e.name,L:evNew(S,e.script),cur:'',last:'',live:false,vote:null,end:false};evSet(E,0);return{msg:'대본을 무대에 올렸어요. 아직 플레이어에게는 보이지 않아요.'}};
/* 다음 줄 보내기. text 를 주면 고친 내용으로 바꿔서 보냄 */
G.evNext=(S,u,p)=>{const E=evOn(S);need(!E.vote,'투표를 먼저 마감해 주세요.');if(E.cur&&typeof p.text==='string'){const B=evBlock(E),t=str(p.text,20000);if(lines(t).join('\n')!==B.map(x=>x.t).join('\n')){need(lines(t).length,'보낼 내용이 비어 있어요. 필요 없는 줄이면 건너뛰기를 눌러 주세요.');evSwap(S,E,B,t)}}evStep(S,!!p.all);return{}};
function evSwap(S,E,B,t){const i=evAt(E,B[0].id),N=evNew(S,t),had=B.some(x=>x.id===E.cur);if(N[0])N[0].id=B[0].id;E.L.splice(i,B.length,...N);if(had)evSet(E,i)}
const evFree=(E,i)=>{const l=E.L[evAt(E,i)];need(l,'이미 바뀐 줄이에요. 다시 골라 주세요.');need(!l.s,'이미 보낸 줄이에요. 아래 무대 글에서 고칠 수 있어요.');return l};
G.evEdit=(S,u,p)=>{const E=evOn(S),l=evFree(E,p.id),t=str(p.text,20000);need(lines(t).length,'내용을 적어 주세요.');evSwap(S,E,[l],t);if(E.cur&&!E.vote)evSet(E,evAt(E,E.cur));return{msg:'대본을 고쳤어요.'}};
G.evDel=(S,u,p)=>{const E=evOn(S),l=evFree(E,p.id),i=evAt(E,l.id),c=E.cur===l.id;E.L.splice(i,1);if(c)evSet(E,i);return{msg:'줄을 뺐어요.'}};
G.evAdd=(S,u,p)=>{const E=evOn(S);let t=str(p.text,20000);need(lines(t).length,'내용을 적어 주세요.');const n=p.who&&get(S,'npcs',p.who);if(n)t=lines(t).map(x=>`${n.name}: ${x}`).join('\n');const N=evNew(S,t);
  let i;if(p.before){i=evAt(E,p.before);need(i>=0,'이미 바뀐 줄이에요. 다시 골라 주세요.')}else if(p.after){i=evAt(E,p.after)+1;need(i>0,'이미 바뀐 줄이에요. 다시 골라 주세요.')}else i=E.L.length;
  const nextUp=(p.before&&p.before===E.cur)||(p.after&&p.after===E.last)||(!E.cur&&i===E.L.length);E.L.splice(i,0,...N);if(nextUp)evSet(E,i);return{msg:nextUp?'다음에 보낼 줄로 넣었어요.':'대본에 넣었어요.'}};
G.evMove=(S,u,p)=>{const E=evOn(S),l=evFree(E,p.id),i=evAt(E,l.id),j=i+(p.d>0?1:-1);need(E.L[j],'더 옮길 수 없어요.');need(!E.L[j].s,'이미 보낸 줄 앞으로는 옮길 수 없어요.');const first=E.cur===l.id||E.cur===E.L[j].id;E.L[i]=E.L[j];E.L[j]=l;if(first)evSet(E,Math.min(i,j));return{}};
G.evGoto=(S,u,p)=>{const E=evOn(S),i=evAt(E,p.id);need(i>=0,'이미 바뀐 줄이에요.');need(!E.vote,'투표를 먼저 마감하거나 취소해 주세요.');for(let k=i;k<E.L.length;k++)E.L[k].s=0;evSet(E,i);return{msg:'여기부터 이어서 보내요.'}};
G.evSkip=S=>{const E=evOn(S);need(!E.vote,'투표를 먼저 마감하거나 취소해 주세요.');need(E.cur,'남은 줄이 없어요.');const B=evBlock(E);evSet(E,evAt(E,B[B.length-1].id)+1);return{msg:'보내지 않고 넘어갔어요.'}};
G.evUnvote=S=>{const E=evOn(S);need(E.vote,'열린 투표가 없어요.');const i=evAt(E,E.vote.at);E.vote=null;for(let k=i;k>=0&&k<E.L.length&&(k===i||E.L[k].t.startsWith('- '));k++)E.L[k].s=0;evSet(E,Math.max(0,i));return{msg:'투표를 거뒀어요. 고쳐서 다시 열 수 있어요.'}};
G.evSave=(S,u)=>{const E=evOn(S),e=get(S,'events',E.id);need(e,'원본 사건이 지워졌어요.');e.script=E.L.map(x=>x.t).join('\n');log(S,u,`대본 원본 저장: ${e.name}`);return{msg:'고친 대본을 원본에 저장했어요.'}};
G.evClose=(S,u,p)=>{closeVote(S,p.pick==null?null:p.pick);return{}};
G.evEnd=S=>{need(S.event,'진행 중인 사건이 없어요.');if(!S.event.live){S.event=null;return{msg:'대본을 내렸어요.'}}S.event.end=true;S.event.vote=null;return{msg:'사건을 멈췄어요.'}};
G.btStart=(S,u,p)=>{startBattle(S,p.id,p.who);return{}};
G.btAuto=S=>{const b=S.battle;need(b&&!b.over,'진행 중인 전투가 없어요.');const r=b.round,w=actives(b).filter(x=>!b.subs[x]);for(const x of w)if(S.battle.round===r&&!S.battle.over)auto(S,x);return{msg:'미제출자를 대리 행동으로 처리했어요.'}};
G.btSkip=S=>{const b=S.battle;need(b&&!b.over,'진행 중인 전투가 없어요.');resolve(S);return{msg:'제출한 사람만으로 라운드를 진행했어요.'}};
G.btSet=(S,u,p)=>{const b=S.battle;need(b&&!b.over,'진행 중인 전투가 없어요.');if('hp'in p)b.hp=clamp(+p.hp||0,1,b.max);if('canRun'in p)b.canRun=!!p.canRun;if('i'in p){const n=curSeq(S).length;b.now.i=clamp(+p.i||0,0,n-1);log(S,u,'적의 예정 행동 변경')}if(p.weak)b.weak=true;if(p.cond)b.cond=true;return{}};
G.btEnd=(S,u,p)=>{need(S.battle&&!S.battle.over,'진행 중인 전투가 없어요.');need(['승리','패배','종료'].includes(p.res),'결과를 골라 주세요.');endBattle(S,p.res);return{}};
G.reqDone=(S,u,p)=>{const r=S.reqs.find(x=>x.id===p.id);need(r&&(r.st==='대기'||r.st==='보류'),'이미 처리한 요청이에요.');need(['승인','보류','반려'].includes(p.st),'처리 방법을 골라 주세요.');r.st=p.st;r.re=str(p.re,1000);r.done=S.now;const pc=S.pcs[r.uid];
  if(pc&&r.kind==='과제'&&p.st!=='보류'){const q=pc.quests.find(x=>x.id===r.ref);if(q)q.status=p.st==='승인'?'완료':'진행';if(p.st==='승인'){pc.coin+=r.coin||0;mem(S,pc,`과제 「${r.title}」 — ${r.text.slice(0,300)}`)}}
  if(pc&&r.kind==='궁극기'&&pc.ult){if(p.st==='승인'){pc.ult.ok=true;mem(S,pc,`궁극기 《${pc.ult.name}》를 완성했다.`)}else if(p.st==='반려')pc.ult=null}
  if(r.kind==='고래 가설'&&S.wsig[r.ref]){if(p.st==='승인')S.wsig[r.ref].ok=true;else if(p.st==='반려')S.wsig[r.ref].hyp=''}
  if(pc&&r.kind==='특기 과제'&&p.st==='승인')pc.tickets=(pc.tickets||0)+1;
  return{msg:`${p.st} 처리했어요.`}};
G.reqAll=S=>{const q=S.reqs.filter(r=>r.kind==='과제'&&r.st==='대기');q.forEach(r=>G.reqDone(S,'',{id:r.id,st:'승인'}));return{msg:`과제 ${q.length}건을 승인했어요.`}};
G.setPc=(S,u,p)=>{const pc=S.pcs[p.uid];need(pc,'없는 캐릭터예요.');const d=p.d||{},ch=[];const num=(k,a,b)=>{if(k in d&&d[k]!==''&&+d[k]!==pc[k]){const v=clamp(Math.floor(+d[k])||0,a,b);ch.push(`${k} ${pc[k]}→${v}`);pc[k]=v}};
  num('mk',1,5);num('hp',0,maxHp(S));num('mp',0,maxHp(S));num('dp',0,maxDp(pc));num('ep',0,100);num('coin',0,99999);num('ap',0,99);num('tickets',0,2);
  if(d.stats)for(const s of STATS)if(s in d.stats&&+d.stats[s]!==pc.stats[s]){const v=clamp(Math.floor(+d.stats[s])||0,0,10);ch.push(`${s} ${pc.stats[s]}→${v}`);pc.stats[s]=v}
  if(d.item&&get(S,'items',d.item)){const n=clamp(Math.floor(+d.n)||1,-99,99);if((pc.bag[d.item]||0)+n<0)fail('가방에 그만큼 없어요.');add(pc,d.item,n);ch.push(`${get(S,'items',d.item).name} ${n>0?'+':''}${n}`)}
  if(d.title)title(S,pc,d.title),ch.push('칭호 지급');if(d.unspec&&pc.spec.includes(d.unspec)){pc.spec=pc.spec.filter(x=>x!==d.unspec);pc.stats[d.unspec]=0;ch.push(`특기 ${d.unspec} 롤백`)}
  if(d.unlock&&pc.statLock){pc.statLock=0;ch.push('시작 기능치 다시 등록 허용')}
  if(d.remove){need(!inFight(S,p.uid),'전투 중에는 초기화할 수 없어요.');S.posts=S.posts.filter(x=>!(x.room==='stage'&&x.sys&&(x.join?x.join===p.uid:x.text.startsWith(`${pc.name}이(가) 솔레이에 입학했습니다.`))));delete S.pcs[p.uid];if(S.battle)S.battle=S.battle.over?null:S.battle;if(S.event&&S.event.vote)delete S.event.vote.by[p.uid];S.duels=S.duels.filter(x=>x.a!==p.uid&&x.b!==p.uid);S.reqs=S.reqs.filter(r=>r.uid!==p.uid);ch.push('캐릭터 초기화')}
  log(S,u,`${pc.name}: ${ch.join(', ')||'변경 없음'}${p.why?` (${str(p.why,200)})`:''}`);return{msg:ch.join(', ')||'바뀐 값이 없어요.'}};
G.save=(S,u,p)=>{need(COLL.includes(p.c),'없는 분류예요.');const x=clean(p.x);need(/^[A-Za-z0-9_]{1,40}$/.test(x.id||''),'ID는 영문·숫자·_ 만 쓸 수 있어요.');need(x.name,'이름을 적어 주세요.');const a=S.content[p.c],i=a.findIndex(y=>y.id===x.id);if(i>=0){need(!p.fresh,'같은 ID가 이미 있어요.');a[i]=Object.assign({},a[i],x)}else a.push(x);
  if(S.removed&&S.removed[p.c])S.removed[p.c]=S.removed[p.c].filter(y=>y!==x.id);log(S,u,`콘텐츠 ${i>=0?'수정':'추가'}: ${x.name}`);return{msg:'저장했어요.'}};
const clean=x=>{const o={};for(const k of Object.keys(x||{})){if(!/^[A-Za-z0-9_]{1,30}$/.test(k)||k==='__proto__'||k==='constructor')continue;const v=x[k];o[k]=typeof v==='number'||typeof v==='boolean'?v:str(v,20000)}return o};
G.del=(S,u,p)=>{need(COLL.includes(p.c),'없는 분류예요.');const x=get(S,p.c,p.id);need(x,'이미 지운 항목이에요.');need(!(p.c==='enemies'&&S.battle&&!S.battle.over&&S.battle.eid===p.id),'지금 싸우고 있는 적대자예요.');S.content[p.c]=S.content[p.c].filter(y=>y!==x);S.removed=S.removed||{};(S.removed[p.c]=S.removed[p.c]||[]).push(p.id);log(S,u,`콘텐츠 삭제: ${x.name}`);return{msg:'지웠어요.'}};
G.bulk=(S,u,p)=>{need(COLL.includes(p.c)&&Array.isArray(p.rows),'표를 읽을 수 없어요.');const rows=p.rows.map(clean),seen=new Set();rows.forEach((x,i)=>{need(/^[A-Za-z0-9_]{1,40}$/.test(x.id||''),`${i+1}번째 줄: ID를 확인해 주세요.`);need(!seen.has(x.id),`${i+1}번째 줄: ID ${x.id}가 겹쳐요.`);seen.add(x.id);need(x.name||get(S,p.c,x.id),`${i+1}번째 줄: 이름이 비었어요.`)});rows.forEach(x=>{const o=get(S,p.c,x.id);if(o)Object.assign(o,x);else S.content[p.c].push(x)});log(S,u,`콘텐츠 일괄 반영 ${rows.length}건`);return{msg:`${rows.length}건을 반영했어요.`}};
G.importContent=(S,u,p)=>{const d=p.data;need(d&&d.content,'라라라 콘텐츠 파일이 아니에요.');for(const c of COLL)if(Array.isArray(d.content[c])){const old=S.content[c];S.content[c]=d.content[c].map(clean).filter(x=>/^[A-Za-z0-9_]{1,40}$/.test(x.id||'')&&x.name).map(x=>{const o=old.find(y=>y.id===x.id);if(o&&o.pic)x.pic=o.pic;else delete x.pic;return x})}if(d.cfg)for(const k in S.cfg)if(isFinite(d.cfg[k]))S.cfg[k]=+d.cfg[k];log(S,u,'콘텐츠 전체 불러오기');return{msg:'콘텐츠를 불러왔어요.'}};
G.qs=(S,u,p)=>{for(const c of[1,2,3])if(p.d&&c in p.d)S.qs[c]=lines(str(p.d[c],4000)).slice(0,20).join('\n');log(S,u,'프로필 질문 변경');return{msg:'프로필 질문을 바꿨어요.'}};
G.pic=(S,u,p)=>{need(['npcs','places','enemies'].includes(p.c),'그림을 넣을 수 없는 분류예요.');const x=get(S,p.c,p.id);need(x,'먼저 항목을 저장해 주세요.');const n=p.img?saveImg(S,p.img):'';if(x.pic)delete S.imgs[x.pic];x.pic=n;return{msg:n?'그림을 바꿨어요.':'기본 도트로 되돌렸어요.'}};
G.cfg=(S,u,p)=>{for(const k in p.d||{})if(has(S.cfg,k)&&p.d[k]!==''&&isFinite(p.d[k])&&+p.d[k]>=0)S.cfg[k]=+p.d[k];log(S,u,'규칙 수치 변경');return{msg:'규칙을 바꿨어요.'}};
G.userName=(S,u,p)=>{const x=user(S,p.uid);need(x,'없는 자리예요.');x.name=str(p.name,20)||x.name;return{msg:'저장했어요.'}};
G.newCode=(S,u,p)=>{const x=user(S,p.uid);need(x,'없는 자리예요.');x.code=code();x.tok=[];return{msg:`${x.name}의 새 입장 코드: ${x.code}`}};
G.giveAll=(S,u,p)=>{reward(S,`${p.k} ${p.v}`);return{msg:'모두에게 지급했어요.'}};
G.shop=S=>{stock(S);return{msg:'특별 상품을 새로 뽑았어요.'}};

/* 준비 기간에 닫아 두는 활동: 성장·보상·소모가 생기는 것 전부 */
const PREP=new Set(['do','find','observe','teach','tap','hyp','nick','buy','spin','quest','gift','stash','use','heal','fix','upgrade','epGive','duel','duelYes','spec','ult']);
function act(S,uid,type,p,now=Date.now()){
  const u=user(S,uid);need(u,'다시 입장해 주세요.');tick(S,now);p=p&&typeof p==='object'?p:{};
  const g=typeof type==='string'&&type.startsWith('gm.');const f=g?(has(G,type.slice(3))&&G[type.slice(3)]):(has(A,type)&&A[type]);
  need(typeof f==='function','알 수 없는 행동이에요.');if(g)need(u.gm,'GM만 할 수 있어요.');else need(!S.prep||!PREP.has(type),'아직 준비 기간이에요. 공식 시작 뒤에 열려요.');
  return f(S,uid,p)||{}}

/* ───── 보기 ───── */
const pubItem=i=>{const o={};for(const k of['id','name','type','price','shop','desc','icon','hp','mp','range','coef','need','stat','mod','cover','limit'])o[k]=i[k];return o};
function view(S,uid,o={}){
  const me=user(S,uid),gm=!!me.gm,my=S.pcs[uid],V={now:S.now,me:{id:uid,name:me.name,gm},chapter:S.chapter,day:S.day,date:S.date,prep:!!S.prep,sun:S.sun,notice:S.notice,maxHp:maxHp(S),cap:cap(S),STATS,POS,cfg:S.cfg};
  V.users=S.users.map(u=>({id:u.id,name:u.name,gm:u.gm,made:!!S.pcs[u.id]}));
  V.pcs={};for(const u in S.pcs){const p=S.pcs[u],t=get(S,'titles',p.tDeco);V.pcs[u]={uid:u,name:p.name,pos:p.pos,color:p.color,img:profNow(S,p,'face'),line:profNow(S,p,'quote'),title:t?t.name:'',place:p.place,stats:p.stats,spec:p.spec,mk:p.mk,hp:p.hp,mp:p.mp,dp:p.dp,maxDp:maxDp(p),ep:p.ep,memo:p.memos[uid]&&p.memos[uid].open?p.memos[uid].t:''}}
  if(my){V.pc=clone(my);V.pc.affin=undefined;V.pc.qlog=undefined;V.pc.tier={};for(const n in my.affin)V.pc.tier[n]=TIERS[tier(my.affin[n])];V.pc.maxDp=maxDp(my);V.pc.slots=specSlots(S,my);V.pc.reach=reach(my);if(V.pc.pend)V.pc.pend={n:my.pend.n,ep:my.ep,v:my.pend.r.v,target:my.pend.r.target,st:my.pend.r.st};
    V.pc.quests=my.quests.map(q=>Object.assign({},q,get(S,'quests',q.id)||{name:'지난 과제',desc:''}));V.pc.titleList=my.titles.map(t=>get(S,'titles',t)).filter(Boolean)}
  const pic=x=>x.pic&&S.imgs[x.pic]?x.pic:'';
  if(o.who&&S.pcs[o.who]){const q=S.pcs[o.who];V.who={uid:o.who,prof:{}};for(const c of[1,2,3])if(o.who===uid||c<=S.chapter)V.who.prof[c]=q.prof[c]}
  V.qs={};for(const c of[1,2,3])V.qs[c]=lines(S.qs[c]);
  V.faces={};const shown=new Set(S.posts.map(p=>p.as&&p.as.npc).filter(Boolean));S.content.npcs.forEach(n=>{if(gm||isOn(S,n)||shown.has(n.id))V.faces[n.id]={f:n.face||'',pic:pic(n)}});
  const N=notes(S,uid);V.unread=N.filter(n=>n.un).length;V.notes=N.slice(0,o.notes?200:12);
  V.places=S.content.places.filter(p=>gm||isOn(S,p)).map(p=>({id:p.id,name:p.name,dome:+p.dome||1,zone:p.zone,floor:p.floor,desc:p.desc,open:isOn(S,p),pic:pic(p)}));
  V.npcs=live(S,'npcs').map(n=>({id:n.id,name:n.name,role:n.role,place:n.place,color:n.color,desc:n.desc,kws:[...new Set(npcLines(S,n,my).map(l=>l.k))].filter(k=>k!=='인사')}));
  V.acts=live(S,'acts').map(a=>({id:a.id,name:a.name,place:a.place,kind:a.kind,stat:a.stat,diff:+a.diff||0,ap:+a.ap||0,coin:+a.coin||0}));
  V.finds=live(S,'finds').map(f=>({id:f.id,name:f.name,place:f.place,stats:f.stats,diff:+f.diff||0,ap:+f.ap||0,done:!!my&&my.clues.some(c=>c.id===f.id),tried:!!my&&my.tried[f.id]===key(S,my,f)}));
  const seen=new Set([...S.content.items.filter(i=>inShop(S,i)).map(i=>i.id),...Object.keys(S.stash),...(my?Object.keys(my.bag).concat(my.gear,my.weapon,(my.inbox||[]).map(x=>x.item)):[]),...Object.values(S.pcs).flatMap(p=>p.gear.concat(p.weapon))]);
  V.items={};S.content.items.forEach(i=>{if(gm||seen.has(i.id))V.items[i.id]=pubItem(i)});
  V.shop=S.content.items.filter(i=>inShop(S,i)).map(i=>i.id);V.special=S.special;V.stash=S.stash;
  V.whale={mood:S.whale.mood,text:MOODS[S.whale.mood],dome:S.whale.dome,nick:S.whale.nick};V.nicks=S.nicks||{};
  V.promises=S.promises.filter(p=>p.shared||p.uid===uid);
  V.wsig=Object.keys(S.wsig).map(i=>{const w=S.wsig[i],s=get(S,'signals',i);return s&&{id:i,name:s.name,obs:w.obs,by:w.by,hyp:w.hyp,ok:w.ok,mean:w.ok?s.mean:''}}).filter(Boolean);
  V.dex=Object.keys(S.dex).map(i=>{const d=S.dex[i],e=get(S,'enemies',i);return e&&{id:i,name:e.name,grade:e.grade,type:e.type,desc:e.desc,seen:d.seen,kills:d.kills,done:d.done,by:d.by,weak:d.weak?e.weak:'',cond:d.cond?e.cond:''}}).filter(Boolean);
  V.shared=S.shared;V.duels=S.duels.filter(d=>!d.end&&(d.a===uid||d.b===uid)).map(d=>({id:d.id,a:d.a,b:d.b}));
  V.reqs=S.reqs.filter(r=>r.uid===uid).slice(-20).reverse();
  if(S.event&&!S.event.end&&S.event.live){const v=S.event.vote;V.event={id:S.event.id,name:S.event.name,vote:v?{q:v.q,opts:v.opts.map(x=>x.t),mine:has(v.by,uid)?v.by[uid]:null,done:Object.keys(v.by)}:null}}
  if(S.battle&&!(S.battle.over&&S.day>S.battle.day)){const b=S.battle,e=get(S,'enemies',b.eid)||{},p=b.over?null:pat(S);
    V.battle={id:b.id,eid:b.eid,pic:pic(e),name:b.name,desc:e.desc,grade:e.grade,type:e.type,hp:b.hp,max:b.max,shell:b.shell,shellMax:b.shellMax,round:b.round,phase:b.phase,cells:b.cells,down:b.down,out:b.out,over:b.over,full:b.full,reward:b.reward,canRun:b.canRun,log:b.log,note:b.note,contrib:b.contrib,
      weak:b.weak?e.weak:'',cond:b.cond?e.cond:'',done:b.done,need:+e.need||1,omen:p?p.omen:'',subs:Object.keys(b.subs),mine:b.subs[uid]||null,pred:!!(b.pred&&b.pred[uid]),statuses:Object.fromEntries(Object.keys(b.cells).map(u=>[u,Object.keys((S.pcs[u]||{}).status||{})])),
      known:p&&b.revealed?{name:p.name,area:p.area,type:p.type,dmg:p.dmg,sup:p.sup,st:p.st,target:p.area==='단일'?b.now.target:'',cells:p.area==='단일'?[]:danger(S)}:null}}
  /* 방 목록과 글 */
  const ok={};const ro=r=>has(ok,r)?ok[r]:(ok[r]=roomOk(S,uid,r)),rooms={},th={};
  for(const p of S.posts){if(!ro(p.room))continue;const r=rooms[p.room]=rooms[p.room]||{n:0,last:0};if(p.uid!==uid){r.last=p.at;r.lid=p.id}r.n++;
    const k=p.parent||p.id;if(!p.sys||p.parent){const t=th[k]=th[k]||{id:k,room:p.room,n:0,by:[]};t.n++;t.at=p.at;const w=p.as?p.as.n:p.uid;if(w&&!t.by.includes(w))t.by.push(w);if(!t.text)t.text=(p.text||(p.card&&p.card.title)||'').slice(0,90)}}
  V.rooms=rooms;V.threads=Object.values(th).filter(t=>t.room!=='ooc'&&t.room!=='stage').sort((a,b)=>b.at-a.at).slice(0,12);
  V.dms=S.dms.filter(d=>d.members.includes(uid));
  const full=p=>Object.assign({},p,{re:S.posts.filter(q=>q.parent===p.id)});
  if(o.root){const t=S.posts.find(p=>p.id===o.root&&!p.parent);V.thread=t&&ro(t.room)?full(t):{id:o.root,gone:1}}
  if(o.by){const join={};S.posts.forEach(p=>{if(p.uid===o.by&&!p.as&&p.parent)join[p.parent]=1});const act={};S.posts.forEach(p=>act[p.parent||p.id]=p.at);
    V.by={uid:o.by,list:S.posts.filter(p=>!p.parent&&!p.sys&&ro(p.room)&&(o.by===uid||!/^(dm:|ooc)/.test(p.room))&&((p.uid===o.by&&!p.as)||(o.part&&join[p.id]))).sort((a,b)=>act[b.id]-act[a.id]).slice(0,60).map(full)}}
  if(o.room&&ro(o.room)){const lim=clamp(+o.n||30,1,500),roots=S.posts.filter(p=>p.room===o.room&&!p.parent),act={};
    S.posts.forEach(p=>{if(p.room===o.room)act[p.parent||p.id]=p.at});
    const chron=o.room==='stage'||o.room==='ooc'||o.room.startsWith('dm:');
    const list=(chron?roots:roots.slice().sort((a,b)=>act[a.id]-act[b.id])).slice(-lim),ids=new Set(list.map(x=>x.id));if(o.thread){const t=roots.find(x=>x.id===o.thread);if(t&&!ids.has(t.id)){list.push(t);ids.add(t.id)}}
    const pub=p=>{const q=Object.assign({},p);return q};
    V.feed={room:o.room,more:roots.length>list.length,list:list.map(p=>Object.assign(pub(p),{re:S.posts.filter(q=>q.parent===p.id).map(pub)}))}}
  if(gm){const E=S.event;V.gm={open:S.open,reqs:S.reqs.slice(-120).reverse(),log:S.log.slice(-100).reverse(),codes:S.users.map(u=>({id:u.id,name:u.name,gm:u.gm,code:u.code})),evDone:S.evDone,whaleManual:S.whale.manual,cfgName:S.cfgName,qs:S.qs,
      content:o.content?S.content:null,events:S.content.events.map(e=>({id:e.id,name:e.name,ch:e.ch,on:e.on,note:e.note})),enemies:S.content.enemies.map(e=>({id:e.id,name:e.name,ch:e.ch,type:e.type,hp:e.hp})),titles:S.content.titles.map(t=>({id:t.id,name:t.name})),allNpcs:S.content.npcs.map(n=>({id:n.id,name:n.name,color:n.color})),
      pcs:Object.fromEntries(Object.entries(S.pcs).map(([k,p])=>[k,{ap:p.ap,coin:p.coin,tickets:p.tickets||0,lock:!!p.statLock,bag:p.bag,weapon:p.weapon,gear:p.gear,spec:p.spec,affin:p.affin}])),
      event:E?{id:E.id,name:E.name,end:E.end,live:E.live,L:E.L,cur:E.cur,block:evBlock(E).map(x=>x.id),vote:E.vote}:null,intent:S.battle&&!S.battle.over?{i:S.battle.now.i,seq:curSeq(S),target:S.battle.now.target,row:S.battle.now.row,col:S.battle.now.col}:null}}
  return V}
const exportContent=S=>({kind:'larala-content',at:kst(S.now||Date.now()),content:S.content,cfg:S.cfg});
const api={sum,create,migrate,act,view,tick,exportContent,code,STATS,POS,COLL,MOODS,setRandom:f=>rnd=f||Math.random};
if(typeof module!=='undefined')module.exports=api;else root.LaralaEngine=api;
})(typeof window!=='undefined'?window:globalThis);
