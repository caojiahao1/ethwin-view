"use strict";
function draw(){
  const box=$('#chart'),W=box.clientWidth,H=box.clientHeight;
  if(!points.length||W<120){box.replaceChildren();box.onpointermove=null;box.onpointerleave=null;
    if(W>=120){const info=document.createElement('div');info.className='blankChart';info.textContent='暂无已结算数据';box.append(info)}return}
  const values=points.map(p=>p.v),low=Math.min(...values),high=Math.max(...values);
  const step=Math.max(1,Math.ceil((high-low)/4)),base=Math.floor(low/step)*step;
  const n=Math.max(1,Math.ceil((high-base)/step));
  const x=i=>8+i*(W-65)/(points.length-1);
  const y=v=>H-28-(H-44)*(v-base)/(n*step);
  const path=points.map(({v},i)=>(i?'L':'M')+x(i)+','+y(v)).join('');
  let svg='<svg width="100%" height="100%"><defs><linearGradient id="fill" x2="0" y2="1"><stop stop-color="#2867ff" stop-opacity=".31"/><stop offset="1" stop-color="#488aff" stop-opacity=".01"/></linearGradient></defs>';
  for(let i=0;i<=n;i++){
    const v=base+i*step,h=y(v);
    svg+='<path d="M8 '+h+'H'+(W-47)+'" stroke="'+(v?'#cbd7ed':'#a5b5d3')+'" stroke-dasharray="3 4"/><text x="'+(W-2)+'" y="'+(h+4)+'" text-anchor="end">'+v+'</text>';
  }
  const ticks=Math.min(points.length-1,Math.max(1,Math.floor(W/135)));
  const same=date(points[0].t)===date(points.at(-1).t);
  for(let j=0;j<=ticks;j++){
    const i=Math.round(j*(points.length-1)/ticks),t=points[i].t;
    svg+='<text x="'+(8+(W-65)*j/ticks)+'" y="'+(H-3)+'" text-anchor="'+(!j?'start':j===ticks?'end':'middle')+'">'+(same?time(t).slice(0,5):date(t)+' '+time(t).slice(0,5))+'</text>';
  }
  const end=x(points.length-1),last=y(high===low?low:points.at(-1).v);
  box.innerHTML=svg+'<path d="'+path+'V'+(H-28)+'H8Z" fill="url(#fill)"/><path d="'+path+'" fill="none" stroke="#2862ff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="'+end+'" cy="'+last+'" r="11" fill="#336bff26"/><circle cx="'+end+'" cy="'+last+'" r="5" stroke="white" stroke-width="2" fill="#235dfa"/><g id="cursor" opacity="0"><path d="M0 8V'+(H-28)+'" stroke="#6a8ddd" stroke-dasharray="4 3"/><circle r="5" fill="#2464ff" stroke="white" stroke-width="2"/></g></svg><div id="tip" hidden></div>';
  box.onpointermove=e=>{
    if(!points.length)return;
    const i=Math.max(0,Math.min(points.length-1,Math.round((e.clientX-box.getBoundingClientRect().left-8)/(W-65)*(points.length-1))));
    const p=points[i],g=$('#cursor'),tip=$('#tip');
    g.setAttribute('transform','translate('+x(i)+',0)');g.setAttribute('opacity',1);
    g.querySelector('circle').setAttribute('cy',y(p.v));
    tip.hidden=false;tip.style.left=(x(i)>W/2?x(i)-145:x(i)+10)+'px';
    tip.className=tone(p.v);tip.innerHTML=date(p.t)+' '+time(p.t)+'<b>'+money(p.v,true)+'</b>';
  };
  box.onpointerleave=()=>{if($('#tip')){$('#tip').hidden=true;$('#cursor').setAttribute('opacity',0)}};
}

