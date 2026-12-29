"use strict";
const snap = window.ETHWIN_SNAPSHOT;
let account = "live", horizon = "all", range = "all", ascending = false, rows = [], curvePoints = [], returnRows = [];
let orderPage=0, curveMode="net", settlementPoints=[];
const by = id => document.getElementById(id), number = new Intl.NumberFormat("zh-CN");
const fmt = n => Number.isFinite(n) ? number.format(n) : "—";
const percent = n => Number.isFinite(n) ? (n > 0 ? "+" : "") + n.toFixed(1) + "%" : "—";
const count = row => row.wins + row.losses + row.ties;
const valid = item => item && /^\d{4}-\d{2}-\d{2}$/.test(item.day) && ["wins","losses","ties"].every(k => Number.isInteger(item[k]) && item[k] >= 0) && Number.isFinite(item.roiPct) && Number.isFinite(item.cumulativeRoiPct);
function metric(id, text, value) { const el=by(id); el.textContent=text; el.classList.remove("gain","loss"); if (Number.isFinite(value) && value) el.classList.add(value > 0 ? "gain" : "loss"); }
function dateCutoff(day, n) { const d = new Date(day+"T00:00:00Z"); if (!Number.isFinite(d.getTime())) return null; d.setUTCDate(d.getUTCDate()-n+1); return d.toISOString().slice(0,10); }
function chosenRows(all,source) { if(range==="all") return all; const day=source?.checkedHour?.slice(0,10) || all.at(-1)?.day; if(!day) return []; const cutoff=dateCutoff(day,range==="today"?1:range==="24h"?2:Number(range)); return all.filter(x=>cutoff && x.day>=cutoff && x.day<=day); }
function stats(list) { return list.reduce((s,d)=>({wins:s.wins+d.wins,losses:s.losses+d.losses,ties:s.ties+d.ties}),{wins:0,losses:0,ties:0}); }
const money=(n,signed=false)=>Number.isFinite(n)?(signed&&n>0?"+":"")+n.toLocaleString("zh-CN",{minimumFractionDigits:2,maximumFractionDigits:2})+" USDT":"—";
function tableRow(body,fields,cls={}){const tr=document.createElement("tr");fields.forEach((v,i)=>{const td=document.createElement("td");td.textContent=v;if(cls[i])td.classList.add(cls[i]);tr.append(td)});body.append(tr)}
function emptyTable(body,n,msg){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=n;td.className="empty-cell";td.textContent=msg;tr.append(td);body.append(tr)}
const strategyLabels={A:"周度ET开盘",B:"5m收盘模型",C:"盘口优势",unknown:"未标注策略"};
const stamp=t=>Number.isFinite(t)?new Date((t+28800)*1000).toISOString().replace("T"," ").slice(0,19):"—";
const price=n=>Number.isFinite(n)?n.toLocaleString("zh-CN",{minimumFractionDigits:2,maximumFractionDigits:6}):"—";
const signedMoney=n=>Number.isFinite(n)?(n>0?"+":"")+n.toLocaleString("zh-CN",{minimumFractionDigits:2,maximumFractionDigits:4}):"—";
function publicOrders(source,paper,filtered=true){
 const ok=new Set(["wins","losses","ties"]);
 let o=(source?.details?.settledOrders||[]).filter(x=>x&&Number.isFinite(x.openTs)&&Number.isFinite(x.endTs)&&x.openTs<=x.endTs&&Number.isFinite(x.pnl)&&ok.has(x.outcome));
 if(filtered&&paper&&horizon!=="all")o=o.filter(x=>x.group===horizon);
 if(!filtered||range==="all")return o;
 if(range==="today")return chosenRows(o,source);
 const now=source?.checkedTs||Date.now()/1000,span=range==="24h"?86400:Number(range)*86400;
 return o.filter(x=>x.endTs>=now-span&&x.endTs<=now+60);
}
function renderBacktest(){
 const source=snap?.accounts?.live, bt=snap?.backtest, bs=bt?.strategies||[], ls=source?.details?.strategyOverview||[];
 const body=by("bt-body");body.replaceChildren();
 by("bt-status").textContent=bt?.checkedHour?("回测快照 "+bt.checkedHour.slice(0,16).replace("T"," ")+(bt.fresh?"":" · 历史快照")):"回测暂未同步；实盘已读数据照常展示";
 for(const sid of ["A","B","C"]){
  const b=bs.find(x=>x.group===sid), l=ls.find(x=>x.group===sid)?.recent7;
  tableRow(body,[strategyLabels[sid],fmt(b?.orders),Number.isFinite(b?.winRatePct)?b.winRatePct.toFixed(1)+"%":"—",b?.orders?percent(b.returnPct):"—",b?.orders?percent(b.drawdownPct).replace("+",""):"—",fmt(l?.orders),l?.orders?(100*l.wins/l.orders).toFixed(1)+"%":"—",l?.orders?money(l.netPnl,true):"—",l?.orders?percent(l.roiPct):"—"],{3:b?.returnPct>0?"gain":b?.returnPct<0?"loss":"",7:l?.netPnl>0?"gain":l?.netPnl<0?"loss":""});
 }
}
function renderDetails(source,paper){
 const d=source?.details;
 metric("net-pnl",money(d?.netPnl,true),d?.netPnl);metric("equity",money(d?.equity));metric("principal",money(d?.principal));
 by("principal-label").textContent=paper?"纸面初始本金":"估算起始本金";
 by("strategy-note").textContent=paper?"各策略纸面已结算表现 · 全历史":"各策略实盘已结算表现 · 全历史；未确认归因归入未标注";
 const sb=by("strategy-body");sb.replaceChildren();
 const overview=(d?.strategyOverview||[]).filter(x=>Object.hasOwn(strategyLabels,x.group));
 for(const x of overview){const decided=x.wins+x.losses;tableRow(sb,[strategyLabels[x.group],fmt(x.orders),fmt(x.wins),fmt(x.losses),fmt(x.ties),decided?(100*x.wins/decided).toFixed(1)+"%":"—",money(x.netPnl,true)],{6:x.netPnl>0?"gain":x.netPnl<0?"loss":""})}
 if(!overview.length)emptyTable(sb,7,"等待新版数据同步");
 const filtered=publicOrders(source,paper).sort((a,b)=>ascending?a.openTs-b.openTs:b.openTs-a.openTs);
 const total=filtered.length, size=25, pages=Math.max(1,Math.ceil(total/size));orderPage=Math.min(Math.max(0,orderPage),pages-1);
 const ob=by("orders-body");ob.replaceChildren();
 for(const x of filtered.slice(orderPage*size,(orderPage+1)*size)){
 const outcome={wins:"盈利",losses:"亏损",ties:"平局"}[x.outcome],side=x.direction==="UP"?"看涨":x.direction==="DOWN"?"看跌":"—";
 tableRow(ob,[stamp(x.openTs),stamp(x.endTs),strategyLabels[x.strategy]||strategyLabels.unknown,side,price(x.amount),price(x.entryPrice),price(x.exitPrice),"已结算 · "+outcome,signedMoney(x.pnl)],{3:x.direction==="UP"?"gain":x.direction==="DOWN"?"loss":"",7:x.outcome==="wins"?"gain":x.outcome==="losses"?"loss":"",8:x.pnl>0?"gain":x.pnl<0?"loss":""})
 }
 if(!total)emptyTable(ob,9,d?"当前筛选范围暂无已结算订单":"等待新版数据同步");
 by("orders-count").textContent=(total?("共 "+fmt(total)+" 笔 · "+(orderPage+1)+" / "+pages+" 页"):"0 笔")+" · 不含未结算订单";
 by("orders-prev").disabled=orderPage===0;by("orders-next").disabled=orderPage>=pages-1;
 renderBacktest();
}
function renderSettlementCurve(source,paper){
 const orders=publicOrders(source,paper).sort((a,b)=>a.endTs-b.endTs||a.openTs-b.openTs);
 const net=orders.reduce((a,b)=>a+b.pnl,0), full=source?.details?.principal;
 // Use the control panel's interval denominator for live; paper uses configured initial.
 const principal=paper?full:Number.isFinite(source?.details?.equity)?source.details.equity-net:null;
 const has=Number.isFinite(principal)&&principal>0;
 let sum=0; settlementPoints=orders.length?[{day:"起点",t:orders[0].openTs,value:0}]:[];
 for(const order of orders){sum+=order.pnl;settlementPoints.push({day:stamp(order.endTs).slice(5,16),t:order.endTs,value:curveMode==="net"?sum:has?100*sum/principal:null})}
 if(curveMode==="rate"&&!has)settlementPoints=[];
 const rate=has?100*net/principal:null;
 const good=orders.length>0&&source?.details?.settledOrders?.every(x=>Number.isFinite(x.pnl));
 metric("roi",good?(curveMode==="net"?money(net,true):percent(rate)):"—",good?net:null);
 by("return-denominator").textContent=good?(curveMode==="net"?"利润率 "+percent(rate):"净收益 "+money(net,true)):"等待逐笔明细";
 by("curve-title").textContent=curveMode==="net"?"累计净收益":"累计收益率";
 by("curve-legend").textContent=by("curve-title").textContent;
 by("return-basis").textContent=paper?"纸面起始本金 · 按结算顺序逐笔累计":"控制台同口径 · 逐笔结算；起始权益为估算";
 by("curve").setAttribute("aria-label",by("curve-title").textContent+"逐笔折线图");
 by("coverage").textContent=orders.length?stamp(orders[0].openTs).slice(0,16)+" 至 "+stamp(orders.at(-1).endTs).slice(0,16):"暂无可展示记录";
 by("history-count").textContent="已结算 "+fmt(orders.length)+" 笔";
}
function render() {
 const source=snap?.accounts?.[account], paper=account==="paper";
 const all=(source?.views?.[paper?horizon:"all"]||[]).filter(valid).slice().sort((a,b)=>a.day.localeCompare(b.day));
 rows=chosenRows(all,source); const totals=stats(rows), n=count(totals), directional=totals.wins+totals.losses;
 by("account-title").textContent=paper?"纸面账户":"实盘账户";
 by("account-description").textContent=paper?"模拟结算 · 与实盘业绩独立统计":"真实账户已结算记录 · 不含未结算订单";
 by("account-badge").textContent=paper?"PAPER / 模拟记录":"LIVE / 实盘记录";
 by("account-badge").classList.toggle("paper",paper); by("paper-horizons").hidden=!paper;
 const hour=source?.checkedHour; const age=hour?Date.now()-new Date(hour).getTime():Infinity; const fresh=source?.available && source?.fresh && age>=-300000 && age<2*3600000;
 by("status-dot").classList.toggle("current",Boolean(fresh));
 by("source-status").textContent=!source?.available?"暂无快照":fresh?"已同步":"历史快照";
 by("source-date").textContent=hour?"最近同步 "+hour.slice(0,16).replace("T"," ")+" (UTC+8)":"等待同步";
 by("range-label").textContent=range==="all"?"全部记录":range==="today"?"当天记录":range==="24h"?"近 24 小时":"近 "+range+" 天";
 const totalReturn=all.at(-1)?.cumulativeReturnPct;
 returnRows=rows.filter(x=>Number.isFinite(x.cumulativeReturnPct));
 if(range==="all"&&returnRows.length) returnRows=[{day:"起点",cumulativeReturnPct:0},...returnRows];
 renderSettlementCurve(source,paper);
 metric("winrate",directional?(100*totals.wins/directional).toFixed(1)+"%":"—"); metric("ring-count",fmt(n));
 for(const k of ["wins","losses","ties"]) metric(k,fmt(totals[k])+" 笔");
 by("ring").style.setProperty("--wins",(n?100*totals.wins/n:0)+"%");
 by("ring").style.setProperty("--decided",(n?100*directional/n:0)+"%");
 metric("days",rows.length?rows.length+" 天":"—");
 metric("profit-days",rows.length?rows.filter(d=>d.roiPct>0).length+" / "+rows.filter(d=>d.roiPct<0).length:"—");
 const best=rows.reduce((a,b)=>!a||b.roiPct>a.roiPct?b:a,null), worst=rows.reduce((a,b)=>!a||b.roiPct<a.roiPct?b:a,null);
 metric("best-day",percent(best?.roiPct),best?.roiPct); by("best-date").textContent=best?.day||"—";
 metric("worst-day",percent(worst?.roiPct),worst?.roiPct); by("worst-date").textContent=worst?.day||"—";
 let peak=null,fall=0; for(const d of returnRows){peak=peak===null?d.cumulativeReturnPct:Math.max(peak,d.cumulativeReturnPct);fall=Math.max(fall,peak-d.cumulativeReturnPct);}
 metric("drawback",returnRows.length?fall.toFixed(1)+" pp":"—"); metric("max-count",rows.length?fmt(Math.max(...rows.map(count)))+" 笔":"—");metric("avg-count",rows.length?(n/rows.length).toFixed(1)+" 笔":"—");
 const list=ascending?rows:rows.slice().reverse(); const body=by("daily-body"); body.replaceChildren();
 for(const d of list){const tr=document.createElement("tr");const decided=d.wins+d.losses;const fields=[d.day,fmt(count(d)),fmt(d.wins),fmt(d.losses),fmt(d.ties),decided?(100*d.wins/decided).toFixed(1)+"%":"—",percent(d.roiPct),percent(d.cumulativeReturnPct)];
 fields.forEach((x,i)=>{const td=document.createElement("td");td.textContent=x;if(i>=6){const v=i===6?d.roiPct:d.cumulativeReturnPct;if(v)td.classList.add(v>0?"gain":"loss");}tr.append(td)});body.append(tr)}
 if(!list.length){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=8;td.className="empty-cell";td.textContent="当前范围暂无已结算记录";tr.append(td);body.append(tr)}
 by("record-count").textContent=rows.length?"显示 "+rows.length+" 个结算日，共 "+fmt(n)+" 笔已结算（按日汇总）":"没有可显示的数据";
 renderDetails(source,paper);
 drawAll();
}
function fit(canvas){const b=canvas.getBoundingClientRect(); if(b.width<40||b.height<30)return null; const scale=window.devicePixelRatio||1;canvas.width=Math.round(b.width*scale);canvas.height=Math.round(b.height*scale);const g=canvas.getContext("2d");g.scale(scale,scale);g.font='11px "Segoe UI","Microsoft YaHei UI",sans-serif';return {g,w:b.width,h:b.height};}
function empty(g,w,h){g.fillStyle="#71859e";g.textAlign="center";g.fillText("暂无结算数据",w/2,h/2);}
function chartFrame(canvas,values,unit="%"){const o=fit(canvas);if(!o)return null;const {g,w,h}=o;if(!values.length){empty(g,w,h);return null;}const min=Math.min(0,...values),max=Math.max(0,...values),span=Math.max(1,max-min);let lo=min-span*.11,hi=max+span*.11;const l=47,r=w-12,t=13,b=h-27,y=v=>b-(v-lo)/(hi-lo)*(b-t);
 g.strokeStyle="#dbe6f5";g.fillStyle="#71859e";g.textAlign="right";g.textBaseline="middle";for(let i=0;i<=4;i++){const v=lo+(hi-lo)*i/4,yy=y(v);g.beginPath();g.moveTo(l,yy);g.lineTo(r,yy);g.stroke();g.fillText(v.toFixed(1)+(unit==="%"?"%":""),l-6,yy)} g.strokeStyle="#9fb2cb";g.beginPath();g.moveTo(l,y(0));g.lineTo(r,y(0));g.stroke();return {...o,l,r,t,b,y};}
