# 原子能力与可编排清单

> **本文只列「可独立开关、可自由组合」的编排原子**——用于设计 workflow profile（新功能 / 缺陷 / 文档 / 工程等）。
>
> **一体化模块**（内部步骤固定、不应拆进 profile 的）见 §2；**硬检验**（validate 跑起来后不可拆子项）见 §2.1。
>
> 总览图：[architecture-overview.md](architecture-overview.md) · 档位矩阵：[agile-tiers.md](agile-tiers.md)

---

## 1. 编排怎么读

```text
workflow profile  =  一种需求类型的完整编排（§5 五行 → config 五条）
                  =  change-type + lanes + sections + tests + gates + archive…
gitPath           =  Git 阶段 + 各 merge 边 gates（与需求类型正交）

例：workflowProfile: defect-xs  +  gitPath: saas-trunk
例：workflowProfile: new-feature-s  +  gitPath: enterprise

配置里每个可编排键必须能在编排注册表解析（§7「可解析性」）→ 未知键 validate ERROR。
```

**今天**：五种需求类型（§5 对照表）已写入 `openspec/config.yaml` → `aiko.workflowProfiles`；Git 路径用 `aiko.gitPaths` 正交组合。`./scripts/aiko-validate-workflow-config.sh` 校验 config SSOT；change 上 `workflowProfile` / `gitPath` 由 `workflow-profile` Validator 检查；`openspec new change` / `apply-metadata` **自动写入** workflowProfile。执行：`scripts/aiko-merge-gate.sh` / `scripts/aiko-workflow-run.sh` / `openspec aiko workflow run|merge-gate`。xs profile pipeline 跳过 e2e §3/4。**尚未实现**：CI job 从 config 自动生成。

---

## 2. 一体化模块（编排原子，勿拆）

以下整块启用或关闭，**不在 profile 里拆子步骤**。

| 模块 | 是什么 | 为何一体化 |
| :--- | :--- | :--- |
| **OpenSpec validate 引擎** | OpenSpec 原校验 + Aiko Validator 全量（flow 模式守流转，关格式类） | profile 只编排 **何时跑**（`ATOM-GATE-VALIDATE`）；跑起来后 **L0/L1 硬检验不可拆**（§2.1）；`AIKO_VALIDATORS` 仅本地调试 |
| **4 条 lane 制品集合** | PD（prd.md + prototype/）· Arch（architecture.md）· Dev（dev.md + specs/<cap>/spec.md）· Test（test.md） | 由 **`ATOM-CHANGE-TYPE`** 一次选定 lane 级开关，不按单文件编排 |
| **lane 整体文档单元** | 每条 lane 一份可读 Markdown（PD 另带 prototype/ 前端工程） | **整篇文档不可拆**；profile 不能只要 prd.md 的 REQ-FN 段、关 ACC 段；正文内的 ID 段（VISION/GOAL/REQ-FN/ACC/ARCH-/ADR-/TC-* 等）随 lane 整体启停 |
| **跨 lane 流转与归档单元** | 同 `feat` 的 PD / Arch? / Dev / Test 四条 lane | **`feat` 分组 + 下游 frontmatter `trace.upstream` + `archive --group` 不可拆**；有 trace 依赖的 lane **必须一起** 指向上游、一起 ready、一起 bulk-archive（见 §3.1 说明） |
| **pipeline 节点链** | dor→impl→…→ready | 启用 **`ATOM-PIPELINE`** 后顺序固定；可编排的是 **关 pipeline** 或 **关 §3/§4**，不是跳过中间 node |
| **AI Skill 层** | aiko-prd / aiko-apply-dev 等 | 给人/AI 的执行剧本，**不是**门禁原子 |
| **pre-commit hygiene 包** | trailing-whitespace / shellcheck / gitleaks | 装 hook 即一整包；编排只需 **`ATOM-HOOK-LOCAL`** 开/关 |
| **bootstrap** | `bootstrap-openspec.sh` | 环境准备，不属于业务 workflow profile |

### 2.1 硬检验（不可编排）

profile **可以**编排「某条 merge 边要不要跑 validate」；**不可以**编排「validate 跑起来后跳过 matrix / trace / scenario / 顺序等流转校验」。校验默认 `aiko.validation.mode: flow`——**关格式类**（entity-schema / perf-budget 等），**守流转类**（matrix / trace 闭环 / scenario-quality / coverage / 顺序）。分层如下：

```text
L0 平台硬检验     validate 一跑就必须过（与 profile 无关）
L1 条件硬检验     由 change-type / feat / 内容自动触发，仍不可 profile 关
L2 流程门禁       可编排：挂在哪条 merge 边、跑不跑（见 §3.3）
L3 工具行为       跨 lane 流转单元步骤不可拆，只编排触发时机（见 §3.1）
```

#### L0：始终硬检验

