# 四 lane 制品 × CI × 企业分支衔接指南

本文说明 AIKO-SDD **产品(PD) / 架构(arch) / 开发(dev) / 测试(test)** 四条 lane 制品，如何与 **代码仓、GitLab CI、aiko-apply-dev 实施流程、企业分支模型** 衔接。

> **最新标准（v2 / 流转为中心 + flow 校验）**
>
> - 制品整体可读 Markdown，几乎不写 entity-yaml；下游靠 frontmatter `trace.upstream` 全路径指向上游文件，正文引上游 ID 不重写。
> - 校验走 `aiko.validation.mode: flow`：关格式类（entity-schema/perf-budget），守流转类（matrix / trace 闭环 / scenario-quality / coverage / 顺序）。
> - 归档用 `openspec archive --group <feat>`，merge 进 `specs/` 四个子基线。

> **配套演示**
>
> - 四 lane 制品：[payment prd / architecture / dev / test](../openspec/changes/)（`group: payment`）
> - 代码 + E2E：[examples/payment-demo/](../examples/payment-demo/)
> - CI 门禁（工程级）：[.gitlab-ci.yml](../.gitlab-ci.yml)（flow validate）；功能级 E2E：[scripts/aiko-merge-gate.sh](../scripts/aiko-merge-gate.sh) + [scripts/ci/](../scripts/ci/)
> - MR 贴图（可选）：[examples/ci-mr-e2e-report/](../examples/ci-mr-e2e-report/)

---

## 0. 制品 lane × Git 分支流转（总览）

先分清 **两条线**：

| 维度 | 是什么 | 存在哪 |
| :--- | :--- | :--- |
| **制品 lane** | PD / arch / dev / test 四条 lane（+ 归档基线） | Git 里的 `openspec/changes/<group>/` |
| **Git 分支** | feature / develop / release / main | 同一套文件随 merge **一起流动** |

四条 lane 的核心制品（整体可读 Markdown）：

| lane | 核心制品 | 要点 |
| :--- | :--- | :--- |
| **产品 (PD)** | `prd.md`（VISION/GOAL/PERSONA/SCEN/REQ-FN/REQ-SEC/REQ-NFR/ACC/GLOSS/ROLL/ALERT/SOP）+ `prototype/`（前端工程 html/react/vue） | ACC 是一切验收的根 |
| **架构 (arch)** | `architecture.md`（分层/集成/边界/ARCH-/ADR-/降级/安全/可观测） | tech / m / l 才有 |
| **开发 (dev)** | `dev.md`（方案/设计/任务）+ `specs/<cap>/spec.md`（行为契约 delta，Scenario GIVEN/WHEN/THEN，trace REQ/ACC） | spec 是能力契约 delta |
| **测试 (test)** | `test.md`（TC-* 引 ACC + ACC↔TC 证据对账） | TC trace ACC，不 trace dev spec |

**分档（change-type）= lane 级开关**：

| 分档 | 开哪些 lane |
| :--- | :--- |
| **xs** | 仅 dev |
| **s** | prd + dev + spec + test |
| **tech** | arch + dev + spec + test（**无 PD**） |
| **m / l** | 全 lane（prd + arch + dev + spec + test） |

**归档不是第五种分支**，而是一次 **在 main 上执行的操作**：`openspec archive --group <feat>` 把已交付的 change 从 `changes/` 合并进 `openspec/specs/` 基线，并把原包挪到 `changes/archive/`。

### 0.1 一张图看全流程

```text
                    ┌──────────────── AIKO-SDD 四 lane 制品（都在 Git 里）────────────────┐
                    │                                                                      │
  立项/设计          │  PD lane ──→ arch lane(tech/m/l) ──→ dev lane(dev.md + specs/<cap>/) ──→ test lane │
  (多在 develop      │   prd.md       architecture.md         dev.md / spec delta              test.md     │
   或 spec 分支)     │   ACC          ARCH-/ADR-               capability 契约                  TC-*         │
                    └──────────────────────────┬───────────────────────────────────────────┘
                                               │ 制品先 flow validate + bundle resolve
                                               ▼
  feature/*        §1–§2 + §3 脚本 + §4 本 change E2E 绿（L2）   evidence: draft 可选
       │ merge（L2 绿）
       ▼
  develop          L3 全量回归 E2E（多 feature 集成）              evidence: pending
       │
       │ 开 release 分支
       ▼
  release/*        L3 再跑；§5 正式 test-evidence pass（test.md 对账）
       │
       │ merge
       ▼
  main / master    已发布基线代码 + 四 lane 制品 status=ready-to-archive
       │
       │ openspec archive --group <feat>（本地/CI 一次操作，不是长期分支）
       ▼
  归档基线         openspec/specs/ 增量基线（requirements/architecture/capabilities/test-baseline）
                   openspec/changes/archive/YYYY-MM-DD-<group>/  历史快照
                   （四 lane 一起归档，见 §0.5）
```

