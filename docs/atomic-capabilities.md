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
                  =  tier + packages + sections + tests + gates + bundle/archive…
gitPath           =  Git 阶段 + 各 merge 边 gates（与需求类型正交）

例：workflowProfile: defect-xs  +  gitPath: saas-trunk
例：workflowProfile: new-feature-s  +  gitPath: enterprise

配置里每个可编排键必须能在编排注册表解析（§7「可解析性」）→ 未知键 validate ERROR。
```

**今天**：五种需求类型（§5 对照表）已写入 `openspec/config.yaml` → `aiko.workflowProfiles`；Git 路径用 `aiko.gitPaths` 正交组合。`./scripts/aiko-validate-workflow-config.sh` 校验 config SSOT；change 上 `workflowProfile` / `gitPath` 由 `workflow-profile` Validator 检查；`openspec new change` / `bundle apply-metadata` **自动写入** workflowProfile。执行：`scripts/aiko-merge-gate.sh` / `scripts/aiko-workflow-run.sh` / `openspec aiko workflow run|merge-gate`。xs profile pipeline 跳过 e2e §3/4。**尚未实现**：CI job 从 config 自动生成。

---

## 2. 一体化模块（编排原子，勿拆）

以下整块启用或关闭，**不在 profile 里拆子步骤**。

| 模块 | 是什么 | 为何一体化 |
| :--- | :--- | :--- |
| **OpenSpec validate 引擎** | OpenSpec 原校验 + Aiko Validator 全量（含 `entity-schema`） | profile 只编排 **何时跑**（`ATOM-GATE-VALIDATE`）；跑起来后 **L0/L1 硬检验不可拆**（§2.1）；`AIKO_VALIDATORS` 仅本地调试 |
| **19 个制品集合** | PD 10 + Arch 3 + Dev 4 + Test 2 | 由 **`ATOM-TIER`** 一次选定，不按单文件编排 |
| **Entity Schema 单元** | `openspec/schemas/<lane>/entities/*.yaml` + `entity-schema` Validator + Workbench 渲染 | **定义 / 实例 / 展示三件套不可拆**；profile 不能关 enum 校、开 table 校；详见 [entity-schema.md](entity-schema.md) |
| **Group 交付与归档单元** | 同 `group` 的 PD / Arch? / Test / Dev 四套 | **`group` 字段 + `openspec bundle` + `archive --group` 不可拆**；有依赖关系的包**必须一起** resolve 引用、一起 ready、一起 bulk-archive（见 §3.1 说明） |
| **pipeline 节点链** | dor→impl→…→ready | 启用 **`ATOM-PIPELINE`** 后顺序固定；可编排的是 **关 pipeline** 或 **关 §3/§4**，不是跳过中间 node |
| **AI Skill 层** | aiko-pd-package / aiko-apply-dev 等 | 给人/AI 的执行剧本，**不是**门禁原子 |
| **pre-commit hygiene 包** | trailing-whitespace / shellcheck / gitleaks | 装 hook 即一整包；编排只需 **`ATOM-HOOK-LOCAL`** 开/关 |
| **bootstrap** | `bootstrap-openspec.sh` | 环境准备，不属于业务 workflow profile |

### 2.1 硬检验（不可编排）

profile **可以**编排「某条 merge 边要不要跑 validate」；**不可以**编排「validate 跑起来后跳过 matrix / trace / 结构校验等子项」。分层如下：

```text
L0 平台硬检验     validate 一跑就必须过（与 profile 无关）
L1 条件硬检验     由 schema / tier / group / 内容自动触发，仍不可 profile 关
L2 流程门禁       可编排：挂在哪条 merge 边、跑不跑（见 §3.3）
L3 工具行为       Group 单元步骤不可拆，只编排触发时机（见 §3.1）
```

#### L0：始终硬检验

| 层 | 检验 | 入口 |
| :--- | :--- | :--- |
| **OpenSpec 原校验** | delta 段、Requirement/Scenario 结构、SHALL/MUST、段冲突等 | `openspec validate` 内置 |
| **Metadata gate** | `schema` / `change-type` 必填；`tech` 禁 `pd-driven`；`status` 枚举 | `.openspec.yaml` zod（`change-metadata.aiko.ts`） |
| **matrix** | 档位选定后的 19×5 制品集合 | Validator `matrix` |
| **trace** | 引用文件、锚点、裸 ID 必须存在 | Validator `trace` |
| **language** | UTF-8 NFC（ERROR） | Validator `language` |
| **id-uniqueness** | 同 change 内 yaml `id:` 不重复 | Validator `id-uniqueness` |
| **scenario-quality** | 有 `specs/` 时 Requirement↔Scenario、GWT、名不重复 | Validator `scenario-quality` |
| **entity-schema** | 制品配置了 `entitySchema` 时：`## ID` + yaml 块字段 type/tier/enum 等 | Validator `entity-schema` + `entities/*.yaml`；见 [entity-schema.md](entity-schema.md) |

> **`ATOM-TIER` 可编排**（选 xs/s/m/l）；**档位一旦写入 `.openspec.yaml`，matrix 按该档硬检**，不能 profile 里「s 档但跳过 vision 缺失」。**Entity Schema 的 field tier（core/extended/full）** 随 change 的 `scale` 自动联动，同样不可在 profile 里拆字段级开关。

#### L1：条件硬检验（自动触发，不可 profile 关）

| Validator | 启用条件 | ERROR 级要点 |
| :--- | :--- | :--- |
| **ssot** | pd-driven / spec-driven | EARS/Scenario 重复定义、术语/模型错位等 |
| **perf-budget** | pd-driven / spec-driven | metric 五字段、target 谓词、延迟/准确率方向 |
| **ai-constraints** | change 含 AI 能力声明 | fallback、禁公网 LLM、内网部署、DATA isolation |
| **nfr-acceptance-coverage** | pd-driven | NFR 引用的 ACC 必须存在 |
| **dev-coverage** | spec-driven 且未声明 `aiko.pd-package: none` | PD 的 REQ-FN-* / ACC-* 须在 dev 包被引用 |
| **bundle-references** | 有 `group:` 字段 | references 须与 feature-bundle 模板一致（Group 单元） |
| **glossary-usage** | pd-driven + m/l | 未引用 GLOSS = INFO（软提示，非硬 ERROR） |
| **pipeline-gate** | dev 包含 `aiko.pipeline` | tasks § ↔ pipeline node 一致（关 **`ATOM-PIPELINE`** 即不跑） |

#### 不属于硬检验（L2，可编排）

| 项 | 编排方式 |
| :--- | :--- |
| **pre-archive** | `ATOM-GATE-PREARCHIVE`；默认关，仅 `ready-to-archive` / `AIKO_PRE_ARCHIVE=1` |
| **整包 validate** | merge 边 gates 含不含 `validate` |
| **L1–L4 测试** | `ATOM-TST-*` |
| **requireReview 松紧** | `ATOM-ARCHIVE-STRICT` → `aiko.archive.requireReview` |
| **language 中文比例/空格** | INFO，review-log 可备注 |

明细与错误码：[validator-catalog.md](validator-catalog.md) §硬检验分层。

#### 2.2 三个「Schema」别混（workflow  vs  entity）

| 概念 | 是什么 | 可编排？ | 文档 |
| :--- | :--- | :---: | :--- |
| **OpenSpec schema** | `pd-driven` / `spec-driven` 等 lane 工作流 + 制品清单 | 选 lane = `ATOM-PKG-*` + `ATOM-TIER` | `openspec/schemas/*/schema.yaml` |
| **Entity Schema** | 每个制品内 `## ID + yaml` **怎么写、怎么校、怎么显** | ❌ 一体化单元（§2 表） | [entity-schema.md](entity-schema.md) |
| **workflow vocabulary** | profile 里 `impl` / `validate` 等**对外键名** | 键名在 vocabulary 维护；**不是** workflow 原子能力本身 | `openspec/workflow-vocabulary.yaml` |