| 层 | 检验 | 入口 |
| :--- | :--- | :--- |
| **OpenSpec 原校验** | delta 段、Requirement/Scenario 结构、SHALL/MUST、段冲突等 | `openspec validate` 内置 |
| **Metadata gate** | `change-type` 必填；`tech` 禁含 PD lane；`status` 枚举 | `frontmatter` zod（`change-metadata.aiko.ts`） |
| **matrix** | change-type 选定后的 lane × change-type 制品集合 | Validator `matrix` |
| **trace** | 下游 frontmatter `trace.upstream` 的全路径、锚点、正文引用的上游 ID 必须存在 | Validator `trace` |
| **language** | UTF-8 NFC（ERROR） | Validator `language` |
| **scenario-quality** | 有 `specs/<cap>/spec.md` 时 Requirement↔Scenario、GIVEN/WHEN/THEN、名不重复 | Validator `scenario-quality` |
| **coverage / 顺序** | ACC↔TC 对账、REQ/ACC↔spec 引用、lane 产出顺序（PD→Arch→Dev→Test） | Validator `coverage` / `order` |

> **`ATOM-CHANGE-TYPE` 可编排**（选 xs/s/tech/m/l）；**change-type 一旦写入 frontmatter，matrix 按该档硬检**，不能 profile 里「s 档但跳过 VISION 缺失」。**flow 模式**下格式类校验（entity-schema / perf-budget）默认关闭，无法在 profile 里反向打开；流转类校验始终硬检。

#### L1：条件硬检验（自动触发，不可 profile 关）

| Validator | 启用条件 | ERROR 级要点 |
| :--- | :--- | :--- |
| **ssot** | 有 PD lane / Dev spec | EARS/Scenario 重复定义、术语/模型错位等 |
| **ai-constraints** | change 含 AI 能力声明 | fallback、AI 手动降级、禁公网 SaaS、内网部署、数据不出内网 |
| **nfr-acceptance-coverage** | 有 PD lane（prd.md 含 REQ-NFR） | NFR 引用的 ACC 必须存在 |
| **dev-coverage** | 有 Dev lane（spec.md）且 change-type 含 PD | prd.md 的 REQ-FN-* / ACC-* 须在 dev.md / spec.md 被引用 |
| **trace-closure** | 下游 lane 存在 | frontmatter `trace.upstream` 须指向已存在的上游文件，正文引上游 ID 不重写 | 
| **glossary-usage** | 有 PD lane + m/l | 未引用 GLOSS = INFO（软提示，非硬 ERROR） |
| **pipeline-gate** | dev.md 含 `aiko.pipeline` | tasks § ↔ pipeline node 一致（关 **`ATOM-PIPELINE`** 即不跑） |

#### 不属于硬检验（L2，可编排）

| 项 | 编排方式 |
| :--- | :--- |
| **pre-archive** | `ATOM-GATE-PREARCHIVE`；默认关，仅 `ready-to-archive` / `AIKO_PRE_ARCHIVE=1` |
| **整包 validate** | merge 边 gates 含不含 `validate` |
| **L1–L4 测试** | `ATOM-TST-*` |
| **requireReview 松紧** | `ATOM-ARCHIVE-STRICT` → `aiko.archive.requireReview` |
| **language 中文比例/空格** | INFO，review-log 可备注 |

明细与错误码：[validator-catalog.md](validator-catalog.md) §硬检验分层。

#### 2.2 两套「档位/流转」概念别混（change-type vs validation.mode）

| 概念 | 是什么 | 可编排？ | 文档 |
| :--- | :--- | :---: | :--- |
| **change-type（分档）** | xs / s / tech / m / l = **lane 级开关**，决定建哪几条 lane | 选档 = `ATOM-CHANGE-TYPE`（联动 `ATOM-LANE-*`） | `frontmatter` + `change-metadata.aiko.ts` |
| **validation.mode（校验模式）** | `flow`（守流转、关格式）/ 其他模式 | ❌ 一体化单元（§2 表）；profile 不能逐项开关流转校验 | `openspec/config.yaml` → `aiko.validation.mode` |
| **workflow vocabulary** | profile 里 `impl` / `validate` 等**对外键名** | 键名在 vocabulary 维护；**不是** workflow 原子能力本身 | `openspec/workflow-vocabulary.yaml` |

```text
workflowProfiles.sections: [impl]     ← vocabulary（配置怎么写）
        ↓
ATOM-SEC-1 / pipeline impl          ← atom（流程能力）
        ↓
change 里 specs/<cap>/spec.md        ← 行为契约 delta（Scenario GIVEN/WHEN/THEN，trace REQ/ACC）
        ↑ 整体文档规则来自
change-type matrix + flow 校验       ← lane 该不该有 + 流转闭环（非逐字段 schema）
```

---

## 3. 编排原子清单

图例：**✅** 已实现可配 · **🔜** 设计有、代码未实现

### 3.1 范围与 lane（OpenSpec）

