The project at this path is a different project (aiko-studio-landing). The module analysis data provided in the prompt is the authoritative source for generating the documentation. I will produce the detailed document based on that data.

---

# docs 模块详情文档

## 1. 引言

docs 模块是 aiko-sdd（Spec-Driven Development）项目的知识层与规则真相源。它不运行任何代码、不存储业务实例，而是定义"怎么做对"的全部叙事——包括四角色 19 制品的协作模型、5 档 change-type 的敏捷分档体系、SSoT 单一事实源铁律、16 个 Validator 的守门规则、Entity Schema 字段规范、流水线节点状态机以及 CI/CD 集成方案。

在系统架构中，docs 模块扮演"宪法 + 判例"的角色：它向上承接 AGENTS.md 的硬约束（AI 安全、性能预算、中文优先），向下约束 schemas、changes、scripts、skills 四个执行模块的行为。所有 Validator 的规则叙事、所有 workflow profile 的配方定义、所有角色阅读路径的编排，都以 docs 中的 Markdown 文件为人类可读的真相。当其他模块的实现与 docs 描述产生冲突时，以 docs 为准（AGENTS.md 优先级更高时除外）。

该模块面向的读者包括 PD（产品）、架构师、开发、测试四个角色，以及 AI Agent（Cursor / Kiro / Claude Code）。文档内容全部使用中文（简体）撰写，技术术语与路径保留英文，严格遵循 UTF-8 NFC 编码与中英文间半角空格的排版规范。

## 2. 项目结构

| 路径 | 用途 |
|------|------|
| `docs/README.md` | 文档导航总入口，按角色/按阅读顺序编排 |
| `docs/architecture-overview.md` | 开发主流程 x Git 分支 x 三层门禁一图总览 |
| `docs/master-design.md` | SDD 总纲 + 四角色 19 制品 + 全集术语表 |
| `docs/agile-tiers.md` | 5 档 change-type 决策树 + 19x5 矩阵 + AI 起草协议 |
| `docs/single-source-of-truth.md` | SSoT 准则，定义每个事实的唯一归属 |
| `docs/atomic-capabilities.md` | 编排原子清单 + workflow profile 配方 |
| `docs/entity-schema.md` | Entity Schema 实现定义（字段类型/布局/校验/展示） |
| `docs/validator-catalog.md` | 全部 16 个 Validator 的规则、错误码与修复 |
| `docs/pipeline-state.md` | Dev 包 aiko.pipeline 节点与 gate 脚本 |
| `docs/openspec-ci.md` | 本地 pre-commit + GitHub/GitLab CI 集成 |
| `docs/quickstart.md` | 30 分钟从 0 到第一个 change 的上手指南 |
| `docs/end-to-end-walkthrough.md` | 真实场景端到端流转日志 |
| `docs/artifact-ci-branch-integration.md` | 四角色 x CI x 分支衔接规则 |
| `docs/walkthroughs/*.md` | 多个 demo 端到端流转实例（shop-checkout/store-admin/payment 等） |

## 3. 核心组件

### 3.1 总览与导航

`docs/architecture-overview.md` 提供一张 Mermaid 全图，覆盖开发主流程、Git 分支流转（enterprise 默认 profile）和三层门禁体系。`docs/README.md` 则按角色（PD → 架构 → 开发 → 测试）和阅读顺序编排导航路径，确保每个角色能在 5 分钟内找到自己需要的文档子集。

### 3.2 敏捷分档（change-type）

`docs/agile-tiers.md` 定义 5 档决策树：xs（纯文案）、s（单文件小改）、tech（纯技术债）、m（跨 2-3 文件）、l（跨模块/跨角色）。核心产出是 19 制品 x 5 档矩阵——标记每个制品在某档下是"必选"、"可选"还是"不适用（─）"。矩阵标记 ─ 的制品若被生成，Validator 直接拒绝。该模块还定义了升降档规则（不确定永远升一档，不允许降档）和 AI 起草协议。

### 3.3 单一事实源（SSoT）