"use strict";
const snap = window.ETHWIN_SNAPSHOT;
const by=id=>document.getElementById(id), $=s=>document.querySelector(s), fmt=n=>Number.isFinite(n)?n.toLocaleString("zh-CN"):"—";
const numeric=(v,d=2)=>Number.isFinite(v)?v.toLocaleString("en-US",{minimumFractionDigits:d,maximumFractionDigits:d}):"—";
const money=(v,signed=false)=>(Number.isFinite(v)&&signed&&v>0?"+":"")+numeric(v);
const percent=n=>Number.isFinite(n)?(n>0?"+":"")+n.toFixed(2)+"%":"—";
const formatMoney=(n,signed=false)=>Number.isFinite(n)?money(n,signed)+" USDT":"—";
const stamp=t=>Number.isFinite(t)?new Date((t+28800)*1000).toISOString().replace("T"," ").slice(0,19):"—";
const time=t=>stamp(t).slice(11), date=t=>stamp(t).slice(5,10).replace("-","/");
const DEFAULT_LIVE=Date.parse("2026-12-25T00:00:00+08:00")/1000;
// Existing snapshots and replay rows use A/B/C/D. The period alone never identifies a strategy.
const strategyLabels={A:"ET · 极随机树",B:"R57 · 随机森林",C:"QF · 盘口共振",D:"双 LR · 逻辑回归",unknown:"未标注策略"};
const orderStrategy=id=>["A","B","C","D"].includes(id)?id:"unknown";
const orderName=r=>r.strategy==="D"?({W:"周训 LR · ETH",E:"日训 LR · ETH",B:"日训 LR · BTC"}[r.lane]||strategyLabels.D):strategyLabels[orderStrategy(r.strategy)];
let account="live",range="default",ascending=false,orderFilter="all",orderSide="",orderPage=0,points=[];
const storedRanges={live:"default",paper:"all"};
const tone=v=>Number.isFinite(v)&&v!==0?(v>0?"gain":"loss"):"";
function metric(id,text,value){const e=by(id);e.textContent=text;e.classList.remove("gain","loss");if(Number.isFinite(value)&&value)e.classList.add(value>0?"gain":"loss")}
function tableRow(body,fields,cls={}){const tr=document.createElement("tr");fields.forEach((v,i)=>{const td=document.createElement("td");td.textContent=v;if(cls[i])td.classList.add(cls[i]);tr.append(td)});body.append(tr)}
function emptyTable(body,n,msg){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=n;td.className="empty-cell";td.textContent=msg;tr.append(td);body.append(tr)}
function rangeCut(source,paper){
 const now=source?.checkedTs||Date.now()/1000;
 if(range==="default")return paper?0:DEFAULT_LIVE;
 if(range==="all")return 0;
 if(range==="today")return Math.floor((now+28800)/86400)*86400-28800;
 return now-(range==="24h"?1:Number(range))*86400;
}
function publicOrders(source,paper){
 const ok=new Set(["wins","losses","ties"]);
 const since=rangeCut(source,paper);
 return (source?.details?.settledOrders||[]).filter(x=>x&&Number.isFinite(x.openTs)&&Number.isFinite(x.endTs)&&x.openTs<=x.endTs&&Number.isFinite(x.pnl)&&x.endTs>=since&&ok.has(x.outcome));
}
function summarize(orders,source,paper){
 // Settlement uses the console's order identifiers, independently of entry priority.
 const rank=r=>r.strategy==="D"?(r.lane==="W"?2:r.lane==="B"?0:1):({A:3,C:4,B:5}[r.strategy]??6);
 const sorted=orders.slice().sort((a,b)=>a.endTs-b.endTs||(paper?rank(a)-rank(b):0)||a.openTs-b.openTs);
 const unit=paper?100:1;
 const totals=ETHWIN_REPLAY.metrics(sorted.map(r=>paper?Math.round(r.pnl*100):r.pnl));
 const net=totals.net/unit,peak=totals.peak/unit,dd=totals.drawdown/unit;
 // Live performance uses the same reference capital for every selected range.
 const initial=paper?source?.details?.principal:1000;
 const principal=Number.isFinite(initial)&&initial>0?initial:null;
 let rate=principal===null?null:0;
 let ddPct=0;
 if(paper)ddPct=principal===null?null:dd/(principal+peak)*100;
 let high=principal;
 let wins=0,losses=0,ties=0;
 const daily=new Map();
 const chart=sorted.length?[{v:0,t:sorted[0].openTs}]:[];
 for(const [i,r] of sorted.entries()){
  const running=totals.curve[i]/unit;
  chart.push({v:running,t:r.endTs});
  rate=principal===null?null:running/principal*100;
  if(!paper){
   const equity=principal+running;
   high=Math.max(high,equity);
   ddPct=Math.max(ddPct,100*(high-equity)/high);
  }
  if(r.outcome==="wins")wins++;else if(r.outcome==="losses")losses++;else ties++;
  const d=daily.get(r.day)||{day:r.day,wins:0,losses:0,ties:0,net:0,stake:0};
  d[r.outcome]++;d.net+=r.pnl;d.stake+=Number.isFinite(r.amount)?r.amount:0;
  d.returnPct=rate;daily.set(r.day,d);
 }
 const days=[...daily.values()].sort((a,b)=>a.day.localeCompare(b.day)).map(d=>({
  ...d,n:d.wins+d.losses+d.ties,roi:d.stake>0?100*d.net/d.stake:null
 }));
 return {sorted,net,principal,rate,dd,ddPct,chart,wins,losses,ties,days};
}
function recentLR(){
 const end=paperSource?.checkedTs;
 if(!Number.isFinite(end))return null;
 const rows=paperRows.filter(r=>r.strategy==="D"&&r.openTs>=end-7*86400&&r.endTs<=end&&r.outcome!=="ties")
   .map(r=>({...r,pnl:r.outcome==="wins"?4:-5,amount:5}));
 if(!rows.length)return null;
 const v=summarize(rows,{details:{principal:500}},true);
 return {orders:rows.length,winRatePct:100*v.wins/rows.length,returnPct:v.rate,drawdownPct:v.ddPct};
}
function renderBacktest(){
 const source=snap?.accounts?.live,bt=snap?.backtest,bs=bt?.strategies||[],ls=source?.details?.strategyOverview||[],body=by("bt-body");body.replaceChildren();
 by("bt-status").textContent=bt?.checkedHour?("回测快照 "+bt.checkedHour.slice(0,16).replace("T"," ")+(bt.fresh?"":" · 历史快照")):"回测暂未同步；实盘已读数据照常展示";
 for(const sid of ["A","B","C","D"]){const b=sid==="D"?recentLR():bs.find(x=>x.group===sid),l=ls.find(x=>x.group===sid)?.recent7;
 tableRow(body,[strategyLabels[sid],fmt(b?.orders),Number.isFinite(b?.winRatePct)?b.winRatePct.toFixed(1)+"%":"—",b?.orders?percent(b.returnPct):"—",b?.orders?percent(b.drawdownPct).replace("+",""):"—",fmt(l?.orders),l?.orders?(100*l.wins/l.orders).toFixed(1)+"%":"—",l?.orders?formatMoney(l.netPnl,true):"—",l?.orders?percent(l.roiPct):"—"],{3:tone(b?.returnPct),7:tone(l?.netPnl),8:tone(l?.roiPct)});}
}
function orderDetail(r,paper){
 const body=by("order-detail-body");body.replaceChildren();
 const pairs=[["账户",paper?"纸面回测":"实盘账户"],["策略",orderName(r)],["方向",r.direction==="UP"?"↑ 看涨":r.direction==="DOWN"?"↓ 看跌":"—"],["金额",formatMoney(r.amount)],["开仓时间",stamp(r.openTs)],["开仓价",numeric(r.entryPrice,6)],["结算时间",stamp(r.endTs)],["结算价",numeric(r.exitPrice,6)],["净收益",formatMoney(r.pnl,true)]];
 if(!paper)pairs.push(["与本次回测",liveLabel(r)]);
 for(const [k,v] of pairs){const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=k;dd.textContent=v;
  if(k==="方向")dd.className=r.direction==="UP"?"up":r.direction==="DOWN"?"down":"";
  if(k==="净收益")dd.className=tone(r.pnl);

  body.append(dt,dd)}by("order-detail").showModal();
}
function orderCell(tr,v,cls){const td=document.createElement("td");td.textContent=v;if(cls)td.className=cls;tr.append(td);return td}
function renderOrders(orders,paper){
 const list=orders.filter(r=>(orderFilter==="all"||r.outcome===orderFilter)&&(!orderSide||r.direction===orderSide)).sort((a,b)=>b.openTs-a.openTs),n=list.length,size=10,pages=Math.max(1,Math.ceil(n/size));
 orderPage=Math.min(Math.max(0,orderPage),pages-1);
 const body=by("orders-body");body.replaceChildren();by("paper-match-column").hidden=paper;
 for(const r of list.slice(orderPage*size,(orderPage+1)*size)){
  const tr=document.createElement("tr");tr.tabIndex=0;tr.setAttribute("aria-haspopup","dialog");
  const start=orderCell(tr,"");const em=document.createElement("em");em.textContent=date(r.openTs);start.append(em,document.createTextNode(time(r.openTs)));
  const id=orderStrategy(r.strategy),strategy=orderCell(tr,"");const badge=document.createElement("span");badge.className="strategy-pill "+id;badge.textContent=orderName(r);strategy.append(badge);
  const side=orderCell(tr,"");const direction=document.createElement("span");direction.className="side "+(r.direction==="UP"?"up":r.direction==="DOWN"?"down":"");direction.textContent=r.direction==="UP"?"↑ 看涨":r.direction==="DOWN"?"↓ 看跌":"—";side.append(direction);
  orderCell(tr,money(r.amount));orderCell(tr,numeric(r.entryPrice));orderCell(tr,numeric(r.exitPrice));orderCell(tr,"已结算","status");
  const net=orderCell(tr,"");const b=document.createElement("b");b.className=r.pnl>0?"up":r.pnl<0?"down":"";b.textContent=money(r.pnl,true);net.append(b);
  if(!paper)orderCell(tr,liveLabel(r),"paper-match "+(liveLabel(r)==="一致"?"match":""));
  orderCell(tr,"›","order-chevron");tr.addEventListener("click",()=>orderDetail(r,paper));tr.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();orderDetail(r,paper)}});body.append(tr);
 }
 if(!n)emptyTable(body,paper?9:10,"当前筛选条件暂无已结算订单");
 by("orders-count").textContent=fmt(n);by("orders-total").textContent="共 "+fmt(n)+" 笔";by("orders-page").textContent=(orderPage+1)+" / "+pages;
 by("orders-prev").disabled=orderPage===0;by("orders-next").disabled=orderPage>=pages-1;
}
function renderTodayOrders(orders,paper){
 const now=Date.now()/1000;
 const start=Math.floor((now+28800)/86400)*86400-28800;
 const today=orders.filter(r=>r.openTs>=start&&r.openTs<start+86400).sort((a,b)=>b.openTs-a.openTs);
 const body=by("today-orders-body");body.replaceChildren();
 by("today-orders-count").textContent=today.length+" 笔 · 北京时间开仓";
 for(const r of today){
  const tr=document.createElement("tr");tr.tabIndex=0;tr.setAttribute("aria-haspopup","dialog");
  orderCell(tr,stamp(r.openTs).slice(5,16));orderCell(tr,orderName(r));
  orderCell(tr,sideText(r),sideClass(r));orderCell(tr,money(r.amount));orderCell(tr,numeric(r.entryPrice));orderCell(tr,numeric(r.exitPrice));
  orderCell(tr,({wins:"盈利",losses:"亏损",ties:"平局"})[r.outcome]||"—",tone(r.pnl));orderCell(tr,money(r.pnl,true),tone(r.pnl));
  tr.addEventListener("click",()=>orderDetail(r,paper));tr.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();orderDetail(r,paper)}});body.append(tr);
 }
 if(!today.length)emptyTable(body,8,paper?"所选回测区间暂无今日订单":"今日暂无已结算订单");
}
// Replay closed historical candidates independently of actual trades.
function replayPaper(rows, config){
 const priority={C:0,A:1,B:2,D:3};
 const selected=config.strategies;
 const stats=selected.map(id=>({id,samples:0,count:0,funding:0,wins:0,losses:0,net:0}));
 const orders=[],skipped=[];
 const candidates=rows.filter(r=>selected.includes(r.strategy)&&
   (r.strategy!=="C"||r.group===config.period)&&r.openTs>=config.start&&r.endTs<=config.end)
   .sort((a,b)=>a.openTs-b.openTs||priority[a.strategy]-priority[b.strategy]||
     Number(b.lane==="W")-Number(a.lane==="W"));
 const signals=candidates.map(r=>({start:r.openTs,end:r.endTs,closed:false,
  win:r.outcome==="ties"?null:r.outcome==="wins",risk:config.stake,
  fixed:config.mode==="fixed"?config.stake:0}));
 // Mirror the console. A skipped R57 order does not start a cooldown.
 let run;
 const blocked=new Set();
 for(;;){
  run=ETHWIN_REPLAY.replay(signals,Math.round(config.initial*100),0,config.end);
  let unlock=0,conflict=-1;
  for(const [i,r] of candidates.entries()){
   if(r.strategy!=="B"||run.results[i].skip)continue;
   if(r.openTs<unlock){conflict=i;break}
   unlock=r.endTs;
  }
  if(conflict<0)break;
  signals[conflict].closed=true;blocked.add(conflict);
 }
 const {results,peak,peak_count:peakCount}=run;
 for(const [i,r] of candidates.entries()){
  const part=stats.find(b=>b.id===r.strategy);
  part.samples++;
  const {skip,amount,profit:pnl}=results[i];
  if(skip){
   if(skip==="funding")part.funding++;
   const reason=blocked.has(i)?"R57 冷却中":skip==="funding"?"可用资金不足":skip==="market_closed"?"休市":"其他原因";
   skipped.push({...r,reason});continue;
  }
  orders.push({...r,amount,pnl:pnl/100});
  part.count++;part.net+=pnl;
  if(pnl>0)part.wins++;
  if(pnl<0)part.losses++;
 }
 const funding=stats.reduce((n,b)=>n+b.funding,0);
 return {orders,skipped,stats,peak,peakCount,funding,samples:candidates.length};
}