### 0.2 分支 × 制品 lane：谁在什么分支动什么

读表方式：**行 = Git 分支**，**列 = 制品 lane**；单元格 = 该分支上这一 lane 允许/必须发生的变化。

|  | **产品 PD** | **架构 arch** | **开发 dev** | **测试 test** | **代码仓** | **归档 Archive** |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **feature/** | ACC/REQ **DoR 后冻结** | 冻结 | **§1–§4**（含 E2E 脚本+执行） | 冻结 TC | **§1–§2 + L2 E2E** | 不做 |
| **develop** | 未开 release 的 group 可修订 ACC | 可修订 ADR | §4 集成回归项 | TC 定稿 | **L3 全量 E2E** | 不做 |
| **release/** | **冻结** ACC | **冻结** | **tasks §4–§5**；status → ready-to-archive | **冻结** TC；**正式填 test-evidence 对账** | 只修 release 缺陷 | 不做（等合 main） |
| **main** | 与 release 一致 | 同左 | 四 lane ready-to-archive | ACC↔TC 证据 = pass | 发布基线 | **执行 `openspec archive --group`** |
| **归档后** | 进 `specs/requirements` + `changes/archive/` | 进 `specs/architecture` | spec 进 `specs/capabilities` | 进 `specs/test-baseline` | 已在 main | 原 `changes/<group>/` 目录移除 |

### 0.3 制品 lane 之间的先后顺序（与分支无关，与角色有关）

制品 **引用依赖** 固定（下游 `trace.upstream` 指向上游文件）；**起草顺序** 如下（s 档无 arch）：

```text
① PD lane        （产品定 prd.md / ACC — 一切验收的根）
② arch lane      （tech/m/l 才有；与 ③ 可并行）
③ dev lane       （dev.md + specs/<cap>/spec.md；trace.upstream 含 PD[+arch]）
④ test lane      （test.md TC trace ACC；不含 test-evidence 正式结论）
⑤ 代码 + apply   （aiko-apply-dev：§1→§2→§3→§4→§5）
⑥ 归档 Archive   （main 上 openspec archive --group；四 lane 一起）
```

> **顺序说明**：v2 起草顺序为 PD → arch → dev → test（dev spec 先于 test 起草），但 **引用方向** 始终是 test 的 TC trace 指向 PD 的 ACC，dev spec 不作为 test 上游。

**要点**：①–④ 可以在 **develop 上集中提交**（甚至 feature 开之前就完成）；⑤ 按 **feature → develop → release** 分段完成；⑥ **只在 main 验收通过后** 做一次。

### 0.4 各分支的「合并方向」与门禁

```text
feature/xxx ──merge──→ develop ──开分支──→ release/v1.x ──merge──→ main ──tag──→ v1.x
                              ↑                    │
                              └── hotfix 可回灌 ─────┘（修完再进 release 或 patch release）
```

| 合并 | 门禁（flow 校验 + CI） |
| :--- | :--- |
| feature → develop | DoR 齐；flow validate；§1–§4 本 change ACC 的 **L2 E2E 全绿** |
| develop → release | bundle resolve；**L3 全量 E2E 全绿** |
| release → main | test-evidence **正式** pass；dev tasks 全 [x]；ready-to-archive |
| main 上 archive | `openspec archive --group` 状态检查；merge 到 specs/ 四子基线 |

> 传统小功能团队若仍只做 feature 单测，可临时保留旧门禁，但 **AI 批量开发不推荐**——见 §0.7。

### 0.5 归档（Archive）具体发生什么

归档 **不新建长期分支**，在 **main**（或 release 已合入 main 的 commit）上执行 `openspec archive --group <feat>`：

```text
openspec/changes/payment/prd.md            ──merge──→  openspec/specs/requirements/...（PD 需求/验收基线）
openspec/changes/payment/architecture.md   ──merge──→  openspec/specs/architecture/...（若有）
openspec/changes/payment/specs/<cap>/      ──merge──→  openspec/specs/capabilities/...（capability 契约）
openspec/changes/payment/test.md           ──merge──→  openspec/specs/test-baseline/...（TC + 证据快照）

原目录整体移至 openspec/changes/archive/YYYY-MM-DD-payment/
```

归档映射（lane → specs 子基线）：

| lane 制品 | merge 进 specs 子基线 |
| :--- | :--- |
| prd（`prd.md`） | `specs/requirements` |
| architecture（`architecture.md`） | `specs/architecture` |
| dev spec（`specs/<cap>/spec.md`） | `specs/capabilities` |
| test（`test.md`） | `specs/test-baseline` |

归档后：**main 上的「活跃 change」消失**，能力需求进入 **specs 基线**；下一个功能再新建 `<feature>` change（含四 lane 制品）。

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

AI 要产出**完整、可验收**的代码，必须把 **PD ACC + test TC** 当作**编码契约**（比注释更硬），并在 **合入 develop 之前** 就跑通**本 change 波及的 PD 级 E2E**，而不是等到 develop / release 才第一次跑业务流程。

#### 三层测试：各自防什么、在哪跑

```text
                    防什么错                          谁定义              最早何时必须绿
┌─────────────────────────────────────────────────────────────────────────────────────┐
│ L1 能力 / TDD（§2）   单 API、单规则、幂等、400            dev spec Scenario    feature 上（AI 每步自证）     │
│ L2 本 change E2E      本 group 波及的 ACC 业务链路         test.md TC + ACC      feature 合 develop 前（硬门禁）│
│ L3 集成 / 回归 E2E    多 feature 合并后的全链路 / 全 ACC   test.md TC 全集       develop 上（集成门禁）        │
│ L4 发布验收 + 证据    正式 measured + test-evidence       test.md 对账          release → main              │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

**结论**：L1 不能替代 L2。AI 开发下 **L2 从 develop 前移到 feature**；develop 负责 **L3**；release 负责 **L4 正式证据**。

#### AI 开工 Definition of Ready（DoR）

在拉 `feature/*` **写第一行代码之前**，必须齐：

| # | 条件 | 制品 |
| :---: | :--- | :--- |
| 1 | 本迭代波及的 ACC 已写清、可测 | PD `prd.md`（ACC 段） |
| 2 | 每个 ACC 至少 1 条 E2E 用例（api 和/或 browser） | test `test.md`（TC-*） |
| 3 | dev tasks 已映射 ACC ↔ TC ↔ §3/§4 | dev `dev.md`（任务段） |
| 4 | `openspec bundle resolve <group>` + flow validate 通过 | 四 lane 互引闭环 |

**给 AI 的上下文顺序**（固定）：PD ACC → test TC（flow + verification）→ dev spec/tasks → 再写代码。

#### 修订后的分支 × 测试门禁（AI 模式）

| 分支 | 制品 lane | 代码 / 测试 | CI 硬门禁 |
| :--- | :--- | :--- | :--- |
| **feature/** | ACC/TC **已冻结**（DoR 后不改 predicate） | §1–§2 实现 + **§3 脚本 + §4 本 change 波及 ACC 的 E2E 全绿** | flow validate + L1 单测 + **L2 本 change E2E** |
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
  阶段 B  §3 按 test.md TC 生成 E2E 脚本
  阶段 C  §4 本 change 波及的 ACC 对应 E2E 全绿
          （test-evidence 可记 draft / pending，不写正式 pass）

develop 上:
  CI 跑 L3 全量 E2E（含其它已合 feature）
  红了 → 集成问题，在 develop 修，不回到「只有单测」

release 上:
  §5 正式回填 test-evidence（measured、Pipeline #、status=pass，test.md 对账）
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
| feature → develop | §1–§2 单测绿 | DoR 齐 + **§4 本 change ACC 的 E2E 全绿** + flow validate |
| develop → release | develop 首次 E2E 全绿 | **L3 全量 E2E 全绿**（非首次业务验收） |
| release → main | test-evidence pass | L3 再绿 + **test-evidence 正式 pass** + ready-to-archive |

#### 多 feature 同 group 时怎么切 E2E

一个 `group`（如 `payment`）可能被多个 feature 分支分批实现：

```text
feature/pay-create   → 只跑 trace ACC-PAY-CREATE-* 的 TC（L2 子集）
feature/pay-callback → 只跑 trace ACC-PAY-FLOW-* 的 TC（L2 子集）
        ↓ merge develop
develop                → 跑 payment test.md 全集（L3）
```

CI 实现建议：feature Pipeline 传 `AIKO_E2E_SCOPE=acc:ACC-PAY-CREATE-001` 或 `tc:TC-PAY-*` 跑子集；develop/release 不传 scope 跑全集。

#### 给 AI 编码的硬规则（防「单点绿、链路红」）

1. **先读 ACC + TC 再写代码**——不允许只看 dev spec Scenario。
2. **每个 ACC 必须有可执行 E2E**——不允许只有 §2 单测就合 develop。
3. **E2E 红了不许改 ACC predicate**——修代码或修 test.md TC 设计，不降低验收标准。
4. **合 develop 前 §4 必须绿**——§5 正式 evidence 仍可留到 release。
5. **develop 红了区分**：L2 该在 feature 拦住；L3 才是集成/环境/跨 feature 问题。

#### 修订后的总流程图（AI 模式）

```text
DoR: PD ACC + test TC + dev tasks + bundle/flow validate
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
main          openspec archive --group
```

---

## 1. 四 lane 制品各自管什么

| lane | change 内路径（payment 示例） | 核心制品 | 主笔 | 下游只读什么 |
| :--- | :--- | :--- | :--- | :--- |
| **产品 (PD)** | `payment/prd.md` + `payment/prototype/` | `prd.md`（含 **ACC-***、VISION/GOAL/REQ-* 等）+ 前端原型工程 | 产品 | 架构、开发、测试、验收 |
| **架构 (arch)** | `payment/architecture.md`（**tech/m/l 才有**；s 档 payment 无） | `architecture.md`（ARCH-/ADR-/分层/边界/降级/可观测） | 架构 | 开发（tech/m/l 读 PD + arch） |
| **开发 (dev)** | `payment/dev.md` + `payment/specs/<cap>/spec.md` | `dev.md`（方案/设计/任务）+ `spec.md`（capability Scenario delta，trace REQ/ACC） | 开发 | 代码实现 |
| **测试 (test)** | `payment/test.md` | `test.md`（**TC-***，trace ACC + ACC↔TC 证据对账） | 测试 | 开发 tasks §3–§5；release 验收 |

> change-type 分档决定开哪些 lane：xs 仅 dev；s = prd+dev+spec+test；tech = arch+dev+spec+test（无 PD）；m/l = 全 lane。

### 硬约束（skill 已固化，勿删）

| 规则 | 说明 |
| :--- | :--- |
| 中文优先 | 制品正文中文优先；标识符/ID 可英文，中文统一 **NFC** 规范化 |
| AI 手动降级 | 降级（change-type 下调、跳 lane）由人决策、手动确认，AI 不自动降级 |
| 不调公网 SaaS | 校验/构建/E2E 不调用公网 SaaS；数据不出内网 |
| 性能预算 | NFR 性能预算（REQ-NFR）为硬约束，不得在制品流转中悄悄放宽 |
| 测试只 trace PD | `test.md` 的 TC `trace` 指向 **ACC-***，**不** trace dev `spec` |
| dev spec ≠ 产品 E2E SSOT | dev `spec Scenario` 管能力契约 delta + **可选 TDD**，不是 test lane 上游 |
| E2E 分层 | L1 §2 单测（feature）；**L2 本 change E2E（feature 合 develop 前）**；L3 全量（develop）；L4 evidence（release） |
| test-evidence 时机 | feature 可 **draft**；**release** 正式 pass（test.md 对账） |

---

## 2. 引用链与 bundle

### 2.1 lane 间 `trace.upstream` 引用关系

下游 lane 在 frontmatter `trace.upstream` 写**全路径**指向上游文件，正文只引上游 ID 不重写：

```text
payment/prd.md            trace.upstream: []                       ← 产品 SSOT（ACC 根）
    │
    ├── payment/architecture.md   trace.upstream: [prd.md]         ← tech/m/l 才有
    │
    ├── payment/test.md           trace.upstream: [prd.md]         ← TC trace ACC
    │
    └── payment/specs/<cap>/spec.md
                                  trace.upstream: [prd.md(, architecture.md)]
         group: payment
```

> 注意：test lane 与 dev spec **不互为上游**——test.md 的 TC 只 trace PD 的 ACC，dev spec 单独 trace PD（[+ arch]）。

### 2.2 校验与 bundle（flow 模式）

```bash
./scripts/aiko-validate.sh                    # 四 lane flow validate
openspec bundle resolve payment               # group 成员齐全 + 引用合法
```

**校验模式 `aiko.validation.mode: flow`**：

| 类别 | 处理 | 含哪些 |
| :--- | :--- | :--- |
| **格式类（关）** | 关闭 | entity-schema、perf-budget（v2 几乎不写 entity-yaml，不做 schema 死卡） |
| **流转类（守）** | 强制 | matrix（lane 覆盖）、trace 闭环、scenario-quality、coverage（ACC↔TC）、顺序 |

**aiko-apply-dev 前置条件**（见 [`.cursor/skills/aiko-apply-dev/`](../.cursor/skills/aiko-apply-dev/SKILL.md)）：

**流程状态**（防 AI 绕过）：dev lane 启用 `aiko.pipeline` 后，仅 [`scripts/pipeline/advance-node.sh`](../scripts/pipeline/advance-node.sh) 可推进节点；编排见 [`.cursor/skills/aiko-dev-pipeline/`](../.cursor/skills/aiko-dev-pipeline/SKILL.md) 与 [docs/pipeline-state.md](pipeline-state.md)。

```text
✓ aiko-pd-package      → <feature>/prd.md            flow validate 通过
✓ aiko-pd-to-test      → <feature>/test.md           flow validate 通过
✓ aiko-pd-to-dev       → <feature>/dev.md + specs/   flow validate 通过
✓ openspec bundle resolve <group> 成员齐全
```

---

## 3. 起草顺序（按 change-type 分档）

### s 档（payment 演示：prd + dev + spec + test）

```text
① aiko-pd-package     → payment/prd.md（+ prototype/）
② aiko-pd-to-dev      → payment/dev.md + specs/<cap>/spec.md   （trace.upstream 含 prd.md）
③ aiko-pd-to-test     → payment/test.md   （TC trace ACC，可与 dev 并行起草）
④ aiko-apply-dev      → 代码 + tasks 勾选 + test-evidence 对账
```

### tech 档（无 PD：arch + dev + spec + test）

```text
① aiko-pd-to-arch     → <feature>/architecture.md   （无 prd，基于既有 specs 基线）
② aiko-pd-to-dev      → <feature>/dev.md + specs/    （读 arch）
③ aiko-pd-to-test     → <feature>/test.md            （trace 既有 ACC 基线）
④ aiko-apply-dev
```

### m / l 档（全 lane）

```text
① aiko-pd-package     → <feature>/prd.md（+ prototype/）
② aiko-pd-to-arch     → <feature>/architecture.md   ┐ 并行
③ aiko-pd-to-test     → <feature>/test.md           ┘  只读 PD ACC
④ aiko-pd-to-dev      → <feature>/dev.md + specs/     读 PD + arch（仍不读 test TC 写 spec）
⑤ aiko-apply-dev
```

---

## 4. 制品 → 代码 → CI 映射

### 4.1 总览

```mermaid
flowchart TB
  subgraph artifacts [AIKO-SDD 四 lane 制品]
    PD[payment/prd.md<br/>ACC-*]
    TC[payment/test.md<br/>TC-*]
    TE[payment/test.md<br/>test-evidence 对账]
    DEV[payment/dev.md + specs/<br/>tasks §1-§5]
  end

  subgraph code [代码仓]
    IMPL[examples/payment-demo<br/>服务 + 单测]
    E2E[tests/e2e/api + browser<br/>Playwright 截图]
  end

  subgraph ci [GitLab CI]
    JOB[payment-demo-e2e.sh<br/>flow validate + pytest + Playwright]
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
| **§1 实现** | dev `spec` Scenario | `payment_service/`、REST API | — |
| **§2 能力验证** | dev spec（可选 TDD） | `tests/test_payment_service.py` | pytest §2 |
| **§3 PD E2E 脚本** | test `test.md` TC + PD ACC | `tests/e2e/api/*`、`tests/e2e/browser/*` | —（先写脚本） |
| **§4 执行 E2E** | 同上 | 全量 E2E | CI 同一套 |
| **§5 证据** | test `test.md`（test-evidence 对账） | **只提交结论**（Pipeline #、measured） | 全绿后才允许填 pass |

### 4.3 aiko-apply-dev 三阶段

| 阶段 | tasks | 做什么 | 门禁 |
| :--- | :--- | :--- | :--- |
| **A** | §1–§2 | 能力实现 + 可选 TDD | §1+§2 全部 `[x]` 后才进入 B |
| **B** | §3 | 读 test.md TC，写 PD 级 E2E 脚本 | 不混 task 级 TDD |
| **C** | §4–§5 | 跑 E2E + 回填 test-evidence 对账 | 全绿才可验收 / archive |

必读上下文（apply 时）：

| 来源 | 路径 | 用途 |
| :--- | :--- | :--- |
| PD ACC | `openspec/changes/<feature>/prd.md`（ACC 段） | 验收 predicate |
| 产品 E2E 设计 | `openspec/changes/<feature>/test.md`（TC-*） | TC-* / flow / verification |
| 测试证据对账 | `openspec/changes/<feature>/test.md`（ACC↔TC 证据段） | 跑通后回填 |

---

## 5. 各制品写什么、不写什么

| 制品 | 写 | 不写 |
| :--- | :--- | :--- |
| **PD `prd.md`** | VISION/GOAL/PERSONA/SCEN/REQ-*/业务可测 predicate（ACC-*）/GLOSS/ROLL/ALERT/SOP | HTTP 路径、表结构、Playwright 选择器 |
| **PD `prototype/`** | 前端工程原型（html/react/vue），辅助沟通验收 | 后端实现、最终生产代码 |
| **test `test.md`** | 端到端 flow、`automation: api \| browser`、TC trace ACC、ACC↔TC 证据对账 | capability 单点断言（归 dev TDD） |
| **dev `dev.md` / `spec.md`** | 方案/设计/任务（§1–§5）、Requirement / Scenario delta（trace REQ/ACC） | 重新定义 ACC（必须引用 PD） |
| **test-evidence（test.md 内）** | verdict、metric、measured、Pipeline / 运行环境 | 大段日志、PNG（放 Artifacts） |
| **arch `architecture.md`**（若有） | 分层/集成/边界、ARCH-/ADR-、NFR、降级、安全、可观测 | 替代 PD 验收或 test TC |