`docs/single-source-of-truth.md` 裁决 19 个制品各自"什么放在哪里"。四条铁律：一处定义、ID 引用、延伸不重复、职责单一。该文档是 Validator ssot 规则的叙事源——当同一事实出现在两个制品中时，Validator 会报出 ssot-violation 错误码。

### 3.4 原子能力与可编排清单

`docs/atomic-capabilities.md` 列出所有可独立开关、自由组合的编排原子（ATOM-TIER、PKG-*、PIPELINE、GATE-* 等），定义一体化模块与硬检验分层 L0-L3。该文档还是 `openspec/config.yaml` 中 workflowProfiles 字段的配方来源——每种需求类型对应一组原子能力的组合。

### 3.5 Entity Schema 实现定义

`docs/entity-schema.md` 定义各 lane 制品内 `## ID + yaml` 实体的字段类型、布局、校验和展示规则。真相源有两处：`openspec/schemas/<lane>/entities/*.yaml`（声明式）与 `tools/openspec-aiko/src/aiko/entity-schema/types.ts`（运行时校验）。该文档明确 docs 自身不存储业务实例值，业务事实写在 `openspec/changes/**/*.mdx`。

### 3.6 Validator 目录

`docs/validator-catalog.md` 列出全部 16 个已落地 Validator 的 ID、规则、错误码、配置开关和修复方法。覆盖范围包括 matrix（矩阵守门）、trace（跨 change 引用追踪）、language（中文/UTF-8 NFC）、ssot（单一事实源）、perf-budget（性能预算）、ai-constraints（AI 硬约束）、entity-schema（实体字段校验）等。

### 3.7 Dev 包执行流水线

`docs/pipeline-state.md` 定义 tasks 勾选与 `aiko.pipeline` 流程状态的分工。节点枚举为 dor → impl → tdd → e2e_gen → e2e_run → evidence → ready，每个节点推进都有对应的 gate 脚本校验，防止 AI 绕过 validate/TDD/E2E 步骤。

### 3.8 CI/CD 集成

`docs/openspec-ci.md` 描述三个集成点：`bootstrap-openspec.sh`（首次/升级初始化）、`aiko-validate.sh`（本地手动校验）、pre-commit hook（提交前自动校验），以及 GitHub Actions / GitLab CI 的流水线配置。路径 SSOT 在 `scripts/ci/ci-paths.yaml`。

### 3.9 上手与端到端演练

`docs/quickstart.md` 提供 30 分钟上手路径。`docs/end-to-end-walkthrough.md` 和 `docs/walkthroughs/*.md` 子目录提供真实场景（NLP 加意图/会议室申请/支付/店铺管理）的端到端流转日志，是新成员验证环境是否正常工作的基准。

### 3.10 四角色 x CI x 分支衔接

`docs/artifact-ci-branch-integration.md` 描述 PD/架构/开发/测试四角色制品与 Git 分支（feature/develop/release/main）及 CI 的衔接规则，确保每个制品在正确的分支上被正确的角色创建和审核。

## 4. 架构总览