function dates(g,rows,x,b){const n=rows.length,step=Math.max(1,Math.ceil(n/Math.max(1,Math.floor((x(n-1)-x(0))/75))));g.fillStyle="#71859e";g.textAlign="center";g.textBaseline="top";for(let i=0;i<n;i++){if(i!==0&&i!==n-1&&i%step!==0)continue;if(i!==n-1&&n-1-i<step&&i!==0)continue;g.fillText(rows[i].day.length===10?rows[i].day.slice(5):rows[i].day,x(i),b+6);}}
function drawAll(){
 curvePoints=[]; const curve=settlementPoints.filter(d=>Number.isFinite(d.value));
 let f=chartFrame(by("curve"),curve.map(d=>d.value),curveMode==="net"?"USDT":"%");
 if(f){const {g,l,r,t,b,y}=f,x=i=>curve.length===1?(l+r)/2:l+(r-l)*i/(curve.length-1);const ys=curve.map(d=>d.value);const grad=g.createLinearGradient(0,t,0,b);grad.addColorStop(0,"#5a86ec45");grad.addColorStop(1,"#5a86ec04");g.beginPath();g.moveTo(x(0),y(ys[0]));ys.forEach((v,i)=>g.lineTo(x(i),y(v)));g.lineTo(x(ys.length-1),y(0));g.lineTo(x(0),y(0));g.closePath();g.fillStyle=grad;g.fill();g.beginPath();ys.forEach((v,i)=>{if(i===0)g.moveTo(x(i),y(v));else g.lineTo(x(i),y(v));});g.strokeStyle="#3469e9";g.lineWidth=2.5;g.stroke();for(let i=0;i<ys.length;i++){curvePoints.push({x:x(i),y:y(ys[i]),d:curve[i]});if(ys.length<120){g.beginPath();g.arc(x(i),y(ys[i]),2.5,0,Math.PI*2);g.fillStyle="#3469e9";g.fill()}}const same=stamp(curve[0].t).slice(0,10)===stamp(curve.at(-1).t).slice(0,10);dates(g,curve.map(q=>({day:q.t?(same?stamp(q.t).slice(11,16):stamp(q.t).slice(5,16)):"起点"})),x,b);}
 f=chartFrame(by("daily-chart"),rows.map(d=>d.roiPct));if(f){const {g,l,r,b,y}=f,slot=(r-l)/rows.length,x=i=>l+slot*(i+.5),width=Math.min(38,slot*.56);rows.forEach((d,i)=>{const yy=y(d.roiPct),y0=y(0);g.fillStyle=d.roiPct>=0?"#34a88b":"#df6c75";g.fillRect(x(i)-width/2,Math.min(yy,y0),width,Math.max(1,Math.abs(yy-y0)));});dates(g,rows,x,b);}}