```text
workflowProfiles.sections: [impl]     ← vocabulary（配置怎么写）
        ↓
ATOM-SEC-1 / pipeline impl          ← atom（流程能力）
        ↓
change 里 requirements.mdx 的 yaml   ← entity 实例（业务值）
        ↑ 字段规则来自
entities/requirements.yaml          ← Entity Schema（定义，非实例）
```

---

## 3. 编排原子清单

图例：**✅** 已实现可配 · **🔜** 设计有、代码未实现

### 3.1 范围与包（OpenSpec）

| ID | 原子 | 开关什么 | 配置入口 |
| :--- | :--- | :--- | :---: |
| `ATOM-TIER` | 档位 | xs / s / tech / m / l → 决定写哪些制品（19×5 矩阵） | `.openspec.yaml` → `change-type` |
| `ATOM-PKG-PD` | 产品包 | 是否建 `*-pd` change | 建目录 + `schema: pd-driven` |
| `ATOM-PKG-ARCH` | 架构包 | 是否建 `*-arch` change（m/l 或 tech） | 建目录 + `schema: arch-driven` |
| `ATOM-PKG-TEST` | 测试包 | 是否建 `*-test` change | 建目录 + `schema: test-driven` |
| `ATOM-PKG-DEV` | 开发包 | 是否建 dev change | 建目录 + `schema: spec-driven` |

