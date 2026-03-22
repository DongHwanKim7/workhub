import { useState, useEffect, useRef } from "react";
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SB = createClient(
  "https://ddedhbcxukdkhagxxfml.supabase.co",
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRkZWRoYmN4dWtka2hhZ3h4Zm1sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQxNzczODIsImV4cCI6MjA4OTc1MzM4Mn0.hm_UJLNgWsyNAnVQb7OLx_CgXxJ3EvQ30BoiqRC5S18"
);

/* ── DB helpers ── */
const db = {
  tasks: {
    toRow: t => ({ id:t.id, title:t.title, category:t.category, priority:t.priority, due_date:t.dueDate||null, notes:t.notes||null, done:t.done, completed_at:t.completedAt||null, created_at:t.createdAt }),
    fromRow: r => ({ id:r.id, title:r.title, category:r.category, priority:r.priority, dueDate:r.due_date||"", notes:r.notes||"", done:r.done, completedAt:r.completed_at||null, createdAt:r.created_at }),
    load: async () => { const {data,error} = await SB.from("tasks").select("*").order("created_at"); if(error)throw error; return (data||[]).map(db.tasks.fromRow); },
    add:  async t => { const {error} = await SB.from("tasks").insert([db.tasks.toRow(t)]); if(error)throw error; },
    update: async (id,fields) => { const {error} = await SB.from("tasks").update(fields).eq("id",id); if(error)throw error; },
    del:  async id => { const {error} = await SB.from("tasks").delete().eq("id",id); if(error)throw error; },
  },
  classified: {
    toRow: c => ({ id:c.id, category:c.category, title:c.title, summary:c.summary||null, tags:c.tags||[], raw:c.raw||null, type:c.type||null, created_at:c.createdAt }),
    fromRow: r => ({ id:r.id, category:r.category, title:r.title, summary:r.summary||"", tags:r.tags||[], raw:r.raw||"", type:r.type||"", createdAt:r.created_at }),
    load: async () => { const {data,error} = await SB.from("classified").select("*").order("created_at",{ascending:false}); if(error)throw error; return (data||[]).map(db.classified.fromRow); },
    add:  async c => { const {error} = await SB.from("classified").insert([db.classified.toRow(c)]); if(error)throw error; },
    del:  async id => { const {error} = await SB.from("classified").delete().eq("id",id); if(error)throw error; },
  },
  cities: {
    load: async () => { const {data,error} = await SB.from("cities").select("*").order("sort_order"); if(error)throw error; return (data||[]).map(r=>({name:r.name,tz:r.tz})); },
    save: async (cities) => {
      await SB.from("cities").delete().neq("id",0);
      if(cities.length===0)return;
      const {error} = await SB.from("cities").insert(cities.map((c,i)=>({name:c.name,tz:c.tz,sort_order:i})));
      if(error)throw error;
    },
  },
};

const DEFAULT_CITIES = [
  {name:"울산",tz:"Asia/Seoul"},{name:"서울",tz:"Asia/Seoul"},
  {name:"시드니",tz:"Australia/Sydney"},{name:"도쿄",tz:"Asia/Tokyo"},
  {name:"뉴욕",tz:"America/New_York"},
];
const TZ_LIST = [
  {l:"서울",tz:"Asia/Seoul"},{l:"부산",tz:"Asia/Seoul"},{l:"제주",tz:"Asia/Seoul"},
  {l:"도쿄",tz:"Asia/Tokyo"},{l:"오사카",tz:"Asia/Tokyo"},
  {l:"베이징",tz:"Asia/Shanghai"},{l:"홍콩",tz:"Asia/Hong_Kong"},
  {l:"싱가포르",tz:"Asia/Singapore"},{l:"방콕",tz:"Asia/Bangkok"},
  {l:"두바이",tz:"Asia/Dubai"},{l:"모스크바",tz:"Europe/Moscow"},
  {l:"파리",tz:"Europe/Paris"},{l:"베를린",tz:"Europe/Berlin"},
  {l:"런던",tz:"Europe/London"},{l:"뉴욕",tz:"America/New_York"},
  {l:"로스앤젤레스",tz:"America/Los_Angeles"},{l:"시카고",tz:"America/Chicago"},
  {l:"밴쿠버",tz:"America/Vancouver"},{l:"상파울루",tz:"America/Sao_Paulo"},
  {l:"시드니",tz:"Australia/Sydney"},{l:"멜버른",tz:"Australia/Melbourne"},
  {l:"브리즈번",tz:"Australia/Brisbane"},{l:"애들레이드",tz:"Australia/Adelaide"},
  {l:"퍼스",tz:"Australia/Perth"},{l:"다윈",tz:"Australia/Darwin"},
  {l:"호바트",tz:"Australia/Hobart"},{l:"오클랜드",tz:"Pacific/Auckland"},
  {l:"하와이",tz:"Pacific/Honolulu"},
];
const CURRENCIES = [
  {code:"usd",sym:"$",name:"미국 달러",abbr:"USD",flag:"🇺🇸"},
  {code:"eur",sym:"€",name:"유로",abbr:"EUR",flag:"🇪🇺"},
  {code:"jpy",sym:"¥",name:"일본 엔",abbr:"JPY",flag:"🇯🇵"},
  {code:"cny",sym:"¥",name:"중국 위안",abbr:"CNY",flag:"🇨🇳"},
  {code:"gbp",sym:"£",name:"영국 파운드",abbr:"GBP",flag:"🇬🇧"},
  {code:"aud",sym:"A$",name:"호주 달러",abbr:"AUD",flag:"🇦🇺"},
  {code:"sgd",sym:"S$",name:"싱가포르 달러",abbr:"SGD",flag:"🇸🇬"},
  {code:"hkd",sym:"HK$",name:"홍콩 달러",abbr:"HKD",flag:"🇭🇰"},
  {code:"cad",sym:"C$",name:"캐나다 달러",abbr:"CAD",flag:"🇨🇦"},
  {code:"thb",sym:"฿",name:"태국 바트",abbr:"THB",flag:"🇹🇭"},
];
const PC={high:"#eb4e3d",medium:"#e9a23b",low:"#4aac6b"};
const PL={high:"높음",medium:"보통",low:"낮음"};
const CATS=["업무","개인","프로젝트","미팅","기타"];
const DOW=["일","월","화","수","목","금","토"];
const WX=(c)=>{
  if(c===0)return{icon:"☀",txt:"맑음",grad:"linear-gradient(135deg,#f6d365,#fda085)"};
  if(c<=3)return{icon:"⛅",txt:"구름 조금",grad:"linear-gradient(135deg,#d7e1ec,#b0bfc8)"};
  if(c<=48)return{icon:"🌫",txt:"안개",grad:"linear-gradient(135deg,#e0e0e0,#bdbdbd)"};
  if(c<=55)return{icon:"🌦",txt:"이슬비",grad:"linear-gradient(135deg,#89f7fe,#66a6ff)"};
  if(c<=67)return{icon:"🌧",txt:"비",grad:"linear-gradient(135deg,#4facfe,#00f2fe)"};
  if(c<=77)return{icon:"❄",txt:"눈",grad:"linear-gradient(135deg,#e0c3fc,#8ec5fc)"};
  if(c<=82)return{icon:"🌦",txt:"소나기",grad:"linear-gradient(135deg,#43e97b,#38f9d7)"};
  return{icon:"⛈",txt:"뇌우",grad:"linear-gradient(135deg,#4b6cb7,#182848)"};
};