// A strategy can have a shorter archive than its peers. Only count pairs
// within its observed window, and preserve unmatched reasons separately.
function compareOrders(history,actual,settings,simulation,checked){
 const known=actual.filter(r=>r&&Number.isFinite(r.openTs)&&Number.isFinite(r.endTs)&&
  r.endTs>=r.openTs&&Number.isFinite(r.pnl)&&["wins","losses","ties"].includes(r.outcome));
 if(!known.length||!Number.isFinite(checked))return null;
 const first=Math.min(...known.map(r=>r.openTs));
 const start=Math.max(settings.start,Math.floor(first/300)*300);
 const end=Math.min(settings.end,checked);
 if(start>=end)return null;
 const spans=new Map();
 for(const r of history){
  if(!settings.strategies.includes(r.strategy)||r.strategy==="C"&&r.group!==settings.period)continue;
  const span=spans.get(r.strategy)||{from:Infinity,to:0};
  span.from=Math.min(span.from,r.openTs);span.to=Math.max(span.to,r.endTs+120);spans.set(r.strategy,span);
 }
 const covered=r=>{
  const span=spans.get(r.strategy);
  return span&&r.openTs>=Math.max(start,span.from)&&r.endTs<=Math.min(end,span.to);
 };
 const period=r=>r.strategy==="A"?900:r.strategy==="C"?Number(settings.period)*60:300;
 const compatible=(l,r)=>l.strategy===r.strategy&&(r.strategy==="D"?
   !!r.lane&&l.lane===r.lane&&l.openTs>=r.openTs&&l.openTs-r.openTs<60:
   Math.floor(l.openTs/period(r))===Math.floor(r.openTs/period(r))&&
   Math.abs(l.openTs-r.openTs)<=120);
 const actualIn=known.filter(r=>r.openTs>=start&&r.endTs<=end);
 const selected=actualIn.filter(r=>settings.strategies.includes(r.strategy));
 const live=selected.filter(covered),sim=simulation.orders.filter(covered);
 const records=[],byLive=new Map(),used=new Set();
 function add(l,r,reason){
  const flags=[];
  if(!r)flags.push("live");
  else if(!l)flags.push("sim");
  else{
   if(!l.direction)flags.push("unknown");
   else if(l.direction!==r.direction)flags.push("direction");
   if(l.outcome!==r.outcome)flags.push("result");
   if(!Number.isFinite(l.amount))flags.push("unknown");
   else if(Math.abs(l.amount-r.amount)>.00001)flags.push("amount");
   else if(l.outcome===r.outcome&&Math.abs(l.pnl-r.pnl)>.005)flags.push("payout");
  }
  if(!flags.length)flags.push("same");
  const rec={l,r,reason,flags:[...new Set(flags)],strategy:(l||r).strategy,ts:(l||r).openTs,
    delta:Math.round(((l?.pnl||0)-(r?.pnl||0))*10000)/10000};
  records.push(rec);if(l)byLive.set(l,rec);
 }
 // Resolve exact-direction matches first so a duplicate cannot steal a match.
 const edges=[];
 for(const l of live)for(const r of sim)if(compatible(l,r))
  edges.push({l,r,d:Math.abs(l.openTs-r.openTs),rank:l.direction===r.direction?0:1});
 edges.sort((a,b)=>a.rank-b.rank||a.d-b.d);
 for(const {l,r} of edges){
  if(byLive.has(l)||used.has(r))continue;
  used.add(r);add(l,r,"");
 }
 const skipped=new Set();
 for(const l of live){
  if(byLive.has(l))continue;
  const blocked=simulation.skipped.find(r=>!skipped.has(r)&&covered(r)&&compatible(l,r)&&r.direction===l.direction);
  if(blocked)skipped.add(blocked);
  add(l,null,blocked?"回测跳过："+blocked.reason:"没有可配对的回测订单");
 }
 for(const r of sim)if(!used.has(r))add(null,r,"实盘快照内未找到对应订单");
 return {start,end,spans,records:records.sort((a,b)=>b.ts-a.ts),byLive,live,sim,
  excluded:selected.length-live.length,unselected:actualIn.length-selected.length};
}

function selectOppositeOutcomes(records, strategy){
 return records.filter(({l,r})=>
  (!strategy||l?.strategy===strategy)&&
  ((l?.outcome==="wins"&&r?.outcome==="losses")||
   (l?.outcome==="losses"&&r?.outcome==="wins")));
}

let config=null,replay=null,comparison=null,diffPage=0;
const paperSource=window.ETHWIN_HISTORY;
const paperRows=Array.isArray(paperSource?.rows)?paperSource.rows.filter(r=>r&&Number.isFinite(r.openTs)&&
 Number.isFinite(r.endTs)&&r.endTs===r.openTs+600&&["A","B","C","D"].includes(r.strategy)&&
 ["UP","DOWN"].includes(r.direction)&&["wins","losses","ties"].includes(r.outcome))
 .map(r=>({...r,day:stamp(r.endTs).slice(0,10)})):[];