档位与制品对应关系：**只调 `ATOM-TIER`**，不要单独编排 vision / requirements 等文件名。

#### Group / Bundle / Status — 不可拆，只编排「要不要」和「何时」

这三项**不是**可自由组合的独立原子；它们属于 **Group 交付单元**（§2）的内部步骤。编排层只做两件事：

1. **要不要 Group 交付** — profile 里选了几个 `ATOM-PKG-*` 且存在 trace 依赖 → 必须走 Group 单元（不能只要 dev 归档、丢掉 test-pd）
2. **何时跑 bundle / 何时全员 ready / 何时 archive** — 挂在 workflow 阶段或 Git 合并边上

```text
┌─ Group 交付单元（有 PD+Test+Dev 等时整包启用，不可拆）──────────────┐
│  1. 各包 .openspec.yaml 写同一 group: <id>          ← 约定，非可选拆分   │
│  2. openspec bundle resolve + apply-metadata       ← 两步一体，DoR 前   │
│  3. 各包 status 独立字段，但 archive 前应全员一致   ← 见下表             │
│  4. openspec archive --group <id>                   ← 四套一起进 archive/ │
└──────────────────────────────────────────────────────────────────────────┘
```

| 概念 | 能否拆编排 | profile 里怎么写 | 工具行为 |
| :--- | :---: | :--- | :--- |
| **`group` 字段** | ❌ 与多角色交付绑定 | 有 ≥2 角色包 → **必须**同 group | `bundle-references` Validator 校验 |
| **`bundle`（resolve + apply-metadata）** | ❌ 两步必须成对 | `bundle: at-dor`（DoR 前跑一次） | 写齐 `references`；不可只 resolve 不 apply |
| **`status` 生命周期** | ⚠️ 字段 per 包，**归档语义不可拆** | `ready-at: merge→main`（见下） | 单包可 draft；**group archive 应全员 ready-to-archive** |
| **`archive --group`** | ❌ 整组一次 | `ATOM-ARCHIVE-GROUP` 挂在合 main 边 | PD/Arch/Test/Dev **一起** merge 到 specs/ + 挪 archive/ |

**`status` 怎么编排（不是 5 个独立开关）**