function active(selector,key){document.querySelectorAll(selector).forEach(b=>b.setAttribute("aria-pressed",String(b.dataset[key]===({account,horizon,range})[key])));}
document.querySelectorAll("[data-curve]").forEach(b=>b.addEventListener("click",()=>{curveMode=b.dataset.curve;document.querySelectorAll("[data-curve]").forEach(c=>c.setAttribute("aria-pressed",String(c.dataset.curve===curveMode)));render()}));
document.querySelectorAll("[data-account]").forEach(b=>b.addEventListener("click",()=>{account=b.dataset.account;orderPage=0;active("[data-account]","account");render()}));
document.querySelectorAll("[data-horizon]").forEach(b=>b.addEventListener("click",()=>{horizon=b.dataset.horizon;orderPage=0;active("[data-horizon]","horizon");render()}));
document.querySelectorAll("[data-range]").forEach(b=>b.addEventListener("click",()=>{range=b.dataset.range;orderPage=0;active("[data-range]","range");render()}));
by("sort-date").addEventListener("click",()=>{ascending=!ascending;orderPage=0;by("sort-date").textContent=ascending?"日期 ↑":"日期 ↓";by("sort-date").setAttribute("aria-pressed",String(ascending));render()});
by("orders-prev").addEventListener("click",()=>{orderPage--;render()});by("orders-next").addEventListener("click",()=>{orderPage++;render()});
by("method-open").addEventListener("click",()=>by("method").showModal());by("method-close").addEventListener("click",()=>by("method").close());
by("curve").addEventListener("pointermove",e=>{if(!curvePoints.length)return;const rect=e.currentTarget.getBoundingClientRect(),x=e.clientX-rect.left;const nearest=curvePoints.reduce((a,b)=>Math.abs(a.x-x)<Math.abs(b.x-x)?a:b);const tip=by("chart-tooltip");tip.textContent=(nearest.d.t?stamp(nearest.d.t):nearest.d.day)+" · "+(curveMode==="net"?money(nearest.d.value,true):percent(nearest.d.value));tip.hidden=false;tip.style.left=Math.max(2,Math.min(rect.width-tip.offsetWidth-2,nearest.x-tip.offsetWidth/2))+"px";tip.style.top=Math.max(0,nearest.y-33)+"px";});
by("curve").addEventListener("pointerleave",()=>by("chart-tooltip").hidden=true);
if(typeof ResizeObserver!=="undefined"){const o=new ResizeObserver(drawAll);o.observe(by("curve"));o.observe(by("daily-chart"));}else window.addEventListener("resize",drawAll);
render();