| ID | 原子 | 开关什么 | 配置入口 |
| :--- | :--- | :--- | :---: |
| `ATOM-CHANGE-TYPE` | 分档 | xs / s / tech / m / l → 决定开哪几条 lane（lane × change-type 矩阵） | `frontmatter` → `change-type` |
| `ATOM-LANE-PD` | 产品 lane | 是否产出 `prd.md` + `prototype/`（s / m / l） | 建 `prd.md` |
| `ATOM-LANE-ARCH` | 架构 lane | 是否产出 `architecture.md`（m/l 或 tech） | 建 `architecture.md` |
| `ATOM-LANE-DEV` | 开发 lane | 是否产出 `dev.md` + `specs/<cap>/spec.md`（所有档都有） | 建 `dev.md` |
| `ATOM-LANE-TEST` | 测试 lane | 是否产出 `test.md`（s / m / l） | 建 `test.md` |

分档与 lane 对应关系：**只调 `ATOM-CHANGE-TYPE`**。`xs=仅 dev｜s=prd+dev+spec+test｜tech=arch+dev+spec+test（无 PD）｜m/l=全 lane`。不要单独编排 prd.md / architecture.md 等文件名。

#### feat 分组 / 流转 / Status — 不可拆，只编排「要不要」和「何时」

这三项**不是**可自由组合的独立原子；它们属于 **跨 lane 流转单元**（§2）的内部步骤。编排层只做两件事：

1. **要不要跨 lane 流转** — profile 里开了多条 `ATOM-LANE-*` 且存在 trace 依赖 → 必须走流转单元（不能只要 dev 归档、丢掉 test）
2. **何时建立 trace / 何时全员 ready / 何时 archive** — 挂在 workflow 阶段或 Git 合并边上

```text
┌─ 跨 lane 流转单元（有 PD+Test+Dev 等时整包启用，不可拆）──────────────┐
│  1. 各 lane 文件写同一 feat: <id>                   ← 约定，非可选拆分   │
│  2. 下游 frontmatter trace.upstream 全路径指向上游   ← 一次写齐，DoR 前   │
│  3. 各 lane status 独立字段，但 archive 前应全员一致 ← 见下表             │
│  4. openspec archive --group <feat>                 ← 四条 lane 一起进 specs/ │
└──────────────────────────────────────────────────────────────────────────┘
```

| 概念 | 能否拆编排 | profile 里怎么写 | 工具行为 |
| :--- | :---: | :--- | :--- |
| **`feat` 分组** | ❌ 与多 lane 交付绑定 | 有 ≥2 条 lane → **必须**同 feat | `trace` Validator 校验流转闭环 |
| **`trace.upstream`（下游 frontmatter）** | ❌ 全路径指向上游，正文不重写上游 ID | DoR 前一次写齐 | 不可只建 dev、不指向 prd.md |
| **`status` 生命周期** | ⚠️ 字段 per lane，**归档语义不可拆** | `ready-at: merge→main`（见下） | 单 lane 可 draft；**group archive 应全员 ready-to-archive** |
| **`archive --group`** | ❌ 整组一次 | `ATOM-ARCHIVE-GROUP` 挂在合 main 边 | PD/Arch/Dev/Test **一起** merge 进 `specs/` + 挪 `changes/archive/` |

**归档目的地（archive --group --group <feat> → merge 进 specs/）**

| 来源 lane | 归并目标 |
| :--- | :--- |
| 架构 architecture.md | `specs/architecture` |
| dev spec（specs/<cap>/spec.md） | `specs/capabilities` |
| 产品 prd.md | `specs/requirements` |
| 测试 test.md | `specs/test-baseline` |

归档后 change 目录移入 `changes/archive/`。

**`status` 怎么编排（不是 5 个独立开关）**

| 阶段 | 各 lane status（自然流转） | profile 关心的门禁 |
| :--- | :--- | :--- |
| 起草 | `draft` / `in-progress` | 无硬门禁 |
| 开发中 | `in-progress` | `ATOM-GATE-VALIDATE` |
| 合入前 | 可选 `in-review` → `approved` | `ATOM-ARCHIVE-STRICT` 为 true 时强制 |
| **归档前** | 同 feat **全部** `ready-to-archive` | `ATOM-GATE-PREARCHIVE` + `ATOM-ARCHIVE-GROUP` |

编排示例（enterprise 新功能）：

```text
# 多 lane 交付 → 流转单元自动启用（不是额外勾选 ATOM-FLOW）
ATOM-LANE-PD + ATOM-LANE-TEST + ATOM-LANE-DEV
→ trace: at-dor                    # DoR：下游 frontmatter trace.upstream 写齐
→ … 实施 …
→ MRG-RELEASE-MAIN 或 MRG-FEATURE-MAIN:
     gates: …, pre-archive          # 检查各 lane ready + evidence
     archive-group                   # archive --group，四条 lane 一起
```