| 阶段 | 各包 status（自然流转） | profile 关心的门禁 |
| :--- | :--- | :--- |
| 起草 | `draft` / `in-progress` | 无硬门禁 |
| 开发中 | `in-progress` | `ATOM-GATE-VALIDATE` |
| 合入前 | 可选 `in-review` → `approved` | `ATOM-ARCHIVE-STRICT` 为 true 时强制 |
| **归档前** | 同 group **全部** `ready-to-archive` | `ATOM-GATE-PREARCHIVE` + `ATOM-ARCHIVE-GROUP` |

编排示例（enterprise 新功能）：

```text
# 多角色交付 → Group 单元自动启用（不是额外勾选 ATOM-GROUP）
ATOM-PKG-PD + ATOM-PKG-TEST + ATOM-PKG-DEV
→ bundle: at-dor                    # DoR：bundle resolve + apply-metadata 一次
→ … 实施 …
→ MRG-RELEASE-MAIN 或 MRG-FEATURE-MAIN:
     gates: …, pre-archive          # 检查各包 ready + evidence
     archive-group                   # archive --group，四套一起
```

**xs 单 dev 包、无 group 依赖**：不启用 Group 单元；无 bundle；`status: ready-to-archive` 后可单包 archive（ rarely 用于 demo）。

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
| `ATOM-PIPELINE` | 流程门禁 | dev 包启用 `aiko.pipeline` + `pipeline-gate` | `.openspec.yaml` → `aiko.pipeline` |
| `ATOM-E2E-BIND` | E2E 脚本绑定 | advance 到 e2e_run 时跑哪条脚本 | `aiko.pipeline.e2e-gate`（推荐）或 `demo` |

启用 `ATOM-PIPELINE` 时，§ 勾选必须与 node 一致；**不能**在 profile 里只开 pipeline 不开 §4。

---

### 3.3 门禁（Gates）

| ID | 原子 | 开关什么 | 入口 |
| :--- | :--- | :--- | :---: |
| `ATOM-GATE-VALIDATE` | 何时跑 validate | 触发 OpenSpec 原校验 + Aiko 全量；**内部 L0/L1 硬检验不可拆** | `./scripts/aiko-validate.sh` |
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
| `ATOM-TST-L3` | 集成回归 | `integration` | 多 change/多 feature 集成错 | 挂在**某个合并边**（见 §3.7） | 📋 |
| `ATOM-TST-L4` | 发布证据 | `release` | 无正式签收 | `evidence` | ✅ |
| `ATOM-TST-SCOPE` | E2E 子集 | feature 只跑部分 TC/ACC | env `AIKO_E2E_SCOPE` | 🔜 |

L2 执行体：`ATOM-E2E-BIND` 指向的 `scripts/ci/*-e2e.sh`（每 demo 一条脚本，**不是**编排原子，是绑定目标）。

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
| `ATOM-ARCHIVE-GROUP` | 整组归档 | PD/Arch/Test/Dev → `specs/` + `archive/` | `openspec archive --group` / bulk-archive skill |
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
| `ATOM-MRG-DEVELOP-RELEASE` | validate, bundle, **L3**, CI-E2E | 无 release 则跳过 |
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

**共 24+ 个 OpenSpec/门禁/测试原子**（§3.1–§3.6）+ **Git 阶段/合并边原子**（§3.7，组合数随项目而定）+ **7 类一体化模块**（§2）。

| 维度 | 可编排项 |
| :--- | :--- |
| **做什么** | `ATOM-TIER` + 四个 `ATOM-PKG-*` 任意组合 |
| **怎么串包** | 多角色时 **Group 交付单元**（group + bundle 一体）；不单列 ATOM-GROUP/BUNDLE |
| **怎么实施** | `ATOM-SEC-1`…`5` 任意子集 + 可选 `ATOM-PIPELINE` |
| **怎么验** | `ATOM-TST-L1`…`L4` 任意子集 + `ATOM-E2E-BIND` |
| **怎么拦** | 四个 `ATOM-GATE-*` + 两个 `ATOM-CI-*` + 可选 `ATOM-HOOK-LOCAL` |
| **怎么走 Git** | `ATOM-STG-*` 选分支角色 + `ATOM-MRG-*` 每条边绑 gates |
| **怎么收尾** | 各包 `status` 自然流转；合 main 边 `pre-archive` + **`ATOM-ARCHIVE-GROUP`（整组）** |