const strategyInputs=[...document.querySelectorAll("[data-strategy]")];
const isReplay=()=>account==="paper";
const localMinute=t=>stamp(t).slice(0,16).replace(" ","T");
const firstOpen=paperRows.reduce((a,r)=>Math.min(a,r.openTs),Infinity);
const lastEnd=paperRows.reduce((a,r)=>Math.max(a,r.endTs),-Infinity);
const period=by("paperQeffHorizon");
function setStakeMode(){
 const fixed=by("paperMode").value==="fixed",input=by("paperStake");
 by("stake-label").textContent=fixed?"每笔金额 (U)":"权益比例 (%)";
 input.min=fixed?5:0.01;input.max=fixed?250:100;input.step=fixed?1:0.01;input.value=fixed?5:1;
}
function feedback(msg,error=false){
 const line=by("paper-feedback");line.textContent=msg;line.dataset.error=String(error);
}
function syncPeriod(){
 period.disabled=!by("paperBar").querySelector('[data-strategy="C"]').checked;
}
function resetPaper(){
 by("paperInitial").value=1000;
 by("paperMode").value="percent";setStakeMode();
 by("paperStart").value=paperRows.length?localMinute(firstOpen):"";
 by("paperEnd").value=paperRows.length?localMinute(lastEnd):"";
 for(const opt of period.options){
  opt.disabled=!paperRows.some(r=>r.strategy==="C"&&r.group===opt.value);
  opt.textContent=opt.value+"m"+(opt.disabled?" · 无样本":"");
 }
 period.selectedIndex=[...period.options].findIndex(opt=>!opt.disabled);
 for(const box of strategyInputs){
  box.disabled=!paperRows.some(r=>r.strategy===box.dataset.strategy&&(r.strategy!=="C"||["5","15"].includes(r.group)));
  box.checked=!box.disabled;
  box.parentElement.title=box.disabled?"当前历史库没有可回测样本":"";
 }
 syncPeriod();
 const ready=strategyInputs.some(b=>b.checked);
 by("paperApply").disabled=!ready;
 by("paper-sample").textContent=ready?
  "样本 "+stamp(firstOpen).slice(0,16)+" 至 "+stamp(lastEnd).slice(0,16)+"（北京时间）。与控制台同源，已排除休市时段。":
  "历史样本尚未就绪，无法回测。";
 if(ready)applyPaper(liveWindow()?"sync":"all");else feedback("");
}
function liveWindow(){
 if(!liveSource?.available||!liveRows.length||!paperRows.length)return null;
 const key=storedRanges.live,now=liveSource.checkedTs;
 const since=key==="all"?0:key==="default"?DEFAULT_LIVE:key==="today"?
  Math.floor((now+28800)/86400)*86400-28800:now-(key==="24h"?1:Number(key))*86400;
 const first=Math.min(...liveRows.map(r=>r.openTs));
 const start=Math.max(firstOpen,Math.floor(first/300)*300,since);
 const end=Math.min(now,paperSource.checkedTs-300);
 return start<end&&start<lastEnd?{start,end}:null;
}
function applyPaper(shortcut="custom"){
 if(by("paperApply").disabled)return;
 const strategies=strategyInputs.filter(b=>b.checked).map(b=>b.dataset.strategy);
 const initial=by("paperInitial").valueAsNumber;
 const stake=by("paperStake").valueAsNumber,mode=by("paperMode").value;
 if(!strategies.length)return feedback("请至少选择一个有样本的策略。",true);
 if(!by("paperInitial").checkValidity())return feedback("初始资金需为 5 至 10,000,000 U，最多两位小数。",true);
 if(!by("paperStake").checkValidity())return feedback(mode==="fixed"?"固定注额需为 5 至 250 U 的整数。":"权益比例需为 0.01% 至 100%，最多两位小数。",true);
 let start=Date.parse(by("paperStart").value+"+08:00")/1000;
 let end=Date.parse(by("paperEnd").value+"+08:00")/1000+59;
 if(shortcut!=="custom"){
  const now=paperSource.checkedTs||lastEnd;
  start=shortcut==="all"?firstOpen:shortcut==="today"?Math.floor((now+28800)/86400)*86400-28800:
    now-(shortcut==="24h"?1:Number(shortcut))*86400;
  end=shortcut==="all"?lastEnd:now;
  if(shortcut==="sync"){
   const synced=liveWindow();
   if(!synced)return feedback("实盘所选范围与历史样本没有交集。",true);
   start=synced.start;end=synced.end;
  }
  by("paperStart").value=localMinute(start);by("paperEnd").value=localMinute(end);
  start=Math.floor(start/60)*60;end=Math.floor(end/60)*60+59;
 }
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)return feedback("请填写完整的北京时间，结束时间不能早于开始时间。",true);
 config={strategies,initial,mode,stake,start,end,period:period.value};
 replay=replayPaper(paperRows,config);
 storedRanges.paper=shortcut;
 rebuildComparison();
 if(isReplay()){
  range=shortcut;active("[data-range]","range",range);resetFilters();render();
 }
 feedback(!replay.samples?"该区间没有完整结算的所选策略样本。":
  replay.funding===replay.samples?"可用资金不足，全部样本均已跳过。":
  !replay.orders.length?"全部样本均已跳过，请查看策略拆分。":"");
}
function resetFilters(){
 orderPage=0;orderFilter="all";orderSide="";by("order-side").value="";
 active("[data-order-filter]","orderFilter",orderFilter);
}
// Strategy breakdown: identical self-contained renderer for both static bundles.
const splitView={sort:'default',expanded:new Set()};
function showStrategySplit(host,source,hidden,note,view=splitView){
 const specs={
  A:['ET','极随机树','#245bf5','#e7efff','开盘至末分钟收盘'],
  B:['R57','随机森林','#007d89','#dcf4f5','收盘至收盘'],
  C:['QF','盘口共振','#86560c','#fff0d2','开盘至末分钟收盘'],
  D:['LR','逻辑回归','#6746c2','#eee8ff','周训 ETH · 日训 ETH / BTC · 开盘至开盘']
 };
 const count=n=>Number.isSafeInteger(n)&&n>=0?n:0;
 const rows=source.map(b=>{
  const [id,title,ink,shade,rule]=specs[b.key]||['—','未标注策略','#61728e','#edf2fc','—'];
  const name=title+(b.key==='C'&&[5,15].includes(Number(b.period))?' · '+Number(b.period)+'m':'');
  return {id,name,ink,shade,rule,signals:count(b.signals),orders:count(b.orders),
   funding:count(b.skipped_funding),rate:Number.isFinite(b.win_rate_pct)?b.win_rate_pct:null,
   pnl:Number.isFinite(b.pnl)?b.pnl:0};
 });
 const root=host.shadowRoot||host.attachShadow({mode:'open'});
 root.innerHTML=`<style>
:host{display:block;min-width:0;container-type:inline-size;color:#152749;font:14px/1.5 "Segoe UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
:host([hidden]){display:none}
*{box-sizing:border-box}
article{background:linear-gradient(114deg,#fffffffa,#f9fbffed);border:1px solid white;border-radius:22px;box-shadow:0 12px 42px #42669e0d;overflow:hidden}
header,.title,.sort,.name,.rate,.pnl,.summary,footer,.counts,.info{display:flex;align-items:center}
header{justify-content:space-between;padding:19px 24px 16px;gap:12px}
.title{gap:10px}h1{font-size:18px;letter-spacing:.3px;margin:0}
svg{display:block}button{background:none;color:inherit;font:inherit;border:0;cursor:pointer;padding:0}
.sort{gap:2px;background:#edf2fc;padding:4px;border-radius:11px}
.sort button{font-size:12px;padding:5px 14px;color:#54698e;border-radius:8px;white-space:nowrap}
.sort button[aria-pressed=true]{background:white;color:#245bf5;font-weight:650;box-shadow:0 2px 6px #28498d1a}
.summary{margin:0 22px 14px;background:linear-gradient(110deg,#eaf2ff,#f3f6ff 74%,#ecf5ff);border:1px solid #e5edff;border-radius:15px;padding:14px 0}
.summary>div{padding:0 24px;flex:1;border-left:1px solid #d9e4fa;white-space:nowrap}
.summary>div:first-child{border:0;flex:1.15}
small,.muted,footer{font-size:12px;color:#607599}
.summary b{display:block;font-size:22px;line-height:1.4;font-weight:650;letter-spacing:-.35px}
.summary b small{font-size:13px;font-weight:500;letter-spacing:0}
.summary b .light{color:#62789f;font-size:16px;font-weight:500}
.gain{color:#1a5bf3}.loss{color:#de3445}
.grid{display:grid;grid-template-columns:23% 17% 19% 1fr;align-items:center;gap:0;padding:0 14px}
.table{margin:0 20px}
.labels{height:33px;font-size:12px;color:#5c7092}
.labels span:last-child{display:flex;justify-content:space-between;padding-right:26px}
.labels em{font-style:normal;font-size:11px;color:#7285a8}
.row{border-top:1px solid #e9eef7;width:100%;height:66px;text-align:left}
.row:hover,.row[aria-expanded=true]{background:#f0f5ff;border-radius:12px}
.name{gap:12px;font-size:14px;font-weight:600}
.badge{display:grid;place-items:center;width:39px;height:36px;font-size:12px;font-weight:700;letter-spacing:.15px;color:var(--ink);background:var(--shade);border-radius:11px}
.rate{gap:10px;font-weight:650}
.ring{background:conic-gradient(#336bff calc(var(--v)*1%),#e2eaf9 0);border-radius:50%;height:32px;width:32px;display:grid;place-items:center}
.ring:before{content:"";width:22px;height:22px;background:white;border-radius:50%}
.counts{gap:5px;font-weight:650}
.counts i{font-style:normal;color:#94a3be;font-weight:400}
.counts small{font-size:13px}
.track{height:5px;background:#e6ecf7;border-radius:10px;width:clamp(75px,9vw,132px);margin-top:6px;display:block;overflow:hidden}
.track i{display:block;height:100%;background:#7899e4;border-radius:10px}
.pnl{display:grid;grid-template-columns:1fr 91px 15px;gap:11px}
.bar{height:12px;position:relative;border-radius:5px;background:linear-gradient(90deg,#feeff1 50%,#e7efff 50%)}
.bar:before{content:"";position:absolute;left:50%;top:-6px;height:24px;width:1px;background:#a4b3cd;z-index:1}
.bar i{position:absolute;height:100%;width:var(--length);background:#2c65fc;border-radius:0 5px 5px 0;left:50%}
.loss .bar i{left:auto;right:50%;border-radius:5px 0 0 5px;background:#f0505c}
.pnl b{text-align:right;font-size:16px;font-weight:650}
.arrow{color:#8093b7;transition:transform .16s}
.row[aria-expanded=true] .arrow{transform:rotate(90deg)}
.info{margin:0 0 10px;gap:8px 24px;padding:13px 18px;background:#f4f7fd;border-radius:12px;flex-wrap:wrap;font-size:12px;color:#607599}
.info b{color:#223654}.info[hidden]{display:none}
footer{padding:13px 24px;border-top:1px solid #e9eef7;gap:10px;justify-content:space-between;flex-wrap:wrap;font-size:11px}
.mobile{display:none}
@container (max-width:900px){
 .summary>div{padding:0 14px}.grid{grid-template-columns:24% 16% 18% 1fr;padding:0 6px}.table{margin:0 12px}.name{gap:7px;font-size:13px}.pnl{grid-template-columns:1fr 70px 13px;gap:6px}.rate{gap:6px}.ring{height:26px;width:26px}.ring:before{width:18px;height:18px}.summary{margin:0 12px 12px}.pnl b{font-size:14px}
}
@container (max-width:700px){
 article{border-radius:17px}header{padding:15px 12px;gap:3px}h1{font-size:16px}.title{gap:5px}.title svg{width:17px}.sort button{padding:5px 8px;font-size:11px}.sort{padding:3px}
 .summary{display:grid;grid-template-columns:1fr 1fr;padding:10px 0;row-gap:12px;margin-bottom:5px}
 .summary>div:nth-child(odd){border:0}.summary b{font-size:18px}.summary b small{font-size:11px}.summary b .light{font-size:14px}
 .labels{display:none}.row{position:relative;grid-template-columns:1fr 1fr;grid-template-rows:auto auto auto;row-gap:10px;height:auto;padding:13px 4px}
 .name{grid-column:1/3;grid-row:1;font-size:14px}.badge{width:35px;height:29px;border-radius:8px;font-size:11px}
 .pnl{display:contents}.bar{grid-area:2/1/3/3;height:9px}.bar:before{top:-4px;height:17px}.pnl b{position:absolute;top:16px;right:24px;font-size:16px}.arrow{position:absolute;top:20px;right:3px}
 .track{display:none}.counts,.rate{font-size:12px;gap:5px}.rate{justify-content:flex-end}.counts small{font-size:12px}.mobile{display:inline;font-size:11px;color:#62789f;font-weight:400}.pnl .mobile{color:inherit}
 .ring{width:18px;height:18px}.ring:before{height:11px;width:11px}footer{padding:10px 14px}.info{padding:10px;gap:5px 12px}
}
@container (max-width:370px){.title svg{display:none}.sort button{padding:5px 6px}.summary>div{padding:0 9px}.mobile{font-size:10px}.counts,.rate{gap:3px}.name{font-size:13px}}

.sort button:disabled{opacity:.5;cursor:default}
footer span:first-child{flex:1 1 260px}
@container (max-width:460px){.pnl b{font-size:14px}.name{font-size:12px}.summary b{font-size:16px}.sort button{padding:5px 6px}}
@container (max-width:350px){header{flex-wrap:wrap}.summary>div{padding:0 6px}.name{gap:4px}.pnl b{font-size:12px}.counts,.rate{font-size:11px}}
</style><article>
<header><div class="title"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#245bf5" stroke-width="2.5" stroke-linecap="round"><path d="M4 19V9m7 10V4m7 15v-6"/></svg><h1>策略拆分</h1></div>
<div class="sort" role="group" aria-label="策略排序"><button type="button" data-sort="default" aria-pressed="true">默认顺序</button><button type="button" data-sort="pnl" aria-pressed="false">净收益 ↓</button><button type="button" data-sort="rate" aria-pressed="false">胜率 ↓</button></div></header>
<div class="summary" id="summary"></div>
<div class="table"><div class="grid labels"><span>策略</span><span>下单 / 信号</span><span>胜率</span><span>净收益（U）<em>亏损 ← 0 → 盈利</em></span></div><div id="items"></div></div>
<footer><span id="note"></span><span>点击策略查看明细</span></footer>
</article>`;
 root.querySelector('#note').textContent=note;
 const sum=k=>rows.reduce((a,b)=>a+b[k],0);
 const money=v=>hidden?'••••':(v>0?'+':'')+v.toFixed(2);
 const tone=v=>hidden?'':v>0?'gain':v<0?'loss':'';
 const max=Math.max(...rows.map(r=>Math.abs(r.pnl)),0)||1;
 const total=sum('pnl');
 root.querySelector('#summary').innerHTML='<div><small>合计净收益</small><b class="'+tone(total)+'">'+money(total)+' <small>U</small></b></div><div><small>下单 / 信号</small><b>'+sum('orders')+' <span class="light">/ '+sum('signals')+'</span></b></div><div><small>盈利策略</small><b>'+(hidden?'—':rows.filter(r=>r.pnl>0).length)+' <span class="light">/ '+rows.length+'</span></b></div><div><small>资金不足跳过</small><b>'+sum('funding')+' <small>笔</small></b></div>';
 const items=root.querySelector('#items'),expanded=view.expanded;
 function draw(key){
  if(hidden&&key==='pnl')key='default';
  view.sort=key;
  root.querySelectorAll('[data-sort]').forEach(b=>{
   b.setAttribute('aria-pressed',String(b.dataset.sort===key));
   b.disabled=hidden&&b.dataset.sort==='pnl';
  });
  const sorted=rows.slice();if(key!=='default')sorted.sort((a,b)=>(b[key]??-1)-(a[key]??-1));
  items.innerHTML=sorted.map(r=>`<button class="grid row" aria-controls="details-${r.id}" aria-expanded="${expanded.has(r.id)}" data-id="${r.id}">
  <span class="name"><span class="badge" style="--ink:${r.ink};--shade:${r.shade}">${r.id}</span>${r.name}</span>
  <span><span class="counts"><span class="mobile">下单 / 信号</span>${r.orders}<i>/</i><small>${r.signals}</small></span><span class="track"><i style="width:${r.signals?Math.min(100,100*r.orders/r.signals):0}%"></i></span></span>
  <span class="rate"><span class="mobile">胜率</span><span class="ring" style="--v:${r.rate??0}"></span>${r.rate==null?"—":r.rate.toFixed(2)+"%"}</span>
  <span class="pnl ${tone(r.pnl)}"><span class="bar"><i style="--length:${hidden?0:50*Math.abs(r.pnl)/max}%"></i></span><b>${money(r.pnl)}<span class="mobile"> U</span></b><svg class="arrow" width="15" height="15" viewBox="0 0 16 16"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></span>
  </button><div class="info" id="details-${r.id}" ${expanded.has(r.id)?'':'hidden'}><span>下单比例 <b>${r.signals?(r.orders/r.signals*100).toFixed(1)+"%":"—"}</b></span><span>未下单 <b>${Math.max(0,r.signals-r.orders)} 笔</b></span><span>资金不足跳过 <b>${r.funding} 笔</b></span><span>指数取价 <b>${r.rule}</b></span></div>`).join('');
 }
 items.onclick=e=>{const btn=e.target.closest('.row');if(!btn)return;const id=btn.dataset.id;if(expanded.has(id))expanded.delete(id);else expanded.add(id);btn.setAttribute('aria-expanded',String(expanded.has(id)));root.getElementById('details-'+id).hidden=!expanded.has(id)};
 root.querySelectorAll('[data-sort]').forEach(btn=>btn.onclick=()=>draw(btn.dataset.sort));
 draw(view.sort);
 if(!rows.length)items.innerHTML='<p class="muted" style="padding:14px">暂无策略数据</p>'
}
// End strategy breakdown.
function renderReplay(){
 const parts=replay.stats.map(b=>({
  key:b.id,period:config.period,signals:b.samples,orders:b.count,skipped_funding:b.funding,
  win_rate_pct:b.wins+b.losses?100*b.wins/(b.wins+b.losses):null,pnl:b.net/100
 }));
 const other=replay.skipped.length-replay.funding;
 const note=stamp(config.start).slice(0,16)+" 至 "+stamp(config.end).slice(0,16)+
  " · 初始 "+numeric(config.initial)+" U · "+
  (config.mode==="fixed"?"每笔 "+config.stake+" U":"权益 × "+config.stake+"% 向下取整，每笔 5–250 U")+
  " · 最多同时持仓 "+replay.peakCount+" 笔 · 未结占用峰值 "+numeric(replay.peak)+" U"+
  (other?" · R57 冷却跳过 "+other+" 笔":"")+" · 盈利 +80%，亏损 −100%，平局返还";
 showStrategySplit(by("paper-results"),parts,false,note);
}

