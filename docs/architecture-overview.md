# Aiko SDD — 开发主流程 × 分支流程 × 门禁总览

> **本文定位**：把 **开发主流程**、**Git 分支流转（默认 enterprise profile）**、**三层门禁** 合成一页读懂。
> **Git 路径因项目而异**（如 SaaS 可 `feature→main` 不过 develop）——可编排模型见 [atomic-capabilities.md §3.7](atomic-capabilities.md#37-git-路径项目级可编排)。
> 细节规则仍以 [master-design.md](master-design.md)、[atomic-capabilities.md](atomic-capabilities.md)、[artifact-ci-branch-integration.md](artifact-ci-branch-integration.md)、[pipeline-state.md](pipeline-state.md) 为准；本文是 **导航图 + 合并表**。

---

## 一张总图

下图同时表达三件事：

1. **纵轴（上→下）**：四 lane 制品起草顺序（prd / architecture / dev+spec / test）→ dev 包 §1–§5 实施 → 归档
2. **横轴（左→右）**：代码与制品随 **Git 合并边** 流动（下图 = `git-enterprise` 默认 profile，非唯一路径）
3. **菱形 / 标注**：各阶段的 **硬门禁**（本地 / Validator / CI）

```mermaid
flowchart TB
  subgraph ARTIFACTS["① 开发主流程 — 制品与实施顺序"]
    direction TB
    A0(["立项 · 选 change-type 档位<br/>━━━━━━━━<br/>目的：按改动规模开关 lane（xs/s/tech/m/l）<br/>决定哪几条 lane 必填，避免流程过重或过轻"])
    A1["产品 lane（PD）<br/>prd.md（REQ-FN/ACC/…）+ prototype/<br/>━━━━━━━━<br/>目的：定义「做什么、怎样算达标」<br/>ACC 是后续测试与签收的单一验收根"]
    A2["架构 lane（arch，tech/m/l）<br/>architecture.md（ARCH-/ADR-/降级）<br/>━━━━━━━━<br/>目的：记录系统边界与关键架构决策<br/>约束 dev 实现，不写 capability 细节"]
    A3["测试 lane（test）<br/>test.md（TC-* 引 ACC）<br/>━━━━━━━━<br/>目的：把 ACC 落成可执行 TC（api/browser）<br/>为 §3 脚本与 §4 E2E 提供设计输入"]
    A4["开发 lane（dev+spec）<br/>dev.md + specs/&lt;cap&gt;/spec.md<br/>━━━━━━━━<br/>目的：方案/设计/任务 + capability 行为契约 delta<br/>frontmatter trace.upstream 指向 prd/test/arch"]
    A5["§1 实现 capability<br/>━━━━━━━━<br/>目的：按 dev spec 写业务代码<br/>完成 tasks §1，对应 pipeline node=impl"]
    A6["§2 TDD 单测<br/>━━━━━━━━<br/>目的：单 API/单规则级自证（L1）<br/>防「单点看起来对」的基础错误"]
    A7["§3 生成 E2E 脚本<br/>━━━━━━━━<br/>目的：按 test.md TC 生成 tests/e2e/*<br/>把验收设计变成可重复执行的自动化"]
    A8["§4 跑 E2E（L2）<br/>━━━━━━━━<br/>目的：跑通本 change 波及的 ACC 业务链路<br/>feature 合 develop 前的硬验收门槛"]
    A9["§5 test 证据回填<br/>━━━━━━━━<br/>目的：在 test.md 回填执行记录与 ACC↔TC 对账<br/>feature 可 draft；release 写正式 pass"]
    A10["status: ready-to-archive<br/>━━━━━━━━<br/>目的：声明 dev 包实施完成、可归档<br/>触发 pre-archive 校验与 archive --group"]

    A0 --> A1
    A1 --> A2
    A1 --> A3
    A2 --> A4
    A3 --> A4
    A4 --> A5 --> A6 --> A7 --> A8 --> A9 --> A10
  end

  subgraph BRANCHES["② Git 分支流转（enterprise 默认 profile）"]
    direction LR
    B0["feature/*<br/>本 change 编码<br/>━━━━━━━━<br/>目的：隔离单次能力交付<br/>DoR 后 ACC/TC 冻结；§1–§4 + L2 在此完成"]
    B1["develop<br/>多 feature 集成<br/>━━━━━━━━<br/>目的：汇集已验收 feature<br/>暴露跨 change 集成问题（L3）"]
    B2["release/*<br/>发布候选<br/>━━━━━━━━<br/>目的：冻结制品与 ACC/TC<br/>只修 release 缺陷；填 L4 正式证据"]
    B3["main<br/>发布基线<br/>━━━━━━━━<br/>目的：对外可发布的代码 + OpenSpec 基线<br/>制品 status=ready-to-archive"]
    B4["archive<br/>openspec archive --group<br/>━━━━━━━━<br/>目的：各 lane merge 进 specs/<br/>原 change 移入 changes/archive/"]

    B0 --> B1 --> B2 --> B3 --> B4
  end

  subgraph GATES["③ 门禁层"]
    direction TB
    G0{{"G0 DoR<br/>aiko-validate（mode=flow）<br/>━━━━━━━━<br/>目的：写代码前制品流转必须合规<br/>matrix/trace 闭环/scenario-quality/coverage/顺序全过"}}
    G1{{"G1 流程<br/>pipeline-gate + advance-node<br/>━━━━━━━━<br/>目的：防 AI 跳过 validate/TDD/E2E 直接勾 task<br/>仅 gate 脚本可写 node/history"}}
    G2{{"G2 L1<br/>§2 pytest<br/>━━━━━━━━<br/>目的：拦截单点逻辑与回归<br/>不能替代业务流程 E2E"}}
    G3{{"G3 L2<br/>§4 本 change E2E<br/>━━━━━━━━<br/>目的：拦截 ACC 链路/业务流程错误<br/>feature→develop 合并硬门槛"}}
    G4{{"G4 L3<br/>develop 全量 E2E<br/>━━━━━━━━<br/>目的：拦截多 feature 集成后的回归<br/>develop/release CI 跑 test.md TC 全集"}}
    G5{{"G5 L4<br/>test 证据 pass<br/>━━━━━━━━<br/>目的：产品/测试正式签收发布<br/>release→main 前 measured 证据必填"}}
    G6{{"G6 归档<br/>pre-archive + archive --group<br/>━━━━━━━━<br/>目的：归档前 tasks 勾完、证据齐<br/>merge 到 specs/ 并移 archive/"}}
    G7{{"本地 pre-commit<br/>hygiene + aiko-validate<br/>━━━━━━━━<br/>目的：commit 前本地早失败<br/>减少脏提交进入 MR/CI"}}
    G8{{"CI GitLab/GitHub<br/>validate + E2E + pipeline check<br/>━━━━━━━━<br/>目的：远端硬门禁，与本地 validate 同源<br/>MR/主干不可绕过（无 || true）"}}

  end

  A1 -.-> G0
  A4 -.-> G0
  A5 -.-> G1
  A6 -.-> G2
  A8 -.-> G3
  A10 -.-> G6

  B0 -.->|"合入前"| G3
  B0 -.-> G7
  B1 -.-> G4
  B1 -.-> G8
  B2 -.-> G5
  B3 -.-> G6

  A8 --- B0
  B1 --- A8
  B2 --- A9
  B3 --- A10
  B4 --- A10

  classDef gate fill:#fff3e0,stroke:#e65100,stroke-width:2px
  classDef artifact fill:#e8f5e9,stroke:#2e7d32
  classDef branch fill:#e3f2fd,stroke:#1565c0

  class G0,G1,G2,G3,G4,G5,G6,G7,G8 gate
  class A0,A1,A2,A3,A4,A5,A6,A7,A8,A9,A10 artifact
  class B0,B1,B2,B3,B4 branch
```

**读图要点**

- **DoR（G0）**：拉 `feature/*` 写代码前，按档位开启的各 lane（prd/architecture/dev+spec/test）validate 通过；`trace.upstream` 全路径闭环、`bundle resolve` 通过。
- **流程门禁（G1）**：dev 包有 `aiko.pipeline` 时，`advance-node.sh` 唯一写 node；`pipeline-gate` 校验 node 与 tasks § 一致。
- **校验模式（flow）**：`aiko.validation.mode: flow` —— 关掉格式类（entity-schema / perf-budget），守住流转类（matrix / trace 闭环 / scenario-quality / coverage / 顺序）。
- **L1–L4 测试分层**（AI 模式，E2E 前移到 feature）：

| 层级 | 防什么 | 定义来源 | 最早必须绿 |
| :--- | :--- | :--- | :--- |
| **L1** | 单 API / 单规则 | dev spec Scenario | feature（§2） |
| **L2** | 本 group 波及的 ACC 链路 | test.md TC + ACC | **feature 合 develop 前（§4）** |
| **L3** | 多 feature 集成回归 | test.md TC 全集 | develop / release CI |
| **L4** | 正式发布证据 | test.md 证据对账 | release → main |

---

## ① 开发主流程（制品 × 实施）

### 1.1 制品起草顺序（与分支无关）

```text
① 产品 lane (prd)        prd.md：ACC/REQ — 验收根（+ prototype/）
② 架构 lane (arch)       tech/m/l 才有；可与 ③ 并行（architecture.md）
③ 测试 lane (test)       test.md：TC trace ACC
④ 开发 lane (dev+spec)   dev.md + specs/<cap>/spec.md；trace.upstream → prd + test (+ arch)
⑤ 代码 + apply           aiko-apply-dev / aiko-dev-pipeline：§1→§5
⑥ 归档                   main 上 openspec archive --group → 合并进 specs/
```

分档是 **lane 级开关**：xs 仅 dev lane；s = prd+dev+spec+test；tech = arch+dev+spec+test（无 PD）；m/l = 全 lane（见 [agile-tiers.md](agile-tiers.md)）。

### 1.2 Dev 包实施（tasks + pipeline 双状态）

| tasks 段 | pipeline node | 动作 |
| :--- | :--- | :--- |
| DoR | `dor` | 按档位各 lane validate |
| §1 | `impl` | 实现 capability |
| §2 | `tdd` | 单测（L1） |
| §3 | `e2e_gen` | 按 test.md TC 写 E2E 脚本 |
| §4 | `e2e_run` | 跑 E2E gate（L2） |
| §5 | `evidence` | 回填 test.md 证据 |
| 可归档 | `ready` | pre-archive 校验 |

Skill：[`.cursor/skills/aiko-dev-pipeline/`](../.cursor/skills/aiko-dev-pipeline/SKILL.md) · 细节：[pipeline-state.md](pipeline-state.md)

### 1.3 AI 开工 DoR 清单

| # | 条件 | 制品 |
| :---: | :--- | :--- |
| 1 | ACC 可测 | 产品 lane `prd.md`（ACC 段） |
| 2 | 每 ACC ≥ 1 条 E2E 用例 | 测试 lane `test.md`（TC-*） |
| 3 | tasks 映射 ACC ↔ TC ↔ §3/§4 | 开发 lane `dev.md`（tasks） |
| 4 | trace.upstream 闭环 + bundle resolve 通过 | 同 `group` 各 lane 文件 |

---

## ② Git 分支流程

> **可编排**：阶段与合并边不是固定四段。SaaS 常用 `feature→main`；企业常用下图。合并边上挂哪些门禁见 [atomic-capabilities.md §3.7](atomic-capabilities.md#37-git-路径项目级可编排)。

### 2.1 默认 profile：`git-enterprise`

```text
feature/xxx ──merge──→ develop ──开分支──→ release/vX.Y ──merge──→ main ──tag──→ vX.Y
                              ↑                    │
                              └── hotfix 回灌 ──────┘
```

归档 **不是长期分支**：在 **main** 上执行 `openspec archive --group <feat>`，把 `openspec/changes/<group>*/` 各 lane 合并进 `openspec/specs/`（架构→`specs/architecture`、dev spec→`specs/capabilities`、prd→`specs/requirements`、test→`specs/test-baseline`）并挪到 `changes/archive/`。

### 2.2 其他常见 profile（示意）

| profile | 路径 | 与 enterprise 差异 |
| :--- | :--- | :--- |
| `git-saas-trunk` | feature → main | 无 develop/release；L2+L3 叠在合 main 前 |
| `git-simple` | feature → develop → main | 无 release；L4 可合 main 前做 |
| `git-hotfix` | hotfix → release → main | 门禁偏 L1/L2，证据在合 main |

### 2.3 分支 × 允许改动（enterprise 表，其他 profile 按实际阶段裁剪）

| 分支 | prd / arch / test | dev+spec | 代码仓 | 测试 |
| :--- | :--- | :--- | :--- | :--- |
| **feature/** | DoR 后 ACC/TC **冻结** | §1–§4 + pipeline | §1–§2 + **L2 E2E** | L1 + **L2** |
| **develop** | 未开 release 的 group 可修订 | 集成回归项 | 集成代码 | **L3 全量 E2E** |
| **release/** | **冻结** | §4–§5；证据正式 | 只修缺陷 | L3 再跑 + **L4 证据** |
| **main** | 与 release 一致 | ready-to-archive | 发布基线 | **archive --group** |

MR（GitLab）是合入 develop/release 的 **审查 UI**；**验收入口是 validate + CI**，不是 MR 本身。

Walkthrough 实例：[store-admin-lifecycle.md](walkthroughs/store-admin-lifecycle.md) · [payment-lifecycle](walkthroughs/payment-lifecycle-20260523-165459.md)

---

## ③ 门禁体系

### 3.1 三层执行面

| 执行面 | 时机 | 工具 | 硬/软 |
| :--- | :--- | :--- | :---: |
| **本地 pre-commit** | `git commit`（staged 命中 openspec/scripts/docs 等） | `.pre-commit-config.yaml` → `aiko-validate` + hygiene | 硬（可 `--no-verify` 绕过） |
| **OpenSpec Validator** | validate / commit / CI | `./scripts/aiko-validate.sh`（mode=flow：守流转类，关格式类） | 硬 |
| **CI** | MR / default branch | GitLab：validate + E2E +（store-admin）pipeline check | 硬 |

Validator 目录：[validator-catalog.md](validator-catalog.md) · CI 集成：[openspec-ci.md](openspec-ci.md)

### 3.2 合并门禁（enterprise 默认；每条 `ATOM-MRG-*` 可单独改 gates）

| 合并边 | 硬门禁（原子 ID） |
| :--- | :--- |
| feature → develop | validate + pipeline? + **L2** + CI-E2E |
| develop → release | validate + bundle + **L3** |
| release → main | **L4** + pre-archive + archive |
| feature → main（SaaS） | validate + L2 + L3 + CI-E2E + archive（无 develop 边） |

### 3.3 pipeline 与 Validator 分工

| 机制 | 防什么 |
| :--- | :--- |
| **tasks 勾选** | 任务是否做完（可被 AI 越级勾选） |
| **aiko.pipeline** | 是否按 DoR→impl→…→ready 顺序推进（仅 `advance-node.sh` 可写 history） |
| **pipeline-gate** | tasks § 与 node 不一致 → ERROR |
| **flow 校验** | matrix / trace 闭环 / scenario-quality / coverage / 顺序 缺一 → ERROR（格式类 entity-schema/perf-budget 关闭） |
| **pre-archive** | `ready-to-archive` 时 tasks 未勾完 / 缺证据 → ERROR |

---

## 命令速查

```bash
# DoR / 制品门禁
./scripts/bootstrap-openspec.sh
./scripts/aiko-validate.sh          # mode=flow

# 本地 pre-commit
pip install -r requirements-dev.txt
./scripts/install-pre-commit-hook.sh

# Dev 流水线
./scripts/pipeline/init-pipeline.sh --change <feature> --demo <demo-name>
./scripts/pipeline/advance-node.sh --change <feature> --to impl
./scripts/pipeline/check-pipeline-gate.sh --change <feature> --min-node e2e_run

# E2E（示例）
./scripts/ci/store-admin-e2e.sh

# 归档（main 上）
openspec archive --group <feat>
# 见 .cursor/skills/openspec-bulk-archive-change/
```

---

## 相关文档

| 主题 | 文档 |
| :--- | :--- |
| **原子能力与 Git 编排** | [atomic-capabilities.md](atomic-capabilities.md) |
| SDD 总纲 + 术语表 | [master-design.md](master-design.md) |
| 分支 × CI 衔接（修订版 AI 模式） | [artifact-ci-branch-integration.md](artifact-ci-branch-integration.md) |
| pipeline 节点与命令 | [pipeline-state.md](pipeline-state.md) |
| Validator 规则 | [validator-catalog.md](validator-catalog.md) |
| pre-commit + CI | [openspec-ci.md](openspec-ci.md) |
| 30 分钟上手 | [quickstart.md](quickstart.md) |
| 项目宪法 | [../AGENTS.md](../AGENTS.md) |

---

## 维护说明

- 修订 **分支门禁** 或 **L1–L4 定义** 时，同步改本文 + [artifact-ci-branch-integration.md](artifact-ci-branch-integration.md) §0.7。
- 新增 pipeline 节点或 Validator 时，同步改本文总图标注 + [pipeline-state.md](pipeline-state.md) / [validator-catalog.md](validator-catalog.md)。
- 调整 **lane 制品模型 / 分档开关 / flow 校验 / 归档 merge 目标** 时，同步改本文 §1.1 + [master-design.md](master-design.md) 与 [agile-tiers.md](agile-tiers.md)。
