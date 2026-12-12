/* nxcmcc · LLM 工程化工具精选索引
 * 零依赖：无构建、无框架。数据来自 data/repos.json（每日由 scripts/sync.py 刷新）。
 */
'use strict';

// 单一数据源：同源 data.json。
// 曾经直接在浏览器里 fetch raw.githubusercontent.com 拉最新数据，但实测该 CDN
// 按 Accept-Encoding 分出 gzip/identity 两个缓存条目，浏览器（gzip）会稳定拿到旧版本，
// 加时间戳也无法绕过。改为由 Actions 在服务端同步快照（见 .github/workflows/sync-data.yml）。
const DATA_URL = './data.json';

const CATEGORIES = ['推理服务', '微调与算子', 'RAG与应用平台', 'Agent框架', '模型与工具链', '推理集群'];
const ARCHIVE = '归档';

// 分类展示名（内部 key 不动，避免影响 data/repos.json 与同步脚本）
const CATEGORY_LABEL = {
  'RAG与应用平台': 'RAG 与应用平台',
  Agent框架: 'Agent 框架',
};

// 许可证缩写转人话，避免把 NOASSERTION 这种 API 原文直接丢给读者
const LICENSE_LABEL = {
  NOASSERTION: '附加条款',
  NONE: '无许可',
  '自定义/附加条款': '附加条款',
};

const PERMISSIVE = /^(MIT|Apache-2\.0|BSD-[23]-Clause|ISC|Unlicense|MPL-2\.0|0BSD)$/;

// 能力标签：仅从公开文档推断，非实测（与 README 的说明保持一致）
const CAPS = [
  { key: 'private', label: '私域', hint: '可完全离线/私有化部署，不依赖厂商云服务' },
  { key: 'fullstack', label: '全栈', hint: '自带管理界面与端到端链路，能独立成站' },
  { key: 'api', label: 'API', hint: '对外提供可集成接口（非纯 SDK 或纯文档）' },
  { key: 'compress', label: '压缩', hint: '提供量化、压缩或显存优化能力' },
];

const state = { data: [], cat: '全部', q: '', sort: 'stars', source: '', caps: new Set() };

const $ = (sel) => document.querySelector(sel);

/* ---------------------------------------------------------- 工具函数 */