**xs 单 dev lane、无流转依赖**：不启用流转单元；无 upstream trace；`status: ready-to-archive` 后可单 lane archive（rarely 用于 demo）。

---

### 3.2 实施阶段（tasks §，可与 pipeline 解耦）

| ID | 原子 | profile 键 | 开关什么 | 典型跳过场景 |
| :--- | :--- | :--- | :--- | :--- |
| `ATOM-SEC-1` | §1 实现 | `impl` | capability 代码 | 几乎总是开 |
| `ATOM-SEC-2` | §2 TDD | `tdd` | 单测 / unit 测试 | 纯文档、无代码 |
| `ATOM-SEC-3` | §3 E2E 脚本 | `e2e-gen` | 生成 tests/e2e | xs、无 ACC |
| `ATOM-SEC-4` | §4 跑 E2E | `e2e-run` | 执行 E2E / change-e2e | xs、tech 无行为变更 |
| `ATOM-SEC-5` | §5 证据 | `evidence` | test-evidence + review-log | feature 可延后到 release |

| ID | 原子 | 开关什么 | 配置入口 |
| :--- | :--- | :--- | :---: |
| `ATOM-PIPELINE` | 流程门禁 | dev.md 启用 `aiko.pipeline` + `pipeline-gate` | `frontmatter` → `aiko.pipeline` |
| `ATOM-E2E-BIND` | E2E 脚本绑定 | advance 到 e2e_run 时跑哪条脚本 | `aiko.pipeline.e2e-gate`（推荐）或 `demo` |

启用 `ATOM-PIPELINE` 时，§ 勾选必须与 node 一致；**不能**在 profile 里只开 pipeline 不开 §4。

---

### 3.3 门禁（Gates）

| ID | 原子 | 开关什么 | 入口 |
| :--- | :--- | :--- | :---: |
| `ATOM-GATE-VALIDATE` | 何时跑 validate | 触发 OpenSpec 原校验 + Aiko flow 全量；**内部 L0/L1 硬检验不可拆** | `./scripts/aiko-validate.sh` |
| `ATOM-GATE-PIPELINE` | 流程一致性 | tasks § ↔ pipeline node（随 `ATOM-PIPELINE`） | `pipeline-gate` Validator |
| `ATOM-GATE-PREARCHIVE` | 归档前检查 | tasks 勾完、evidence 等 | `status: ready-to-archive` 或 `AIKO_PRE_ARCHIVE=1` |
| `ATOM-GATE-CI-MIN` | CI 流程下限 | node ≥ 某值（如 e2e_run） | `check-pipeline-gate.sh --min-node` |

`AIKO_VALIDATORS=matrix,trace` 仅**本地调试**子集，**不是** workflow profile 能力。

---

### 3.4 测试层（与 § 对应，可独立组合）

| ID | 原子 | profile 键 | 防什么 | 与 § 关系 | 状态 |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `ATOM-TST-L1` | 能力/TDD | `unit` | 单点逻辑错 | `impl` / `tdd` | ✅ |
| `ATOM-TST-L2` | 本 change E2E | `change-e2e` | ACC 业务链路错 | `e2e-run` | ✅ |
| `ATOM-TST-L3` | 集成回归 | `integration` | 多 change/多 feat 集成错 | 挂在**某个合并边**（见 §3.7） | 📋 |
| `ATOM-TST-L4` | 发布证据 | `release` | 无正式签收 | `evidence` | ✅ |
| `ATOM-TST-SCOPE` | E2E 子集 | feature 只跑部分 TC/ACC | env `AIKO_E2E_SCOPE` | 🔜 |

L2 执行体：`ATOM-E2E-BIND` 指向的 `scripts/ci/*-e2e.sh`（每 demo 一条脚本，**不是**编排原子，是绑定目标）。test.md 里的 `TC-*` 引 ACC，并做 ACC↔TC 证据对账。

---

### 3.5 执行面（本地 / 远端）

| ID | 原子 | 开关什么 | 入口 |
| :--- | :--- | :--- | :---: |
| `ATOM-HOOK-LOCAL` | 本地 pre-commit | commit 时 hygiene + 条件 validate | 装/不装 `.pre-commit-config.yaml` |
| `ATOM-CI-VALIDATE` | 远端制品门禁 | MR/主干 validate | GitHub/GitLab workflow |
| `ATOM-CI-E2E` | 远端 E2E | 跑指定 e2e 脚本 + 可选 pipeline check | 功能流水线 / 本地 `aiko-merge-gate.sh`（**不在** `.gitlab-ci.yml`） |

---

### 3.6 归档

| ID | 原子 | 开关什么 | 入口 |
| :--- | :--- | :--- | :---: |
| `ATOM-ARCHIVE-GROUP` | 整组归档 | PD/Arch/Dev/Test → merge 进 `specs/`（architecture / capabilities / requirements / test-baseline）+ 移 `changes/archive/` | `openspec archive --group <feat>` / bulk-archive skill |
| `ATOM-ARCHIVE-STRICT` | 归档前 review | 是否强制 status 检查 | `openspec/config.yaml` → `aiko.archive.requireReview` |