const diffNames={same:"一致",live:"仅实盘",sim:"仅回测",direction:"方向不同",result:"胜负不同",
 amount:"金额不同",payout:"派彩不同",unknown:"信息不全"};
const diffLabel=x=>x.flags.map(f=>diffNames[f]).join(" · ");
const sideText=r=>r?.direction==="UP"?"↑ 看涨":r?.direction==="DOWN"?"↓ 看跌":"—";
const sideClass=r=>r?.direction==="UP"?"up":r?.direction==="DOWN"?"down":"";
const liveSource=snap?.accounts?.live;
const liveRows=Array.isArray(liveSource?.details?.settledOrders)?
 liveSource.details.settledOrders.filter(r=>r&&Number.isFinite(r.openTs)&&Number.isFinite(r.endTs)&&Number.isFinite(r.pnl)):[];
function liveLabel(r){
 const paired=comparison?.byLive.get(r);
 if(paired)return diffLabel(paired);
 if(!config)return "暂无回测";
 return config.strategies.includes(r.strategy)?"未覆盖":"未纳入";
}
function rebuildComparison(){
 comparison=liveSource?.available?compareOrders(paperRows,liveRows,config,replay,
  Math.min(liveSource.checkedTs,paperSource.checkedTs-300)):null;
 diffPage=0;
}

