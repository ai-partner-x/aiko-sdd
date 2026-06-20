# 四角色制品 × CI × 企业分支衔接指南

本文说明 Aiko OpenSpec **产品 / 架构 / 测试 / 开发** 四角色制品，如何与 **代码仓、GitLab CI、aiko-apply-dev 实施流程、企业分支模型** 衔接。

> **配套演示**
>
> - OpenSpec 三包：[payment-pd / payment-test / payment](../openspec/changes/)（`group: payment`）
> - 代码 + E2E：[examples/payment-demo/](../examples/payment-demo/)
> - CI 门禁（工程级）：[.gitlab-ci.yml](../.gitlab-ci.yml)（OpenSpec validate）；功能级 E2E：[scripts/aiko-merge-gate.sh](../scripts/aiko-merge-gate.sh) + [scripts/ci/](../scripts/ci/)
> - MR 贴图（可选）：[examples/ci-mr-e2e-report/](../examples/ci-mr-e2e-report/)

---

## 0. 制品包 × Git 分支流转（总览）

先分清 **两条线**：

| 维度 | 是什么 | 存在哪 |
| :--- | :--- | :--- |
| **制品包** | PD / Arch / Test / Dev 四套（+ 归档产物） | Git 里的 `openspec/changes/<包名>/` |
| **Git 分支** | feature / develop / release / main | 同一套文件随 merge **一起流动** |

**归档不是第五种分支**，而是一次 **在 main 上执行的操作**：把已交付的 change 从 `changes/` 合并进 `openspec/specs/` 基线，并把原包挪到 `changes/archive/`。

### 0.1 一张图看全流程

```text
                    ┌──────────────── OpenSpec 制品（都在 Git 里）────────────────┐
                    │                                                              │
  立项/设计          │  PD 包 ──→ Arch 包(m/l) ──→ Test 包 ──→ Dev 包(proposal/spec/tasks) │
  (多在 develop      │   ACC        ADR/NFR         TC 设计        capability 契约          │
   或 spec 分支)     │                                                              │
                    └──────────────────────────┬───────────────────────────────────┘
                                               │ 制品先 validate + bundle resolve
                                               ▼
  feature/*        §1–§2 + §3 脚本 + §4 本 change E2E 绿（L2）   evidence: draft 可选
       │ merge（L2 绿）
       ▼
  develop          L3 全量回归 E2E（多 feature 集成）              evidence: pending
       │
       │ 开 release 分支
       ▼
  release/*        L3 再跑；§5 正式 test-evidence pass
       │
       │ merge
       ▼
  main / master    已发布基线代码 + OpenSpec 三包 status=ready-to-archive
       │
       │ bulk-archive（本地/CI 一次操作，不是长期分支）
       ▼
  归档产物         openspec/specs/ 增量基线
                   openspec/changes/archive/YYYY-MM-DD-<group>/  历史快照
                   （PD/Arch/Test/Dev 四套一起归档，见 openspec-bulk-archive-change）
```

### 0.2 分支 × 制品包：谁在什么分支动什么

读表方式：**行 = Git 分支**，**列 = 制品包**；单元格 = 该分支上这一包允许/必须发生的变化。

