"use strict";

const snapshot = window.ETHWIN_SNAPSHOT;
const paper = document.getElementById("paper-panel");
const live = document.getElementById("live-panel");
const chart = document.getElementById("chart");
const method = document.getElementById("method");
const number = new Intl.NumberFormat("zh-CN");
let horizon = "all";
let displayedDays = [];

function percent(value, signed = false) {
  if (value === null) return "—";
  return (signed && value > 0 ? "+" : "") + (value * 100).toFixed(1) + "%";
}
function units(value) {
  return (value > 0 ? "+" : "") + value.toFixed(1);
}
function settled(row) {
  return row.wins + row.losses + row.ties;
}
function aggregate(rows) {
  const daily = new Map();
  for (const r of rows) {
    const total = daily.get(r.day) || {day: r.day, wins: 0, losses: 0, ties: 0, net: 0};
    for (const key of ["wins", "losses", "ties", "net"]) total[key] += r[key];
    daily.set(r.day, total);
  }
  return Array.from(daily.values()).sort((a, b) => a.day.localeCompare(b.day));
}
function signedClass(value) {
  return value > 0 ? "gain" : value < 0 ? "loss" : "";
}
function setMetric(id, text, value = 0) {
  const field = document.getElementById(id);
  field.textContent = text;
  field.className = signedClass(value);
}

function render() {
  const source = snapshot?.paper || {};
  displayedDays = aggregate(horizon === "all" ? [...(source["5"] || []), ...(source["15"] || [])] : (source[horizon] || []));
  const totals = displayedDays.reduce((out, day) => ({
    wins: out.wins + day.wins, losses: out.losses + day.losses,
    ties: out.ties + day.ties, net: out.net + day.net,
  }), {wins: 0, losses: 0, ties: 0, net: 0});
  const count = settled(totals);
  const directions = totals.wins + totals.losses;
  setMetric("settled", count ? number.format(count) : "—");
  setMetric("win-rate", percent(directions ? totals.wins / directions : null));
  setMetric("roi", percent(count ? totals.net / count : null, true), totals.net);
  setMetric("pnl", count ? units(totals.net) : "—", totals.net);
  document.getElementById("settled-note").textContent = count ? `${totals.wins} 胜 · ${totals.losses} 负` + (totals.ties ? ` · ${totals.ties} 平` : "") : "暂无结算";
  document.getElementById("wins").textContent = number.format(totals.wins) + " 笔";
  document.getElementById("losses").textContent = number.format(totals.losses) + " 笔";
  document.getElementById("ties").textContent = number.format(totals.ties) + " 笔";
  const ring = document.getElementById("win-ring");
  ring.style.setProperty("--wins", (count ? totals.wins / count * 100 : 0) + "%");
  ring.style.setProperty("--decided", (count ? directions / count * 100 : 0) + "%");
  const body = document.getElementById("daily-body");
  const rows = displayedDays.slice().reverse().map(day => {
    const row = document.createElement("tr");
    const directional = day.wins + day.losses;
    const cells = [day.day, number.format(settled(day)), `${day.wins} / ${day.losses}`,
                   percent(directional ? day.wins / directional : null), units(day.net)];
    cells.forEach((value, idx) => {
      const cell = document.createElement("td");
      if (idx === 4) cell.className = signedClass(day.net);
      cell.textContent = value;
      row.append(cell);
    });
    return row;
  });
  if (!rows.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 5;
    cell.textContent = "暂无日结记录";
    row.append(cell);
    rows.push(row);
  }
  body.replaceChildren(...rows);
  draw();
}