function resultCell(tr,order){
 const cell=orderCell(tr,"",tone(order.pnl));
 const badge=document.createElement("span");
 badge.className="result-badge";
 badge.textContent=order.outcome==="wins"?"胜":"负";
 cell.append(badge,money(order.pnl,true));
}

function showDifference(rec){
 const {l,r}=rec,body=by("diff-fields");
 body.replaceChildren();
 const lag=Math.abs(l.openTs-r.openTs);
 by("diff-reason").textContent=orderName(rec.l||rec.r)+" · "+(lag?"开仓相差 "+lag+" 秒":"同时开仓")+" · 差额 "+money(rec.delta,true)+" U";
 const result=t=>({wins:"盈利",losses:"亏损",ties:"平局"}[t.outcome]);
 for(const [label,format] of [["",""],["开仓时间",t=>stamp(t.openTs)],["结算时间",t=>stamp(t.endTs)],
   ["方向",sideText],["注额 (U)",t=>money(t.amount)],["开仓价",t=>numeric(t.entryPrice,6)],
   ["结算价",t=>numeric(t.exitPrice,6)],["结果",result],["净收益 (U)",t=>money(t.pnl,true)]]){
  const row=document.createElement("div");
  for(const [i,t] of [null,l,r].entries()){
   const field=document.createElement(i===0?"span":"b");
   field.textContent=!i?label:!label?(i===1?"实盘":"回测"):t?format(t):"—";
   if(t)field.className=label==="方向"?sideClass(t):["结果","净收益 (U)"].includes(label)?tone(t.pnl):"";
   row.append(field);
  }
  body.append(row);
 }
 by("diff-dialog").showModal();
}
function renderComparison(){
 const data=comparison,body=by("diff-body");
 const ready=!!data,filtered=selectOppositeOutcomes(data?.records||[],"");
 by("same-window").disabled=by("sync-range").disabled=!liveWindow();
 body.replaceChildren();
 by("diff-count").textContent=ready?filtered.length+" 笔":"—";
 by("comparison-period").textContent=ready?stamp(data.start).slice(5,16)+" 至 "+stamp(data.end).slice(5,16)+
  (!liveSource.fresh||Date.now()/1000-liveSource.checkedTs>7200?" · 历史快照":""):"暂无共同可比区间";
 by("diff-accounting").textContent=ready&&config.start<data.start?"已沿用此前回测的资金变化。按实盘区间重跑，可从初始资金重新计算。":"";
 by("diff-coverage").textContent=ready?"未纳入所选策略或归因不明 "+data.unselected+" 笔，超出策略样本范围 "+data.excluded+
  " 笔。各策略首末样本（末笔额外允许 120 秒成交延迟）："+[...data.spans].map(([k,v])=>
   strategyLabels[k]+" "+stamp(v.from).slice(5,16)+" 至 "+stamp(v.to-120).slice(5,16)).join("；"):"所选区间与已结算实盘历史没有重合，或数据暂不可用。";
 const pages=Math.max(1,Math.ceil(filtered.length/8));
 diffPage=Math.min(diffPage,pages-1);
 for(const rec of filtered.slice(diffPage*8,diffPage*8+8)){
  const tr=document.createElement("tr");tr.tabIndex=0;tr.setAttribute("aria-haspopup","dialog");
  const {l,r}=rec;
  orderCell(tr,stamp(l.openTs).slice(5),"diff-date");
  orderCell(tr,orderName(rec.l||rec.r));
  const sameSide=l.direction===r.direction;
  orderCell(tr,sameSide?sideText(l):"方向不同",sameSide?sideClass(l):"");
  resultCell(tr,l);
  resultCell(tr,r);
  orderCell(tr,money(rec.delta,true),tone(rec.delta));
  tr.onclick=()=>showDifference(rec);
  tr.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();showDifference(rec)}};
  body.append(tr);
 }
 if(!filtered.length)emptyTable(body,6,!ready?"当前范围没有可对照的订单":"当前范围没有胜负相反的配对订单");
 by("diff-pager").hidden=pages<=1;
 by("diff-page").textContent=(diffPage+1)+" / "+pages;
 by("diff-prev").disabled=diffPage===0;by("diff-next").disabled=diffPage===pages-1;
}
by("diff-prev").onclick=()=>{diffPage--;renderComparison()};
by("diff-next").onclick=()=>{diffPage++;renderComparison()};
by("diff-close").onclick=()=>by("diff-dialog").close();
by("same-window").onclick=()=>{
 const previous=config;applyPaper("sync");
 if(config===previous){by("paper-config").open=true;by("paperBar").scrollIntoView()}
};
// The calendar follows the equity range, independently of order-table filters.
const calState={live:{open:false},paper:{open:true}};
const calendar=by("profitCalendar"),monthPicker=by("cal-month");
let calDays=new Map(),calMonths=[],calAccount;
function renderCalendar(orders){
 if(calAccount!==account){
  if(calAccount)calState[calAccount].open=calendar.open;
  calAccount=account;calendar.open=calState[account].open;
 }
 by("cal-mode").textContent=isReplay()?"纸面回测":"实盘";
 calDays=new Map();
 for(const r of orders){
  const date=stamp(r.endTs).slice(0,10);
  if(!calDays.has(date))calDays.set(date,{net:0,rows:[]});
  const item=calDays.get(date);item.net+=r.pnl;item.rows.push(r);
 }
 calMonths=[...new Set([...calDays.keys()].map(d=>d.slice(0,7)))].sort();
 by("cal-body").hidden=!calMonths.length;
 if(!calMonths.length){by("cal-summary").textContent="当前区间暂无结算记录";return}
 monthPicker.replaceChildren(...calMonths.map(m=>new Option(m.replace("-"," 年 ")+" 月",m)));
 const state=calState[account];
 drawCalendar(calMonths.includes(state.month)?state.month:calMonths.at(-1));
}
function drawCalendar(month){
 const state=calState[account],i=calMonths.indexOf(month);
 if(i<0)return;
 state.month=month;monthPicker.value=month;
 by("cal-prev").disabled=i===0;by("cal-next").disabled=i===calMonths.length-1;
 const dates=[...calDays.keys()].filter(d=>d.startsWith(month)).sort();
 if(!dates.includes(state.date))state.date=dates.at(-1);
 const total=dates.reduce((a,d)=>a+calDays.get(d).net,0);
 const count=dates.reduce((a,d)=>a+calDays.get(d).rows.length,0);
 by("cal-summary").textContent=month+" · "+dates.length+" 个结算日 · "+count+" 笔 · "+money(total,true)+" U";
 const grid=by("cal-grid");grid.replaceChildren();
 const [year,m]=month.split("-").map(Number);
 const offset=(new Date(Date.UTC(year,m-1,1)).getUTCDay()+6)%7;
 const days=new Date(Date.UTC(year,m,0)).getUTCDate();
 for(const w of "一二三四五六日"){
  const span=document.createElement("span");span.textContent=w;grid.append(span);
 }
 for(let j=1;j<=days;j++){
  const date=month+"-"+String(j).padStart(2,"0"),item=calDays.get(date);
  const button=document.createElement("button"),amount=document.createElement("b");
  button.type="button";button.dataset.date=date;button.disabled=!item;
  if(j===1)button.style.gridColumnStart=offset+1;
  button.textContent=String(j);
  const value=item?money(item.net,true).replace(/\.00$/,"").replaceAll(",",""):"—";
  amount.textContent=value;button.append(amount);
  button.className=tone(item?.net)+(value.length>6?" long":"");
  button.setAttribute("aria-label",date+(item?" 净收益 "+money(item.net,true)+" U":" 无结算"));
  button.onclick=()=>selectDay(date);
  grid.append(button);
 }
 selectDay(state.date);
}
function selectDay(date){
 calState[account].date=date;
 for(const btn of by("cal-grid").querySelectorAll("button"))btn.setAttribute("aria-pressed",String(btn.dataset.date===date));
 const {net,rows}=calDays.get(date);
 by("cal-date").textContent=date+" · "+rows.length+" 笔";
 metric("cal-net",money(net,true)+" U",net);
 const parts=by("cal-parts"),list=by("cal-orders"),totals=new Map();
 parts.replaceChildren();list.replaceChildren();
 for(const r of rows)totals.set(orderName(r),(totals.get(orderName(r))||0)+r.pnl);
 for(const [label,value] of totals){
  const chip=document.createElement("span"),b=document.createElement("b");
  chip.textContent=label+" ";b.className=tone(value);b.textContent=money(value,true);chip.append(b);parts.append(chip);
 }
 for(const r of [...rows].reverse()){
  const btn=document.createElement("button");btn.type="button";btn.onclick=()=>orderDetail(r,isReplay());
  for(const [tag,label,cls] of [["time",time(r.endTs),""],["span",orderName(r),""],["span",sideText(r),r.direction==="UP"?"gain":r.direction==="DOWN"?"loss":""],["b",money(r.pnl,true),tone(r.pnl)]]){
   const el=document.createElement(tag);el.textContent=label;el.className=cls;btn.append(el);
  }
  list.append(btn);
 }
 list.scrollTop=0;
}
monthPicker.onchange=()=>drawCalendar(monthPicker.value);
by("cal-prev").onclick=()=>drawCalendar(calMonths[monthPicker.selectedIndex-1]);
by("cal-next").onclick=()=>drawCalendar(calMonths[monthPicker.selectedIndex+1]);

