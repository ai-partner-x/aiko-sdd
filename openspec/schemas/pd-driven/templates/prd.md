---
id: <change-name>
schema: prd-driven
change-type: <xs|s|tech|m|l>
scale: <small|medium|large>
status: draft
owner: 产品.<姓名>
prototype: ./prototype          # 原型工程（html/react/vue）路径或 URL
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
### REQ-FN-<模块>-001 <名> · `P0`
<一句话需求>。验收 → **ACC-<…>** ｜ 非目标：<…>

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