/** 数字缩写：12345 → 12.3k，1234567 → 1.23M */
function fmtNum(n) {
  if (typeof n !== 'number' || Number.isNaN(n)) return '—';
  if (n >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'k';
  return String(n);
}

/** 极简行内 Markdown：**粗体**、`代码`。先转义再替换，避免 XSS。 */
function inlineMd(text) {
  const esc = String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  return esc
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

function licenseClass(license) {
  if (!license || license === '—') return 'plain';
  if (PERMISSIVE.test(license)) return 'ok';
  if (/^(A|L)?GPL-|GPL/.test(license)) return 'warn';
  return 'danger'; // 自定义/附加条款：需人工确认商用边界
}

function chip(text, kind = 'plain') {
  const el = document.createElement('span');
  el.className = `chip chip--${kind}`;
  el.textContent = text;
  return el;
}

/* ------------------------------------------------------------- 数据 */

async function fetchJson(url, timeout = 4500) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  try {
    const res = await fetch(url, { signal: ctl.signal, cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function load() {
  const data = await fetchJson(DATA_URL);
  if (!Array.isArray(data) || !data.length) throw new Error('数据文件为空');
  return { data, source: '同源快照（Actions 每日同步）' };
}

/* ------------------------------------------------------------ 渲染 */

function matches(entry) {
  if (state.cat !== '全部' && entry.category !== state.cat) return false;
  for (const key of state.caps) {
    const value = (entry.caps || {})[key];
    if (value !== true && value !== 'partial') return false;
  }
  if (!state.q) return true;
  const hay = [entry.name, entry.upstream, entry.why, entry.lang]
    .join(' ')
    .toLowerCase();
  return hay.includes(state.q.toLowerCase());
}

function sortEntries(list) {
  return [...list].sort((a, b) => {
    if (state.sort === 'name') return a.name.localeCompare(b.name);
    return (b.upstream_stars || 0) - (a.upstream_stars || 0);
  });
}

function card(entry) {
  const li = document.createElement('li');
  li.className = 'card';

  const top = document.createElement('div');
  top.className = 'card-top';

  const h3 = document.createElement('h3');
  h3.className = 'card-name';
  const a = document.createElement('a');
  a.href = entry.upstream_url;
  a.target = '_blank';
  a.rel = 'noopener';
  a.textContent = entry.name;
  h3.append(a);

  const owner = document.createElement('span');
  owner.className = 'owner';
  owner.textContent = entry.upstream || '';

  const star = document.createElement('span');
  star.className = 'star';
  star.textContent = `★ ${fmtNum(entry.upstream_stars)}`;

  top.append(h3, owner, star);

  const chips = document.createElement('div');
  chips.className = 'chips';
  const lic = entry.license || 'NONE';
  chips.append(chip(LICENSE_LABEL[lic] || lic, licenseClass(lic)));
  if (entry.lang) chips.append(chip(entry.lang, 'plain'));

  CAPS.forEach((cap) => {
    const value = (entry.caps || {})[cap.key];
    if (value !== true && value !== 'partial') return;
    const el = chip(cap.label + (value === 'partial' ? '*' : ''), 'cap');
    if (value === 'partial') el.classList.add('is-partial');
    el.title = cap.hint + (value === 'partial' ? '（部分支持）' : '');
    chips.append(el);
  });
  if (entry.ahead_by > 0) chips.append(chip(`本地 +${entry.ahead_by} 提交`, 'ok'));
  if (entry.archived) chips.append(chip('已归档', 'warn'));

  const why = document.createElement('p');
  why.className = 'why';
  why.innerHTML = inlineMd(entry.why);

  const foot = document.createElement('div');
  foot.className = 'card-foot';

  const fork = document.createElement('a');
  fork.className = 'fork';
  fork.href = entry.url;
  fork.target = '_blank';
  fork.rel = 'noopener';
  fork.title = '本账号的 fork，用于固定版本'; 
  fork.textContent = '⑂ 固定版本';

  // 实践笔记涉及真实案例与数据，不公开渲染（与 sync.py 的 PUBLISH_SCENARIO 保持一致）
  foot.append(fork);

  li.append(top, chips, why, foot);
  return li;
}

function section(category, entries) {
  const wrap = document.createElement('section');
  wrap.className = 'section';
  wrap.id = `cat-${encodeURIComponent(category)}`;

  const head = document.createElement('div');
  head.className = 'section-head';

  const h2 = document.createElement('h2');
  h2.textContent = CATEGORY_LABEL[category] || category;

  const hint = document.createElement('span');
  hint.className = 'hint';
  hint.textContent = `${entries.length} 个`;

  const anchor = document.createElement('a');
  anchor.className = 'anchor';
  anchor.href = `#cat=${encodeURIComponent(category)}`;
  anchor.textContent = '#';

  head.append(h2, hint, anchor);

  const grid = document.createElement('ul');
  grid.className = 'grid';
  entries.forEach((e) => grid.append(card(e)));

  wrap.append(head, grid);
  return wrap;
}

function renderStats(data) {
  const active = data.filter((d) => d.category !== ARCHIVE);
  const stars = active.reduce((sum, d) => sum + (d.upstream_stars || 0), 0);
  const items = [
    ['项目', active.length],
    ['方向', CATEGORIES.filter((c) => active.some((d) => d.category === c)).length],
    ['上游累计 star', fmtNum(stars)],
    ['可私有化部署', active.filter((d) => (d.caps || {}).private === true).length],
  ];

  $('#stats').innerHTML = items
    .map(([label, value]) => `<li><b>${value}</b> ${label}</li>`)
    .join('');
}

function renderFilters(data) {
  const active = data.filter((d) => d.category !== ARCHIVE);
  const nav = $('#filters');
  nav.innerHTML = '';

  const make = (label, value, count) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(state.cat === value));
    btn.innerHTML = `${CATEGORY_LABEL[label] || label}<span class="count">${count}</span>`;
    btn.addEventListener('click', () => {
      state.cat = value;
      syncHash();
      render();
    });
    return btn;
  };

  nav.append(make('全部', '全部', active.length));
  CATEGORIES.forEach((cat) => {
    const n = active.filter((d) => d.category === cat).length;
    if (n) nav.append(make(cat, cat, n));
  });
}

function renderCapFilters(data) {
  const active = data.filter((d) => d.category !== ARCHIVE);
  const nav = $('#capfilters');
  nav.innerHTML = '';

  CAPS.forEach((cap) => {
    const n = active.filter((d) => {
      const v = (d.caps || {})[cap.key];
      return v === true || v === 'partial';
    }).length;
    if (!n) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.title = cap.hint;
    btn.setAttribute('aria-pressed', String(state.caps.has(cap.key)));
    btn.innerHTML = `${cap.label}<span class="count">${n}</span>`;
    btn.addEventListener('click', () => {
      if (state.caps.has(cap.key)) state.caps.delete(cap.key);
      else state.caps.add(cap.key);
      syncHash();
      renderCapFilters(state.data);
      render();
    });
    nav.append(btn);
  });
}

function render() {
  const host = $('#sections');
  host.innerHTML = '';

  const visible = state.data.filter(matches);
  let shown = 0;

  CATEGORIES.forEach((cat) => {
    const entries = sortEntries(visible.filter((d) => d.category === cat));
    if (!entries.length) return;
    host.append(section(cat, entries));
    shown += entries.length;
  });

  // 归档项目不参与筛选，仅在无筛选条件时以弱化样式出现
  if (state.cat === '全部' && !state.q && state.caps.size === 0) {
    const archived = sortEntries(state.data.filter((d) => d.category === ARCHIVE));
    if (archived.length) {
      host.append(section(ARCHIVE, archived));
      shown += archived.length;
    }
  }

  $('#empty').hidden = shown > 0;
}

/* ------------------------------------------------------------- 交互 */

function syncHash() {
  const parts = [];
  if (state.cat !== '全部') parts.push(`cat=${encodeURIComponent(state.cat)}`);
  if (state.q) parts.push(`q=${encodeURIComponent(state.q)}`);
  if (state.caps.size) parts.push(`caps=${[...state.caps].join(',')}`);
  const hash = parts.length ? `#${parts.join('&')}` : '';
  history.replaceState(null, '', hash || location.pathname + location.search);
}

function readHash() {
  const raw = location.hash.replace(/^#/, '');
  if (!raw || raw.startsWith('cat-')) return; // #cat-xxx 是章节锚点，忽略
  const params = new URLSearchParams(raw);
  const cat = params.get('cat');
  const q = params.get('q');
  if (cat && (cat === '全部' || CATEGORIES.includes(cat))) state.cat = cat;
  if (q) {
    state.q = q;
    $('#q').value = q;
  }
  const capParam = params.get('caps');
  if (capParam) {
    capParam.split(',').forEach((k) => {
      if (CAPS.some((c) => c.key === k)) state.caps.add(k);
    });
  }
}

function bind() {
  let timer;
  $('#q').addEventListener('input', (e) => {
    clearTimeout(timer);
    const value = e.target.value.trim();
    timer = setTimeout(() => {
      state.q = value;
      syncHash();
      render();
    }, 120);
  });

  $('#sort').addEventListener('change', (e) => {
    state.sort = e.target.value;
    render();
  });

  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (e.key === '/' && !typing) {
      e.preventDefault();
      $('#q').focus();
    } else if (e.key === 'Escape' && document.activeElement === $('#q')) {
      $('#q').value = '';
      state.q = '';
      syncHash();
      render();
      $('#q').blur();
    }
  });
}

/* ------------------------------------------------------------- 启动 */

(async function init() {
  bind();
  readHash();

  try {
    const { data, source } = await load();
    state.data = data;
    state.source = source;

    renderStats(data);
    renderFilters(data);
    renderCapFilters(data);
    render();
    $('#meta').textContent =
      `${data.length} 条记录 · 数据源：${source} · 加载于 ${new Date().toLocaleString('zh-CN', { hour12: false })}`;
  } catch (err) {
    $('#sections').innerHTML =
      `<p class="empty">数据加载失败：${inlineMd(err.message)}<br>请稍后刷新，或直接访问 <a href="https://github.com/nxcmcc/nxcmcc">GitHub 仓库</a>。</p>`;
    console.error(err);
  }
})();
