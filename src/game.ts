// ======== NBTI 人格测试业务逻辑 ========
import DATA from "./data.json";

const questions = DATA.questions;
const personalities = DATA.personalities;
const dimMeta = DATA.dimMeta as Record<string, { name: string; L: string; M: string; H: string }>;
const dimOrder = DATA.dimOrder;
const keyDims = DATA.keyDims as Record<string, string[]>;

let answers: Record<number, number> = {};
let afkTriggered = false;

// 暴露到全局供 HTML 内联事件调用
(window as any).startTest = startTest;
(window as any).submitTest = submitTest;
(window as any).acceptTrigger = acceptTrigger;
(window as any).restart = restart;
(window as any).saveAsImage = saveAsImage;

function startTest() {
  document.getElementById("intro")!.classList.remove("active");
  document.getElementById("test")!.classList.add("active");
  renderQuestions();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderQuestions() {
  const list = document.getElementById("questionList")!;
  while (list.firstChild) list.removeChild(list.firstChild);

  const labels = ["A", "B", "C"];
  questions.forEach((q, qi) => {
    const card = document.createElement("div");
    card.className = "question";
    card.id = "q" + qi;

    const meta = document.createElement("div");
    meta.className = "question-meta";

    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = "Q" + (qi + 1);

    const metaRight = document.createElement("span");
    metaRight.textContent = "大宋机密档案";

    meta.appendChild(badge);
    meta.appendChild(metaRight);

    const title = document.createElement("div");
    title.className = "question-title";
    title.textContent = q.text;

    const opts = document.createElement("div");
    opts.className = "options";

    q.opts.forEach((o, oi) => {
      const opt = document.createElement("div");
      opt.className = "option";
      opt.dataset["qi"] = String(qi);
      opt.dataset["v"] = String(o.v);
      opt.addEventListener("click", function () {
        pickOption(this as HTMLElement);
      });

      const check = document.createElement("span");
      check.className = "option-check";

      const label = document.createElement("span");
      label.className = "option-label";
      label.textContent = labels[oi] || "";

      const text = document.createElement("span");
      text.className = "option-text";
      text.textContent = o.t;

      opt.appendChild(check);
      opt.appendChild(label);
      opt.appendChild(text);
      opts.appendChild(opt);
    });

    card.appendChild(meta);
    card.appendChild(title);
    card.appendChild(opts);
    list.appendChild(card);
  });

  updateProgress();
}

function pickOption(el: HTMLElement) {
  const qi = parseInt(el.dataset["qi"]!);
  const v = parseInt(el.dataset["v"]!);
  answers[qi] = v;
  const card = document.getElementById("q" + qi)!;
  card.querySelectorAll(".option").forEach((o) => o.classList.remove("selected"));
  el.classList.add("selected");
  card.classList.add("answered");
  updateProgress();
}

function updateProgress() {
  const n = Object.keys(answers).length;
  const total = questions.length;
  document.getElementById("counterText")!.textContent = n + " / " + total;
  (document.getElementById("progressBar") as HTMLElement).style.width =
    ((n / total) * 100).toFixed(0) + "%";
  const btn = document.getElementById("submitBtn") as HTMLButtonElement;
  const hint = document.getElementById("submitHint")!;
  if (n === total) {
    btn.disabled = false;
    hint.textContent = "全部答完，点击生成报告！";
  } else {
    btn.disabled = true;
    hint.textContent = "还剩 " + (total - n) + " 题未答";
  }
}

function submitTest() {
  if (answers[28] === 1) {
    afkTriggered = true;
    document.getElementById("triggerOverlay")!.classList.add("show");
    return;
  }
  showResult();
}

function acceptTrigger() {
  document.getElementById("triggerOverlay")!.classList.remove("show");
  showResult();
}

function calcDimScores(): Record<string, number> {
  const sums: Record<string, number> = {};
  const counts: Record<string, number> = {};
  dimOrder.forEach((dim) => {
    sums[dim] = 0;
    counts[dim] = 0;
  });

  questions.forEach((q, qi) => {
    const val = answers[qi];
    if (val !== undefined) {
      sums[q.dim] += val;
      counts[q.dim] += 1;
    }
  });

  const scores: Record<string, number> = {};
  dimOrder.forEach((dim) => {
    if (counts[dim] >= 2) {
      scores[dim] = Math.round((sums[dim] / counts[dim]) * 10) / 10;
    } else if (counts[dim] === 1) {
      scores[dim] = sums[dim];
    } else {
      scores[dim] = 2;
    }
  });
  return scores;
}

function matchPersonality(scores: Record<string, number>) {
  // AFK! 只能通过彩蛋触发
  if (afkTriggered) {
    const afk = personalities.find((p) => p.code === "AFK!")!;
    return { ...afk, distance: 0, similarity: 100, exact: 15, forcedFallback: false };
  }

  const userVec = dimOrder.map((d) => scores[d]);
  let bestIdx = 0;
  let bestDist = Infinity;
  let bestExact = 0;

  personalities.forEach((p, i) => {
    // HAHA（兜底）和 AFK!（纯彩蛋）不参与正常匹配
    if (p.code === "HAHA" || p.code === "AFK!") return;

    const keys = keyDims[p.code] || [];
    let dist = 0;
    let exact = 0;
    for (let j = 0; j < 15; j++) {
      const diff = Math.abs(userVec[j] - p.pattern[j]);
      // 关键维度权重 x2
      dist += keys.indexOf(dimOrder[j]) !== -1 ? diff * 2 : diff;
      if (diff < 0.34) exact++;
    }
    if (dist < bestDist || (dist === bestDist && exact > bestExact)) {
      bestDist = dist;
      bestIdx = i;
      bestExact = exact;
    }
  });

  // 加权最大距离：3关键维度×2×2 + 12普通维度×2 = 36
  const maxDist = 36;
  const similarity = Math.max(0, Math.round((1 - bestDist / maxDist) * 100));
  let best = personalities[bestIdx];
  let forcedFallback = false;

  if (similarity < 50) {
    const npc = personalities.find((p) => p.code === "HAHA");
    if (npc) {
      best = npc;
      forcedFallback = true;
    }
  }

  return { ...best, distance: bestDist, similarity, exact: bestExact, forcedFallback };
}

type MatchResult = ReturnType<typeof matchPersonality>;
let _lastMatched: MatchResult | null = null;
let _lastMatchPct = 0;

function showResult() {
  const scores = calcDimScores();
  const matched = matchPersonality(scores);
  _lastMatched = matched;
  _lastMatchPct = matched.similarity;

  const topEl = document.getElementById("resultTop")!;
  while (topEl.firstChild) topEl.removeChild(topEl.firstChild);

  const emojiWrap = document.createElement("div");
  emojiWrap.className = "result-emoji-wrap";
  const emojiEl = document.createElement("span");
  emojiEl.className = "result-emoji";
  emojiEl.textContent = matched.emoji;
  emojiWrap.appendChild(emojiEl);

  const codeEl = document.createElement("div");
  codeEl.className = "type-code";
  codeEl.textContent = matched.code;

  const nameEl = document.createElement("div");
  nameEl.className = "type-name";
  nameEl.textContent = matched.name;

  const tagEl = document.createElement("div");
  tagEl.className = "type-tag";
  if (afkTriggered) {
    tagEl.textContent = "\uD83D\uDEA8 隐藏人格触发！";
  } else if (matched.forcedFallback) {
    tagEl.textContent = "\uD83E\uDD37 系统实在拿捏不住你";
  } else {
    tagEl.textContent = "\u2705 确诊：" + matched.tag;
  }

  const badge = document.createElement("div");
  badge.className = "match-badge";
  if (afkTriggered) {
    badge.textContent = "\uD83C\uDFAF 匹配度 100% · 你亲口承认的";
  } else if (matched.forcedFallback) {
    badge.textContent = "\uD83C\uDFAF 系统兜底 · 最高匹配仅 " + matched.similarity + "%";
  } else {
    badge.textContent =
      "\uD83C\uDFAF 匹配度 " + matched.similarity + "% · 命中 " + matched.exact + "/15 维";
  }

  topEl.appendChild(emojiWrap);
  topEl.appendChild(codeEl);
  topEl.appendChild(nameEl);
  topEl.appendChild(tagEl);
  topEl.appendChild(badge);

  // 描述区
  const descEl = document.getElementById("resultDesc")!;
  while (descEl.firstChild) descEl.removeChild(descEl.firstChild);

  const h3 = document.createElement("h3");
  h3.textContent = "\uD83D\uDCCB 人格深度解读";

  const descDiv = document.createElement("div");
  descDiv.className = "desc";
  descDiv.textContent = matched.desc;

  const adviceBox = document.createElement("div");
  adviceBox.className = "advice-box";
  const advStrong = document.createElement("strong");
  advStrong.textContent = "\uD83C\uDFE5 大宋生存建议";
  const advP = document.createElement("p");
  advP.textContent = matched.advice;
  adviceBox.appendChild(advStrong);
  adviceBox.appendChild(advP);

  descEl.appendChild(h3);
  descEl.appendChild(descDiv);
  descEl.appendChild(adviceBox);

  // 维度区
  const dimsEl = document.getElementById("resultDims")!;
  while (dimsEl.firstChild) dimsEl.removeChild(dimsEl.firstChild);

  const dimsTitle = document.createElement("h3");
  dimsTitle.textContent = "\uD83D\uDCCA 十五维度得分";

  const listWrap = document.createElement("div");
  listWrap.className = "dim-list";

  dimOrder.forEach((dim) => {
    const s = scores[dim];
    const pct = ((s - 1) / 2) * 100;
    const meta = dimMeta[dim];

    const item = document.createElement("div");
    item.className = "dim-item";

    const topDiv = document.createElement("div");
    topDiv.className = "dim-item-top";

    const nameSpan = document.createElement("span");
    nameSpan.className = "dim-item-name";
    nameSpan.textContent = dim + " " + meta.name;

    const scoreSpan = document.createElement("span");
    scoreSpan.className = "dim-item-score";
    scoreSpan.textContent = s.toFixed(1);

    topDiv.appendChild(nameSpan);
    topDiv.appendChild(scoreSpan);

    const bar = document.createElement("div");
    bar.className = "dim-bar";
    const barInner = document.createElement("span");
    barInner.style.width = Math.max(0, Math.min(100, pct)).toFixed(0) + "%";
    bar.appendChild(barInner);

    item.appendChild(topDiv);
    item.appendChild(bar);
    listWrap.appendChild(item);
  });

  dimsEl.appendChild(dimsTitle);
  dimsEl.appendChild(listWrap);

  document.getElementById("test")!.classList.remove("active");
  document.getElementById("result")!.classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function restart() {
  answers = {};
  afkTriggered = false;
  document.getElementById("result")!.classList.remove("active");
  document.getElementById("intro")!.classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function saveAsImage() {
  const m = _lastMatched;
  if (!m) return;
  const card = document.getElementById("captureCard")!;
  const tagLine = afkTriggered
    ? "\uD83D\uDEA8 隐藏人格触发！"
    : "\u2705 确诊：" + m.tag;
  const matchLine = afkTriggered
    ? "匹配度 100% · 你亲口承认的"
    : "\uD83C\uDFAF 匹配度 " +
      _lastMatchPct +
      "%" +
      (m.exact ? " · 命中 " + m.exact + "/15 维" : "");

  while (card.firstChild) card.removeChild(card.firstChild);

  const elems: [string, string][] = [
    ["cap-emoji", m.emoji],
    ["cap-code", m.code],
    ["cap-name", m.name],
    ["cap-tag", tagLine],
    ["cap-match", matchLine],
    ["cap-desc", m.desc],
  ];
  elems.forEach(([cls, text]) => {
    const el = document.createElement("div");
    el.className = cls;
    el.textContent = text;
    card.appendChild(el);
  });

  const capAdvice = document.createElement("div");
  capAdvice.className = "cap-advice";
  const capAdviceStrong = document.createElement("strong");
  capAdviceStrong.textContent = "\uD83C\uDFE5 大宋生存建议";
  capAdvice.appendChild(capAdviceStrong);
  capAdvice.appendChild(document.createTextNode(m.advice));
  card.appendChild(capAdvice);

  const capFooter = document.createElement("div");
  capFooter.className = "cap-footer";
  const capQr = document.createElement("div");
  capQr.className = "cap-qr";
  capQr.textContent = "扫码参与测试";
  const capBranding = document.createElement("div");
  capBranding.className = "cap-branding";
  capBranding.textContent = "逆水寒NBTI人格测试\n创意来源于玩家投稿，仅供娱乐";
  capFooter.appendChild(capQr);
  capFooter.appendChild(capBranding);
  card.appendChild(capFooter);

  // 出于合规/安全原因：移除第三方 html2canvas 依赖。
  // 如需保存结果图片，请使用系统截图功能保存。
  alert("已生成可截图的结果卡片，请使用系统截图保存");
}
