# nxcmcc.github.io

LLM 工程化工具精选索引的展示站 —— 零依赖静态页，无构建步骤，GitHub Pages 直接从分支发布。

- **数据源**：[`nxcmcc/nxcmcc/data/repos.json`](https://github.com/nxcmcc/nxcmcc/blob/main/data/repos.json)，由该仓库的
  `scripts/sync.py` 每日自动刷新
- **加载策略**：页面只读**同源** `data.json`；跨仓库取数由 `.github/workflows/sync-data.yml`
  每日在服务端完成并提交快照
  > 为什么不直接在前端拉远程 JSON：`raw.githubusercontent.com` 的 CDN 按 `Accept-Encoding`
  > 分出 gzip / identity 两个缓存条目，浏览器稳定命中旧版本，前端加时间戳也绕不过去。实测结论。
- **本地预览**：`python3 -m http.server 8787` 后访问 http://127.0.0.1:8787/

## 结构

| 文件 | 作用 |
|---|---|
| `index.html` | 页面骨架（内容全部由 JS 渲染） |
| `styles.css` | 样式，支持 `prefers-color-scheme` 深浅色 |
| `app.js` | 数据加载、分类筛选、关键词搜索、排序、深链接 |
| `data.json` | 数据快照（远程不可用时的兜底） |

## 更新内容

内容不要在本仓库改 —— 去 [`nxcmcc/nxcmcc`](https://github.com/nxcmcc/nxcmcc) 修改 `data/repos.json` 的
`why` 字段，站点会自动跟随。

> `scenario`（实践笔记）字段**不在页面渲染**：内容涉及真实案例与运行数据，仅限内部使用。
> 开关见 `nxcmcc/nxcmcc` 的 `scripts/sync.py` → `PUBLISH_SCENARIO`。

## 免责声明

本页为个人技术收藏与整理，非任何机构的官方账号；提及的单位仅用于说明维护者职业背景，不构成背书。
完整条款见 [nxcmcc/nxcmcc](https://github.com/nxcmcc/nxcmcc#免责声明与使用条款)。