```mermaid
graph TD
    AGENTS["AGENTS.md<br/>(项目宪法 / 硬约束)"]

    subgraph docs["docs 模块 (知识层 & 规则真相源)"]
        README["README.md<br/>导航总入口"]
        ARCH["architecture-overview.md<br/>主流程 x 分支 x 门禁"]
        MASTER["master-design.md<br/>SDD 总纲 + 术语表"]
        AGILE["agile-tiers.md<br/>5 档决策树 + 19x5 矩阵"]
        SSOT["single-source-of-truth.md<br/>SSoT 四铁律"]
        ATOM["atomic-capabilities.md<br/>编排原子 + profile 配方"]
        ENTITY["entity-schema.md<br/>字段类型/校验/展示"]
        VCATALOG["validator-catalog.md<br/>16 Validator 规则"]
        PIPE["pipeline-state.md<br/>节点状态机"]
        CI["openspec-ci.md<br/>CI/CD 集成"]
        QS["quickstart.md<br/>30min 上手"]
        WT["walkthroughs/<br/>端到端演练"]
        ABRANCH["artifact-ci-branch<br/>四角色 x 分支"]
    end

    subgraph schemas["openspec/schemas/"]
        S_PD["pd-driven lane"]
        S_ARCH["arch-driven lane"]
        S_SPEC["spec-driven lane"]
        S_TEST["test-driven lane"]
        S_ENT["entities/*.yaml"]
    end

    subgraph impl["tools/openspec-aiko/"]
        VALIDATORS["Validator 实现"]
        ENTITY_TS["Entity Schema types.ts"]
        PIPELINE_TS["Pipeline 状态机"]
    end

    subgraph scripts["scripts/"]
        BOOTSTRAP["bootstrap-openspec.sh"]
        VALIDATE["aiko-validate.sh"]
        PRECOMMIT["install-pre-commit-hook.sh"]
        PIPE_SH["pipeline/*.sh"]
    end

    subgraph changes["openspec/changes/"]
        CHANGES["业务实例 (*.mdx)"]
    end

    AGENTS --> docs
    README --> ARCH
    README --> MASTER
    README --> QS
    AGILE --> VCATALOG
    SSOT --> VCATALOG
    ENTITY --> S_ENT
    ENTITY --> ENTITY_TS
    VCATALOG --> VALIDATORS
    PIPE --> PIPELINE_TS
    PIPE --> PIPE_SH
    CI --> BOOTSTRAP
    CI --> VALIDATE
    CI --> PRECOMMIT
    ABRANCH --> CHANGES
    docs -.->|约束| schemas
    docs -.->|指导| impl
    docs -.->|规范| scripts
    docs -.->|规则| changes
```

## 5. 详细组件分析

### 5.1 敏捷分档决策树

`docs/agile-tiers.md` 中的决策树按以下优先级判断 change-type：

1. **xs**：仅修改文案/注释/样式微调，不涉及任何逻辑变更
2. **s**：单文件小改，影响范围可控，不涉及跨角色协作
3. **tech**：纯技术债偿还（重构、依赖升级、工具链调整），不改变外部行为
4. **m**：跨 2-3 文件，可能需要架构评审
5. **l**：跨模块/跨角色，必须全套制品

关键约束：`.openspec.yaml` 缺 change-type 或值不合法时，review 直接拒绝；矩阵标记 ─ 的制品被生成则拒绝。升降档规则为"不确定永远升一档，不允许降档"，这确保了 AI Agent 在边界模糊时倾向于生成更多制品而非更少。

AI 起草协议定义了 AI Agent 可以代为起草哪些制品，但所有 AI 起草的制品必须经过人类审核后方可提交，不能自动合并。

### 5.2 SSoT 四铁律实现

`docs/single-source-of-truth.md` 定义的四条铁律在 Validator 层有对应的自动检查：

- **一处定义**：每个事实（需求 ID、术语定义、接口契约）只在一个制品中完整描述
- **ID 引用**：其他制品通过 ID 引用而非复制内容
- **延伸不重复**：下游制品可以延伸上游的定义（如开发制品延伸架构设计），但不能重复定义
- **职责单一**：每个制品只关心自己角色视角下的信息

当 Validator ssot 规则检测到同一 ID 的实体在两个制品中都有完整定义时，报 `ssot-violation` 错误码，指引开发者删除重复定义并改用 ID 引用。

### 5.3 Validator 守门体系

`docs/validator-catalog.md` 覆盖的 16 个 Validator 按功能分为：

- **结构守门**：matrix（制品矩阵匹配）、template-entity-schema（模板实体校验）、entity-schema（字段类型/必填/枚举校验）
- **引用追踪**：trace（跨 change 引用完整性）、bundle-references（bundle 内引用一致性）、ssot（单一事实源）
- **语言规范**：language（中文优先、UTF-8 NFC、空格规范）
- **约束检查**：perf-budget（性能预算）、ai-constraints（AI 硬约束）
- **流程守门**：pipeline-gate（流水线节点推进条件）、review-log（审核日志完整性）

