---
name: aiko-pd-to-test
description: 从 PD 包(<feature>-pd)推导测试包(<feature>-test)。只读 PD acceptance，写产品级端到端验收用例（API 自动化 + 浏览器自动化）。不 trace dev spec；能力单点测/TDD 归开发实施阶段。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI + PD 包 openspec/changes/<feature>-pd/
metadata:
  author: aiko-team
  version: "2.0"
---

# 从 PD 包推导测试包(Aiko 协议)

本 skill 负责 **test-driven** 角色：**验收整条业务流程**，不是 capability 单点。

## 测试分层（硬约束）

| 层 | 依据 | 粒度 | 放哪 |
| :--- | :--- | :--- | :--- |
| **产品验收（本 skill）** | PD `acceptance.mdx` **ACC-*** | 端到端业务场景 | `test-cases.mdx` |
| **能力 / TDD（不是本 skill）** | dev `spec` Scenario + `tasks` | 单 API / 单模块 / 单 task | 代码仓 `*Test.*`（/opsx:apply 可选） |

**本 skill 只写第一层。** 禁止 trace `openspec/changes/<feature>/specs/**`（dev spec 给开发契约 + 可选 TDD，不是产品测试 SSOT）。

## 两类产品自动化（每个 ACC 至少覆盖一种，建议两种都有）

| `automation` | `type` | 说明 |
| :--- | :--- | :--- |
| `api` | `e2e` | 跨服务 / 多步骤 HTTP 链路自动化（无 UI） |
| `browser` | `e2e` | 浏览器 UI 走完整用户路径 |

YAML 示例字段：

```yaml
type: e2e
automation: api   # api | browser
trace:
  - openspec/changes/<feature>-pd/acceptance.mdx#ACC-*
flow: 业务下单 → 创建支付单 → 状态 pending   # 端到端步骤摘要（中文）
```

## 适用场景

- PD 包 `<feature>-pd` 已存在（s+ 档）
- 测试主笔独立起草 / 修订测试包
- 或 `aiko-pd-to-dev` **编排模式**在 PD 就绪后调用（**仍只读 PD**，不读 dev spec）

**不适用**: xs 档

## 输入

- "用 PD 包 payment-pd 生成测试包"
- "按 ACC 写 API + 浏览器 E2E 用例"

未指明 PD 包 → 列出 `openspec/changes/*-pd/` 让用户选。

## 工作流程

### Step 0:bundle metadata

```bash
node tools/openspec-aiko/bin/openspec.js new change "<feature>-test" --schema test-driven
node tools/openspec-aiko/bin/openspec.js bundle apply-metadata <feature> --role test
```

test 包 references 只有 pd：

```yaml
references:
  - type: pd
    change: <feature>-pd
```

### Step 1:读懂 PD 包（唯一必读输入）

| 文件 | 读出什么 |
| :--- | :--- |
| `acceptance.mdx` | 全部 ACC-*（流程级 predicate） |
| `requirements.mdx` | REQ-*（理解业务上下文） |
| `stories.mdx`（m/l 若有） | 用户路径，帮助写 browser E2E |

列出 ACC 清单，确认每条 ACC 的 **端到端场景**（不是单接口）。

### Step 2:测试策略（AskUserQuestion）

- 每条 ACC 是否 API + browser 都做？
- 是否有灰度 / 多租户 / 降级路径要纳入 E2E？
- 数据集与 ACC 里 `dataset` 是否一致？

### Step 3:起草 test-cases.mdx

**规则**:

- 每条 TC **只 trace** `openspec/changes/<feature>-pd/acceptance.mdx#ACC-*`
- **禁止** trace dev spec
- 用 `flow` / `steps` 写多步业务路径（≥ 2 步）
- 单点「amount=0 返回 400」类用例 → **不写在本包**（归 dev TDD）
- AI 项目：ACC-*-FALLBACK 需 browser 或 api 降级路径 E2E

**索引表列**: ID | automation | ACC | 流程摘要 | 优先级

### Step 4:test-evidence.mdx（按矩阵）

s/tech 选填模板；m/l 归档前必填实测。

### Step 5:review-log.mdx

- ACC → TC 映射（含 api / browser）
- 明确「单点能力测在 dev TDD，不在本包」

### Step 6:校验

```bash
node tools/openspec-aiko/bin/openspec.js validate <feature>-test --type change --strict
```

### Step 7:报告

```text
测试包: <feature>-test
  ACC 覆盖: M/M
  API E2E: N 条 | Browser E2E: M 条
  trace: 仅 PD acceptance（无 dev spec）

下一步: 三包 validate 通过后 → **aiko-apply-dev** 实施代码（§3–§5 为 PD 验收 E2E）
```

## 反例

❌ TC trace dev spec  
❌ 在 test-cases 写 unit / 单接口断言（400 缺字段）  
❌ 重写 ACC predicate 全文  
✅ 端到端 flow + trace ACC

- 脚本路径写在 TC 的 `verification` 字段；**可执行代码在 aiko-apply-dev 阶段 B 生成**（非 test skill 阶段）

## 相关 skill

- `aiko-pd-package` — PD / ACC 来源
- `aiko-pd-to-dev` — 开发 spec + 可选 TDD（能力层）
- `aiko-pd-to-arch` — 可与本 skill 并行
