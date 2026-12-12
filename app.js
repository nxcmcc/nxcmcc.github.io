/* nxcmcc · LLM 工程化工具精选索引
 * 零依赖：无构建、无框架。数据来自 data/repos.json（每日由 scripts/sync.py 刷新）。
 */
'use strict';

const SOURCES = [
  'https://raw.githubusercontent.com/nxcmcc/nxcmcc/main/data/repos.json',
  './data.json',
];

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

const state = { data: [], cat: '全部', q: '', sort: 'stars', source: '' };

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

function scenarioNode(scenario) {
  const el = document.createElement('span');
  const text = String(scenario ?? '').trim();
  const isTodo = !text || text.startsWith('📝') || text === '—';
  el.className = 'scenario' + (isTodo ? ' todo' : '');
  el.textContent = isTodo ? '笔记待补' : text;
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
  for (const url of SOURCES) {
    try {
      const data = await fetchJson(url);
      if (Array.isArray(data) && data.length) {
        return { data, source: url.startsWith('http') ? '远程（GitHub raw）' : '本地快照' };
      }
    } catch (err) {
      console.warn('[data] 加载失败，回退下一个源：', url, err.message);
    }
  }
  throw new Error('所有数据源都不可用');
}

/* ------------------------------------------------------------ 渲染 */

function matches(entry) {
  if (state.cat !== '全部' && entry.category !== state.cat) return false;
  if (!state.q) return true;
  const hay = [entry.name, entry.upstream, entry.why, entry.scenario, entry.lang]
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

  foot.append(fork);
  // 归档条目不再提示“笔记待补”
  if (entry.category !== ARCHIVE) foot.append(scenarioNode(entry.scenario));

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
  const notes = active.filter((d) => d.scenario && !String(d.scenario).startsWith('📝')).length;

  const items = [
    ['项目', active.length],
    ['方向', CATEGORIES.filter((c) => active.some((d) => d.category === c)).length],
    ['上游累计 star', fmtNum(stars)],
    ['已有实践笔记', notes],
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
  if (state.cat === '全部' && !state.q) {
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
    render();
    $('#meta').textContent =
      `${data.length} 条记录 · 数据源：${source} · 加载于 ${new Date().toLocaleString('zh-CN', { hour12: false })}`;
  } catch (err) {
    $('#sections').innerHTML =
      `<p class="empty">数据加载失败：${inlineMd(err.message)}<br>请稍后刷新，或直接访问 <a href="https://github.com/nxcmcc/nxcmcc">GitHub 仓库</a>。</p>`;
    console.error(err);
  }
})();
