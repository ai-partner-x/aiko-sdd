---
name: aiko-pd-to-dev
description: 从 PD 包推导开发包(<feature>)。写 capability 级 spec/tasks；可选 TDD 在代码实施阶段。产品 E2E 测试包由 aiko-pd-to-test 独立生成（只读 PD ACC），不 trace dev spec。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI + PD 包 openspec/changes/<feature>-pd/
metadata:
  author: aiko-team
  version: "2.1"
---

# 从 PD 包推导开发包(Aiko 协议)

本 skill 只负责 **spec-driven** 开发包：**能力（capability）行为契约 + 工程任务**。

## 测试分层（硬约束）

| 层 | 谁写 | 测什么 |
| :--- | :--- | :--- |
| **产品 E2E 验收** | `aiko-pd-to-test` | 整条业务流程，trace **PD ACC** |
| **能力 / TDD** | 本 skill + `/opsx:apply` | 单 Requirement / Scenario / task，**代码仓**内可选 |

- **test-cases.mdx** 不在本 skill 内起草。
- dev **spec Scenario** 用于 capability 契约与 **可选 TDD**，**不是** test-driven 包的上游。
- tasks 里可引用 `payment-test` 的 TC ID 作为「产品验收由测试包执行」，但 dev-coverage 仍要求 ACC 在 tasks 出现。

## 运行模式（开场 AskUserQuestion）

| 模式 | 行为 |
| :--- | :--- |
| **dev-only**（默认） | 只生成开发包 |
| **test-first** | 先 `aiko-pd-to-test`（只读 PD），再 dev-only |
| **dev-then-test**（编排） | dev-only 后 `aiko-pd-to-test`（仍只读 PD，写 E2E） |

## 推荐顺序（m / l）

```text
① aiko-pd-package   →  PD
② aiko-pd-to-arch   →  arch   ┐ 并行
③ aiko-pd-to-test   →  test   ┘  只读 PD ACC，E2E 用例
④ aiko-pd-to-dev    →  dev     读 PD + arch
```

bundle：先 `--role test`，再 `--role dev`（s 档 dev references 含 test）。

## 工作流程（摘要）

### Step 0–4

bundle、读 PD（+ arch）、工程探讨、确认决策、创建 `<feature>` 骨架。

### Step 5:开发制品

#### 5.1 proposal.mdx — 工程 Why / What / Impact

#### 5.2 specs/<cap>/spec.mdx — **能力级** Requirement + Scenario

- 每个 PD REQ-FN-* → Requirement
- Scenario 描述 **系统能力边界**（可含 happy / error / fallback）
- trace 上游 PD REQ/ACC ID
- **不写**端到端多系统用户旅程（那是 PD ACC + test-cases）

#### 5.3 design.mdx — m/tech 必填，capability 内部实现

#### 5.4 tasks.mdx

- 实现步骤 + ACC 在 tasks 出现（dev-coverage）
- 产品 E2E 验证指向 `<feature>-test` 的 TC-*（不替代 dev-coverage）

#### 5.5 可选 TDD（/opsx:apply 阶段，非 OpenSpec 制品）

对每个 `- [ ]` task，实施前可 AskUserQuestion：

> 本 task 是否 TDD？（默认否）

若选是：

1. 从 spec 中选 **一个** Scenario 或 task 描述
2. 在**代码仓**写单元/接口测（如 `PaymentControllerTest`）
3. 实现代码 → 勾 task

**禁止**把 TDD 用例写入 `test-cases.mdx`。

#### 5.6 review-log.mdx

记录 capability vs E2E 分工、TDD 选择。

### Step 6:编排测试（test-first / dev-then-test）

调用 **`aiko-pd-to-test` v2**（只读 PD，API + browser E2E）。

### Step 7–8:校验与报告

`dev-coverage` 查开发包；测试包由 test skill 负责。

**代码实施**（三包 validate 通过后）→ 使用 **`aiko-apply-dev`**：

```text
阶段 A: tasks §1–§2（capability + 可选 TDD）
阶段 B: tasks §3（读 test 包，生成 PD 级 E2E 脚本 — 须 §1+§2 全 [x]）
阶段 C: tasks §4–§5（跑 E2E + test-evidence — 全绿才可验收）
```

## 反例

❌ 在 test-cases 写单点 unit 测  
❌ 把 dev spec Scenario 复制进 test-cases  
❌ capability task 未完成就跑 PD 验收 E2E  
✅ spec = 能力；test-cases = PD ACC 端到端；验收脚本 = aiko-apply-dev §3–§5

## 相关 skill

- **`aiko-pd-to-test`** — 产品 E2E 设计（test-cases）
- **`aiko-apply-dev`** — 代码实施 + PD 验收门禁
- **`aiko-pd-to-arch`** / **`aiko-pd-package`**