|  | **产品 PD 包** | **架构 Arch 包** | **测试 Test 包** | **开发 Dev 包** | **代码仓** | **归档 Archive** |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **feature/** | ACC/TC **DoR 后冻结** | 冻结 | 冻结 test-cases | **§1–§4**（含 E2E 脚本+执行） | **§1–§2 + L2 E2E** | 不做 |
| **develop** | 未开 release 的 group 可修订 ACC | 可修订 ADR | test-cases 定稿 | §4 集成回归项 | **L3 全量 E2E** | 不做 |
| **release/** | **冻结** ACC | **冻结** | **冻结** TC；**正式填 test-evidence** | **tasks §4–§5**；status → ready-to-archive | 只修 release 缺陷 | 不做（等合 main） |
| **main** | 与 release 一致 | 同左 | test-evidence = pass | 三包 ready-to-archive | 发布基线 | **执行 bulk-archive** |
| **归档后** | 进 `specs/` + `changes/archive/` | 同左 | test-evidence 进 test-baseline | capability spec 进 `specs/` | 已在 main | 原 `changes/<pkg>/` 目录移除 |

### 0.3 制品包之间的先后顺序（与分支无关，与角色有关）

制品 **引用依赖** 固定；**起草顺序** 如下（s 档无 Arch）：

```text
① PD 包          （产品定 ACC — 一切验收的根）
② Arch 包        （m/l 才有；与 ③ 可并行）
③ Test 包        （test-cases trace ACC；不含 test-evidence 正式结论）
④ Dev 包         （spec + tasks；references 含 PD + Test）
⑤ 代码 + apply   （aiko-apply-dev：§1→§2→§3→§4→§5）
⑥ 归档 Archive   （main 上 bulk-archive；四套一起）
```

**要点**：①–④ 可以在 **develop 上集中提交**（甚至 feature 开之前就完成）；⑤ 按 **feature → develop → release** 分段完成；⑥ **只在 main 验收通过后** 做一次。

### 0.4 各分支的「合并方向」与门禁

```text
feature/xxx ──merge──→ develop ──开分支──→ release/v1.x ──merge──→ main ──tag──→ v1.x
                              ↑                    │
                              └── hotfix 可回灌 ─────┘（修完再进 release 或 patch release）
```

| 合并 | 门禁（OpenSpec + CI） |
| :--- | :--- |
| feature → develop | DoR 齐；validate；§1–§4 本 change ACC 的 **L2 E2E 全绿** |
| develop → release | bundle resolve；**L3 全量 E2E 全绿** |
| release → main | test-evidence **正式** pass；dev tasks 全 [x]；ready-to-archive |
| main 上 archive | bulk-archive 状态检查；merge 到 specs/ |

> 传统小功能团队若仍只做 feature 单测，可临时保留旧门禁，但 **AI 批量开发不推荐**——见 §0.7。

### 0.5 归档（Archive）具体发生什么

归档 **不新建长期分支**，在 **main**（或 release 已合入 main 的 commit）上执行：

```text
openspec/changes/payment-pd/     ──merge──→  openspec/specs/...（PD 需求/验收基线）
openspec/changes/payment-test/   ──merge──→  openspec/specs/test-baseline/... + evidence 快照
openspec/changes/payment/        ──merge──→  openspec/specs/<capability>/...
openspec/changes/payment-arch/   ──merge──→  openspec/specs/architecture/...（若有）

原目录整体移至 openspec/changes/archive/YYYY-MM-DD-payment/
```

归档后：**main 上的「活跃 change」消失**，能力需求进入 **specs 基线**；下一个功能再新建 `<feature>-pd` 等包。

### 0.6 和 MR 的关系

| 模式 | 分支主路径 | MR 角色 |
| :--- | :--- | :--- |
| **企业默认** | feature → develop → release → main | MR 只是 **合入 develop / release 的审查 UI**，不是验收入口 |
| **开源/小团队** | 同上，或 feature → main | MR Pipeline 可挂 E2E + 贴图（可选） |

**test-evidence 的正式 pass** 绑在 **release → main**，不绑在 feature MR。

> **重要修订（AI 辅助开发）**：若团队用 AI 批量实现较大能力，**仅 feature 上单测、到 develop 才跑 E2E** 会导致业务流程错误在集成阶段才暴露。见下文 **§0.7** 与修订后的分支门禁。

### 0.7 AI 辅助开发：验收标准与 E2E 前移

#### 背景：小功能时代 vs AI 时代

| 时代 | 典型粒度 | 旧做法的问题 |
| :--- | :--- | :--- |
| **小功能** | 改一个 API、一个字段 | feature 上单测够用；develop 集成偶尔补测 |
| **AI 开发** | 一次实现整条 capability / 多步骤流程 | AI 容易「单点看起来对、链路不对」；**只跑 §2 能力测会在 merge 时才暴雷** |

AI 要产出**完整、可验收**的代码，必须把 **PD ACC + Test TC** 当作**编码契约**（比注释更硬），并在 **合入 develop 之前** 就跑通**本 change 波及的 PD 级 E2E**，而不是等到 develop / release 才第一次跑业务流程。

#### 三层测试：各自防什么、在哪跑

```text
                    防什么错                          谁定义              最早何时必须绿
┌─────────────────────────────────────────────────────────────────────────────────────┐
│ L1 能力 / TDD（§2）   单 API、单规则、幂等、400            dev spec Scenario    feature 上（AI 每步自证）     │
│ L2 本 change E2E      本 group 波及的 ACC 业务链路         test-cases + ACC      feature 合 develop 前（硬门禁）│
│ L3 集成 / 回归 E2E    多 feature 合并后的全链路 / 全 ACC   test-cases 全集       develop 上（集成门禁）        │
│ L4 发布验收 + 证据    正式 measured + test-evidence       test-evidence         release → main              │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

**结论**：L1 不能替代 L2。AI 开发下 **L2 从 develop 前移到 feature**；develop 负责 **L3**；release 负责 **L4 正式证据**。

#### AI 开工 Definition of Ready（DoR）

在拉 `feature/*` **写第一行代码之前**，必须齐：

| # | 条件 | 制品 |
| :---: | :--- | :--- |
| 1 | 本迭代波及的 ACC 已写清、可测 | PD `acceptance.mdx` |
| 2 | 每个 ACC 至少 1 条 E2E 用例（api 和/或 browser） | Test `test-cases.mdx` |
| 3 | dev tasks 已映射 ACC ↔ TC ↔ §3/§4 | Dev `tasks.mdx` |
| 4 | `openspec bundle resolve <group>` 通过 | 三包 validate |

**给 AI 的上下文顺序**（固定）：PD ACC → Test TC（flow + verification）→ Dev spec/tasks → 再写代码。

#### 修订后的分支 × 测试门禁（AI 模式）

| 分支 | OpenSpec | 代码 / 测试 | CI 硬门禁 |
| :--- | :--- | :--- | :--- |
| **feature/** | ACC/TC **已冻结**（DoR 后不改 predicate） | §1–§2 实现 + **§3 脚本 + §4 本 change 波及 ACC 的 E2E 全绿** | validate + L1 单测 + **L2 本 change E2E** |
| **develop** | 可多 group 并行；ACC 仍可修订未开 release 的 group | 集成代码；**不首次发现** L2 问题 | **L3 全量 / 跨 group 回归 E2E** |
| **release/** | 冻结 ACC/TC | 只修缺陷 | L3 再跑 + **L4 填 test-evidence（正式 pass）** |
| **main** | ready-to-archive | 发布基线 | archive |

对比旧表（§0.2）的关键变化：

- feature 从「只做 §1–§2」→ **必须完成 §3 + §4（本 change 波及的 ACC）**
- develop 从「第一次写 §3、第一次跑 E2E」→ **只做 L3 集成回归**
- release 从「第一次跑 E2E + 填 evidence」→ **重跑 L3 + 正式 L4 evidence**

#### 修订后的 aiko-apply-dev 与分支对齐

`aiko-apply-dev` 三阶段不变，但 **阶段 B/C 的完成点从 release 前移到 feature 合 develop 前**：

```text
feature 上（AI 一次会话 / 一个 MR 的目标态）:
  阶段 A  §1 + §2 全 [x]
  阶段 B  §3 按 test-cases 生成 E2E 脚本
  阶段 C  §4 本 change 波及的 ACC 对应 E2E 全绿
          （test-evidence 可记 draft / pending，不写正式 pass）

develop 上:
  CI 跑 L3 全量 E2E（含其它已合 feature）
  红了 → 集成问题，在 develop 修，不回到「只有单测」

release 上:
  §5 正式回填 test-evidence（measured、Pipeline #、status=pass）
  ready-to-archive
```

**test-evidence 分两级**：

| 级别 | 何时写 | status | 用途 |
| :--- | :--- | :--- | :--- |
| **draft** | feature §4 绿后（可选） | `pending` / 附 Pipeline 链接 | AI / 开发自证、MR 评论 |
| **正式** | release 门禁 | `pass` | 产品签收、archive、合 main |

#### 修订后的合并门禁

| 合并 | 旧门禁 | **AI 模式门禁** |
| :--- | :--- | :--- |
| feature → develop | §1–§2 单测绿 | DoR 齐 + **§4 本 change ACC 的 E2E 全绿** + validate |
| develop → release | develop 首次 E2E 全绿 | **L3 全量 E2E 全绿**（非首次业务验收） |
| release → main | test-evidence pass | L3 再绿 + **test-evidence 正式 pass** + ready-to-archive |

#### 多 feature 同 group 时怎么切 E2E

一个 `group`（如 `payment`）可能被多个 feature 分支分批实现：

```text
feature/pay-create   → 只跑 trace ACC-PAY-CREATE-* 的 TC（L2 子集）
feature/pay-callback → 只跑 trace ACC-PAY-FLOW-* 的 TC（L2 子集）
        ↓ merge develop
develop                → 跑 payment-test 全集（L3）
```

CI 实现建议：feature Pipeline 传 `AIKO_E2E_SCOPE=acc:ACC-PAY-CREATE-001` 或 `tc:TC-PAY-*` 跑子集；develop/release 不传 scope 跑全集。

#### 给 AI 编码的硬规则（防「单点绿、链路红」）

1. **先读 ACC + TC 再写代码**——不允许只看 dev spec Scenario。
2. **每个 ACC 必须有可执行 E2E**——不允许只有 §2 单测就合 develop。
3. **E2E 红了不许改 ACC predicate**——修代码或修 test-cases 设计，不降低验收标准。
4. **合 develop 前 §4 必须绿**——§5 正式 evidence 仍可留到 release。
5. **develop 红了区分**：L2 该在 feature 拦住；L3 才是集成/环境/跨 feature 问题。

#### 修订后的总流程图（AI 模式）

```text
DoR: PD ACC + Test TC + Dev tasks + bundle validate
  │
  ▼
feature/*     §1–§2 实现 → §3 E2E 脚本 → §4 本 change ACC E2E 绿（L2）
  │                                              test-evidence: draft 可选
  │ merge（门禁: L2 绿）
  ▼
develop       L3 全量 / 跨 feature 回归 E2E
  │
  ▼
release/*     L3 再跑 → §5 test-evidence 正式 pass
  │
  ▼
main          bulk-archive
```

---

## 1. 四角色制品各自管什么

| 角色 | 包路径（payment 示例） | 核心制品 | 主笔 | 下游只读什么 |
| :--- | :--- | :--- | :--- | :--- |
| **产品 (PD)** | `payment-pd/` | `requirements` → `acceptance`（**ACC-***） | 产品 | 测试、开发、验收 |
| **架构 (Arch)** | `payment-arch/`（**m/l 才有**；s 档 payment 无） | `architecture` / `adr` / `quality-attributes` | 架构 | 开发（m/l 读 PD + Arch） |
| **测试 (Test)** | `payment-test/` | `test-cases`（**TC-***，trace ACC）+ `test-evidence` | 测试 | 开发 tasks §3–§5；release 验收 |
| **开发 (Dev)** | `payment/` | `specs`（capability Scenario）+ `tasks` | 开发 | 代码实现 |

### 硬约束（skill 已固化）

| 规则 | 说明 |
| :--- | :--- |
| 测试只 trace PD | `test-cases` 的 `trace` 指向 **ACC-***，**不** trace dev `specs` |
| dev spec ≠ 产品 E2E SSOT | dev `spec Scenario` 管能力契约 + **可选 TDD**，不是 test 包上游 |
| E2E 分层 | L1 §2 单测（feature）；**L2 本 change E2E（feature 合 develop 前）**；L3 全量（develop）；L4 evidence（release） |
| test-evidence 时机 | feature 可 **draft**；**release** 正式 pass |

---

## 2. 引用链与 bundle

### 2.1 `.openspec.yaml` 引用关系

```text
payment-pd          references: []           ← 产品 SSOT（ACC 根）
    │
    ├── payment-test    references: [pd]     ← E2E 用例 trace ACC
    │
    └── payment           references: [pd, test]
         group: payment
```

### 2.2 校验与 bundle

```bash
./scripts/aiko-validate.sh                    # 三包各自 validate
openspec bundle resolve payment               # group 成员齐全 + 引用合法
```

**aiko-apply-dev 前置条件**（见 [`.cursor/skills/aiko-apply-dev/`](../.cursor/skills/aiko-apply-dev/SKILL.md)）：

**流程状态**（防 AI 绕过）：dev 包启用 `aiko.pipeline` 后，仅 [`scripts/pipeline/advance-node.sh`](../scripts/pipeline/advance-node.sh) 可推进节点；编排见 [`.cursor/skills/aiko-dev-pipeline/`](../.cursor/skills/aiko-dev-pipeline/SKILL.md) 与 [docs/pipeline-state.md](pipeline-state.md)。

```text
✓ aiko-pd-package      → <feature>-pd   validate 通过
✓ aiko-pd-to-test      → <feature>-test validate 通过
✓ aiko-pd-to-dev       → <feature>      validate 通过
✓ openspec bundle resolve <group> 成员齐全
```

---

## 3. 起草顺序（按 change-type）

### s 档（payment 演示）

```text
① aiko-pd-package     → payment-pd
② aiko-pd-to-test     → payment-test   （可与 dev 并行起草）
③ aiko-pd-to-dev      → payment        （references 含 test）
④ aiko-apply-dev      → 代码 + tasks 勾选 + test-evidence
```

### m / l 档（多 Arch 包）

```text
① aiko-pd-package     → <feature>-pd
② aiko-pd-to-arch     → <feature>-arch   ┐ 并行
③ aiko-pd-to-test     → <feature>-test   ┘  只读 PD ACC
④ aiko-pd-to-dev      → <feature>         读 PD + Arch（仍不读 test-cases 写 spec）
⑤ aiko-apply-dev
```

---

## 4. 制品 → 代码 → CI 映射

### 4.1 总览

```mermaid
flowchart TB
  subgraph artifacts [OpenSpec 制品]
    PD[payment-pd<br/>ACC-*]
    TC[payment-test<br/>test-cases TC-*]
    TE[payment-test<br/>test-evidence]
    DEV[payment<br/>tasks §1-§5]
  end

  subgraph code [代码仓]
    IMPL[examples/payment-demo<br/>服务 + 单测]
    E2E[tests/e2e/api + browser<br/>Playwright 截图]
  end

  subgraph ci [GitLab CI]
    JOB[payment-demo-e2e.sh<br/>validate + pytest + Playwright]
    ART[Job Artifacts<br/>PNG / HTML 报告]
    MR[post-mr-e2e-report.sh<br/>可选 MR 评论]
  end

  PD --> TC
  PD --> DEV
  TC --> DEV
  DEV -->|§1-§2| IMPL
  DEV -->|§3| E2E
  TC -->|E2E 设计| E2E
  E2E --> JOB
  IMPL --> JOB
  JOB --> ART
  JOB -->|release 绿| TE
  ART -.->|不提交 Git| MR
```

### 4.2 dev tasks 与代码、CI 对照

| dev tasks 段 | 对应制品 | 代码位置（payment-demo） | CI 跑什么 |
| :--- | :--- | :--- | :--- |
| **§1 实现** | dev `specs` Scenario | `payment_service/`、REST API | — |
| **§2 能力验证** | dev spec（可选 TDD） | `tests/test_payment_service.py` | pytest §2 |
| **§3 PD E2E 脚本** | test `test-cases` + PD ACC | `tests/e2e/api/*`、`tests/e2e/browser/*` | —（先写脚本） |
| **§4 执行 E2E** | 同上 | 全量 E2E | CI 同一套 |
| **§5 证据** | test `test-evidence` | **只提交结论**（Pipeline #、measured） | 全绿后才允许填 pass |

### 4.3 aiko-apply-dev 三阶段

| 阶段 | tasks | 做什么 | 门禁 |
| :--- | :--- | :--- | :--- |
| **A** | §1–§2 | 能力实现 + 可选 TDD | §1+§2 全部 `[x]` 后才进入 B |
| **B** | §3 | 读 test-cases，写 PD 级 E2E 脚本 | 不混 task 级 TDD |
| **C** | §4–§5 | 跑 E2E + 回填 test-evidence | 全绿才可验收 / archive |

必读上下文（apply 时）：

| 来源 | 路径 | 用途 |
| :--- | :--- | :--- |
| PD ACC | `openspec/changes/<feature>-pd/acceptance.mdx` | 验收 predicate |
| 产品 E2E 设计 | `openspec/changes/<feature>-test/test-cases.mdx` | TC-* / flow / verification |
| 测试证据 | `openspec/changes/<feature>-test/test-evidence.mdx` | 跑通后回填 |

---

## 5. 各制品写什么、不写什么

| 制品 | 写 | 不写 |
| :--- | :--- | :--- |
| **PD acceptance** | 业务可测 predicate（ACC-*） | HTTP 路径、表结构、Playwright 选择器 |
| **test-cases** | 端到端 flow、`automation: api \| browser`、trace ACC | capability 单点断言（归 dev TDD） |
| **dev spec / tasks** | Requirement / Scenario、§1–§2 工程任务、§3–§5 验收步骤 | 重新定义 ACC（必须引用 PD） |
| **test-evidence** | verdict、metric、measured、Pipeline / 运行环境 | 大段日志、PNG（放 Artifacts） |
| **Arch**（若有） | 边界、NFR、ADR | 替代 PD 验收或 test TC |

### 测试分层（单一真相源）

| 层 | 依据 | 粒度 | 放哪 |
| :--- | :--- | :--- | :--- |
| **产品验收** | PD `acceptance.mdx` ACC-* | 端到端业务场景 | `test-cases.mdx` + E2E 脚本 |
| **能力 / TDD** | dev `spec` Scenario + `tasks` | 单 API / 单模块 | 代码仓 `*Test.*`（§2，可选） |

---

## 6. Git 提交 vs CI Artifacts

| 内容 | 进 Git | 不进 Git |
| :--- | :--- | :--- |
| OpenSpec 三包 + tasks 勾选 | ✓ | |
| 应用代码 + 单测 + E2E 脚本 | ✓ | |
| `test-evidence.mdx` **结论**（measured、Pipeline #） | ✓（release） | |
| 截图 PNG、Playwright HTML、原始日志 | | ✓ → GitLab Job Artifacts |
| MR 评论内嵌图 | | ✓（GitLab upload 相对路径，可选） |

---

## 7. 企业分支模型（AI 模式）

主路径：**feature → develop → release → main**。AI 开发下 **业务 E2E 在 feature 合 develop 前必须绿**，develop 只做集成回归。

| 分支 | OpenSpec | 代码 | CI 期望 | test-evidence |
| :--- | :--- | :--- | :--- | :--- |
| **feature/** | DoR：ACC + TC 冻结 | §1–§2 + **§3–§4（L2 本 change E2E）** | validate + L1 单测 + **L2 E2E 子集** | draft 可选 |
| **develop** | 多 group 可并行 | 集成 | **L3 全量 E2E** | `pending` |
| **release/** | 冻结 ACC / TC | 只修缺陷 | L3 再跑 | **正式 pass** |
| **main** | archive → `specs/` | 发布基线 | 同 release | 与 release 一致 |

### MR 贴图 vs 企业主路径

| 模式 | 用途 | 脚本 |
| :--- | :--- | :--- |
| **企业主路径（AI）** | feature L2 E2E → develop L3 回归 → release 正式 evidence | `payment-demo-e2e.sh` + scope 变量 |
| **MR 贴图（可选）** | feature MR 上展示 L2 截图，辅助 Review | `post-mr-e2e-report.sh` |

MR 贴图仅在 **MR Pipeline**（`CI_MERGE_REQUEST_IID` 有值）触发；`main` 直 push 仍跑 E2E 并保留 Job Artifacts，但不发 MR 评论。详见 [examples/ci-mr-e2e-report/README.md](../examples/ci-mr-e2e-report/README.md)。

---

## 8. 生命周期时间线（AI 模式）

```text
T0  DoR               PD ACC + Test TC + Dev tasks + bundle validate
T1  [m/l] 架构        payment-arch/...
T2  feature           §1–§2 实现 + §3 E2E 脚本 + §4 L2 E2E 绿（合 develop 前）
T3  develop 合入      L3 全量回归 E2E（抓跨 feature 集成问题）
T4  release           L3 再跑 + §5 test-evidence 正式 pass
T5  main + archive    openspec archive → specs/ 基线
```

### 验收门禁 checklist

- [ ] DoR：PD ACC + Test TC + bundle resolve 通过（**先于写代码**）
- [ ] feature：§1–§2 全 [x] → §3 脚本齐 → **§4 本 change ACC 的 L2 E2E 全绿**
- [ ] develop：**L3 全量 E2E 全绿** 才可开 release
- [ ] release：§5 更新 **正式** `test-evidence`（每条 ACC ≥ 1 evidence）
- [ ] main：dev 包 `ready-to-archive`，执行 bulk-archive

---

## 9. payment 演示文件速查

| 意图 | 文件 |
| :--- | :--- |
| 产品验收标准 | `openspec/changes/payment-pd/acceptance.mdx` |
| E2E 用例设计 | `openspec/changes/payment-test/test-cases.mdx` |
| 实施清单 | `openspec/changes/payment/tasks.mdx` |
| 验收结论 | `openspec/changes/payment-test/test-evidence.mdx` |
| 实现与测试 | `examples/payment-demo/` |
| CI 门禁 | `.gitlab-ci.yml` + `scripts/ci/payment-demo-e2e.sh` |
| MR 贴图（可选） | `scripts/ci/post-mr-e2e-report.sh` |

### ACC → TC → tasks 追溯（payment）

| ACC | TC | dev tasks |
| :--- | :--- | :--- |
| ACC-PAY-CREATE-001 | TC-PAY-API-E2E-001、TC-PAY-UI-E2E-001 | §3.1 + §3.3 |
| ACC-PAY-FLOW-001 | TC-PAY-API-E2E-002、TC-PAY-UI-E2E-002 | §3.2 + §3.4 |

---

## 10. 相关 Skill 与文档

| 入口 | 说明 |
| :--- | :--- |
| [aiko-pd-package](../.cursor/skills/aiko-pd-package/SKILL.md) | 起草 PD 10 件套 |
| [aiko-pd-to-test](../.cursor/skills/aiko-pd-to-test/SKILL.md) | PD → test-cases（只读 ACC） |
| [aiko-pd-to-dev](../.cursor/skills/aiko-pd-to-dev/SKILL.md) | PD → dev spec/tasks |
| [aiko-apply-dev](../.cursor/skills/aiko-apply-dev/SKILL.md) | 代码实施 + PD E2E 门禁 |
| [end-to-end-walkthrough.md](end-to-end-walkthrough.md) | 从 0 到 archive 的完整 walkthrough |
| [agile-tiers.md](agile-tiers.md) | 5 档 × 19 制品矩阵 |
| [openspec-ci.md](openspec-ci.md) | 本地 validate + CI 集成 |

---

## 11. 后续可扩展（未默认启用）

以下为企业 / AI 流程落地时的可选增强，当前 payment demo **未全部写入 CI rules**：

1. `.gitlab-ci.yml` 按分支差异化：`feature` 跑 L2 子集（`AIKO_E2E_SCOPE=acc:*` 或 `tc:*`），`develop`/`release` 跑 L3 全集
2. feature → develop 合并请求模板：勾选「§4 L2 E2E 已绿 + Pipeline 链接」
3. pre-archive Validator：release 分支上 `test-evidence.status` 必须为 `pass`
4. `AIKO_GITLAB_TOKEN` 换长期 `glpat-` PAT（MR 贴图 / upload API）
5. `.gitignore` 排除 `examples/payment-demo/artifacts/`（若尚未忽略）
6. 更新 `aiko-apply-dev` skill：明确 feature 合 develop 前必须完成 §4（L2），§5 正式 evidence 仍留 release
