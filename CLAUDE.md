# 网易大神运营活动页模板

> 变更记录 (Changelog)
>
> - 2026-03-25T21:48:09+0800 — 初始生成

---

## 项目愿景

网易大神运营活动页的 **Vite + TypeScript 脚手架模板**，用于快速初始化 H5 活动页。
提供开箱即用的大神 SDK 集成、埋点上报、分享配置、Ulink 唤端等通用能力，开发者只需填写业务配置即可复用。

---

## 技术栈

| 层次     | 技术                                                   |
| -------- | ------------------------------------------------------ |
| 构建工具 | Vite 8                                                 |
| 语言     | TypeScript（源码），`"use strict"` 手写 JS 风格        |
| 样式     | 原生 CSS，移动优先，最大宽 750px，PC 端居中            |
| 格式化   | oxfmt（`npm run fmt`）                                 |
| CI/CD    | GitLab CI，通过 `@opd-fe/gitlab-ci@3` 动态生成子流水线 |

---

## 目录结构

```mermaid
graph TD
    ROOT["(根) ops-act-template/template"]
    ROOT --> HTML["index.html\n页面入口 + SDK 加载"]
    ROOT --> SRC["src/"]
    ROOT --> CFG["vite.config.mts\n构建配置"]
    ROOT --> CI[".gitlab-ci.yml\nCI/CD"]
    ROOT --> FMT[".oxfmtrc.json\n格式化配置"]
    SRC --> DS["ds.ts\n大神 SDK / 埋点 / 分享 / Ulink"]
    SRC --> GAME["game.ts\n游戏业务逻辑（待填充）"]
    SRC --> CSS["style.css\n全局样式"]
```

---

## 关键文件说明

### `index.html`

- 移动端 viewport 固定（禁止缩放）。
- 内联加载三个 CDN 脚本（异步，带 `crossorigin`）：
  - **NetStats**（`ns`）：Google Analytics 变体，用于 PV 和自定义事件上报；设置了 `dimension96`（`DA_GROUP_ID`）和 `dimension97`（`DA_PROJECT_ID`）。
  - **ds-js-sdk**：大神 App 原生桥接 SDK，UA 含 `Godlike` 时生效。
  - **ds-ulink2** / **mobile-share**：非 App 环境按需加载，通过 `onDsUlinkReady` / `onMobileShareReady` 回调通知就绪。

### `src/ds.ts` — 大神通用层（每个活动必须配置顶部变量）

```
// 必须修改的业务配置
var EVENT_ACTION   = "unknown";  // 埋点 action
var EVENT_CATEGORY = "unknown";  // 埋点 category
var APP_KEY        = "";         // 游戏 key
var SHARE_TITLE    = "活动标题";
var SHARE_DESC     = "活动描述";
var SHARE_ICON     = "https://g.166.net/product/a19/logo.png";
var SQUARE_ID      = "";         // 外网游戏圈子 ID
```

主要函数：

| 函数                       | 作用                                                                                       |
| -------------------------- | ------------------------------------------------------------------------------------------ |
| `trackEvent(extra)`        | 封装 `ns("send", event)`，自动注入 uid / roleId / scene / deviceId / utm_source 等公共字段 |
| `dsInit()`                 | 大神 SDK 初始化：`getGodlikeInfo` + `getMyInfo`，未登录时自动唤起登录页                    |
| `initShare()`              | App 内调用 `onUpdateShareMenu`；站外通过 `MobileShare` SDK 设置微信等分享                  |
| `initUlink()`              | 站外环境初始化 DsUlink，监听 body click → 唤起大神 App 圈子页                              |
| `openSquareUrl(squareId?)` | 通过 DsUlink 跳转到指定圈子                                                                |
| `initApp()`                | 入口：依次执行 dsInit → initShare → initUlink → 业务初始化                                 |

### `src/game.ts`

空文件（一行），专用于**游戏业务逻辑**。新活动在此实现页面交互、接口请求、动画等。

### `src/style.css`

- 全局 reset（margin/padding/box-sizing）。
- `#app` 容器：宽度 100%，`max-width: 750px`，PC 端 flex 居中。
- 移动端 `max-width: 100%`；iOS 安全区域 `padding-bottom: env(safe-area-inset-bottom)`。

### `vite.config.mts`

- `base`：读取 `PUBLIC_PATH` 环境变量，默认 `"./"`（相对路径，适配 CDN 部署）。
- `server.allowedHosts`：本地开发允许 `test.ds.163.com`。
- 产物输出至 `dist/`。

### `.gitlab-ci.yml`

两阶段流水线：

1. **generate**：用 `@opd-fe/gitlab-ci@3` 生成 `.gitlab.gen/pipeline/fe-act.gitlab-ci.yml`。
2. **trigger**：以子流水线形式触发上一步生成的配置。

构建时需要 CI 变量：`PUBLIC_NPM_REGISTRY`、`OPD_NPM_REGISTRY`、`OPD_NPM_TOKEN`。

---

## 开发规范

- **业务配置必须修改**：`src/ds.ts` 顶部的 `EVENT_ACTION`、`EVENT_CATEGORY`、`APP_KEY`、`SQUARE_ID` 四项，每个活动上线前必须由运营提供并填写。
- **不使用框架**：模板为原生 TS/JS，避免引入 Vue/React 等框架带来的体积和兼容性问题。
- **禁止 `console.log` 进入生产代码**（遵循全局编码规范），调试完毕后及时清理。
- **格式化**：提交前运行 `npm run fmt`，CI 会通过 `fmt:check` 校验。
- **`game.ts` 与 `ds.ts` 职责分离**：通用大神能力放 `ds.ts`，游戏/活动专属逻辑放 `game.ts`。

---

## 运行与构建

```bash
# 安装依赖
npm install

# 本地开发（HMR，访问 http://localhost:5173）
npm run dev

# 格式化代码
npm run fmt

# 检查格式（CI 使用）
npm run fmt:check

# 生产构建（产物在 dist/）
npm run build

# 预览构建产物
npm run preview
```

构建时可通过环境变量控制资源基础路径：

```bash
PUBLIC_PATH=https://cdn.example.com/act/2026/ npm run build
```

---

## 测试策略

本模板为轻量 H5 活动页，当前无自动化测试配置。验收方式：

1. `npm run dev` 本地在 Chrome 68+ 及 iOS Safari 手动测试。
2. 使用大神 App 真机扫码，验证 SDK 初始化、分享菜单、埋点上报。
3. 站外环境验证 Ulink 唤端和 MobileShare。

---

## AI 使用指引

- 新活动开发时，AI 应首先询问运营提供的 `EVENT_ACTION`、`EVENT_CATEGORY`、`APP_KEY`、`SQUARE_ID` 值。
- `ds.ts` 中已有完整的初始化框架，**业务逻辑只在 `game.ts` 中添加**，不要改动 `ds.ts` 的公共函数签名。
- 修改样式时注意保留 `#app max-width: 750px` 约束和 iOS 安全区域适配。