**不能编排**：

- validate 内部的 **L0/L1 硬检验**（§2.1）；`AIKO_VALIDATORS` 子集仅调试
- Group 单元步骤（group / bundle 成对 / archive --group）
- profile / git-path merge-gates 的 **config enforce**（`aiko-merge-gate.sh` / `aiko-workflow-run.sh`）
- `ATOM-TST-SCOPE`（E2E 子集）
- pipeline 启用后裁剪 node 链
- CI job 从 config 按 merge 边自动生成（**.gitlab-ci.yml 仅工程级 validate**；功能 gates 走 merge-gate 脚本）

---

## 5. 需求类型 = workflowProfile（要配出来）

**一行结论**：图里每一行需求类型 → `aiko.workflowProfiles.<name>` 一条配置；change 建包时声明 `workflowProfile: <name>`（目标字段，today 人工对照 §5）。

| 需求（产品说法） | profile 键 | TIER | PKG | Group | 典型 sections / tests |
| :--- | :--- | :---: | :--- | :---: | :--- |
| **新功能 s** | `new-feature-s` | s | PD+Test+Dev | ✅ | 全套 / unit→release |
| **缺陷 xs** | `defect-xs` | xs | Dev | ❌ | impl+tdd / unit |
| **文档** | `docs-chore` | — | 无 change | ❌ | — / — |
| **重构 tech** | `refactor-tech` | tech | Arch+Dev | ❌ | impl+tdd (+e2e*) / unit (+change-e2e) |
| **战略 l** | `strategy-l` | l | 四包全开 | ✅ | 全套 / unit→release |

**正交组合**：同一 `workflowProfile` 可配不同 `gitPath`（enterprise / saas-trunk）。例：`new-feature-s` + `git-enterprise` vs `new-feature-s` + `git-saas-trunk`。

**硬检验（§2.1）不进 profile**——五种类型差别只在：建哪些包、跑哪些 SEC/TST/门禁、挂哪条 merge 边、是否 Group 归档。

### 5.1 `new-feature-s`（新功能 s）

```yaml
# aiko.workflowProfiles.new-feature-s（目标 config，见 §7 完整示例）
tier: s
packages: [pd, test, dev]       # → Group 单元 + bundle: at-dor
sections: [impl, tdd, e2e-gen, e2e-run, evidence]
tests: [unit, change-e2e, integration, release]
gates: [validate, pipeline, ci-e2e]
bundle: at-dor
ready-at: merge-to-main
archive: group
# gitPath: enterprise | saas-trunk（见 aiko.gitPaths）
```

enterprise：`MRG-FEATURE-DEVELOP` → change-e2e；`MRG-DEVELOP-RELEASE` → integration+bundle 复检；`MRG-RELEASE-MAIN` → release+pre-archive+archive-group。
saas-trunk：门禁叠在 `MRG-FEATURE-MAIN`。

### 5.2 `defect-xs`（缺陷 xs）

```yaml
tier: xs
packages: [dev]
sections: [impl, tdd]
tests: [unit]
gates: [validate]
# 无 pipeline / e2e-gen… / change-e2e+ / Group
```

merge 边示例：`MRG-FEATURE-MAIN` → `[validate, unit]`。

### 5.3 `docs-chore`（文档）

```yaml
# 常无 OpenSpec change；改 openspec/ 规则时挂 validate
packages: []
gates: [hook-local]             # 可选；改 openspec 时加 validate
```

无 ATOM-PKG-* / PIPELINE / TST-* / Group。

### 5.4 `refactor-tech`（重构 tech）