async function callClaude(sys,msg,img){
  const content=img?[{type:"image",source:{type:"base64",media_type:"image/jpeg",data:img}},{type:"text",text:msg}]:msg;
  const r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:1000,system:sys,messages:[{role:"user",content}]})});
  return (await r.json()).content?.[0]?.text||"";
}

const C={
  bg:"var(--color-background-primary)",bg2:"var(--color-background-secondary)",
  border:"var(--color-border-tertiary)",border2:"var(--color-border-secondary)",
  txt:"var(--color-text-primary)",txt2:"var(--color-text-secondary)",txt3:"var(--color-text-tertiary)",
  blue:"#2383e2",green:"#4aac6b",red:"#eb4e3d",amber:"#e9a23b",purple:"#9065b0",
};
const IS={width:"100%",padding:"7px 10px",borderRadius:6,border:`1px solid ${C.border2}`,background:C.bg2,color:C.txt,fontSize:13,boxSizing:"border-box",outline:"none"};

function Tag({children,color="#e0e0e0",textColor="#555"}){
  return <span style={{display:"inline-flex",alignItems:"center",fontSize:11,fontWeight:500,padding:"2px 7px",borderRadius:4,background:color,color:textColor,whiteSpace:"nowrap"}}>{children}</span>;
}
function PTag({p}){
  const cols={high:["#fdecec","#c0392b"],medium:["#fef6e4","#b7791f"],low:["#e6f7ee","#276749"]};
  return <Tag color={cols[p][0]} textColor={cols[p][1]}>{PL[p]}</Tag>;
}
function PageTitle({icon,title,sub}){
  return(
    <div style={{marginBottom:28}}>
      <div style={{fontSize:36,lineHeight:1,marginBottom:8}}>{icon}</div>
      <h1 style={{fontSize:26,fontWeight:700,color:C.txt,margin:"0 0 4px",letterSpacing:"-0.3px"}}>{title}</h1>
      {sub&&<p style={{fontSize:14,color:C.txt2,margin:0}}>{sub}</p>}
    </div>
  );
}
function DBStatus({status}){
  const cfg={ok:{c:"#4aac6b",t:"Supabase 연결됨"},err:{c:"#eb4e3d",t:"연결 오류"},loading:{c:"#e9a23b",t:"연결 중…"}};
  const s=cfg[status]||cfg.loading;
  return(
    <div style={{display:"flex",alignItems:"center",gap:5,fontSize:11,color:s.c}}>
      <div style={{width:7,height:7,borderRadius:"50%",background:s.c}}/>
      {s.t}
    </div>
  );
}