### 测试分层（单一真相源）

| 层 | 依据 | 粒度 | 放哪 |
| :--- | :--- | :--- | :--- |
| **产品验收** | PD `prd.md` ACC-* | 端到端业务场景 | `test.md` TC + E2E 脚本 |
| **能力 / TDD** | dev `spec` Scenario + `dev.md` 任务 | 单 API / 单模块 | 代码仓 `*Test.*`（§2，可选） |

---

## 6. Git 提交 vs CI Artifacts

| 内容 | 进 Git | 不进 Git |
| :--- | :--- | :--- |
| 四 lane 制品 + tasks 勾选 | ✓ | |
| 应用代码 + 单测 + E2E 脚本 | ✓ | |
| `test.md` test-evidence **结论**（measured、Pipeline #） | ✓（release） | |
| 截图 PNG、Playwright HTML、原始日志 | | ✓ → GitLab Job Artifacts |
| MR 评论内嵌图 | | ✓（GitLab upload 相对路径，可选） |

---

## 7. 企业分支模型（AI 模式）

主路径：**feature → develop → release → main**。AI 开发下 **业务 E2E 在 feature 合 develop 前必须绿**，develop 只做集成回归。

| 分支 | 制品 lane | 代码 | CI 期望 | test-evidence |
| :--- | :--- | :--- | :--- | :--- |
| **feature/** | DoR：ACC + TC 冻结 | §1–§2 + **§3–§4（L2 本 change E2E）** | flow validate + L1 单测 + **L2 E2E 子集** | draft 可选 |
| **develop** | 多 group 可并行 | 集成 | **L3 全量 E2E** | `pending` |
| **release/** | 冻结 ACC / TC | 只修缺陷 | L3 再跑 | **正式 pass** |
| **main** | archive → `specs/`（四子基线） | 发布基线 | 同 release | 与 release 一致 |

### MR 贴图 vs 企业主路径

| 模式 | 用途 | 脚本 |
| :--- | :--- | :--- |
| **企业主路径（AI）** | feature L2 E2E → develop L3 回归 → release 正式 evidence | `payment-demo-e2e.sh` + scope 变量 |
| **MR 贴图（可选）** | feature MR 上展示 L2 截图，辅助 Review | `post-mr-e2e-report.sh` |

MR 贴图仅在 **MR Pipeline**（`CI_MERGE_REQUEST_IID` 有值）触发；`main` 直 push 仍跑 E2E 并保留 Job Artifacts，但不发 MR 评论。详见 [examples/ci-mr-e2e-report/README.md](../examples/ci-mr-e2e-report/README.md)。

---

## 8. 生命周期时间线（AI 模式）

```text
T0  DoR               PD ACC + test TC + dev tasks + bundle/flow validate
T1  [tech/m/l] 架构   payment/architecture.md
T2  feature           §1–§2 实现 + §3 E2E 脚本 + §4 L2 E2E 绿（合 develop 前）
T3  develop 合入      L3 全量回归 E2E（抓跨 feature 集成问题）
T4  release           L3 再跑 + §5 test-evidence 正式 pass（test.md 对账）
T5  main + archive    openspec archive --group → specs/ 四子基线
```

### 验收门禁 checklist

- [ ] DoR：PD ACC + test TC + bundle resolve / flow validate 通过（**先于写代码**）
- [ ] feature：§1–§2 全 [x] → §3 脚本齐 → **§4 本 change ACC 的 L2 E2E 全绿**
- [ ] develop：**L3 全量 E2E 全绿** 才可开 release
- [ ] release：§5 更新 **正式** test-evidence（每条 ACC ≥ 1 evidence，test.md 对账）
- [ ] main：dev lane `ready-to-archive`，执行 `openspec archive --group`

---

## 9. payment 演示文件速查

| 意图 | 文件 |
| :--- | :--- |
| 产品验收标准 | `openspec/changes/payment/prd.md`（ACC 段） |
| E2E 用例设计 | `openspec/changes/payment/test.md`（TC-*） |
| 实施清单 | `openspec/changes/payment/dev.md`（任务段） |
| 能力契约 delta | `openspec/changes/payment/specs/<cap>/spec.md` |
| 验收结论对账 | `openspec/changes/payment/test.md`（ACC↔TC 证据段） |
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
| [aiko-pd-package](../.cursor/skills/aiko-pd-package/SKILL.md) | 起草 PD `prd.md` + prototype/ |
| [aiko-pd-to-arch](../.cursor/skills/aiko-pd-to-arch/SKILL.md) | PD → architecture.md（tech/m/l） |
| [aiko-pd-to-test](../.cursor/skills/aiko-pd-to-test/SKILL.md) | PD → test.md（TC 只读 ACC） |
| [aiko-pd-to-dev](../.cursor/skills/aiko-pd-to-dev/SKILL.md) | PD → dev.md + specs/<cap>/spec.md |
| [aiko-apply-dev](../.cursor/skills/aiko-apply-dev/SKILL.md) | 代码实施 + PD E2E 门禁 |
| [end-to-end-walkthrough.md](end-to-end-walkthrough.md) | 从 0 到 archive 的完整 walkthrough |
| [agile-tiers.md](agile-tiers.md) | change-type 分档 × lane 矩阵 |
| [openspec-ci.md](openspec-ci.md) | 本地 flow validate + CI 集成 |

---

## 11. 后续可扩展（未默认启用）

以下为企业 / AI 流程落地时的可选增强，当前 payment demo **未全部写入 CI rules**：

1. `.gitlab-ci.yml` 按分支差异化：`feature` 跑 L2 子集（`AIKO_E2E_SCOPE=acc:*` 或 `tc:*`），`develop`/`release` 跑 L3 全集
2. feature → develop 合并请求模板：勾选「§4 L2 E2E 已绿 + Pipeline 链接」
3. pre-archive Validator：release 分支上 `test.md` 内 test-evidence `status` 必须为 `pass`
4. `AIKO_GITLAB_TOKEN` 换长期 `glpat-` PAT（MR 贴图 / upload API）
5. `.gitignore` 排除 `examples/payment-demo/artifacts/`（若尚未忽略）
6. 更新 `aiko-apply-dev` skill：明确 feature 合 develop 前必须完成 §4（L2），§5 正式 evidence 仍留 release