```yaml
tier: tech
packages: [arch, dev]
sections: [impl, tdd]           # 外部行为变时扩展 e2e-gen, e2e-run + tests: [change-e2e]
tests: [unit]
gates: [validate]
pipeline: optional
```

### 5.5 `strategy-l`（战略 l）

```yaml
tier: l
packages: [pd, arch, test, dev] # → Group 单元
sections: [impl, tdd, e2e-gen, e2e-run, evidence]
tests: [unit, change-e2e, integration, release]
gates: [validate, pipeline, ci-e2e]
bundle: at-dor
ready-at: merge-to-main
archive: group
# 通常 gitPath: enterprise
```

---

## 6. 快速对照（= §5 配置索引）

| 需求 | profile 键 | TIER | PKG | sections / tests | Git 路径（示例） | 合 main 前 gates |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| 新功能 s | `new-feature-s` | s | PD+T+D | 全套 / unit→release | enterprise 或 saas-trunk | release+archive-group |
| 缺陷 xs | `defect-xs` | xs | D | impl+tdd / unit | 任意 | validate+unit |
| 文档 | `docs-chore` | — | — | — | chore→develop/main | hook-local 或 validate |
| 重构 tech | `refactor-tech` | tech | A+D | impl+tdd (+e2e*) | 同项目 gitPath | 按边配置 |
| 战略 l | `strategy-l` | l | 全开 | 全套 / unit→release | 通常 enterprise | 同 5.1 |

---

## 7. 配置 SSOT（`openspec/config.yaml`）

**编排终态**：产品选需求类型 → 读 `workflowProfiles.<name>` → 再选 `gitPaths.<name>` → 工具按配置建包、挂 merge 门禁、跑 sections/tests。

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
| `gates[]` / merge 边 | `validate`, `pipeline`, `ci-e2e`, `hook-local`, `bundle`, `pre-archive`, `archive-group` | §3.3 | — |
| | `unit`, `change-e2e`, `integration`, `release` | 同上 tests | — |

**禁止**在 config 里写 `sec: [1,2,3]`、`tst: [L1,L2]`——数字 / L 层编号只保留在文档 ATOM ID 与 oral 讨论里。

#### 可解析性（编排键必须注册、找得到）

**原则**：`workflowProfiles` / `gitPaths` 里出现的每一个可编排值，都必须能解析到 **已有 SSoT**；解析失败 = **配置 ERROR**。

**不要**在脚本里写死 tier / package / pipeline 枚举——从以下来源 **聚合**（[`scripts/lib/workflow-atom-registry.mjs`](../scripts/lib/workflow-atom-registry.mjs) 的 `loadWorkflowRegistry()`）：

| 配置字段 | 聚合来源 | 说明 |
| :--- | :--- | :--- |
| `tier` | `openspec/schemas/*/schema.yaml` → `artifacts[].changeTypes` 键 | 与 `change-metadata.aiko.ts` 一致 |
| `packages[]` | 同上 schema 的 `lane:` | pd/arch/dev/test ↔ pd-driven 等 |
| `packages[]` 与 tier 对齐 | `feature-bundle.ts` → `PROFILE_ROLES_BY_TIER`（编译 dist） | s 档必须是 pd+dev+test 等 |
| `sections[].pipelineNode` | `pipeline-state.ts` → `PIPELINE_NODE_ORDER`（编译 dist） | vocabulary 里的 node 必须存在 |
| `sections` / `tests` / `gates` 键名 | [`openspec/workflow-vocabulary.yaml`](../openspec/workflow-vocabulary.yaml) | **仅** profile 对外键名 + atom/entry 映射 |
| `gitStages` | workflow-vocabulary.yaml | Git 分支角色（无 schema 对应） |
| **Entity Schema** | `schema.yaml` → `entitySchema:` + `entities/*.yaml` | 19 制品字段规则；**不可编排**；`loadWorkflowRegistry` 校验指针与文件存在 |