/* ── Dashboard ── */
function Dashboard({tasks,clocks,cities,rates,wxCurrent}){
  const total=tasks.length,done=tasks.filter(t=>t.done).length;
  const today=new Date().toISOString().split("T")[0];
  const overdue=tasks.filter(t=>!t.done&&t.dueDate&&new Date(t.dueDate)<new Date()).length;
  const upcoming=[...tasks].filter(t=>!t.done).sort((a,b)=>{
    if(!a.dueDate&&!b.dueDate)return 0;if(!a.dueDate)return 1;if(!b.dueDate)return -1;
    return new Date(a.dueDate)-new Date(b.dueDate);
  }).slice(0,5);
  const stats=[
    {l:"전체",v:total,c:C.blue,bg:"#eef4fd"},{l:"완료",v:done,c:C.green,bg:"#edf7f1"},
    {l:"진행 중",v:total-done,c:C.amber,bg:"#fef9ec"},{l:"기한 초과",v:overdue,c:C.red,bg:"#fef0ee"},
  ];
  const wx=wxCurrent?WX(wxCurrent.weathercode):null;
  return(
    <div>
      <PageTitle icon="🏠" title="대시보드" sub={new Date().toLocaleDateString("ko-KR",{year:"numeric",month:"long",day:"numeric",weekday:"long"})}/>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:12,marginBottom:24}}>
        {stats.map(x=>(
          <div key={x.l} style={{background:x.bg,borderRadius:10,padding:"16px 18px",border:`1px solid ${x.c}22`}}>
            <div style={{fontSize:28,fontWeight:700,color:x.c,lineHeight:1}}>{x.v}</div>
            <div style={{fontSize:13,color:x.c,marginTop:5,fontWeight:500}}>{x.l}</div>
          </div>
        ))}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:16}}>
        <div style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:18}}>
          <div style={{fontSize:12,fontWeight:600,color:C.txt2,textTransform:"uppercase",letterSpacing:"0.6px",marginBottom:14}}>임박 태스크</div>
          {upcoming.length===0?<div style={{fontSize:13,color:C.txt3,padding:"12px 0"}}>진행 중인 태스크 없음</div>:
            upcoming.map(t=>(
              <div key={t.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"9px 0",borderBottom:`1px solid ${C.border}`}}>
                <span style={{fontSize:13,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:"56%"}}>{t.title}</span>
                <div style={{display:"flex",gap:5,alignItems:"center"}}>
                  <PTag p={t.priority}/>
                  {t.dueDate&&<span style={{fontSize:11,color:new Date(t.dueDate)<new Date()?C.red:C.txt3}}>{t.dueDate}</span>}
                </div>
              </div>
            ))
          }
        </div>
        <div style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:18}}>
          <div style={{fontSize:12,fontWeight:600,color:C.txt2,textTransform:"uppercase",letterSpacing:"0.6px",marginBottom:14}}>세계 시각</div>
          {cities.slice(0,6).map(c=>(
            <div key={c.tz+c.name} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 0",borderBottom:`1px solid ${C.border}`}}>
              <span style={{fontSize:13}}>{c.name}</span>
              <span style={{fontSize:13,fontFamily:"var(--font-mono)",color:C.blue,fontWeight:500}}>{(clocks[c.name+c.tz]||"--:--").slice(0,5)}</span>
            </div>
          ))}
        </div>
        <div style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:18}}>
          {wx?(
            <>
              <div style={{fontSize:12,fontWeight:600,color:C.txt2,textTransform:"uppercase",letterSpacing:"0.6px",marginBottom:14}}>현재 날씨 · {wxCurrent._city}</div>
              <div style={{background:wx.grad,borderRadius:8,padding:"16px 20px",color:"#fff"}}>
                <div style={{fontSize:13,opacity:0.9,marginBottom:4}}>{wx.txt}</div>
                <div style={{fontSize:44,fontWeight:700,lineHeight:1}}>{Math.round(wxCurrent.temperature_2m)}<span style={{fontSize:24}}>°C</span></div>
                <div style={{fontSize:12,opacity:0.85,marginTop:6}}>체감 {Math.round(wxCurrent.apparent_temperature)}° · 습도 {wxCurrent.relative_humidity_2m}%</div>
              </div>
            </>
          ):(
            <>
              <div style={{fontSize:12,fontWeight:600,color:C.txt2,textTransform:"uppercase",letterSpacing:"0.6px",marginBottom:14}}>환율 (KRW 기준)</div>
              {rates.loading?<div style={{fontSize:13,color:C.txt3}}>불러오는 중…</div>:
                ["usd","eur","jpy","aud"].map(code=>{
                  const cur=CURRENCIES.find(x=>x.code===code),v=rates.data?.[code];
                  return(
                    <div key={code} style={{display:"flex",justifyContent:"space-between",padding:"8px 0",borderBottom:`1px solid ${C.border}`}}>
                      <span style={{fontSize:13}}>{cur.flag} {cur.abbr}</span>
                      <span style={{fontSize:13,fontFamily:"var(--font-mono)",color:C.blue,fontWeight:500}}>{v?`₩${Math.round(v).toLocaleString()}`:"—"}</span>
                    </div>
                  );
                })
              }
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── CalView ── */
function CalView({tasks}){
  const today=new Date();
  const [cur,setCur]=useState({y:today.getFullYear(),m:today.getMonth()});
  const [sel,setSel]=useState(null);
  const fd=new Date(cur.y,cur.m,1).getDay();
  const dim=new Date(cur.y,cur.m+1,0).getDate();
  const cells=[...Array(fd).fill(null),...Array.from({length:dim},(_,i)=>i+1)];
  while(cells.length%7!==0)cells.push(null);
  const pad=n=>String(n).padStart(2,"0");
  const todayStr=today.toISOString().split("T")[0];
  const byDate={};tasks.forEach(t=>{if(t.dueDate){byDate[t.dueDate]=byDate[t.dueDate]||[];byDate[t.dueDate].push(t);}});
  const selStr=sel?`${cur.y}-${pad(cur.m+1)}-${pad(sel)}`:null;
  const selTasks=selStr?byDate[selStr]||[]:[];
  return(
    <div>
      <div style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:20}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18}}>
          <button onClick={()=>setCur(c=>{const nm=c.m-1;return nm<0?{y:c.y-1,m:11}:{y:c.y,m:nm};})} style={{background:"none",border:`1px solid ${C.border2}`,borderRadius:6,padding:"4px 12px",cursor:"pointer",fontSize:16,color:C.txt2}}>‹</button>
          <span style={{fontSize:15,fontWeight:600,color:C.txt}}>{cur.y}년 {cur.m+1}월</span>
          <button onClick={()=>setCur(c=>{const nm=c.m+1;return nm>11?{y:c.y+1,m:0}:{y:c.y,m:nm};})} style={{background:"none",border:`1px solid ${C.border2}`,borderRadius:6,padding:"4px 12px",cursor:"pointer",fontSize:16,color:C.txt2}}>›</button>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",textAlign:"center",gap:2}}>
          {["일","월","화","수","목","금","토"].map((d,i)=>(
            <div key={d} style={{fontSize:11,fontWeight:600,color:i===0?C.red:i===6?C.blue:C.txt3,padding:"4px 0",textTransform:"uppercase",letterSpacing:"0.5px"}}>{d}</div>
          ))}
          {cells.map((day,idx)=>{
            const ds=day?`${cur.y}-${pad(cur.m+1)}-${pad(day)}`:null;
            const dt=ds?byDate[ds]||[]:[];
            const isTd=ds===todayStr,isSel=day===sel,dow=idx%7;
            return(
              <div key={idx} onClick={()=>day&&setSel(isSel?null:day)} style={{minHeight:54,padding:"4px 3px",borderRadius:7,background:isSel?"#eef4fd":isTd?"#f7f7f5":"transparent",border:isTd?`1.5px solid ${C.blue}`:"1.5px solid transparent",cursor:day?"pointer":"default"}}>
                {day&&<>
                  <div style={{fontSize:12,fontWeight:isTd?700:400,color:isSel?C.blue:dow===0?C.red:dow===6?C.blue:C.txt,marginBottom:2}}>{day}</div>
                  {dt.slice(0,2).map(t=>(
                    <div key={t.id} style={{fontSize:10,background:PC[t.priority]+"33",color:PC[t.priority],borderRadius:3,padding:"1px 3px",marginBottom:1,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.title}</div>
                  ))}
                  {dt.length>2&&<div style={{fontSize:10,color:C.txt3}}>+{dt.length-2}</div>}
                </>}
              </div>
            );
          })}
        </div>
      </div>
      {sel&&(
        <div style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:18,marginTop:12}}>
          <div style={{fontSize:12,fontWeight:600,color:C.txt2,textTransform:"uppercase",letterSpacing:"0.6px",marginBottom:12}}>{cur.m+1}월 {sel}일 · 태스크 {selTasks.length}개</div>
          {selTasks.length===0?<div style={{fontSize:13,color:C.txt3}}>이 날 마감 태스크 없음</div>:
            selTasks.map(t=>(
              <div key={t.id} style={{display:"flex",gap:10,alignItems:"center",padding:"9px 0",borderBottom:`1px solid ${C.border}`}}>
                <div style={{width:7,height:7,borderRadius:"50%",background:PC[t.priority],flexShrink:0}}/>
                <span style={{fontSize:14,textDecoration:t.done?"line-through":"none",color:t.done?C.txt3:C.txt}}>{t.title}</span>
                {t.done&&<Tag color="#edf7f1" textColor="#276749">완료</Tag>}
              </div>
            ))
          }
        </div>
      )}
    </div>
  );
}