function draw() {
  const {width, height} = chart.getBoundingClientRect();
  if (!width || !height) return;
  const scale = window.devicePixelRatio || 1;
  chart.width = Math.round(width * scale);
  chart.height = Math.round(height * scale);
  const g = chart.getContext("2d");
  g.scale(scale, scale);
  g.font = '12px "Segoe UI", "Microsoft YaHei UI", sans-serif';
  if (!displayedDays.length) {
    g.fillStyle = "#526885";
    g.textAlign = "center";
    g.fillText("暂无可绘制的结算数据", width / 2, height / 2);
    return;
  }
  const sums = [0];
  for (const day of displayedDays) sums.push(sums.at(-1) + day.net);
  const left = 48, right = width - 18, top = 18, bottom = height - 33;
  const min = Math.min(...sums), max = Math.max(...sums);
  const span = max - min || 1;
  const target = span / 4;
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const step = [1, 2, 2.5, 5, 10].map(x => x * magnitude).find(x => x >= target);
  const low = Math.floor(min / step) * step;
  const high = Math.max(low + step, Math.ceil(max / step) * step);
  const x = i => left + (right - left) * i / (sums.length - 1);
  const y = v => bottom - (v - low) * (bottom - top) / (high - low);
  g.textAlign = "right";
  g.textBaseline = "middle";
  for (let i = 0, n = Math.round((high - low) / step); i <= n; i++) {
    const v = low + i * step;
    const yTick = y(v);
    g.strokeStyle = i === 0 ? "#a8badb" : "#d8e3f5";
    g.beginPath();
    g.moveTo(left, yTick);
    g.lineTo(right, yTick);
    g.setLineDash([3, 4]);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = "#526885";
    g.fillText(Number(v.toFixed(3)).toString(), left - 10, yTick);
  }
  const path = () => {
    g.moveTo(x(0), y(sums[0]));
    sums.slice(1).forEach((v, i) => g.lineTo(x(i + 1), y(v)));
  };
  const area = g.createLinearGradient(0, top, 0, bottom);
  area.addColorStop(0, "#2e68f142");
  area.addColorStop(1, "#2e68f105");
  g.beginPath();
  path();
  g.lineTo(right, bottom);
  g.lineTo(left, bottom);
  g.closePath();
  g.fillStyle = area;
  g.fill();
  g.beginPath();
  path();
  g.lineWidth = 2.4;
  g.strokeStyle = "#2d67f1";
  g.stroke();
  g.lineWidth = 1;
  g.fillStyle = "#526885";
  g.textAlign = "left";
  g.fillText("起点", left, bottom + 18);
  const labelEvery = Math.max(1, Math.ceil(displayedDays.length / Math.floor((right - left) / 60)));
  displayedDays.forEach((day, i) => {
    if (i % labelEvery !== 0 && i !== displayedDays.length - 1) return;
    if (i !== displayedDays.length - 1 && displayedDays.length - 1 - i < labelEvery) return;
    g.fillStyle = "#526885";
    g.textAlign = i === displayedDays.length - 1 ? "right" : "center";
    g.fillText(day.day.slice(5), x(i + 1), bottom + 18);
    g.beginPath();
    g.arc(x(i + 1), y(sums[i + 1]), 4, 0, Math.PI * 2);
    g.fillStyle = "#2d67f1";
    g.fill();
  });
}

function selectAccount(account) {
  for (const btn of document.querySelectorAll("[data-account]")) {
    btn.setAttribute("aria-pressed", String(btn.dataset.account === account));
  }
  paper.hidden = account !== "paper";
  live.hidden = account !== "live";
  if (!paper.hidden) draw();
}

for (const btn of document.querySelectorAll("[data-account]")) {
  btn.addEventListener("click", () => selectAccount(btn.dataset.account));
}
for (const btn of document.querySelectorAll("[data-horizon]")) {
  btn.addEventListener("click", () => {
    horizon = btn.dataset.horizon;
    for (const b of document.querySelectorAll("[data-horizon]")) {
      b.setAttribute("aria-pressed", String(b === btn));
    }
    render();
  });
}

document.getElementById("back-paper").addEventListener("click", () => {
  selectAccount("paper");
  document.querySelector('[data-account="paper"]').focus();
});
document.getElementById("method-open").addEventListener("click", () => method.showModal());
document.getElementById("method-close").addEventListener("click", () => method.close());
const status = document.getElementById("source-status");
status.textContent = !snapshot ? "暂无快照" : snapshot.stale ? "快照未更新" : "已导出快照";
status.parentElement.classList.toggle("current", Boolean(snapshot && !snapshot.stale));
document.getElementById("source-date").textContent = snapshot ? `数据日期 ${snapshot.sourceDay}` : "";
new ResizeObserver(draw).observe(chart);
render();