---

### 3.7 Git 路径（项目级，可编排）

**Git 分支序列不是全局固定的**。`feature→develop→release→main` 只是 **enterprise 默认 profile**；SaaS 可能 `feature→main`，小团队可能 `feature→develop→main`，hotfix 可能 `hotfix→release→main`。

编排分两层：

1. **阶段原子**：本项目是否使用某类分支角色
2. **合并边原子**：允许哪条 `A→B` 合入，以及该边上挂哪些门禁/测试原子

#### 阶段原子（选哪些分支角色存在）

| ID | 原子 | 含义 | 典型项目 |
| :--- | :--- | :--- | :--- |
| `ATOM-STG-FEATURE` | 功能分支 | 单 change / 单 MR 开发 | 几乎都有 |
| `ATOM-STG-DEVELOP` | 集成分支 | 多 feature 汇集、跑 L3 | 企业 monorepo；**SaaS 常关** |
| `ATOM-STG-RELEASE` | 发布分支 | 冻结、填 L4 evidence | 有版本火车时开 |
| `ATOM-STG-MAIN` | 发布基线 | 对外可发布 + bulk-archive | 几乎都有 |
| `ATOM-STG-HOTFIX` | 热修分支 | 紧急补丁通道 | 可选 |

#### 合并边原子（每条边单独配门禁）

合并边 ID 格式：`ATOM-MRG-<from>-<to>`（from/to = feature | develop | release | main | hotfix）。

每条边在 profile 里声明 **gates 列表**（从 §3.3 / §3.4 的原子里挑）：

| 合并边 | enterprise 默认 gates | 说明 |
| :--- | :--- | :--- |
| `ATOM-MRG-FEATURE-DEVELOP` | validate, pipeline?, **L2**, CI-E2E | 无 develop 则**删掉此边** |
| `ATOM-MRG-DEVELOP-RELEASE` | validate, trace, **L3**, CI-E2E | 无 release 则跳过 |
| `ATOM-MRG-RELEASE-MAIN` | **L4**, pre-archive, archive-group | |
| `ATOM-MRG-FEATURE-MAIN` | validate, **L2**, **L3**, L4?, CI-E2E | **SaaS 常见**：develop/release 都关，门禁叠在此边 |
| `ATOM-MRG-HOTFIX-RELEASE` | validate, L1, L2? | hotfix _profile |
| `ATOM-MRG-HOTFIX-MAIN` | validate, L1, L2?, L4? | 小团队直合 main |

**要点**：

- **同一测试层（如 L2）挂在哪条合并边**，由 profile 决定，不是写死在 develop。
- **不同需求类型**（§5）可以共用同一 Git 路径，但 **合并边 gates 不同**（缺陷 xs 在 `MRG-*-MAIN` 上可能只要 validate+L1）。
- **today**：合并边与 gates 靠文档 + 人工 MR 规则 + CI rules 模拟；**尚无** config enforce。

#### 预设 Git 路径（profile 快捷名，目标 config）

| profile 名 | 阶段 | 路径 |
| :--- | :--- | :--- |
| `git-enterprise` | F+D+R+M | feature → develop → release → main |
| `git-saas-trunk` | F+M | feature → main（无 develop/release） |
| `git-simple` | F+D+M | feature → develop → main（无 release） |
| `git-hotfix` | H+R+M | hotfix → release → main |

---

## 4. 我们「可编排」有什么（汇总）

**共 24+ 个 OpenSpec/门禁/测试原子**（§3.1–§3.6）+ **Git 阶段/合并边原子**（§3.7，组合数随项目而定）+ **8 类一体化模块**（§2）。

| 维度 | 可编排项 |
| :--- | :--- |
| **做什么** | `ATOM-CHANGE-TYPE` + 四个 `ATOM-LANE-*` 任意组合 |
| **怎么串 lane** | 多 lane 时 **跨 lane 流转单元**（feat + trace.upstream 一体）；不单列 ATOM-FLOW/TRACE |
| **怎么实施** | `ATOM-SEC-1`…`5` 任意子集 + 可选 `ATOM-PIPELINE` |
| **怎么验** | `ATOM-TST-L1`…`L4` 任意子集 + `ATOM-E2E-BIND` |
| **怎么拦** | 四个 `ATOM-GATE-*` + 两个 `ATOM-CI-*` + 可选 `ATOM-HOOK-LOCAL` |
| **怎么走 Git** | `ATOM-STG-*` 选分支角色 + `ATOM-MRG-*` 每条边绑 gates |
| **怎么收尾** | 各 lane `status` 自然流转；合 main 边 `pre-archive` + **`ATOM-ARCHIVE-GROUP`（整组）** |

**不能编排**：

