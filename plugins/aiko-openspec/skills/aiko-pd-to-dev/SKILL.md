---
name: aiko-pd-to-dev
description: 从 PD lane(prd.md) 推导开发 lane(dev)。产出 dev.md（方案/内部设计/任务）+ specs/<capability>/spec.md（能力级行为契约 delta，Scenario 用 GIVEN/WHEN/THEN，trace PD REQ/ACC）。产品 E2E 测试 lane(test) 由 aiko-pd-to-test 独立生成（只读 PD ACC），不 trace dev spec。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI + PD lane changes/<feat>-pd/prd.md；config aiko.validation.mode=flow
metadata:
  author: aiko-team
  version: "3.0"
---

# 从 PD lane 推导开发 lane(Aiko 协议 · v2 流转为中心)

本 skill 只负责 **dev lane**：以「整体可读 Markdown」产出 **方案/内部设计/任务（dev.md）** + **能力（capability）行为契约 delta（specs/<cap>/spec.md）**。

> v2 标准：制品几乎不写 entity-yaml，仅 frontmatter 少量 yaml；ID 用 `###` 标题或加粗承载；下游不重写上游内容，只在 frontmatter 用 `trace.upstream` 指向上游文件 + 正文引上游 ID。

## 制品模型（dev lane，最新标准）

dev lane 只产出两类文件，不再有 `proposal.mdx / design.mdx / tasks.mdx / review-log.mdx / test-cases.mdx` 等旧 19 制品：

| 文件 | 内容 | 说明 |
| :--- | :--- | :--- |
| `dev.md` | 方案 / 内部设计（mermaid+决策，引 ARCH/ADR） / 任务（`- [ ]`） | 整篇可读 Markdown；frontmatter 含 `trace.upstream` |
| `specs/<capability>/spec.md` | `## ADDED Requirements` + `### Requirement:` + `#### Scenario:`（GIVEN/WHEN/THEN） | 能力级行为契约 **delta**，每条 trace PD REQ/ACC，含 happy + fallback |

包命名：dev lane 包名为 `<feat>`（PD lane 为 `<feat>-pd`、arch lane 为 `<feat>-arch`、test lane 为 `<feat>-test`），靠 `groupByNaming` 关联同一 `<feat>`。

## 测试分层（硬约束）

| 层 | 谁写 | 测什么 |
| :--- | :--- | :--- |
| **产品 E2E 验收** | `aiko-pd-to-test` → `test.md`（### TC-*） | 整条业务流程，trace **PD ACC**，含 ACC↔TC 对账表 |
| **能力 / 可选 TDD** | 本 skill `spec.md` + `/opsx:apply` | 单 Requirement / Scenario / task，**代码仓**内可选 |

- `test.md` 不在本 skill 内起草。
- dev **spec Scenario** 用于 capability 契约与 **可选 TDD**，**不是** test lane 的上游。
- dev.md 任务里可引用 test lane 的 `TC-*` ID 作为「产品验收由 test lane 执行」，但 dev-coverage 仍要求每条 PD ACC 在 dev.md 任务中出现。

## 运行模式（开场 AskUserQuestion）

| 模式 | 行为 |
| :--- | :--- |
| **dev-only**（默认） | 只生成 dev lane |
| **test-first** | 先 `aiko-pd-to-test`（只读 PD），再 dev-only |
| **dev-then-test**（编排） | dev-only 后 `aiko-pd-to-test`（仍只读 PD，写 E2E test.md） |

## 分档（change-type = lane 级开关）

dev lane 在各档下是否出现 / 出现哪些文件：

| 档 | dev lane 产出 | 备注 |
| :--- | :--- | :--- |
| **xs** | 仅 `dev.md` | 不写 spec |
| **s** | `dev.md` + `specs/<cap>/spec.md` | 配 prd + test（原型选填） |
| **tech** | `dev.md` + `specs/<cap>/spec.md` | 配 architecture + test（无 PD lane） |
| **m / l** | `dev.md` + `specs/<cap>/spec.md` | 全 lane |

## 推荐顺序（m / l）

```text
① aiko-pd-package   →  PD lane (prd.md + prototype/)
② aiko-pd-to-arch   →  arch lane (architecture.md)   ┐ 并行
③ aiko-pd-to-test   →  test lane (test.md)           ┘  只读 PD ACC，E2E 用例
④ aiko-pd-to-dev    →  dev lane (dev.md + spec.md)    读 PD + arch
```

bundle：先 `--role test`，再 `--role dev`（s 档 dev references 含 test）。

## 工作流程

### Step 0–4

bundle、读 PD（`changes/<feat>-pd/prd.md`，必要时 arch lane `architecture.md`）、工程探讨、确认决策、创建 `<feat>` dev lane 骨架。

读取上游时 **只引 ID 不重写**：PD 的 `VISION/GOAL/REQ-FN-*/REQ-SEC-*/REQ-NFR-*/ACC-*`，arch 的 `ARCH-*/ADR-*`。

### Step 5:开发制品

#### 5.1 dev.md — 方案 / 内部设计 / 任务

frontmatter（少量 yaml）：

```yaml
---
lane: dev
change-type: m
trace:
  upstream:
    - changes/<feat>-pd/prd.md
    - changes/<feat>-arch/architecture.md
---
```

正文（整体可读 Markdown）：