每个 Validator 都有明确的 ID、规则描述、错误码、配置开关（可在 `.openspec.yaml` 中按需关闭）和修复方法。

### 5.4 流水线节点状态机

`docs/pipeline-state.md` 定义的节点流转为：

```
dor → impl → tdd → e2e_gen → e2e_run → evidence → ready
```

每个节点推进都有 gate 脚本（`scripts/pipeline/check-pipeline-gate.sh --min-node <node>`）校验前置条件。CI 在合并前会检查当前 change 的 pipeline 是否已达到所需节点，防止 AI 跳过 TDD 或 E2E 步骤直接标记 ready。

### 5.5 Entity Schema 字段规范

`docs/entity-schema.md` 规定的字段类型包括：string（含中文 NFC 校验）、enum、number、boolean、array、object、date。每个实体在 `openspec/schemas/<lane>/entities/*.yaml` 中有声明式定义，`tools/openspec-aiko/src/aiko/entity-schema/types.ts` 提供运行时校验。布局规则规定 `## ID` 标题后紧跟 yaml 代码块，校验规则与展示规则分离。

## 6. 依赖分析

### 6.1 内部依赖

| 依赖模块 | 依赖关系 |
|----------|----------|
| `AGENTS.md` | 项目宪法，docs 的硬约束来源（AI 安全、性能预算、中文优先） |
| `openspec/schemas/` | 四 lane schema 定义 + entities/*.yaml 真相源，docs 中的 entity-schema.md 描述其规则 |
| `openspec/config.yaml` | workflowProfiles / gitPaths / demos 配置，docs 中的 atomic-capabilities.md 描述配方 |
| `tools/openspec-aiko/src/aiko/` | Validator/Entity Schema/pipeline 实现，docs 描述规则叙事 |
| `scripts/` | bootstrap/validate/pipeline/ci 脚本，docs 描述集成方式 |
| `.cursor/skills/aiko-*` | AI 起草 skill 四件套，docs 描述 AI 起草协议 |
| `openspec/changes/` | 业务实例存储位置，docs 明确自身不存储业务实例 |

### 6.2 外部依赖

| 依赖 | 用途 |
|------|------|
| OpenSpec 1.3.x (vendored) | 核心 spec 框架，docs 描述其在本项目中的定制用法 |
| Node.js >= 20.19 | Validator 与 Entity Schema 实现运行环境 |
| Git (GitLab/GitHub) | 分支流转与 CI 触发，docs 描述衔接规则 |
| pre-commit framework | 提交前自动校验 hook，docs 描述安装与配置 |
| TypeScript | Validator 与 Entity Schema 实现语言 |
| mermaid / PlantUML | 图表渲染，docs 中的架构图使用 mermaid 语法 |
| yaml / zod | schema 解析与运行时校验库 |

## 7. 性能考虑

docs 模块本身是静态 Markdown 文件集合，无运行时性能约束。但它定义的性能预算规则（来自 AGENTS.md）约束整个系统的行为：

- 指令响应 <= 5s
- 工位切换 <= 3s
- 统计报告 < 1min
- 意图识别准确率 >= 90%
- 推荐准确率 >= 95%

这些预算由 Validator `perf-budget` 自动检查，超出预算的 change 会被标记并要求优化。

## 8. 故障排查指南

### 8.1 Validator 报错 matrix-violation

**现象**：提交时 Validator 报 matrix 错误，提示某制品在当前 change-type 下不应存在。
**排查**：检查 `.openspec.yaml` 中的 change-type 值是否与 `docs/agile-tiers.md` 中 19x5 矩阵匹配。若 change-type 缺失或值不合法，补充或修正。若矩阵标记 ─ 的制品确实不需要，删除该制品文件。

### 8.2 SSoT 冲突

**现象**：Validator 报 ssot-violation，提示同一 ID 在多个制品中重复定义。
**排查**：参照 `docs/single-source-of-truth.md` 确定该 ID 的唯一归属制品，在其他制品中改为 ID 引用（`ref: <id>`）而非完整复制。

### 8.3 Pipeline gate 阻断

**现象**：CI 报 pipeline-gate 失败，提示当前节点不满足推进条件。
**排查**：运行 `./scripts/pipeline/pipeline-status.sh` 查看当前节点与各 section 进度。根据 `docs/pipeline-state.md` 中定义的节点前置条件，补全缺失的 tasks（如 TDD 用例、E2E 脚本）。

### 8.4 中文编码/空格规范报错

**现象**：Validator 报 language 错误，提示中文实体名不是 UTF-8 NFC 或中英文间缺少空格。
**排查**：使用编辑器检查文件编码是否为 UTF-8，中文实体名是否经过 NFC 标准化。在中文字符与英文/数字字符之间插入半角空格。可参考 `docs/validator-catalog.md` 中 language Validator 的修复方法。

### 8.5 pre-commit hook 未生效

**现象**：`git commit` 时未触发 Validator 校验。
**排查**：确认已运行 `./scripts/install-pre-commit-hook.sh` 安装 hook。检查 `.git/hooks/pre-commit` 文件是否存在且有执行权限。若使用其他 hook 管理工具（如 husky），确认配置未冲突。

## 9. 结论

docs 模块是 aiko-sdd 项目的规则真相源与知识层，通过 10+ 个 Markdown 文件完整定义了从敏捷分档到 CI 集成的全套开发规范。它不执行、不存储业务实例，而是约束和指导 schemas、changes、scripts、skills 四个执行模块的行为。对于人类开发者，docs 提供按角色编排的阅读路径和端到端演练；对于 AI Agent，docs 提供可机器解析的规则叙事，确保 AI 起草的制品符合 change-type 矩阵、SSoT 铁律和 Validator 守门要求。

该模块的核心价值在于将分散在代码、配置、脚本中的"怎么做对"的知识集中到一个可维护、可审计、可版本化的文档体系中，使得四角色协作、19 制品流转、16 Validator 守门的复杂系统能够被新成员在 30 分钟内理解，被 AI Agent 在每次操作中实时参照。

## 10. 附录

### 相关文件

- `file://docs/README.md`
- `file://docs/architecture-overview.md`
- `file://docs/master-design.md`
- `file://docs/agile-tiers.md`
- `file://docs/single-source-of-truth.md`
- `file://docs/atomic-capabilities.md`
- `file://docs/entity-schema.md`
- `file://docs/validator-catalog.md`
- `file://docs/pipeline-state.md`
- `file://docs/openspec-ci.md`
- `file://docs/quickstart.md`
- `file://docs/end-to-end-walkthrough.md`
- `file://docs/artifact-ci-branch-integration.md`
- `file://docs/walkthroughs/`
- `file://AGENTS.md`
- `file://openspec/config.yaml`
- `file://openspec/schemas/`
- `file://tools/openspec-aiko/src/aiko/entity-schema/types.ts`
- `file://tools/openspec-aiko/src/aiko/`
- `file://scripts/bootstrap-openspec.sh`
- `file://scripts/aiko-validate.sh`
- `file://scripts/install-pre-commit-hook.sh`
- `file://scripts/pipeline/`
- `file://scripts/build-trace-graph.sh`
- `file://.cursor/skills/`
- `file://openspec/changes/`

### 开放问题

1. `docs/spikes-and-discovery.md` 在 `agile-tiers.md` 末尾声明"下一批补"，但当前 docs/ 下未见到该文件，需确认是否已延期
2. `docs/master-design.md` 声称"12 Validator 守门体系"，但 `validator-catalog.md` 实际已列出 16 个 Validator，数字口径需同步更新
3. `trace-graph.md` 为自动生成（2026-05-17），需确认是否有 CI 定期刷新机制
4. `atomic-capabilities.md` 提到的五种需求类型 workflowProfile 与 `.cursor/skills` 是否已完全打通
5. `agile-tiers.md` 中旧 schema 名 `spec-driven-xs/s/tech/m/l` 作为 alias 保留，存量 change 迁移时间表待确认