- validate 内部的 **L0/L1 硬检验**（§2.1）；`AIKO_VALIDATORS` 子集仅调试
- `aiko.validation.mode: flow` 下流转类校验逐项开关（matrix / trace 闭环 / scenario-quality / coverage / 顺序）
- 跨 lane 流转单元步骤（feat 分组 / trace.upstream 成对 / archive --group）
- profile / git-path merge-gates 的 **config enforce**（`aiko-merge-gate.sh` / `aiko-workflow-run.sh`）
- `ATOM-TST-SCOPE`（E2E 子集）
- pipeline 启用后裁剪 node 链
- CI job 从 config 按 merge 边自动生成（**.gitlab-ci.yml 仅工程级 validate**；功能 gates 走 merge-gate 脚本）

---

## 5. 需求类型 = workflowProfile（要配出来）

**一行结论**：图里每一行需求类型 → `aiko.workflowProfiles.<name>` 一条配置；change 建 lane 时声明 `workflowProfile: <name>`（目标字段，today 人工对照 §5）。

| 需求（产品说法） | profile 键 | change-type | lanes | 流转 | 典型 sections / tests |
| :--- | :--- | :---: | :--- | :---: | :--- |
| **新功能 s** | `new-feature-s` | s | PD+Dev+Test | ✅ | 全套 / unit→release |
| **缺陷 xs** | `defect-xs` | xs | Dev | ❌ | impl+tdd / unit |
| **文档** | `docs-chore` | — | 无 change | ❌ | — / — |
| **重构 tech** | `refactor-tech` | tech | Arch+Dev | ❌ | impl+tdd (+e2e*) / unit (+change-e2e) |
| **战略 l** | `strategy-l` | l | 四 lane 全开 | ✅ | 全套 / unit→release |

**正交组合**：同一 `workflowProfile` 可配不同 `gitPath`（enterprise / saas-trunk）。例：`new-feature-s` + `git-enterprise` vs `new-feature-s` + `git-saas-trunk`。

**硬检验（§2.1）不进 profile**——五种类型差别只在：开哪些 lane、跑哪些 SEC/TST/门禁、挂哪条 merge 边、是否整组归档。

### 5.1 `new-feature-s`（新功能 s）

```yaml
# aiko.workflowProfiles.new-feature-s（目标 config，见 §7 完整示例）
change-type: s
lanes: [pd, dev, test]          # → 跨 lane 流转单元 + trace: at-dor
sections: [impl, tdd, e2e-gen, e2e-run, evidence]
tests: [unit, change-e2e, integration, release]
gates: [validate, pipeline, ci-e2e]
trace: at-dor
ready-at: merge-to-main
archive: group
# gitPath: enterprise | saas-trunk（见 aiko.gitPaths）
```

enterprise：`MRG-FEATURE-DEVELOP` → change-e2e；`MRG-DEVELOP-RELEASE` → integration+trace 复检；`MRG-RELEASE-MAIN` → release+pre-archive+archive-group。
saas-trunk：门禁叠在 `MRG-FEATURE-MAIN`。

### 5.2 `defect-xs`（缺陷 xs）

```yaml
change-type: xs
lanes: [dev]
sections: [impl, tdd]
tests: [unit]
gates: [validate]
# 无 pipeline / e2e-gen… / change-e2e+ / 跨 lane 流转
```

merge 边示例：`MRG-FEATURE-MAIN` → `[validate, unit]`。

### 5.3 `docs-chore`（文档）

```yaml
# 常无 OpenSpec change；改 openspec/ 规则时挂 validate
lanes: []
gates: [hook-local]             # 可选；改 openspec 时加 validate
```

无 ATOM-LANE-* / PIPELINE / TST-* / 流转单元。

### 5.4 `refactor-tech`（重构 tech）

```yaml
change-type: tech
lanes: [arch, dev]              # 无 PD lane
sections: [impl, tdd]           # 外部行为变时扩展 e2e-gen, e2e-run + tests: [change-e2e]
tests: [unit]
gates: [validate]
pipeline: optional
```

### 5.5 `strategy-l`（战略 l）

```yaml
change-type: l
lanes: [pd, arch, dev, test]    # → 跨 lane 流转单元
sections: [impl, tdd, e2e-gen, e2e-run, evidence]
tests: [unit, change-e2e, integration, release]
gates: [validate, pipeline, ci-e2e]
trace: at-dor
ready-at: merge-to-main
archive: group
# 通常 gitPath: enterprise
```

---

## 6. 快速对照（= §5 配置索引）

| 需求 | profile 键 | change-type | lanes | sections / tests | Git 路径（示例） | 合 main 前 gates |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| 新功能 s | `new-feature-s` | s | PD+Dev+Test | 全套 / unit→release | enterprise 或 saas-trunk | release+archive-group |
| 缺陷 xs | `defect-xs` | xs | Dev | impl+tdd / unit | 任意 | validate+unit |
| 文档 | `docs-chore` | — | — | — | chore→develop/main | hook-local 或 validate |
| 重构 tech | `refactor-tech` | tech | Arch+Dev | impl+tdd (+e2e*) | 同项目 gitPath | 按边配置 |
| 战略 l | `strategy-l` | l | 全开 | 全套 / unit→release | 通常 enterprise | 同 5.1 |