/* ── Tasks ── */
function Tasks({tasks,onAdd,onToggle,onDelete}){
  const [view,setView]=useState("list");
  const [filter,setFilter]=useState("active");
  const [adding,setAdding]=useState(false);
  const [saving,setSaving]=useState(false);
  const [f,setF]=useState({title:"",category:"업무",priority:"medium",dueDate:"",notes:""});
  const titleRef=useRef();

  const add=async()=>{
    if(!f.title.trim())return;
    setSaving(true);
    await onAdd(f);
    setF({title:"",category:"업무",priority:"medium",dueDate:"",notes:""});
    setAdding(false);setSaving(false);
  };

  const filtered=tasks.filter(t=>{
    if(filter==="active")return !t.done;if(filter==="done")return t.done;
    if(filter==="overdue")return !t.done&&t.dueDate&&new Date(t.dueDate)<new Date();return true;
  }).sort((a,b)=>{if(a.done!==b.done)return a.done?1:-1;return ({high:0,medium:1,low:2}[a.priority])-({high:0,medium:1,low:2}[b.priority]);});

  return(
    <div>
      <PageTitle icon="✅" title="태스크" sub={`${tasks.filter(t=>!t.done).length}개 진행 중 · ${tasks.filter(t=>t.done).length}개 완료`}/>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16,flexWrap:"wrap",gap:8}}>
        <div style={{display:"flex",gap:4}}>
          {[["list","목록"],["cal","캘린더"]].map(([v,l])=>(
            <button key={v} onClick={()=>setView(v)} style={{padding:"5px 12px",borderRadius:6,border:"none",background:view===v?"#eef4fd":"transparent",color:view===v?C.blue:C.txt2,cursor:"pointer",fontSize:13,fontWeight:view===v?500:400}}>{l}</button>
          ))}
          {view==="list"&&<div style={{width:1,background:C.border,margin:"0 4px"}}/>}
          {view==="list"&&[["all","전체"],["active","진행"],["done","완료"],["overdue","기한초과"]].map(([v,l])=>(
            <button key={v} onClick={()=>setFilter(v)} style={{padding:"5px 12px",borderRadius:6,border:"none",background:filter===v?"#f0f0ef":"transparent",color:filter===v?C.txt:C.txt2,cursor:"pointer",fontSize:13}}>{l}</button>
          ))}
        </div>
        {view==="list"&&(
          <button onClick={()=>{setAdding(true);setTimeout(()=>titleRef.current?.focus(),50);}} style={{padding:"6px 14px",borderRadius:6,border:`1px solid ${C.border2}`,background:C.bg,color:C.txt,cursor:"pointer",fontSize:13,display:"flex",alignItems:"center",gap:5}}>
            <span style={{fontSize:16,lineHeight:1}}>+</span> 새 태스크
          </button>
        )}
      </div>
      {view==="cal"?<CalView tasks={tasks}/>:(
        <div style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,overflow:"hidden"}}>
          <div style={{display:"grid",gridTemplateColumns:"32px 1fr 80px 68px 96px 32px",gap:"0 8px",alignItems:"center",padding:"10px 16px",background:"#f7f7f5",borderBottom:`1px solid ${C.border}`}}>
            {["","제목","우선순위","카테고리","마감일",""].map((h,i)=>(
              <div key={i} style={{fontSize:11,fontWeight:600,color:C.txt3,letterSpacing:"0.5px",textTransform:"uppercase"}}>{h}</div>
            ))}
          </div>
          {filtered.length===0&&!adding&&<div style={{textAlign:"center",padding:"40px 0",color:C.txt3,fontSize:14}}>태스크가 없습니다</div>}
          {filtered.map(t=>{
            const isOv=!t.done&&t.dueDate&&new Date(t.dueDate)<new Date();
            return(
              <div key={t.id} style={{display:"grid",gridTemplateColumns:"32px 1fr 80px 68px 96px 32px",gap:"0 8px",alignItems:"center",padding:"11px 16px",borderBottom:`1px solid ${C.border}`}}>
                <div onClick={()=>onToggle(t.id,t.done)} style={{width:16,height:16,borderRadius:4,border:`1.5px solid ${t.done?C.green:C.border2}`,background:t.done?C.green:"transparent",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:10,flexShrink:0}}>
                  {t.done&&"✓"}
                </div>
                <div>
                  <div style={{fontSize:14,color:t.done?C.txt3:C.txt,textDecoration:t.done?"line-through":"none"}}>{t.title}</div>
                  {t.notes&&<div style={{fontSize:12,color:C.txt3,marginTop:2}}>{t.notes}</div>}
                </div>
                <div><PTag p={t.priority}/></div>
                <div style={{fontSize:12,color:C.txt2}}>{t.category}</div>
                <div style={{fontSize:12,color:isOv?C.red:C.txt3}}>{isOv&&"⚠ "}{t.dueDate||"—"}</div>
                <button onClick={()=>onDelete(t.id)} style={{background:"none",border:"none",color:C.txt3,cursor:"pointer",fontSize:16,padding:0}}>×</button>
              </div>
            );
          })}
          {adding&&(
            <div style={{padding:"14px 16px",borderBottom:`1px solid ${C.border}`,background:"#fafafa"}}>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
                <input ref={titleRef} placeholder="태스크 제목 *" value={f.title} onChange={e=>setF(p=>({...p,title:e.target.value}))} onKeyDown={e=>{if(e.key==="Enter")add();if(e.key==="Escape"){setAdding(false);}}} style={{...IS,gridColumn:"1/-1",fontSize:14}}/>
                <select value={f.category} onChange={e=>setF(p=>({...p,category:e.target.value}))} style={IS}>{CATS.map(c=><option key={c}>{c}</option>)}</select>
                <select value={f.priority} onChange={e=>setF(p=>({...p,priority:e.target.value}))} style={IS}>
                  <option value="high">높음</option><option value="medium">보통</option><option value="low">낮음</option>
                </select>
                <input type="date" value={f.dueDate} onChange={e=>setF(p=>({...p,dueDate:e.target.value}))} style={IS}/>
                <input placeholder="메모 (선택)" value={f.notes} onChange={e=>setF(p=>({...p,notes:e.target.value}))} style={IS}/>
              </div>
              <div style={{display:"flex",gap:8}}>
                <button onClick={add} disabled={saving} style={{padding:"6px 16px",borderRadius:6,border:"none",background:saving?"#aaa":C.blue,color:"#fff",cursor:"pointer",fontSize:13,fontWeight:500}}>{saving?"저장 중…":"저장"}</button>
                <button onClick={()=>setAdding(false)} style={{padding:"6px 16px",borderRadius:6,border:`1px solid ${C.border2}`,background:"transparent",color:C.txt2,cursor:"pointer",fontSize:13}}>취소</button>
              </div>
            </div>
          )}
          <div onClick={()=>{setAdding(true);setTimeout(()=>titleRef.current?.focus(),50);}} style={{padding:"12px 16px",color:C.txt3,fontSize:13,cursor:"pointer",display:"flex",alignItems:"center",gap:6}}>
            <span style={{fontSize:17}}>+</span> 새 태스크 추가
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Weather ── */
function Weather({onCurrent}){
  const [loc,setLoc]=useState({name:"울산",lat:35.5384,lon:129.3114});
  const [q,setQ]=useState(""),[sugg,setSugg]=useState([]);
  const [data,setData]=useState(null),[loading,setLoading]=useState(false),[err,setErr]=useState(null);
  const deb=useRef(null);
  const loadWx=async(l)=>{
    setLoading(true);setErr(null);setData(null);
    try{
      const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${l.lat}&longitude=${l.lon}&current=temperature_2m,apparent_temperature,weathercode,windspeed_10m,relative_humidity_2m&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&forecast_days=7`);
      if(!r.ok)throw new Error("API 오류 "+r.status);
      const d=await r.json();if(!d.current)throw new Error("응답 형식 오류");
      d._city=l.name;setData(d);if(onCurrent)onCurrent({...d.current,_city:l.name});
    }catch(e){setErr("날씨를 불러오지 못했습니다: "+e.message);}
    setLoading(false);
  };
  useEffect(()=>{loadWx(loc);},[]);
  const onQ=v=>{
    setQ(v);clearTimeout(deb.current);if(!v.trim()){setSugg([]);return;}
    deb.current=setTimeout(async()=>{
      try{const r=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(v)}&count=8&language=ko`);const d=await r.json();setSugg(d.results||[]);}catch{}
    },400);
  };
  const pick=r=>{const l={name:r.name,lat:r.latitude,lon:r.longitude};setLoc(l);setQ("");setSugg([]);loadWx(l);};
  const cur=data?.current,daily=data?.daily,wx=cur?WX(cur.weathercode):null;
  return(
    <div>
      <PageTitle icon="🌤" title="날씨" sub={loc.name}/>
      <div style={{position:"relative",marginBottom:16}}>
        <input placeholder="도시 검색… (한국어 또는 영문)" value={q} onChange={e=>onQ(e.target.value)} style={{...IS,padding:"10px 14px",fontSize:14,borderRadius:8}}/>
        {sugg.length>0&&(
          <div style={{position:"absolute",top:"calc(100% + 4px)",left:0,right:0,background:C.bg,border:`1px solid ${C.border2}`,borderRadius:8,zIndex:30,overflow:"hidden",boxShadow:"0 4px 20px rgba(0,0,0,0.1)"}}>
            {sugg.map((r,i)=>(
              <div key={i} onClick={()=>pick(r)} style={{padding:"11px 16px",cursor:"pointer",fontSize:13,borderBottom:`1px solid ${C.border}`,display:"flex",justifyContent:"space-between"}}>
                <span style={{fontWeight:500}}>{r.name}</span>
                <span style={{fontSize:12,color:C.txt3}}>{r.admin1&&`${r.admin1}, `}{r.country}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      {loading&&<div style={{textAlign:"center",padding:80,color:C.txt3}}><div style={{fontSize:40,marginBottom:12}}>🌍</div><div style={{fontSize:14}}>날씨 불러오는 중…</div></div>}
      {err&&<div style={{padding:20,background:"#fef0ee",borderRadius:8,color:C.red,fontSize:13}}>{err}</div>}
      {!loading&&!err&&cur&&wx&&(
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <div style={{background:wx.grad,borderRadius:14,padding:"28px 28px 24px",color:"#fff",display:"flex",justifyContent:"space-between",alignItems:"flex-end"}}>
            <div>
              <div style={{fontSize:13,opacity:0.85,fontWeight:500,marginBottom:6}}>{loc.name}</div>
              <div style={{fontSize:80,fontWeight:700,lineHeight:1,letterSpacing:"-2px"}}>{Math.round(cur.temperature_2m)}<span style={{fontSize:40}}>°</span></div>
              <div style={{fontSize:16,marginTop:10,fontWeight:500}}>{wx.txt}</div>
              <div style={{fontSize:13,opacity:0.8,marginTop:6}}>체감 {Math.round(cur.apparent_temperature)}° · 습도 {cur.relative_humidity_2m}% · 바람 {Math.round(cur.windspeed_10m)} km/h</div>
            </div>
            <div style={{fontSize:100,opacity:0.3,lineHeight:1,userSelect:"none"}}>{wx.icon}</div>
          </div>
          <div style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:"18px 20px"}}>
            <div style={{fontSize:11,fontWeight:600,color:C.txt2,textTransform:"uppercase",letterSpacing:"0.6px",marginBottom:16}}>7일 예보</div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:4,textAlign:"center"}}>
              {daily.time.map((date,i)=>{
                const info=WX(daily.weathercode[i]),isToday=i===0;
                return(
                  <div key={i} style={{padding:"12px 4px",borderRadius:8,background:isToday?"#f7f7f5":"transparent"}}>
                    <div style={{fontSize:11,color:isToday?C.blue:C.txt3,fontWeight:isToday?600:400,marginBottom:8}}>{isToday?"오늘":DOW[new Date(date).getDay()]}</div>
                    <div style={{fontSize:22,marginBottom:8}}>{info.icon}</div>
                    <div style={{fontSize:13,fontWeight:600,color:C.txt}}>{Math.round(daily.temperature_2m_max[i])}°</div>
                    <div style={{fontSize:12,color:C.txt3}}>{Math.round(daily.temperature_2m_min[i])}°</div>
                    {daily.precipitation_sum[i]>0&&<div style={{fontSize:10,color:C.blue,marginTop:3}}>{daily.precipitation_sum[i].toFixed(1)}㎜</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Translate ── */
function Translate(){
  const [inp,setInp]=useState(""),[out,setOut]=useState(""),[dir,setDir]=useState("ko-en");
  const [loading,setLoading]=useState(false),[copied,setCopied]=useState(false);
  const swap=()=>{setDir(d=>d==="ko-en"?"en-ko":"ko-en");setInp(out);setOut("");};
  const go=async()=>{
    if(!inp.trim())return;setLoading(true);setOut("");
    try{const sys=dir==="ko-en"?"You are a professional Korean to English translator. Output only the English translation.":"당신은 전문 영한 번역가입니다. 번역문만 출력하세요.";setOut(await callClaude(sys,inp));}catch{setOut("오류가 발생했습니다.");}
    setLoading(false);
  };
  return(
    <div>
      <PageTitle icon="🌐" title="번역기" sub="한국어 ↔ 영어 AI 번역"/>
      <div style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:20}}>
        <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:18,padding:"0 0 16px",borderBottom:`1px solid ${C.border}`}}>
          <div style={{padding:"6px 14px",borderRadius:6,background:"#eef4fd",color:C.blue,fontSize:13,fontWeight:500}}>{dir==="ko-en"?"🇰🇷 한국어":"🇺🇸 English"}</div>
          <button onClick={swap} style={{padding:"6px 14px",borderRadius:6,border:`1px solid ${C.border2}`,background:"transparent",cursor:"pointer",fontSize:16,color:C.txt2}}>⇄</button>
          <div style={{padding:"6px 14px",borderRadius:6,background:"#f0f0ef",color:C.txt2,fontSize:13}}>{dir==="ko-en"?"🇺🇸 English":"🇰🇷 한국어"}</div>
          <button onClick={go} disabled={loading||!inp.trim()} style={{marginLeft:"auto",padding:"7px 18px",borderRadius:6,border:"none",background:loading||!inp.trim()?"#e0e0e0":C.blue,color:"#fff",cursor:loading||!inp.trim()?"not-allowed":"pointer",fontSize:13,fontWeight:500}}>
            {loading?"번역 중…":"번역"}
          </button>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
          <div>
            <div style={{fontSize:11,fontWeight:600,color:C.txt3,marginBottom:8,textTransform:"uppercase",letterSpacing:"0.5px"}}>{dir==="ko-en"?"입력":"Input"}</div>
            <textarea placeholder={dir==="ko-en"?"한국어를 입력하세요…":"Enter English text…"} value={inp} onChange={e=>setInp(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&e.metaKey)go();}} style={{...IS,height:220,resize:"vertical",fontSize:14,lineHeight:1.6}}/>
          </div>
          <div>
            <div style={{fontSize:11,fontWeight:600,color:C.txt3,marginBottom:8,textTransform:"uppercase",letterSpacing:"0.5px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <span>{dir==="ko-en"?"Translation":"번역 결과"}</span>
              {out&&!loading&&<button onClick={()=>{navigator.clipboard.writeText(out);setCopied(true);setTimeout(()=>setCopied(false),1500);}} style={{fontSize:11,padding:"2px 8px",borderRadius:4,border:`1px solid ${C.border2}`,background:"transparent",cursor:"pointer",color:C.txt2}}>{copied?"✓ 복사됨":"복사"}</button>}
            </div>
            <div style={{...IS,height:220,overflow:"auto",whiteSpace:"pre-wrap",wordBreak:"break-word",color:out?C.txt:C.txt3,fontSize:14,lineHeight:1.6}}>
              {loading?<span style={{color:C.txt3}}>번역 중…</span>:out||(dir==="ko-en"?"Translation appears here…":"번역 결과…")}
            </div>
          </div>
        </div>
        <div style={{fontSize:12,color:C.txt3,marginTop:12}}>⌘ + Enter로 빠른 번역</div>
      </div>
    </div>
  );
}

/* ── Clock ── */
function Clock({cities,onSetCities,clocks}){
  const [edit,setEdit]=useState(false),[newName,setNewName]=useState(""),[newTz,setNewTz]=useState(TZ_LIST[0].tz),[q,setQ]=useState("");
  const filt=TZ_LIST.filter(t=>t.l.includes(q)||t.tz.toLowerCase().includes(q.toLowerCase()));
  const getH=tz=>{try{return parseInt(new Date().toLocaleTimeString("ko-KR",{timeZone:tz,hour:"2-digit",hour12:false}));}catch{return 12;}};
  const getDate=tz=>new Date().toLocaleDateString("ko-KR",{timeZone:tz,weekday:"short",month:"numeric",day:"numeric"});
  const addCity=()=>{
    const name=newName.trim()||TZ_LIST.find(t=>t.tz===newTz)?.l||newTz;
    if(cities.find(c=>c.tz===newTz&&c.name===name))return;
    onSetCities([...cities,{name,tz:newTz}]);setNewName("");setQ("");
  };
  return(
    <div>
      <PageTitle icon="🕐" title="세계시계" sub={`${cities.length}개 도시`}/>
      <div style={{display:"flex",justifyContent:"flex-end",marginBottom:16}}>
        <button onClick={()=>setEdit(e=>!e)} style={{padding:"6px 14px",borderRadius:6,border:`1px solid ${C.border2}`,background:edit?"#eef4fd":"transparent",color:edit?C.blue:C.txt2,cursor:"pointer",fontSize:13}}>
          {edit?"완료":"도시 편집"}
        </button>
      </div>
      {edit&&(
        <div style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:16,marginBottom:16}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 2fr auto",gap:10,alignItems:"flex-end"}}>
            <div>
              <div style={{fontSize:12,color:C.txt3,marginBottom:5}}>표시 이름</div>
              <input placeholder="예: 멜버른 사무소" value={newName} onChange={e=>setNewName(e.target.value)} style={IS}/>
            </div>
            <div style={{position:"relative"}}>
              <div style={{fontSize:12,color:C.txt3,marginBottom:5}}>도시 검색</div>
              <input placeholder="도시명으로 검색…" value={q} onChange={e=>setQ(e.target.value)} style={IS}/>
              {q&&(
                <div style={{position:"absolute",top:"100%",left:0,right:0,background:C.bg,border:`1px solid ${C.border2}`,borderRadius:8,zIndex:20,maxHeight:200,overflowY:"auto",boxShadow:"0 4px 16px rgba(0,0,0,0.1)"}}>
                  {filt.slice(0,10).map(t=>(
                    <div key={t.tz+t.l} onClick={()=>{setNewTz(t.tz);setQ(t.l);}} style={{padding:"9px 14px",cursor:"pointer",fontSize:13,borderBottom:`1px solid ${C.border}`,display:"flex",justifyContent:"space-between"}}>
                      <span>{t.l}</span><span style={{fontSize:11,color:C.txt3}}>{t.tz}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <button onClick={addCity} style={{padding:"7px 16px",borderRadius:6,border:"none",background:C.blue,color:"#fff",cursor:"pointer",fontSize:13,height:34,whiteSpace:"nowrap",fontWeight:500}}>+ 추가</button>
          </div>
        </div>
      )}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(155px,1fr))",gap:12}}>
        {cities.map((c,i)=>{
          const h=getH(c.tz),isDay=h>=6&&h<20,t=clocks[c.name+c.tz]||"--:--:--";
          return(
            <div key={c.tz+c.name+i} style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:"18px 16px",textAlign:"center",position:"relative",borderTop:`3px solid ${isDay?"#f6ad55":"#667eea"}`}}>
              {edit&&<button onClick={()=>onSetCities(cities.filter((_,j)=>j!==i))} style={{position:"absolute",top:8,right:10,background:"none",border:"none",color:C.red,cursor:"pointer",fontSize:15,padding:0}}>×</button>}
              <div style={{fontSize:11,color:isDay?"#c05621":"#4a5568",fontWeight:600,marginBottom:6,letterSpacing:"0.5px"}}>{isDay?"낮":"밤"}</div>
              <div style={{fontSize:13,color:C.txt2,marginBottom:8}}>{c.name}</div>
              <div style={{fontSize:30,fontFamily:"var(--font-mono)",fontWeight:600,letterSpacing:1,color:C.txt,lineHeight:1}}>{t.slice(0,5)}</div>
              <div style={{fontSize:11,color:C.txt3,marginTop:8}}>{getDate(c.tz)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Exchange ── */
function Exchange({rates}){
  const [amount,setAmount]=useState(100000),[base,setBase]=useState("krw");
  const allC=[{code:"krw",sym:"₩",name:"한국 원",abbr:"KRW",flag:"🇰🇷"},...CURRENCIES];
  const toKrw=(code,amt)=>code==="krw"?amt:(rates.data?.[code]?amt*rates.data[code]:null);
  const fromKrw=(code,k)=>code==="krw"?k:(rates.data?.[code]?k/rates.data[code]:null);
  const conv=(from,to,amt)=>{const k=toKrw(from,amt);return k===null?null:fromKrw(to,k);};
  const fmt=(code,val)=>{if(val===null)return"—";const c=allC.find(x=>x.code===code),sym=c?.sym||"";return(code==="krw"||code==="jpy")?`${sym}${Math.round(val).toLocaleString()}`:`${sym}${Number(val.toFixed(2)).toLocaleString()}`;};
  return(
    <div>
      <PageTitle icon="💱" title="환율" sub={rates.updatedAt?`${rates.updatedAt} 기준`:"실시간 환율"}/>
      <div style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:18,marginBottom:16}}>
        <div style={{display:"grid",gridTemplateColumns:"1fr 2fr",gap:12,alignItems:"flex-end"}}>
          <div><div style={{fontSize:12,color:C.txt3,marginBottom:5}}>금액</div><input type="number" value={amount} onChange={e=>setAmount(Number(e.target.value))} style={{...IS,fontSize:16,fontWeight:500}} min={0}/></div>
          <div><div style={{fontSize:12,color:C.txt3,marginBottom:5}}>기준 통화</div><select value={base} onChange={e=>setBase(e.target.value)} style={IS}>{allC.map(c=><option key={c.code} value={c.code}>{c.flag} {c.abbr} — {c.name}</option>)}</select></div>
        </div>
        {rates.error&&<div style={{fontSize:12,color:C.red,marginTop:10}}>{rates.error}</div>}
      </div>
      {rates.loading?<div style={{textAlign:"center",padding:60,color:C.txt3,fontSize:14}}>환율 불러오는 중…</div>:(
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(170px,1fr))",gap:12}}>
          {allC.filter(c=>c.code!==base).map(c=>{
            const val=conv(base,c.code,amount),r1=conv(base,c.code,1);
            return(
              <div key={c.code} onClick={()=>{setBase(c.code);setAmount(val!==null?Number(Number(val).toFixed(2)):1);}} style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:16,cursor:"pointer"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                  <span style={{fontSize:22}}>{c.flag}</span>
                  <Tag color="#f0f0ef" textColor={C.txt2}>{c.abbr}</Tag>
                </div>
                <div style={{fontSize:22,fontWeight:700,color:C.txt,fontFamily:"var(--font-mono)",letterSpacing:"-0.5px"}}>{fmt(c.code,val)}</div>
                <div style={{fontSize:12,color:C.txt3,marginTop:4}}>{c.name}</div>
                {r1!==null&&<div style={{fontSize:11,color:C.txt3,marginTop:4,borderTop:`1px solid ${C.border}`,paddingTop:6}}>1 {base.toUpperCase()} = {fmt(c.code,r1)}</div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ── Classify ── */
function Classify({classified,onAdd,onDelete}){
  const [inp,setInp]=useState(""),[type,setType]=useState("url");
  const [imgData,setImgData]=useState(null),[imgName,setImgName]=useState(""),[loading,setLoading]=useState(false);
  const fileRef=useRef();
  const CC={"뉴스":C.blue,"기술/개발":C.purple,"업무/비즈니스":C.amber,"SNS":"#e91e8c","쇼핑":C.green,"학습/교육":"#e67e22","문서":C.blue,"사진/이미지":C.green,"데이터/차트":C.amber,"코드":C.purple,"업무":C.amber,"기타":"#888","개인":C.blue,"아이디어":C.green,"메모":"#888"};
  const classify=async()=>{
    setLoading(true);
    try{
      let raw;
      if(type==="image"&&imgData)raw=await callClaude('Analyze image. Return ONLY JSON: {"category":"...","title":"...","summary":"...","tags":["..."]}.',"분류해주세요.",imgData);
      else if(type==="url")raw=await callClaude('Classify URL. Return ONLY JSON: {"category":"...","title":"...","summary":"...","tags":["..."]}. Categories: 뉴스,기술/개발,업무/비즈니스,SNS,쇼핑,학습/교육,기타.',`URL: ${inp}`);
      else raw=await callClaude('Classify text. Return ONLY JSON: {"category":"...","title":"...","summary":"...","tags":["..."]}. Categories: 업무,개인,기술,학습,아이디어,메모,기타.',inp);
      const result=JSON.parse(raw.replace(/```json|```/g,"").trim());
      await onAdd({...result,raw:type==="image"?imgName:inp,type});
      setInp("");setImgData(null);setImgName("");
    }catch(e){console.error(e);}
    setLoading(false);
  };
  return(
    <div>
      <PageTitle icon="🤖" title="AI 분류" sub="링크, 텍스트, 이미지를 AI가 자동으로 분류합니다"/>
      <div style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:20,marginBottom:16}}>
        <div style={{display:"flex",gap:4,marginBottom:14,background:"#f7f7f5",borderRadius:7,padding:4}}>
          {[["url","🔗 링크"],["text","📝 텍스트"],["image","🖼 이미지"]].map(([v,l])=>(
            <button key={v} onClick={()=>setType(v)} style={{flex:1,padding:"6px",borderRadius:5,border:"none",background:type===v?C.bg:"transparent",color:type===v?C.txt:C.txt2,cursor:"pointer",fontSize:13,fontWeight:type===v?500:400}}>{l}</button>
          ))}
        </div>
        {type!=="image"?(
          <textarea placeholder={type==="url"?"https://...":"분류할 텍스트를 입력하세요…"} value={inp} onChange={e=>setInp(e.target.value)} style={{...IS,height:90,resize:"vertical"}}/>
        ):(
          <div>
            <input ref={fileRef} type="file" accept="image/*" onChange={e=>{const f=e.target.files[0];if(!f)return;setImgName(f.name);const r=new FileReader();r.onload=ev=>setImgData(ev.target.result.split(",")[1]);r.readAsDataURL(f);}} style={{display:"none"}}/>
            <button onClick={()=>fileRef.current.click()} style={{...IS,height:60,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",color:C.txt2,gap:8}}>
              {imgName?`✓ ${imgName}`:"이미지 파일 선택…"}
            </button>
          </div>
        )}
        <div style={{display:"flex",justifyContent:"flex-end",marginTop:12}}>
          <button onClick={classify} disabled={loading||(type!=="image"?!inp.trim():!imgData)} style={{padding:"7px 20px",borderRadius:6,border:"none",background:loading||(!imgData&&!inp.trim())?"#ddd":C.blue,color:"#fff",cursor:"pointer",fontSize:13,fontWeight:500}}>
            {loading?"분류 중…":"AI로 분류하기"}
          </button>
        </div>
      </div>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        {classified.map(item=>{
          const cc=CC[item.category]||"#888";
          return(
            <div key={item.id} style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:"14px 16px",display:"flex",gap:12,alignItems:"flex-start",borderLeft:`4px solid ${cc}`}}>
              <div style={{flex:1}}>
                <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:6}}>
                  <Tag color={cc+"22"} textColor={cc}>{item.category}</Tag>
                  <span style={{fontSize:14,fontWeight:500,color:C.txt}}>{item.title}</span>
                </div>
                {item.summary&&<div style={{fontSize:13,color:C.txt2,marginBottom:8,lineHeight:1.5}}>{item.summary}</div>}
                <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>{(item.tags||[]).map(tag=><Tag key={tag} color="#f0f0ef" textColor={C.txt2}>#{tag}</Tag>)}</div>
                <div style={{fontSize:11,color:C.txt3,marginTop:6,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:"90%"}}>{item.raw}</div>
              </div>
              <button onClick={()=>onDelete(item.id)} style={{background:"none",border:"none",color:C.txt3,cursor:"pointer",fontSize:18,padding:0,flexShrink:0}}>×</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── App ── */
const TABS=[
  {id:"dashboard",icon:"🏠",label:"대시보드"},
  {id:"tasks",icon:"✅",label:"태스크"},
  {id:"weather",icon:"🌤",label:"날씨"},
  {id:"translate",icon:"🌐",label:"번역"},
  {id:"clock",icon:"🕐",label:"세계시계"},
  {id:"exchange",icon:"💱",label:"환율"},
  {id:"classify",icon:"🤖",label:"AI 분류"},
];

export default function App(){
  const [tab,setTab]=useState("dashboard");
  const [tasks,setTasks]=useState([]);
  const [classified,setClassified]=useState([]);
  const [cities,setCities]=useState(DEFAULT_CITIES);
  const [clocks,setClocks]=useState({});
  const [rates,setRates]=useState({loading:true,data:null,error:null,updatedAt:null});
  const [wxCurrent,setWxCurrent]=useState(null);
  const [dbStatus,setDbStatus]=useState("loading");

  /* ── initial load from Supabase ── */
  useEffect(()=>{
    (async()=>{
      try{
        const [t,cl,ci]=await Promise.all([db.tasks.load(),db.classified.load(),db.cities.load()]);
        setTasks(t);setClassified(cl);
        setCities(ci.length>0?ci:DEFAULT_CITIES);
        setDbStatus("ok");
      }catch(e){
        console.error("Supabase load error:",e);
        setDbStatus("err");
      }
    })();
  },[]);

  /* ── clock tick ── */
  useEffect(()=>{
    const tick=()=>{const n={};cities.forEach(c=>{try{n[c.name+c.tz]=new Date().toLocaleTimeString("ko-KR",{timeZone:c.tz,hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false});}catch{}});setClocks(n);};
    tick();const id=setInterval(tick,1000);return()=>clearInterval(id);
  },[cities]);

  /* ── exchange rates ── */
  useEffect(()=>{
    const go=async()=>{
      try{
        const r=await fetch("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/krw.json");
        if(!r.ok)throw new Error();
        const d=await r.json(),raw=d.krw,out={};
        CURRENCIES.forEach(c=>{if(raw[c.code])out[c.code]=parseFloat((1/raw[c.code]).toFixed(4));});
        const now=new Date().toLocaleString("ko-KR",{timeZone:"Asia/Seoul",month:"long",day:"numeric",hour:"2-digit",minute:"2-digit"});
        setRates({loading:false,data:out,error:null,updatedAt:now});
      }catch{setRates({loading:false,data:null,error:"환율 정보를 불러올 수 없습니다.",updatedAt:null});}
    };
    go();const id=setInterval(go,10*60*1000);return()=>clearInterval(id);
  },[]);

  /* ── Task handlers ── */
  const handleAddTask=async(f)=>{
    const t={id:Date.now().toString(),...f,done:false,createdAt:new Date().toISOString()};
    setTasks(p=>[...p,t]); // optimistic
    try{await db.tasks.add(t);}catch(e){console.error(e);setTasks(p=>p.filter(x=>x.id!==t.id));}
  };
  const handleToggleTask=async(id,currentDone)=>{
    const done=!currentDone,completedAt=done?new Date().toISOString():null;
    setTasks(p=>p.map(t=>t.id===id?{...t,done,completedAt}:t));
    try{await db.tasks.update(id,{done,completed_at:completedAt});}catch(e){console.error(e);}
  };
  const handleDeleteTask=async(id)=>{
    setTasks(p=>p.filter(t=>t.id!==id));
    try{await db.tasks.del(id);}catch(e){console.error(e);}
  };

  /* ── Classified handlers ── */
  const handleAddClassified=async(item)=>{
    const c={id:Date.now().toString(),...item,createdAt:new Date().toISOString()};
    setClassified(p=>[c,...p]);
    try{await db.classified.add(c);}catch(e){console.error(e);}
  };
  const handleDeleteClassified=async(id)=>{
    setClassified(p=>p.filter(c=>c.id!==id));
    try{await db.classified.del(id);}catch(e){console.error(e);}
  };

  /* ── Cities handler ── */
  const handleSetCities=async(newCities)=>{
    setCities(newCities);
    try{await db.cities.save(newCities);}catch(e){console.error(e);}
  };

  return(
    <div style={{display:"flex",minHeight:"100vh",background:"#f7f7f5",fontFamily:"var(--font-sans)"}}>
      {/* Sidebar */}
      <div style={{width:220,flexShrink:0,background:C.bg,borderRight:`1px solid ${C.border}`,display:"flex",flexDirection:"column",padding:"20px 12px"}}>
        <div style={{display:"flex",alignItems:"center",gap:10,padding:"4px 8px",marginBottom:24}}>
          <div style={{width:28,height:28,borderRadius:7,background:"linear-gradient(135deg,#667eea,#764ba2)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14}}>🏠</div>
          <span style={{fontSize:14,fontWeight:600,color:C.txt}}>WorkHub</span>
        </div>
        <nav style={{display:"flex",flexDirection:"column",gap:2,flex:1}}>
          {TABS.map(t=>(
            <button key={t.id} onClick={()=>setTab(t.id)} style={{display:"flex",alignItems:"center",gap:10,padding:"7px 10px",borderRadius:6,border:"none",background:tab===t.id?"#efefef":"transparent",color:tab===t.id?C.txt:C.txt2,cursor:"pointer",fontSize:14,fontWeight:tab===t.id?500:400,textAlign:"left"}}>
              <span style={{fontSize:16,lineHeight:1}}>{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
        <div style={{padding:"12px 10px 0",borderTop:`1px solid ${C.border}`}}>
          <DBStatus status={dbStatus}/>
          <div style={{fontSize:11,color:C.txt3,marginTop:6}}>{new Date().toLocaleDateString("ko-KR",{month:"long",day:"numeric"})}</div>
        </div>
      </div>
      {/* Main */}
      <div style={{flex:1,overflow:"auto",padding:"40px 48px"}}>
        {dbStatus==="loading"&&(
          <div style={{textAlign:"center",paddingTop:100,color:C.txt3}}>
            <div style={{fontSize:40,marginBottom:16}}>⏳</div>
            <div style={{fontSize:16,fontWeight:500}}>Supabase에서 데이터 불러오는 중…</div>
          </div>
        )}
        {dbStatus!=="loading"&&<>
          {tab==="dashboard"&&<Dashboard tasks={tasks} clocks={clocks} cities={cities} rates={rates} wxCurrent={wxCurrent}/>}
          {tab==="tasks"&&<Tasks tasks={tasks} onAdd={handleAddTask} onToggle={handleToggleTask} onDelete={handleDeleteTask}/>}
          {tab==="weather"&&<Weather onCurrent={setWxCurrent}/>}
          {tab==="translate"&&<Translate/>}
          {tab==="clock"&&<Clock cities={cities} onSetCities={handleSetCities} clocks={clocks}/>}
          {tab==="exchange"&&<Exchange rates={rates}/>}
          {tab==="classify"&&<Classify classified={classified} onAdd={handleAddClassified} onDelete={handleDeleteClassified}/>}
        </>}
      </div>
    </div>
  );
}