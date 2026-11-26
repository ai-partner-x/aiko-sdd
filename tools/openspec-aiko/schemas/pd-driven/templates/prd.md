---
id: <change-name>
schema: prd-driven
change-type: <xs|s|tech|m|l>
scale: <small|medium|large>
status: draft
owner: 产品.<姓名>
prototype: prototype-kit/dist   # 原型基座产物目录。推荐【引用】工作区根共享 kit（SSOT，不复制；正文用 @kit/<page>.html）；也可写 ./prototype 在包内自带副本。归档时引用会自动定格快照
prototype-kit-version: 0.1.0    # （引用模式）钉住所基于的 kit 版本，归档可复现
---

# PRD · <名称>

> 一份整体 PRD。原型见 [`./prototype`](./prototype)。下游通过 `REQ-*` / `ACC-*` 引用，不重写。

## 1. 背景与目标
**VISION-001** <现状 / 痛点 / 影响 / 不做的代价>
**GOAL-001 北极星**：<指标 ≥ 目标值（基线 / 达成窗）>
- KPI：<…> ｜ Guardrail：<…> ｜ 失败标准：<…>

## 2. 用户与场景
- **PERSONA-001 <主用户>**：<画像>
**SCEN-001 主路径**：<触发 → 步骤 → 结果>（交互见 `./prototype`）
**SCEN-002 异常**：<失败/降级路径>

## 3. 功能需求
> 原型两种引用法：**单页**只在 frontmatter 写 `prototype:` 指整套；**多页**则每个功能节内用 `<PrototypeFrame src="..." height="440" />` 嵌该功能对应页面（如下）。每个功能写「业务逻辑 + 交互逻辑 + 原型」。
> src 三选一：`@kit/<page>.html`（**推荐**，引用工作区根 `prototype-kit/dist`，SSOT 不复制，迭代在 kit 里 git 演进）｜`./prototype/<page>.html`（包内自带副本）｜工作区根相对路径。归档时 `@kit/` 与共享引用会被**自动定格**进归档包 `prototype/` 并改写为 `./prototype/<page>.html`。

### REQ-FN-<模块>-001 <名> · `P0`
**业务逻辑**：<系统应做什么，一句话>。验收 → **ACC-<…>** ｜ 非目标：<…>
**交互逻辑**：<关键交互；边界态 加载 / 空 / 错误 / 降级>
**原型**：
<PrototypeFrame src="@kit/<page>.html" height="440" />

## 4. 非功能需求
| ID | 类别 | 目标 | 验收 |
|---|---|---|---|
| **REQ-NFR-PERF-001** | 性能 | <可量化目标> | ACC-<…> |
| **REQ-NFR-SEC-001** | 安全 | <…，数据不出企业内网、不调公网 SaaS> | ACC-<…> |

## 5. 验收门禁
> 下游 spec/test 只信任这里的 ACC-*，每条是可断言判据。
- **ACC-<…>** <名> ← REQ-<…>　`<可断言表达式，如 x_p95_ms <= 2000>`（例：<输入→输出>）

## 6. 术语
- **GLOSS-001 <中文>**（<English>）：<定义>。别名 <…>；勿用「<反例>」。

## 7. 上线（精简）
- **灰度** `ROLL-001`：<策略>；开关 `<flag>`
- **告警** `ALERT-001`：<条件> → <接收人>
- **回滚** `SOP-001`：<可执行步骤>