---

## 7. 配置 SSOT（`openspec/config.yaml`）

**编排终态**：产品选需求类型 → 读 `workflowProfiles.<name>` → 再选 `gitPaths.<name>` → 工具按配置建 lane、挂 merge 门禁、跑 sections/tests。

#### 配置枚举（不用数字）

`workflowProfiles` 与 `gitPaths.merges` **统一用语义键**，与 §3.2 / §3.4 的 `profile 键` 列、`aiko.pipeline.node` 对齐：

| 字段 | 合法枚举 | 对应 ATOM | pipeline node |
| :--- | :--- | :--- | :--- |
| `sections[]` | `impl` | `ATOM-SEC-1` | `impl` |
| | `tdd` | `ATOM-SEC-2` | `tdd` |
| | `e2e-gen` | `ATOM-SEC-3` | `e2e_gen` |
| | `e2e-run` | `ATOM-SEC-4` | `e2e_run` |
| | `evidence` | `ATOM-SEC-5` | `evidence` |
| `tests[]` | `unit` | `ATOM-TST-L1` | — |
| | `change-e2e` | `ATOM-TST-L2` | — |
| | `integration` | `ATOM-TST-L3` | — |
| | `release` | `ATOM-TST-L4` | — |
| `gates[]` / merge 边 | `validate`, `pipeline`, `ci-e2e`, `hook-local`, `trace`, `pre-archive`, `archive-group` | §3.3 | — |
| | `unit`, `change-e2e`, `integration`, `release` | 同上 tests | — |

**禁止**在 config 里写 `sec: [1,2,3]`、`tst: [L1,L2]`——数字 / L 层编号只保留在文档 ATOM ID 与 oral 讨论里。

#### 可解析性（编排键必须注册、找得到）

**原则**：`workflowProfiles` / `gitPaths` 里出现的每一个可编排值，都必须能解析到 **已有 SSoT**；解析失败 = **配置 ERROR**。

**不要**在脚本里写死 change-type / lane / pipeline 枚举——从以下来源 **聚合**（[`scripts/lib/workflow-atom-registry.mjs`](../scripts/lib/workflow-atom-registry.mjs) 的 `loadWorkflowRegistry()`）：

| 配置字段 | 聚合来源 | 说明 |
| :--- | :--- | :--- |
| `change-type` | `openspec/schemas/*/schema.yaml` → `artifacts[].changeTypes` 键 | 与 `change-metadata.aiko.ts` 一致 |
| `lanes[]` | 同上 schema 的 `lane:` | pd/arch/dev/test ↔ prd.md / architecture.md / dev.md / test.md |
| `lanes[]` 与 change-type 对齐 | `feature-bundle.ts` → `PROFILE_ROLES_BY_TIER`（编译 dist） | s 档必须是 pd+dev+test 等 |
| `sections[].pipelineNode` | `pipeline-state.ts` → `PIPELINE_NODE_ORDER`（编译 dist） | vocabulary 里的 node 必须存在 |
| `sections` / `tests` / `gates` 键名 | [`openspec/workflow-vocabulary.yaml`](../openspec/workflow-vocabulary.yaml) | **仅** profile 对外键名 + atom/entry 映射 |
| `gitStages` | workflow-vocabulary.yaml | Git 分支角色（无 schema 对应） |
| **validation.mode** | `openspec/config.yaml` → `aiko.validation.mode` | `flow` 守流转、关格式；**不可编排**；`loadWorkflowRegistry` 校验模式合法 |

```text
workflow-vocabulary.yaml     schema.yaml (lane / change-type)     config.yaml (validation.mode)
         \                            |                                    /
          \________ loadWorkflowRegistry() _____________________________/
                              |
                    validateWorkflowConfig(profile, gitPath)
                              +
                    flow 校验（trace.upstream 悬空 → ERROR）
```

新增可编排键：**先**在对应 SSoT 加定义（schema / pipeline / vocabulary），**再**写 workflowProfiles；删节点则 vocabulary 与 config 同步删。

```text
config 键          →  聚合注册表                    →  运行时
sections: impl     →  vocabulary + PIPELINE_NODE    →  tasks §1 + pipeline node impl
lanes: pd          →  schema lane + PROFILE_ROLES     →  建 prd.md
gates: validate    →  vocabulary.entry                →  scripts/aiko-validate.sh
```

| 校验时机 | 检查什么 | 失败行为 |
| :--- | :--- | :--- |
| **改 config** | 未知键 / lanes 与 change-type 不符 / pipelineNode 悬空 | `./scripts/aiko-validate-workflow-config.sh` ERROR |
| **建 change** | `workflowProfile` / `gitPath` 引用存在 | validate change ERROR（P0） |
| **跑 gate** | vocabulary 中 `entry` 可执行 | CI 报未注册 |