```text
workflow-vocabulary.yaml     schema.yaml (lane / entitySchema)     entities/*.yaml
         \                            |                                    /
          \________ loadWorkflowRegistry() _____________________________/
                              |
                    validateWorkflowConfig(profile, gitPath)
                              +
                    entitySchemaErrors（悬空指针 → ERROR）
```

新增可编排键：**先**在对应 SSoT 加定义（schema / pipeline / vocabulary），**再**写 workflowProfiles；删节点则 vocabulary 与 config 同步删。

```text
config 键          →  聚合注册表                    →  运行时
sections: impl     →  vocabulary + PIPELINE_NODE    →  tasks §1 + pipeline node impl
packages: pd       →  schema lane + PROFILE_ROLES     →  建 *-pd change
gates: validate    →  vocabulary.entry                →  scripts/aiko-validate.sh
```

| 校验时机 | 检查什么 | 失败行为 |
| :--- | :--- | :--- |
| **改 config** | 未知键 / packages 与 tier 不符 / pipelineNode 悬空 | `./scripts/aiko-validate-workflow-config.sh` ERROR |
| **建 change** | `workflowProfile` / `gitPath` 引用存在 | validate change ERROR（P0） |
| **跑 gate** | vocabulary 中 `entry` 可执行 | CI 报未注册 |

**硬检验（§2.1）不进 workflowProfiles**——validate 引擎内部 Validator 由 `aiko.enabled` 统开。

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

  workflowProfiles:
    new-feature-s:                 # 新功能 s
      tier: s
      packages: [pd, test, dev]
      bundle: at-dor
      sections: [impl, tdd, e2e-gen, e2e-run, evidence]
      tests: [unit, change-e2e, integration, release]
      gates: [validate, pipeline, ci-e2e]
      ready-at: merge-to-main
      archive: group

    defect-xs:                     # 缺陷 xs
      tier: xs
      packages: [dev]
      sections: [impl, tdd]
      tests: [unit]
      gates: [validate]

    docs-chore:                    # 文档
      packages: []
      gates: [hook-local]          # 改 openspec/ 时在 merge 边加 validate

    refactor-tech:                 # 重构 tech
      tier: tech
      packages: [arch, dev]
      sections: [impl, tdd]
      tests: [unit]
      gates: [validate]
      pipeline: optional

    strategy-l:                    # 战略 l
      tier: l
      packages: [pd, arch, test, dev]
      bundle: at-dor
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
        develop→release:  [validate, bundle, integration, ci-e2e]
        release→main:     [release, pre-archive, archive-group]
    saas-trunk:
      stages: [feature, main]
      merges:
        feature→main: [validate, pipeline, change-e2e, integration, ci-e2e, archive-group]
```

**用法（目标）**：

```yaml
# openspec/changes/my-feature/.openspec.yaml
schema: spec-driven
change-type: s
workflowProfile: new-feature-s    # ← 选需求类型 = 选 profile
gitPath: saas-trunk               # ← 与 workflow 正交
group: my-feature
```

---

## 8. 相关文档

| 文档 | 何时读 |
| :--- | :--- |
| [validator-catalog.md](validator-catalog.md) | 要调 `AIKO_VALIDATORS` 子集时 |
| [pipeline-state.md](pipeline-state.md) | 启用 `ATOM-PIPELINE` 后的 node 细节 |
| [artifact-ci-branch-integration.md](artifact-ci-branch-integration.md) | **enterprise 默认** merge×gates；其他路径见本文 §3.7 |
| [openspec-ci.md](openspec-ci.md) | `ATOM-HOOK-LOCAL` / `ATOM-CI-*` 安装 |

---

## 维护说明

- **只增删 §3 可编排原子**；Group / bundle / group-archive 变更改 §2 与 §3.1；硬检验分层改 §2.1 与 [validator-catalog.md](validator-catalog.md)。
- 新增 workflow profile：**先** SSoT（schema / vocabulary / feature-bundle）→ config → §5/§6。
