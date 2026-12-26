/* 서버 접속용 연결부 */
window.LINK=(()=>{
  const op=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
  async function call(path,body){let r;try{r=await fetch(path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})})}catch(e){throw new Error('서버에 연결할 수 없어요. 잠시 뒤 다시 시도해 주세요.')}
    const j=await r.json().catch(()=>({error:'서버 응답을 읽을 수 없어요.'}));if(!r.ok){const e=new Error(j.error||'오류가 났어요.');e.out=r.status===401;throw e}return j}
  let cb=()=>{},es;
  function live(){if(es)es.close();es=new EventSource('api/live');es.onmessage=()=>cb();es.onopen=()=>cb()}
  return{demo:false,view:o=>call('api/view',o),act:(type,p,o)=>call('api/act',{type,p,o,op:op()}),login:async c=>{await call('api/login',{code:c});live()},logout:()=>call('api/logout'),
    img:i=>'img/'+i,onChange:f=>{cb=f;live()}}
})();