**硬检验（§2.1）不进 workflowProfiles**——validate 引擎内部 Validator 由 `aiko.validation.mode: flow` 统开。

| 优先级 | 能力 | 解锁 |
| :---: | :--- | :--- |
| P0 | **`aiko.workflowProfiles`**（§5 五行）+ **`aiko.gitPaths`** | 需求类型声明式配置 + Git 正交组合 |
| P0 | **`validateWorkflowConfig`** + CI 挂接 | 未知编排键 / 非法 merge 边 / 悬空 profile 引用 → ERROR |
| P0 | change 元数据 `workflowProfile` / `gitPath` | 新建 change 自动继承 profile |
| P0 | `aiko.demos` 注册表 | `ATOM-E2E-BIND` / `ATOM-CI-E2E` 零复制 CI |
| P1 | merge-gate enforce | MR/CI 按 profile 配置的 gates 拒绝合入 |
| P1 | `ATOM-TST-SCOPE` 实现 | feature 上 L2 子集 |
| P1 | pipeline 路径模板 | xs 启用 PIPELINE 但跳过 SEC-3/4 |
| P2 | `aiko workflow run <profile>` | 按 profile 调原子脚本 |

```yaml
# 目标形态（未实现）— 写入 openspec/config.yaml
# 详见 docs/atomic-capabilities.md §5 / §7
aiko:
  project:
    defaultGitPath: saas-trunk     # 未指定 gitPath 时的默认

  validation:
    mode: flow                     # 守流转（matrix/trace/scenario/coverage/顺序），关格式（entity-schema/perf-budget）

  workflowProfiles:
    new-feature-s:                 # 新功能 s
      change-type: s
      lanes: [pd, dev, test]
      trace: at-dor
      sections: [impl, tdd, e2e-gen, e2e-run, evidence]
      tests: [unit, change-e2e, integration, release]
      gates: [validate, pipeline, ci-e2e]
      ready-at: merge-to-main
      archive: group

    defect-xs:                     # 缺陷 xs
      change-type: xs
      lanes: [dev]
      sections: [impl, tdd]
      tests: [unit]
      gates: [validate]

    docs-chore:                    # 文档
      lanes: []
      gates: [hook-local]          # 改 openspec/ 时在 merge 边加 validate

    refactor-tech:                 # 重构 tech
      change-type: tech
      lanes: [arch, dev]
      sections: [impl, tdd]
      tests: [unit]
      gates: [validate]
      pipeline: optional

    strategy-l:                    # 战略 l
      change-type: l
      lanes: [pd, arch, dev, test]
      trace: at-dor
      sections: [impl, tdd, e2e-gen, e2e-run, evidence]
      tests: [unit, change-e2e, integration, release]
      gates: [validate, pipeline, ci-e2e]
      ready-at: merge-to-main
      archive: group

  gitPaths:
    enterprise:
      stages: [feature, develop, release, main]
      merges:
        feature→develop: [validate, pipeline, change-e2e, ci-e2e]
        develop→release:  [validate, trace, integration, ci-e2e]
        release→main:     [release, pre-archive, archive-group]
    saas-trunk:
      stages: [feature, main]
      merges:
        feature→main: [validate, pipeline, change-e2e, integration, ci-e2e, archive-group]
```

**用法（目标）**：

```yaml
# openspec/changes/my-feature/dev.md（frontmatter）
change-type: s
workflowProfile: new-feature-s    # ← 选需求类型 = 选 profile
gitPath: saas-trunk               # ← 与 workflow 正交
feat: my-feature
trace:
  upstream:                        # ← 下游全路径指向上游，正文引上游 ID 不重写
    - ../my-feature/prd.md
```

---

## 8. 相关文档

| 文档 | 何时读 |
| :--- | :--- |
| [validator-catalog.md](validator-catalog.md) | 要调 `AIKO_VALIDATORS` 子集 / 看 flow 模式守哪些校验时 |
| [pipeline-state.md](pipeline-state.md) | 启用 `ATOM-PIPELINE` 后的 node 细节 |
| [artifact-ci-branch-integration.md](artifact-ci-branch-integration.md) | **enterprise 默认** merge×gates；其他路径见本文 §3.7 |
| [openspec-ci.md](openspec-ci.md) | `ATOM-HOOK-LOCAL` / `ATOM-CI-*` 安装 |

---

## 维护说明

- **只增删 §3 可编排原子**；feat 流转 / trace.upstream / group-archive 变更改 §2 与 §3.1；硬检验分层改 §2.1 与 [validator-catalog.md](validator-catalog.md)。
- 新增 workflow profile：**先** SSoT（schema / vocabulary / feature-bundle）→ config → §5/§6。
