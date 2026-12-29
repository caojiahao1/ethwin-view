"use strict";
const snap = window.ETHWIN_SNAPSHOT;
let account = "live", horizon = "all", range = "all", ascending = false, rows = [], curvePoints = [], returnRows = [];
let orderPage=0;
const by = id => document.getElementById(id), number = new Intl.NumberFormat("zh-CN");
const fmt = n => Number.isFinite(n) ? number.format(n) : "—";
const percent = n => Number.isFinite(n) ? (n > 0 ? "+" : "") + n.toFixed(1) + "%" : "—";
const count = row => row.wins + row.losses + row.ties;
const valid = item => item && /^\d{4}-\d{2}-\d{2}$/.test(item.day) && ["wins","losses","ties"].every(k => Number.isInteger(item[k]) && item[k] >= 0) && Number.isFinite(item.roiPct) && Number.isFinite(item.cumulativeRoiPct);
function metric(id, text, value) { const el=by(id); el.textContent=text; el.classList.remove("gain","loss"); if (Number.isFinite(value) && value) el.classList.add(value > 0 ? "gain" : "loss"); }
function dateCutoff(day, n) { const d = new Date(day+"T00:00:00Z"); if (!Number.isFinite(d.getTime())) return null; d.setUTCDate(d.getUTCDate()-n+1); return d.toISOString().slice(0,10); }
function chosenRows(all,source) { if(range==="all") return all; const day=source?.checkedHour?.slice(0,10) || all.at(-1)?.day; if(!day) return []; const cutoff=dateCutoff(day,range==="today"?1:Number(range)); return all.filter(x=>cutoff && x.day>=cutoff && x.day<=day); }
function stats(list) { return list.reduce((s,d)=>({wins:s.wins+d.wins,losses:s.losses+d.losses,ties:s.ties+d.ties}),{wins:0,losses:0,ties:0}); }
const money=(n,signed=false)=>Number.isFinite(n)?(signed&&n>0?"+":"")+n.toLocaleString("zh-CN",{minimumFractionDigits:2,maximumFractionDigits:2})+" USDT":"—";
function tableRow(body,fields,cls={}){const tr=document.createElement("tr");fields.forEach((v,i)=>{const td=document.createElement("td");td.textContent=v;if(cls[i])td.classList.add(cls[i]);tr.append(td)});body.append(tr)}
function emptyTable(body,n,msg){const tr=document.createElement("tr"),td=document.createElement("td");td.colSpan=n;td.className="empty-cell";td.textContent=msg;tr.append(td);body.append(tr)}
function renderDetails(source,paper){
 const d=source?.details;
 metric("net-pnl",money(d?.netPnl,true),d?.netPnl);metric("equity",money(d?.equity));
 by("strategy-note").textContent=paper?"纸面周期分类 · 全历史 · 不展示模型逻辑":"实盘账户综合业绩 · 未验证策略归因，不做虚假拆分";
 const sb=by("strategy-body");sb.replaceChildren();
 const labels={"all":"实盘综合","5":"5 分钟分类","15":"15 分钟分类","other":"其他模型"};
 const overview=(d?.strategyOverview||[]).filter(x=>Object.hasOwn(labels,x.group));
 for(const x of overview){const decided=x.wins+x.losses;tableRow(sb,[labels[x.group],fmt(x.orders),fmt(x.wins),fmt(x.losses),fmt(x.ties),decided?(100*x.wins/decided).toFixed(1)+"%":"—",money(x.netPnl,true)],{6:x.netPnl>0?"gain":x.netPnl<0?"loss":""})}
 if(!overview.length)emptyTable(sb,7,"等待新版数据同步");
 const allowed=new Set(["wins","losses","ties"]);
 const orders=(d?.settledOrders||[]).filter(x=>x&&/^\d{4}-\d{2}-\d{2}$/.test(x.day)&&allowed.has(x.outcome)&&Number.isFinite(x.pnlApprox));
 const filtered=chosenRows(orders,source);if(ascending)filtered.reverse();
 const total=filtered.length, size=25, pages=Math.max(1,Math.ceil(total/size));orderPage=Math.min(Math.max(0,orderPage),pages-1);
 const ob=by("orders-body");ob.replaceChildren();
 for(const x of filtered.slice(orderPage*size,(orderPage+1)*size)){
 const outcome={wins:"盈利",losses:"亏损",ties:"平局"}[x.outcome];
 tableRow(ob,[x.day,"已结算",outcome,(x.pnlApprox>0?"+":"")+fmt(x.pnlApprox)],{2:x.outcome==="wins"?"gain":x.outcome==="losses"?"loss":"",3:x.pnlApprox>0?"gain":x.pnlApprox<0?"loss":""})
 }
 if(!total)emptyTable(ob,4,d?"暂无符合筛选范围的已公开订单（当天订单次日公开）":"等待新版数据同步");
 by("orders-count").textContent=(total?("共 "+fmt(total)+" 笔 · "+(orderPage+1)+" / "+pages+" 页"):"0 笔")+" · 全账户，纸面周期筛选不影响此表";
 by("orders-prev").disabled=orderPage===0;by("orders-next").disabled=orderPage>=pages-1;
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
 by("range-label").textContent=range==="all"?"全部记录":range==="today"?"当天记录":"近 "+range+" 天";
 const totalReturn=all.at(-1)?.cumulativeReturnPct; metric("roi",percent(totalReturn),totalReturn);
 const haveReturn=Number.isFinite(totalReturn);
 by("return-basis").textContent=!haveReturn?"暂无可确认的本金收益率":paper?(horizon==="all"?"纸面初始本金 · 全部已结算":"分周期对纸面共同本金的收益贡献"):"估算起始权益 · 未校正出入金";
 returnRows=rows.filter(x=>Number.isFinite(x.cumulativeReturnPct));
 if(range==="all"&&returnRows.length) returnRows=[{day:"起点",cumulativeReturnPct:0},...returnRows];
 by("coverage").textContent=all.length?all[0].day+" 至 "+all.at(-1).day:"暂无可展示记录";
 by("history-count").textContent=all.length?"历史累计结算 "+fmt(all.reduce((s,d)=>s+count(d),0))+" 笔":"—";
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
function chartFrame(canvas,values){const o=fit(canvas);if(!o)return null;const {g,w,h}=o;if(!values.length){empty(g,w,h);return null;}const min=Math.min(0,...values),max=Math.max(0,...values),span=Math.max(1,max-min);let lo=min-span*.11,hi=max+span*.11;const l=47,r=w-12,t=13,b=h-27,y=v=>b-(v-lo)/(hi-lo)*(b-t);
 g.strokeStyle="#dbe6f5";g.fillStyle="#71859e";g.textAlign="right";g.textBaseline="middle";for(let i=0;i<=4;i++){const v=lo+(hi-lo)*i/4,yy=y(v);g.beginPath();g.moveTo(l,yy);g.lineTo(r,yy);g.stroke();g.fillText(v.toFixed(1)+"%",l-6,yy)} g.strokeStyle="#9fb2cb";g.beginPath();g.moveTo(l,y(0));g.lineTo(r,y(0));g.stroke();return {...o,l,r,t,b,y};}
function dates(g,rows,x,b){const n=rows.length,step=Math.max(1,Math.ceil(n/Math.max(1,Math.floor((x(n-1)-x(0))/55))));g.fillStyle="#71859e";g.textAlign="center";g.textBaseline="top";for(let i=0;i<n;i++){if(i!==0&&i!==n-1&&i%step!==0)continue;if(i!==n-1&&n-1-i<step&&i!==0)continue;g.fillText(rows[i].day.length===10?rows[i].day.slice(5):rows[i].day,x(i),b+6);}}
function drawAll(){curvePoints=[];let f=chartFrame(by("curve"),returnRows.map(d=>d.cumulativeReturnPct));if(f){const {g,l,r,t,b,y}=f,x=i=>returnRows.length===1?(l+r)/2:l+(r-l)*i/(returnRows.length-1);const ys=returnRows.map(d=>d.cumulativeReturnPct);const grad=g.createLinearGradient(0,t,0,b);grad.addColorStop(0,"#5a86ec45");grad.addColorStop(1,"#5a86ec04");g.beginPath();g.moveTo(x(0),y(ys[0]));ys.forEach((v,i)=>g.lineTo(x(i),y(v)));g.lineTo(x(ys.length-1),b);g.lineTo(x(0),b);g.closePath();g.fillStyle=grad;g.fill();g.beginPath();ys.forEach((v,i)=>{if(i===0)g.moveTo(x(i),y(v));else g.lineTo(x(i),y(v));});g.strokeStyle="#3469e9";g.lineWidth=2.5;g.stroke();for(let i=0;i<ys.length;i++){curvePoints.push({x:x(i),y:y(ys[i]),d:returnRows[i]});g.beginPath();g.arc(x(i),y(ys[i]),3,0,Math.PI*2);g.fillStyle="#3469e9";g.fill()}dates(g,returnRows,x,b);}
 f=chartFrame(by("daily-chart"),rows.map(d=>d.roiPct));if(f){const {g,l,r,b,y}=f,slot=(r-l)/rows.length,x=i=>l+slot*(i+.5),width=Math.min(38,slot*.56);rows.forEach((d,i)=>{const yy=y(d.roiPct),y0=y(0);g.fillStyle=d.roiPct>=0?"#34a88b":"#df6c75";g.fillRect(x(i)-width/2,Math.min(yy,y0),width,Math.max(1,Math.abs(yy-y0)));});dates(g,rows,x,b);}}
function active(selector,key){document.querySelectorAll(selector).forEach(b=>b.setAttribute("aria-pressed",String(b.dataset[key]===({account,horizon,range})[key])));}
document.querySelectorAll("[data-account]").forEach(b=>b.addEventListener("click",()=>{account=b.dataset.account;orderPage=0;active("[data-account]","account");render()}));
document.querySelectorAll("[data-horizon]").forEach(b=>b.addEventListener("click",()=>{horizon=b.dataset.horizon;active("[data-horizon]","horizon");render()}));
document.querySelectorAll("[data-range]").forEach(b=>b.addEventListener("click",()=>{range=b.dataset.range;orderPage=0;active("[data-range]","range");render()}));
by("sort-date").addEventListener("click",()=>{ascending=!ascending;orderPage=0;by("sort-date").textContent=ascending?"日期 ↑":"日期 ↓";by("sort-date").setAttribute("aria-pressed",String(ascending));render()});
by("orders-prev").addEventListener("click",()=>{orderPage--;render()});by("orders-next").addEventListener("click",()=>{orderPage++;render()});
by("method-open").addEventListener("click",()=>by("method").showModal());by("method-close").addEventListener("click",()=>by("method").close());
by("curve").addEventListener("pointermove",e=>{if(!curvePoints.length)return;const rect=e.currentTarget.getBoundingClientRect(),x=e.clientX-rect.left;const nearest=curvePoints.reduce((a,b)=>Math.abs(a.x-x)<Math.abs(b.x-x)?a:b);const tip=by("chart-tooltip");tip.textContent=nearest.d.day+" · "+percent(nearest.d.cumulativeReturnPct);tip.hidden=false;tip.style.left=Math.max(2,Math.min(rect.width-tip.offsetWidth-2,nearest.x-tip.offsetWidth/2))+"px";tip.style.top=Math.max(0,nearest.y-33)+"px";});
by("curve").addEventListener("pointerleave",()=>by("chart-tooltip").hidden=true);
if(typeof ResizeObserver!=="undefined"){const o=new ResizeObserver(drawAll);o.observe(by("curve"));o.observe(by("daily-chart"));}else window.addEventListener("resize",drawAll);
render();