function renderDaily(days,count){
 const daily=by("daily-body");
 daily.replaceChildren();
 for(const d of ascending?days:days.slice().reverse()){
  const decided=d.wins+d.losses;
  const net=Math.abs(d.net)<0.005?0:d.net;
  const row=daily.insertRow();
  orderCell(row,d.day);
  orderCell(row,money(net,true),tone(net));
  const summary=orderCell(row,fmt(d.n)+" 笔","daily-result");
  const results=document.createElement("span");
  for(const [n,label,cls] of [[d.wins,"胜","gain"],[d.losses,"负","loss"],[d.ties,"平",""]]){
   if(label==="平"&&!n)continue;
   const value=document.createElement("span");
   if(n&&cls)value.className=cls;
   value.textContent=fmt(n)+label;
   results.append(value);
  }
  summary.append(results);
  orderCell(row,decided?(100*d.wins/decided).toFixed(1)+"%":"—");
  orderCell(row,percent(d.roi),tone(d.roi));
  orderCell(row,percent(d.returnPct),tone(d.returnPct));
 }
 if(!days.length)emptyTable(daily,6,"当前范围暂无已结算记录");
 by("record-count").textContent="显示 "+days.length+" 个结算日，共 "+fmt(count)+" 笔已结算";
}
function render(){
 const paper=account==="paper",sim=isReplay();
 by("funding-note").hidden=paper;
 const sampleNote=by("sample-note");sampleNote.hidden=paper;
 if(!paper){
  const sampleDays=[...new Set(liveRows.filter(r=>r.endTs>=DEFAULT_LIVE).map(r=>stamp(r.endTs).slice(0,10)))].sort();
  sampleNote.textContent=sampleDays.length?"实盘记录 "+sampleDays[0].replaceAll("-","/")+"–"+sampleDays.at(-1).slice(5).replace("-","/")+" · "+sampleDays.length+" 个结算日，样本期较短":"实盘暂无已结算样本";
 }
 const source=paper?paperSource:snap?.accounts?.live,orders=sim?(replay?.orders||[]):publicOrders(source,paper);
 by("strategy-discovery").hidden=paper;
 if(!paper)renderDiscovery();
 const s=summarize(orders,sim?{details:{principal:config?.initial}}:source,paper),n=orders.length,days=s.days;
 by("jump-compare").hidden=!paper;by("paperBar").hidden=!sim;
 by("comparison").hidden=!sim;by("paper-results").hidden=!sim||!replay;by("live-compare").hidden=sim;
 by("order-kind").textContent=sim?"全部模拟订单":"全部订单";
 if(sim)renderComparison();
 if(sim&&replay){
  renderReplay();
  by("paper-config-text").textContent=config.strategies.length+" 个策略 · 初始 "+fmt(config.initial)+" U";
 }
 by("account-title").textContent=paper?"纸面回测":"实盘账户";by("account-description").textContent=sim?"历史信号 · 本地计算":"只读 · 仅显示已结算订单";
 by("default-range").hidden=paper;by("sync-range").hidden=!paper;
 const hour=source?.checkedHour,age=hour?Date.now()-new Date(hour).getTime():Infinity,fresh=source?.available&&source?.fresh&&age>=-300000&&age<2*3600000;
 by("status-dot").classList.toggle("current",Boolean(fresh));by("source-status").textContent=sim?(replay?"历史样本":"暂无样本"):!source?.available?"暂无快照":fresh?"已同步":"历史快照";by("source-date").textContent=hour?hour.slice(5,16).replace("T"," "):"";
 by("asof").textContent=sim?"仅计已结算订单":hour?"截至 "+hour.slice(11,16)+" · 北京时间":"等待同步";
 by("equity-title").textContent=sim?"回测期末权益":paper?"纸面权益":"当前权益";
 by("curve-title").textContent=sim?"回测净收益":range==="all"?"累计净收益":"区间净收益";
 points=s.chart;const available=sim?!!replay:source?.available&&Array.isArray(source?.details?.settledOrders);
 metric("roi",available?money(s.net,true):"—",s.net);const badge=by("return-denominator");badge.hidden=!available||s.rate===null;badge.textContent=(paper?"利润率 ":"收益率 ")+percent(s.rate);badge.className="console-rate "+(s.rate>0?"up":s.rate<0?"down":"");
 by("coverage").textContent=n?(range==="default"&&!paper?"12/25 – "+date(s.sorted.at(-1).endTs):date(points[0].t)+" – "+date(points.at(-1).t)):"暂无已结算订单";
 by("history-count").textContent="已结算 "+fmt(n)+" 笔";by("curve-dd").textContent="最大回撤 "+(n&&s.ddPct!==null?s.ddPct.toFixed(2)+"%":"—");
 metric("principal",paper?numeric(s.principal):fmt(s.principal)+" U");
 by("principal-label").textContent=paper?"纸面初始本金":"计算本金";
 metric("equity",numeric(sim?(config?config.initial+s.net:null):source?.details?.equity));
 const directional=s.wins+s.losses;metric("winrate",directional?(100*s.wins/directional).toFixed(1)+"%":"—");metric("ring-count",fmt(n)+" 笔");
 for(const k of ["wins","losses","ties"])metric(k,fmt(s[k])+" 笔");
 by("ring").style.setProperty("--gap",s.wins&&s.losses?"1%":"0%");by("ring").style.setProperty("--wins",(n?100*s.wins/n:0)+"%");by("ring").style.setProperty("--decided",(n?100*directional/n:0)+"%");
 metric("days",days.length+" 天");const profitDays=by("profit-days");
 profitDays.textContent="—";
 if(days.length)profitDays.innerHTML='<span class="gain">'+days.filter(d=>d.net>0).length+'</span> / <span class="loss">'+days.filter(d=>d.net<0).length+'</span>';
 const best=days.reduce((a,b)=>!a||b.roi>a.roi?b:a,null),worst=days.reduce((a,b)=>!a||b.roi<a.roi?b:a,null);
 metric("best-day",percent(best?.roi),best?.roi);by("best-date").textContent=best?.day||"—";metric("worst-day",percent(worst?.roi),worst?.roi);by("worst-date").textContent=worst?.day||"—";
 metric("drawback",n&&s.ddPct!==null?s.ddPct.toFixed(2)+"%":"—");by("drawback-money").textContent=n?"最大回撤金额 "+formatMoney(s.dd):"暂无已结算记录";
 metric("max-count",days.length?fmt(Math.max(...days.map(d=>d.n)))+" 笔":"—");metric("avg-count",days.length?(n/days.length).toFixed(1)+" 笔":"—");metric("min-count",days.length?fmt(Math.min(...days.map(d=>d.n)))+" 笔":"—");
 renderDaily(days,n);renderCalendar(s.sorted);
 renderBacktest();renderTodayOrders(paper?orders:liveRows,paper);renderOrders(orders,paper);draw();
}
function active(selector,key,value){document.querySelectorAll(selector).forEach(b=>b.setAttribute("aria-pressed",String(b.dataset[key]===value)))}
const strategyDescriptions={A:"每 15 分钟开盘时评估",B:"每 5 分钟收线时评估",C:"可选择 5 分钟或 15 分钟周期",D:"周训 ETH · 日训 ETH / BTC · 10 分钟结算"};
let selectedDiscovery="A";
function discoveryOrders(id){
 const since=rangeCut(liveSource,false);
 return liveRows.filter(r=>r.strategy===id&&r.endTs>=since).sort((a,b)=>a.endTs-b.endTs||a.openTs-b.openTs);
}
function discoveryStats(rows){
 const wins=rows.filter(r=>r.outcome==="wins").length;
 const losses=rows.filter(r=>r.outcome==="losses").length;
 const net=rows.reduce((sum,r)=>sum+r.pnl,0);
 const stake=rows.reduce((sum,r)=>sum+(Number.isFinite(r.amount)?r.amount:0),0);
 let balance=0,peak=0,drawdown=0,streak=0,longest=0;
 for(const r of rows){balance+=r.pnl;peak=Math.max(peak,balance);drawdown=Math.max(drawdown,peak-balance);streak=r.outcome==="losses"?streak+1:0;longest=Math.max(longest,streak)}
 return {wins,losses,net,stake,drawdown,longest};
}
function renderDiscovery(){
 const container=by("strategy-cards");container.replaceChildren();
 const rangeNames={default:"12/25 起",all:"全部",today:"今天","24h":"24小时","7":"近7天","30":"近30天"};
 by("strategy-asof").textContent=liveSource?.checkedHour?(rangeNames[range]||"当前区间")+" · 实盘快照 "+liveSource.checkedHour.slice(0,16).replace("T"," ")+" 北京时间":"暂无实盘快照";
 for(const id of ["A","B","C","D"]){
  const rows=discoveryOrders(id),s=discoveryStats(rows),card=document.createElement("article");
  card.className="strategy-card card";
  const title=document.createElement("h3"),desc=document.createElement("p"),metrics=document.createElement("dl"),button=document.createElement("button");
  title.textContent=strategyLabels[id];desc.textContent=strategyDescriptions[id];
  for(const [label,value,amount] of [["已结算",rows.length+" 笔"],["胜率",s.wins+s.losses?(100*s.wins/(s.wins+s.losses)).toFixed(1)+"%":"—"],["净收益",rows.length?money(s.net,true)+" U":"—",s.net],["投入回报率",s.stake?percent(s.net/s.stake*100):"—",s.stake?s.net:null]]){
   const item=document.createElement("div"),dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=label;dd.textContent=value;dd.className=tone(amount);item.append(dt,dd);metrics.append(item);
  }
  button.textContent="查看策略";button.addEventListener("click",()=>showStrategy(id));card.append(title,desc,metrics,button);container.append(card);
 }
}
function showStrategy(id){
 selectedDiscovery=id;
 const rows=discoveryOrders(id),s=discoveryStats(rows),body=by("strategy-detail-content");body.replaceChildren();
 by("strategy-detail-title").textContent=strategyLabels[id];
 by("strategy-detail-period").textContent=rows.length?"实盘已结算 · "+stamp(rows[0].openTs).slice(0,16)+" 至 "+stamp(rows.at(-1).endTs).slice(0,16)+" 北京时间":"当前范围暂无该策略实盘订单";
 const info=document.createElement("p");info.textContent=strategyDescriptions[id]+" · "+rows.length+" 笔 · 最长连亏 "+s.longest+" 笔 · 投入回报率 "+(s.stake?percent(s.net/s.stake*100):"—");body.append(info);
 const monthly=new Map();for(const r of rows){const month=stamp(r.endTs).slice(0,7),v=monthly.get(month)||{net:0,count:0};v.net+=r.pnl;v.count++;monthly.set(month,v)}
 const heading=document.createElement("h3");heading.textContent="月度实盘净收益";body.append(heading);
 const list=document.createElement("div");list.className="strategy-months";
 for(const [month,v] of [...monthly].reverse()){const item=document.createElement("div"),label=document.createElement("span"),value=document.createElement("b");label.textContent=month+" · "+v.count+" 笔";value.textContent=money(v.net,true)+" U";value.className=tone(v.net);item.append(label,value);list.append(item)}
 if(!monthly.size)list.textContent="暂无已结算订单";body.append(list);
 const recent=document.createElement("h3");recent.textContent="近期订单";body.append(recent);
 const recentList=document.createElement("div");recentList.className="strategy-months";
 for(const r of rows.slice(-5).reverse()){const item=document.createElement("div"),label=document.createElement("span"),value=document.createElement("b");label.textContent=stamp(r.openTs).slice(5,16)+(r.strategy==="D"?" · "+orderName(r):"")+" · "+sideText(r)+" · "+({wins:"胜",losses:"负",ties:"平"}[r.outcome]||"—");value.textContent=money(r.pnl,true)+" U";value.className=tone(r.pnl);item.append(label,value);recentList.append(item)}
 if(!rows.length)recentList.textContent="暂无已结算订单";body.append(recentList);
 by("strategy-replay").disabled=!paperRows.some(r=>r.strategy===id);
 by("strategy-detail").showModal();
}
by("contact-open").onclick=()=>by("contact-dialog").showModal();
by("contact-close").onclick=()=>by("contact-dialog").close();
by("strategy-close").onclick=()=>by("strategy-detail").close();
by("strategy-replay").onclick=()=>{
 by("strategy-detail").close();
 for(const box of strategyInputs)box.checked=!box.disabled&&box.dataset.strategy===selectedDiscovery;
 syncPeriod();showAccount("paper");applyPaper(liveWindow()?"sync":"all");
 location.hash="paper";by("paperBar").scrollIntoView({behavior:"smooth"});
};
function showAccount(next){
 if(account!==next)resetFilters();
 account=next;
 range=storedRanges[account];
 if(isReplay()&&range==="sync"&&liveWindow()&&
   (config?.start!==Math.floor(liveWindow().start/60)*60||config?.end!==Math.floor(liveWindow().end/60)*60+59)){
  applyPaper("sync");
 }
 active("[data-account]","account",account);
 active("[data-range]","range",range);
 render();
}
document.querySelectorAll("[data-account]").forEach(b=>b.addEventListener("click",()=>{
 const next=b.dataset.account;
 if(location.hash!=="#"+next)location.hash=next;
 else showAccount(next);
}));
window.addEventListener("hashchange",()=>showAccount(["#paper","#comparison"].includes(location.hash)?"paper":"live"));
document.querySelectorAll("[data-range]").forEach(b=>b.addEventListener("click",()=>{if(isReplay())return applyPaper(b.dataset.range);range=b.dataset.range;storedRanges[account]=range;orderPage=0;active("[data-range]","range",range);render()}));
document.querySelectorAll("[data-order-filter]").forEach(b=>b.addEventListener("click",()=>{orderFilter=b.dataset.orderFilter;orderPage=0;active("[data-order-filter]","orderFilter",orderFilter);render()}));
by("order-side").addEventListener("change",e=>{orderSide=e.target.value;orderPage=0;render()});
by("sort-date").addEventListener("click",()=>{ascending=!ascending;by("sort-date").textContent=ascending?"日期 ↑":"日期 ↓";by("sort-date").setAttribute("aria-pressed",String(ascending));render()});
by("orders-prev").addEventListener("click",()=>{orderPage--;render()});by("orders-next").addEventListener("click",()=>{orderPage++;render()});
by("method-open").addEventListener("click",()=>by("method").showModal());by("method-close").addEventListener("click",()=>by("method").close());by("order-close").addEventListener("click",()=>by("order-detail").close());
by("paperMode").addEventListener("change",setStakeMode);
by("paperBar").addEventListener("input",()=>{
 syncPeriod();feedback("参数已修改，点击「开始回测」更新下方结果。");
});
by("paperBar").addEventListener("keydown",e=>{
 if(e.key==="Enter"&&e.target.matches("input:not([type=checkbox])")){e.preventDefault();applyPaper()}
});
by("paperApply").addEventListener("click",()=>{
 const previous=config;
 applyPaper();
 if(config!==previous&&matchMedia("(max-width: 900px)").matches){
  by("paper-config").open=false;
 }
});
by("paperReset").addEventListener("click",resetPaper);
resetPaper();
if(typeof ResizeObserver!=="undefined"){const o=new ResizeObserver(draw);o.observe(by("chart"))}else window.addEventListener("resize",draw);
showAccount(["#paper","#comparison"].includes(location.hash)?"paper":"live");
