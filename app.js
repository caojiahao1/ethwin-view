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
    tip.innerHTML=date(p.t)+' '+time(p.t)+'<b>'+money(p.v,true)+'</b>';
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
const strategyLabels={A:"周度ET开盘",B:"5m收盘模型",C:"盘口优势",unknown:"未标注策略"};
const matchLabels={match:"一致",mismatch:"不一致",no_paper:"纸面未开始",uncovered:"未覆盖",paper_missing:"无纸面",pending:"纸面待结算",unknown:"—"};
let account="live",horizon="all",range="default",ascending=false,orderFilter="all",orderSide="",orderPage=0,points=[];
const storedRanges={live:"default",paper:"all"};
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
 return (source?.details?.settledOrders||[]).filter(x=>x&&Number.isFinite(x.openTs)&&Number.isFinite(x.endTs)&&x.openTs<=x.endTs&&Number.isFinite(x.pnl)&&x.endTs>=since&&ok.has(x.outcome)&&(!paper||horizon==="all"||x.group===horizon));
}
function summarize(orders,source,paper){
 const sorted=orders.slice().sort((a,b)=>a.endTs-b.endTs||a.openTs-b.openTs);
 let net=0,peak=0,dd=0,wins=0,losses=0,ties=0;
 const daily=new Map();
 const chart=sorted.length?[{v:0,t:sorted[0].openTs}]:[];
 for(const r of sorted){
  net+=r.pnl;peak=Math.max(peak,net);dd=Math.max(dd,peak-net);
  chart.push({v:net,t:r.endTs});
  if(r.outcome==="wins")wins++;else if(r.outcome==="losses")losses++;else ties++;
  const d=daily.get(r.day)||{day:r.day,wins:0,losses:0,ties:0,net:0,stake:0};
  d[r.outcome]++;d.net+=r.pnl;d.stake+=Number.isFinite(r.amount)?r.amount:0;daily.set(r.day,d);
 }
 const initial=paper?source?.details?.principal:Number.isFinite(source?.details?.equity)?source.details.equity-net:null;
 const principal=Number.isFinite(initial)&&initial>0?initial:null;
 const rate=principal!==null?net/principal*100:null, ddPct=principal!==null&&principal+peak>0?dd/(principal+peak)*100:null;
 let cumulative=0;const days=[...daily.values()].sort((a,b)=>a.day.localeCompare(b.day)).map(d=>{cumulative+=d.net;return {...d,n:d.wins+d.losses+d.ties,roi:d.stake>0?100*d.net/d.stake:null,returnPct:principal!==null?100*cumulative/principal:null}});
 return {sorted,net,principal,rate,dd,ddPct,chart,wins,losses,ties,days};
}
function renderBacktest(){
 const source=snap?.accounts?.live,bt=snap?.backtest,bs=bt?.strategies||[],ls=source?.details?.strategyOverview||[],body=by("bt-body");body.replaceChildren();
 by("bt-status").textContent=bt?.checkedHour?("回测快照 "+bt.checkedHour.slice(0,16).replace("T"," ")+(bt.fresh?"":" · 历史快照")):"回测暂未同步；实盘已读数据照常展示";
 for(const sid of ["A","B","C"]){const b=bs.find(x=>x.group===sid),l=ls.find(x=>x.group===sid)?.recent7;
 tableRow(body,[strategyLabels[sid],fmt(b?.orders),Number.isFinite(b?.winRatePct)?b.winRatePct.toFixed(1)+"%":"—",b?.orders?percent(b.returnPct):"—",b?.orders?percent(b.drawdownPct).replace("+",""):"—",fmt(l?.orders),l?.orders?(100*l.wins/l.orders).toFixed(1)+"%":"—",l?.orders?formatMoney(l.netPnl,true):"—",l?.orders?percent(l.roiPct):"—"],{3:b?.returnPct>0?"gain":b?.returnPct<0?"loss":"",7:l?.netPnl>0?"gain":l?.netPnl<0?"loss":""});}
}
function orderDetail(r,paper){
 const body=by("order-detail-body");body.replaceChildren();
 const pairs=[["账户",paper?"纸面账户":"实盘账户"],["策略",strategyLabels[r.strategy]||strategyLabels.unknown],["方向",r.direction==="UP"?"看涨":r.direction==="DOWN"?"看跌":"—"],["金额",formatMoney(r.amount)],["开仓时间",stamp(r.openTs)],["开仓价",numeric(r.entryPrice,6)],["结算时间",stamp(r.endTs)],["结算价",numeric(r.exitPrice,6)],["净收益",formatMoney(r.pnl,true)]];
 if(!paper)pairs.push(["是否与纸面一致",matchLabels[r.paperMatch]||"—"]);
 for(const [k,v] of pairs){const dt=document.createElement("dt"),dd=document.createElement("dd");dt.textContent=k;dd.textContent=v;body.append(dt,dd)}by("order-detail").showModal();
}
function orderCell(tr,v,cls){const td=document.createElement("td");td.textContent=v;if(cls)td.className=cls;tr.append(td);return td}
function renderOrders(orders,paper){
 const list=orders.filter(r=>(orderFilter==="all"||r.outcome===orderFilter)&&(!orderSide||r.direction===orderSide)).sort((a,b)=>b.openTs-a.openTs),n=list.length,size=10,pages=Math.max(1,Math.ceil(n/size));
 orderPage=Math.min(Math.max(0,orderPage),pages-1);
 const body=by("orders-body");body.replaceChildren();by("paper-match-column").hidden=paper;
 for(const r of list.slice(orderPage*size,(orderPage+1)*size)){
  const tr=document.createElement("tr");tr.tabIndex=0;
  const start=orderCell(tr,"");const em=document.createElement("em");em.textContent=date(r.openTs);start.append(em,document.createTextNode(time(r.openTs)));
  const strategy=orderCell(tr,"");const badge=document.createElement("span");badge.className="strategy-pill "+(["A","B","C"].includes(r.strategy)?r.strategy:"unknown");badge.textContent=strategyLabels[r.strategy]||strategyLabels.unknown;strategy.append(badge);
  const side=orderCell(tr,"");const direction=document.createElement("span");direction.className="side "+(r.direction==="UP"?"up":r.direction==="DOWN"?"down":"");direction.textContent=r.direction==="UP"?"↑ 看涨":r.direction==="DOWN"?"↓ 看跌":"—";side.append(direction);
  orderCell(tr,money(r.amount));orderCell(tr,numeric(r.entryPrice));orderCell(tr,numeric(r.exitPrice));orderCell(tr,"已结算","status");
  const net=orderCell(tr,"");const b=document.createElement("b");b.className=r.pnl>0?"up":r.pnl<0?"down":"";b.textContent=money(r.pnl,true);net.append(b);
  if(!paper)orderCell(tr,matchLabels[r.paperMatch]||"—","paper-match "+(r.paperMatch==="match"?"match":r.paperMatch==="mismatch"?"mismatch":""));
  orderCell(tr,"›","order-chevron");tr.addEventListener("click",()=>orderDetail(r,paper));tr.addEventListener("keydown",e=>{if(e.key==="Enter")orderDetail(r,paper)});body.append(tr);
 }
 if(!n)emptyTable(body,paper?9:10,"当前筛选条件暂无已结算订单");
 by("orders-count").textContent=fmt(n);by("orders-total").textContent="共 "+fmt(n)+" 笔";by("orders-page").textContent=(orderPage+1)+" / "+pages;
 by("orders-prev").disabled=orderPage===0;by("orders-next").disabled=orderPage>=pages-1;
}
function render(){
 const paper=account==="paper",source=snap?.accounts?.[account],orders=publicOrders(source,paper),s=summarize(orders,source,paper),n=orders.length,days=s.days;
 by("account-title").textContent=paper?"纸面账户":"实盘账户";by("account-description").textContent=paper?"模拟结算 · 与实盘业绩独立统计":"真实账户已结算记录 · 不含未结算订单";
 by("account-badge").textContent=paper?"PAPER / 模拟记录":"LIVE / 实盘记录";by("account-badge").classList.toggle("paper",paper);by("paper-horizons").hidden=!paper;by("default-range").hidden=paper;
 const hour=source?.checkedHour,age=hour?Date.now()-new Date(hour).getTime():Infinity,fresh=source?.available&&source?.fresh&&age>=-300000&&age<2*3600000;
 by("status-dot").classList.toggle("current",Boolean(fresh));by("source-status").textContent=!source?.available?"暂无快照":fresh?"已同步":"历史快照";by("source-date").textContent=hour?"最近同步 "+hour.slice(0,16).replace("T"," ")+" (UTC+8)":"等待同步";
 by("range-label").textContent=range==="default"?"12/25 00:00 起":range==="all"?"全部记录":range==="today"?"当天记录":range==="24h"?"近 24 小时":"近 "+range+" 天";
 points=s.chart;const available=source?.available&&Array.isArray(source?.details?.settledOrders);
 metric("roi",available?money(s.net,true):"—",s.net);const badge=by("return-denominator");badge.hidden=!available||s.rate===null;badge.textContent="利润率 "+percent(s.rate);badge.className="console-rate "+(s.rate>0?"up":s.rate<0?"down":"");
 by("coverage").textContent=n?(range==="default"&&!paper?"12/25 – "+date(s.sorted.at(-1).endTs):date(points[0].t)+" – "+date(points.at(-1).t)):"暂无已结算订单";
 by("history-count").textContent="已结算 "+fmt(n)+" 笔";by("curve-dd").textContent="最大回撤 "+(n&&s.ddPct!==null?s.ddPct.toFixed(2)+"%":"—");
 metric("principal",formatMoney(s.principal));by("principal-label").textContent=paper?"纸面初始本金":"区间估算本金";metric("net-pnl",available?formatMoney(s.net,true):"—",s.net);metric("equity",formatMoney(source?.details?.equity));
 const directional=s.wins+s.losses;metric("winrate",directional?(100*s.wins/directional).toFixed(1)+"%":"—");metric("ring-count",fmt(n));
 for(const k of ["wins","losses","ties"])metric(k,fmt(s[k])+" 笔");
 by("ring").style.setProperty("--wins",(n?100*s.wins/n:0)+"%");by("ring").style.setProperty("--decided",(n?100*directional/n:0)+"%");
 metric("days",days.length+" 天");metric("profit-days",days.length?days.filter(d=>d.net>0).length+" / "+days.filter(d=>d.net<0).length:"—");
 const best=days.reduce((a,b)=>!a||b.roi>a.roi?b:a,null),worst=days.reduce((a,b)=>!a||b.roi<a.roi?b:a,null);
 metric("best-day",percent(best?.roi),best?.roi);by("best-date").textContent=best?.day||"—";metric("worst-day",percent(worst?.roi),worst?.roi);by("worst-date").textContent=worst?.day||"—";
 metric("drawback",n&&s.ddPct!==null?s.ddPct.toFixed(2)+"%":"—");by("drawback-money").textContent=n?"回撤金额 "+formatMoney(s.dd):"暂无已结算记录";
 metric("max-count",days.length?fmt(Math.max(...days.map(d=>d.n)))+" 笔":"—");metric("avg-count",days.length?(n/days.length).toFixed(1)+" 笔":"—");metric("min-count",days.length?fmt(Math.min(...days.map(d=>d.n)))+" 笔":"—");
 const daily=by("daily-body");daily.replaceChildren();for(const d of ascending?days:days.slice().reverse()){const decided=d.wins+d.losses;tableRow(daily,[d.day,fmt(d.n),fmt(d.wins),fmt(d.losses),fmt(d.ties),decided?(100*d.wins/decided).toFixed(1)+"%":"—",percent(d.roi),percent(d.returnPct)],{6:d.roi>0?"gain":d.roi<0?"loss":"",7:d.returnPct>0?"gain":d.returnPct<0?"loss":""})}
 if(!days.length)emptyTable(daily,8,"当前范围暂无已结算记录");by("record-count").textContent="显示 "+days.length+" 个结算日，共 "+fmt(n)+" 笔已结算";
 renderBacktest();renderOrders(orders,paper);draw();
}
function active(selector,key,value){document.querySelectorAll(selector).forEach(b=>b.setAttribute("aria-pressed",String(b.dataset[key]===value)))}
document.querySelectorAll("[data-account]").forEach(b=>b.addEventListener("click",()=>{account=b.dataset.account;range=storedRanges[account];orderPage=0;active("[data-account]","account",account);active("[data-range]","range",range);render()}));
document.querySelectorAll("[data-horizon]").forEach(b=>b.addEventListener("click",()=>{horizon=b.dataset.horizon;orderPage=0;active("[data-horizon]","horizon",horizon);render()}));
document.querySelectorAll("[data-range]").forEach(b=>b.addEventListener("click",()=>{range=b.dataset.range;storedRanges[account]=range;orderPage=0;active("[data-range]","range",range);render()}));
document.querySelectorAll("[data-order-filter]").forEach(b=>b.addEventListener("click",()=>{orderFilter=b.dataset.orderFilter;orderPage=0;active("[data-order-filter]","orderFilter",orderFilter);render()}));
by("order-side").addEventListener("change",e=>{orderSide=e.target.value;orderPage=0;render()});
by("sort-date").addEventListener("click",()=>{ascending=!ascending;by("sort-date").textContent=ascending?"日期 ↑":"日期 ↓";by("sort-date").setAttribute("aria-pressed",String(ascending));render()});
by("orders-prev").addEventListener("click",()=>{orderPage--;render()});by("orders-next").addEventListener("click",()=>{orderPage++;render()});
by("method-open").addEventListener("click",()=>by("method").showModal());by("method-close").addEventListener("click",()=>by("method").close());by("order-close").addEventListener("click",()=>by("order-detail").close());
if(typeof ResizeObserver!=="undefined"){const o=new ResizeObserver(draw);o.observe(by("chart"))}else window.addEventListener("resize",draw);
render();
