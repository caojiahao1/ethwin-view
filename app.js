"use strict";

const snapshot = window.ETHWIN_SNAPSHOT;
const panel = document.getElementById("account-panel");
const live = document.getElementById("live-panel");
const chart = document.getElementById("chart");
const method = document.getElementById("method");
const number = new Intl.NumberFormat("zh-CN");
let horizon = "all";
let account = "paper";
let displayedDays = [];

function percent(value, signed = false) {
  if (value === null) return "—";
  return (signed && value > 0 ? "+" : "") + (value * 100).toFixed(1) + "%";
}
function points(value) {
  return value === null ? "—" : percent(value / 100, true);
}
function settled(row) {
  return row.wins + row.losses + row.ties;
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
  const source = snapshot?.accounts?.[account];
  const isLive = account === "live";
  displayedDays = source?.views?.[isLive ? "all" : horizon] || [];
  panel.hidden = isLive && !displayedDays.length;
  live.hidden = !panel.hidden;
  document.querySelector(".segmented").hidden = isLive;
  document.getElementById("period-label").textContent = isLive ? "8788 实盘账户 · 按日汇总" : "8788 纸面账户 · 按日汇总";
  const status = document.getElementById("source-status");
  const time = source?.checkedHour;
  const current = Boolean(source?.fresh && time && Date.now() - new Date(time) < 2 * 3600 * 1000);
  status.textContent = !source?.available ? "暂无快照" : current ? "已同步" : "快照未更新";
  status.parentElement.classList.toggle("current", current);
  document.getElementById("source-date").textContent = time ? "最近同步 " + time.replace("T", " ").slice(5, 16) : "";
  const totals = displayedDays.reduce((out, d) => ({
    wins: out.wins + d.wins, losses: out.losses + d.losses, ties: out.ties + d.ties,
  }), {wins: 0, losses: 0, ties: 0});
  const count = settled(totals);
  const directions = totals.wins + totals.losses;
  const finalRoi = displayedDays.at(-1)?.cumulativeRoiPct ?? null;
  setMetric("settled", count ? number.format(count) : "—");
  setMetric("win-rate", percent(directions ? totals.wins / directions : null));
  setMetric("day-count", count ? number.format(displayedDays.length) + " 天" : "—");
  setMetric("pnl", points(finalRoi), finalRoi ?? 0);
  document.getElementById("settled-note").textContent = count ? "已完成结算" : "暂无结算";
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
                   percent(directional ? day.wins / directional : null), points(day.roiPct)];
    cells.forEach((value, idx) => {
      const cell = document.createElement("td");
      if (idx === 4) cell.className = signedClass(day.roiPct);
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
  const sums = [0, ...displayedDays.map(d => d.cumulativeRoiPct)];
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
    g.fillText(Number(v.toFixed(2)).toString() + "%", left - 10, yTick);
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

function selectAccount(next) {
  account = next;
  for (const btn of document.querySelectorAll("[data-account]")) {
    btn.setAttribute("aria-pressed", String(btn.dataset.account === account));
  }
  render();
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
new ResizeObserver(draw).observe(chart);
render();
