---
name: aiko-dev-pipeline
description: 编排 Aiko dev lane 执行流水线（DoR validate → §1 方案 → §2 spec → §3 内部设计 → §4 任务实现 → §5 测试证据 → flow 校验）。流程状态仅存于 aiko.pipeline，仅 gate 脚本可推进；禁止 AI 手改 node/history 或越级勾 dev.md 任务。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI、scripts/pipeline/*、同 group 各 lane 包已 validate（aiko.validation.mode: flow）
metadata:
  author: aiko-team
  version: "2.0"
---

# Aiko 开发执行流水线（流程编排）

在 **dev.md / spec.md / test.md 的任务勾选（任务状态）** 之上，用 **`aiko.pipeline`（流程状态）** 防止 AI 跳过 validate / spec / 测试证据。

> **硬规则**：禁止手改 `.openspec.yaml` 的 `aiko.pipeline.node` / `history`。只允许调用 `scripts/pipeline/advance-node.sh`。

## 制品模型（v2 / 4 lane，本 skill 操作 dev + test lane）

最新标准下制品按 4 条 lane 组织，整体是可读 Markdown（几乎不写 entity-yaml，仅 frontmatter 少量 yaml；ID 用 `###` 标题或加粗承载）。本开发流水线主要驱动 **dev / test** 两条 lane，并向上游 **PD / arch** lane 引用、不重写：

| lane | 包命名 | 主制品 | 本 skill 关注点 |
| :--- | :--- | :--- | :--- |
| 产品 PD | `<feat>-pd` | `prd.md`（VISION/GOAL · PERSONA/SCEN · REQ-FN/REQ-SEC · REQ-NFR 表 · ACC 门禁 · GLOSS · ROLL/ALERT/SOP）+ `prototype/` | 上游：dev/spec 正文引 REQ/ACC，**不重写** |
| 架构 arch | `<feat>-arch` | `architecture.md`（分层 mermaid/拓扑/边界/ADR/降级/安全/可观测；`ARCH-`/`ADR-`） | 上游：dev 内部设计引 `ARCH-`/`ADR-`，**不重写** |
| 开发 dev | `<feat>` | `dev.md`（方案 / 内部设计 mermaid+决策 / 任务 `- [ ]`）+ `specs/<capability>/spec.md` | **主驱动**：方案→spec→设计→任务 |
| 测试 test | `<feat>-test` | `test.md`（测试用例 `### TC-*` 引 ACC/scenario + 证据 ACC↔TC 对账表 pass/实测值） | **主驱动**：测试证据回填 |

`spec.md` 结构：`## ADDED Requirements` → `### Requirement:` → `#### Scenario:` GIVEN/WHEN/THEN，每条 trace 上游 `REQ`/`ACC`，含 happy + fallback 两类路径。

> **流转（trace）**：下游 lane 的 frontmatter 用 `trace.upstream` 以**工作区根相对全路径**指向上游文件；正文只引上游 ID，不复制上游内容。`groupByNaming` 把 `<feat>-pd / <feat>-arch / <feat> / <feat>-test` 关联为同一 group。

## 两层状态

| 层 | 存储 | 含义 |
| :--- | :--- | :--- |
| 任务状态 | `dev.md` / `spec.md` / `test.md` 中的 `- [ ]` / `- [x]` | 每条 task 是否完成 |
| 流程状态 | `.openspec.yaml` → `aiko.pipeline` | 当前允许处于哪一阶段 |

`pipeline-gate` Validator 会校验两者一致（例如 §5 已勾但 node 未到 `evidence` → ERROR）。

## 节点顺序

```text
dor → plan → spec → design → tasks → evidence → ready
 │     │      │       │         │        │         │
DoR   §1     §2      §3        §4       §5      可归档
```

| 阶段 | lane 制品 | 含义 |
| :--- | :--- | :--- |
| §1 plan | `dev.md` 方案 | 总体实现方案（引上游 REQ/ACC/ARCH） |
| §2 spec | `specs/<capability>/spec.md` | ADDED Requirements + Scenario(GIVEN/WHEN/THEN)，trace REQ/ACC |
| §3 design | `dev.md` 内部设计 | mermaid + 设计决策，引 `ARCH-`/`ADR-` |
| §4 tasks | `dev.md` 任务 `- [ ]` | 逐条实现并勾 `[x]` |
| §5 evidence | `test.md` | `### TC-*` 用例 + ACC↔TC 对账表（pass/实测值） |

## 首次启用（新 dev lane 包）

```bash
./scripts/pipeline/init-pipeline.sh --change <feat> --demo <demo-dir-name>
# 例: --demo shop-checkout-demo  → 读取 openspec/config.yaml#aiko.demos 映射测试/原型脚本
```

写入：

```yaml
aiko:
  pipeline:
    node: dor
    history: []
    demo: shop-checkout-demo   # 可选
    # evidence-gate: scripts/ci/custom-test.sh  # 可选，优先于 demo 映射
```

> 校验模式由 config 的 `aiko.validation.mode: flow` 决定：**关**格式类（entity-schema / perf-budget），**守**流转类（matrix 齐全 / trace 闭环 / scenario-quality / coverage / 顺序）。

## 编排循环（本 skill 主路径）

每次会话：

```bash
./scripts/pipeline/pipeline-status.sh --change <feat>
openspec instructions apply --change <feat> --json
```

按 **当前 node** 决定动作：

| node | 允许动作 | 完成后 advance |
| :--- | :--- | :--- |
| `dor` | 同 group 各 lane 包（pd/arch/dev/test）已 validate 通过 | `--to plan`（自动跑 `aiko-validate.sh`，flow 模式） |
| `plan` | 写 `dev.md` 方案：引上游 `REQ-*`/`ACC-*`/`ARCH-*`，不重写 | 方案段完成 → `--to spec` |
| `spec` | 写 `specs/<capability>/spec.md`：`## ADDED Requirements` + `### Requirement:` + `#### Scenario:` GIVEN/WHEN/THEN，每条 trace REQ/ACC，含 happy+fallback | scenario 齐全 → `--to design` |
| `design` | 写 `dev.md` 内部设计：mermaid + 决策，引 `ARCH-`/`ADR-` | 设计段完成 → `--to tasks` |
| `tasks` | 逐条实现 `dev.md` 任务 `- [ ]` 并勾 `[x]` | dev.md 任务全 `[x]` → `--to evidence` |
| `evidence` | 写 `test.md`：`### TC-*` 引 ACC/scenario + 回填 ACC↔TC 对账表（pass/实测值） | test.md 对账表闭环 → `--to ready` |
| `ready` | 建议 `AIKO_PRE_ARCHIVE=1` validate → archive | — |

### advance 命令（唯一推进入口）

```bash
# DoR → 开始方案（内置 gate: ./scripts/aiko-validate.sh，flow 模式）
./scripts/pipeline/advance-node.sh --change <feat> --to plan

# 方案 → spec 阶段
./scripts/pipeline/advance-node.sh --change <feat> --to spec

# spec → 内部设计
./scripts/pipeline/advance-node.sh --change <feat> --to design

# 任务全 [x] → 测试证据（内置 demo 映射或 evidence-gate）
./scripts/pipeline/advance-node.sh --change <feat> --to evidence

# 自定义 gate
./scripts/pipeline/advance-node.sh --change <feat> --to evidence --gate -- ./scripts/ci/foo-test.sh
```

**门禁**：

- advance 失败 → **不得**勾下一阶段的 task、不得手改 pipeline
- gate exit ≠ 0 → node 不变
- 仅当 prerequisites（上一阶段 lane 制品完成度）满足才允许 `--to`

## 校验（flow 模式）

DoR / advance gate / 归档前都走同一套 flow 校验：

```bash
# 单包
./scripts/aiko-validate.sh --change <feat>
openspec validate <feat> --strict

# 整组（pd/arch/dev/test 四 lane）
./scripts/aiko-validate.sh --group <feat>
```

flow 模式校验项（守流转，不卡格式）：

- **matrix 齐全**：REQ → ACC、ACC → Scenario、ACC ↔ TC 覆盖矩阵无缺口
- **trace 闭环**：dev/spec/test frontmatter `trace.upstream` 路径可解析，正文引用的上游 ID 存在
- **scenario-quality**：每条 `#### Scenario:` 有 GIVEN/WHEN/THEN，含 happy + fallback
- **coverage**：每条 `ACC-*` 至少被一条 `### TC-*` 覆盖且对账表有 pass/实测值
- **顺序**：pipeline node 与各 lane 任务勾选状态一致

> 关闭项：`entity-schema`（entity-yaml 格式）、`perf-budget`（性能预算格式）——flow 模式下不再卡 entity-yaml/.mdx 形态。

## CI / MR 集成

feature MR 在测试/证据 job 前可加：

```bash
./scripts/pipeline/check-pipeline-gate.sh --change <feat> --min-node evidence
```

## 与现有 skill 关系

| Skill | 职责 |
| :--- | :--- |
| **aiko-dev-pipeline（本 skill）** | 读 node → 选步骤 → 调 advance / apply / validate |
| `aiko-apply-dev` | §1–§5 语义与反例（dev/spec/test lane 写法） |
| `openspec-apply-change` | 逐 task 实现 + 勾 `dev.md` `[x]` |
| `aiko-validate-and-fix` | DoR 制品修复（flow 模式） |

Aiko dev lane 实施时：**先读本 skill 确定 node，再叠加 aiko-apply-dev**。

## 归档

全部 lane ready 后整组归档（4 lane 一起 merge）：

```bash
openspec archive --group <feat>
# → 把 pd/arch/dev/test 一起 merge 进 openspec/specs/
#   并把 changes/<feat>* 移入 changes/archive/
```

## 禁止（防绕过）

- ❌ 手改 `aiko.pipeline.node` / `history`
- ❌ node `< evidence` 时勾 `test.md` 的 TC / 对账表
- ❌ 未跑 flow 校验（DoR/gate）就宣称阶段完成
- ❌ 下游 lane 重写上游 REQ/ACC/ARCH 内容（只能引 ID + `trace.upstream`）
- ❌ 跳过 `advance-node.sh` 直接 `ready` / archive

## 硬约束（不变、勿删）

- 中文优先；术语/标识中文 NFC 归一
- AI 必须**手动**降级，禁止自动放宽门禁
- 不调用公网 LLM / API / SaaS；数据不出企业内网
- 遵守性能预算（perf-budget 虽不卡格式，预算约束仍有效）

## 相关文档

- [docs/pipeline-state.md](../../docs/pipeline-state.md)
- [docs/validator-catalog.md](../../docs/validator-catalog.md) § pipeline-gate / flow 模式
- [docs/artifact-ci-branch-integration.md](../../docs/artifact-ci-branch-integration.md)
- [docs/lane-model.md](../../docs/lane-model.md) § 4 lane 制品模型 / trace