```markdown
## 方案
说明本次 dev lane 要做什么、范围、关键取舍。引上游：满足 **REQ-FN-LOGIN**、遵循 **ADR-002**（不重写其内容）。

## 内部设计
```mermaid
flowchart LR
  Controller --> Service --> Repo
```
- 关键决策：缓存策略选 X（理由…），对应 **ARCH-CACHE**。
- 降级：依赖 Y 不可用时 AI 必须手动降级到本地兜底（硬约束）。

## 任务
- [ ] 实现登录接口（满足 **REQ-FN-LOGIN** / 验收 **ACC-LOGIN-01**）
- [ ] 失败重试与降级（fallback，**ACC-LOGIN-02**）
- [ ] 性能预算校验：P95 < 300ms（**REQ-NFR-PERF**）
- [ ] 产品 E2E 由 test lane 执行：见 `<feat>-test` 的 **TC-LOGIN-01**
```

- 任务里 **每条 PD ACC 至少出现一次**（dev-coverage）。
- 产品 E2E 验证指向 `<feat>-test` 的 `TC-*`，**不替代** dev-coverage。

#### 5.2 specs/<capability>/spec.md — 能力级行为契约 delta

每个 PD `REQ-FN-*` → 一条 `### Requirement:`；Scenario 描述 **系统能力边界**（happy + fallback），**不写**端到端多系统用户旅程（那是 PD ACC + test lane TC）。

```markdown
## ADDED Requirements

### Requirement: 用户凭据登录
系统应支持用户凭据登录并签发会话令牌。<!-- trace: REQ-FN-LOGIN / ACC-LOGIN-01 -->

#### Scenario: 凭据正确登录成功
- **GIVEN** 已注册用户且凭据正确
- **WHEN** 提交登录请求
- **THEN** 返回 200 与有效会话令牌

#### Scenario: 鉴权服务不可用时降级
- **GIVEN** 远端鉴权依赖不可用
- **WHEN** 提交登录请求
- **THEN** AI 必须手动降级到本地兜底校验并返回明确状态  <!-- fallback, trace: ACC-LOGIN-02 -->
```

- 每条 Requirement 用注释或正文 trace 上游 PD `REQ/ACC` ID。
- 至少一个 happy + 一个 fallback Scenario（scenario-quality）。

#### 5.3 可选 TDD（/opsx:apply 阶段，非 OpenSpec 制品）

对每个 `- [ ]` task，实施前可 AskUserQuestion：

> 本 task 是否 TDD？（默认否）

若选是：

1. 从 `spec.md` 中选 **一个** Scenario 或 task 描述
2. 在**代码仓**写单元/接口测（如 `PaymentControllerTest`）
3. 实现代码 → 勾 task

**禁止**把 TDD 用例写入 test lane 的 `test.md`。

### Step 6:编排测试（test-first / dev-then-test）

调用 **`aiko-pd-to-test`**（只读 PD，产出 `test.md`：### TC-* + ACC↔TC 对账表）。

### Step 7–8:校验与报告

config `aiko.validation.mode: flow` —— **关**格式类（entity-schema / perf-budget），**守**流转类（matrix 齐全 / trace 闭环 / scenario-quality / coverage / 顺序）。

校验命令：

```bash
./scripts/aiko-validate.sh
# 或
openspec validate <change> --strict
```

dev lane 重点校验项：

- `trace.upstream` 指向的上游文件存在、正文引的 PD `REQ/ACC` ID 在上游可解析（trace 闭环）。
- 每条 PD ACC 在 `dev.md` 任务中出现（dev-coverage）。
- 每条 `### Requirement:` 至少含 happy + fallback Scenario（scenario-quality）。

**代码实施**（相关 lane validate 通过后）→ 使用 **`aiko-apply-dev`**：

```text
阶段 A: dev.md 任务 §1–§2（capability + 可选 TDD）
阶段 B: dev.md 任务 §3（读 test lane，生成 PD 级 E2E 脚本 — 须 §1+§2 全 [x]）
阶段 C: dev.md 任务 §4–§5（跑 E2E + 证据 — 全绿才可验收）
```

### 归档

四个 lane 一起归档：

```bash
openspec archive --group <feat>
```

→ 4 lane 一起 merge 进 `openspec/specs/` + 移入 `changes/archive/`。

## 硬约束（不变、勿删）

- 中文优先；术语用中文 NFC。
- AI 必须手动降级（不得静默失败），降级路径要在 spec fallback Scenario 与 dev.md 任务中体现。
- 不调用公网 LLM / API / SaaS；数据不出企业内网。
- 性能预算（perf-budget）需在 dev.md 任务中以判据体现。

## 反例

❌ 在 `test.md` 写单点 unit 测
❌ 把 dev `spec.md` 的 Scenario 复制进 `test.md`
❌ capability task 未完成就跑 PD 验收 E2E
❌ 在 dev lane 重写 PD/arch 的正文内容（应只引 ID）
✅ `spec.md` = 能力契约；`test.md` = PD ACC 端到端；验收脚本 = aiko-apply-dev 阶段 B–C

## 相关 skill

- **`aiko-pd-to-test`** — 产品 E2E 设计（test lane / test.md）
- **`aiko-apply-dev`** — 代码实施 + PD 验收门禁
- **`aiko-pd-to-arch`**（arch lane / architecture.md） / **`aiko-pd-package`**（PD lane / prd.md）
