# Aiko SDD 项目 Wiki Summary

## 一、项目总览

**项目定位：** Aiko SDD (Spec-Driven Development) 是一个基于 OpenSpec 协议的 AI 辅助规格驱动开发框架，通过 4 类 schema 定义 19 种标准制品，为 AI Agent 和人类提供统一的需求-架构-开发-测试全链路起草、校验与归档协议。

**整体架构：** 项目由 6 大模块组成——`openspec/` 为规格核心层（schema 定义 + 制品实例 + 长期规格库），`tools/` 为 CLI 工具链（openspec-aiko 规则引擎 + web-artifacts-builder），`plugins/` 为 AI IDE 编排层（skills/commands/hooks 三件套），`scripts/` 为自动化基础设施（CI/CD + pipeline + workflow gate），`docs/` 为知识层与规则真相源，`examples/` 为端到端验证 demo 层。

### 模块一览表

| 模块 | 角色 | 技术栈 | 核心职责 |
|------|------|--------|----------|
| `openspec/` | 规格核心层 | YAML (schema) + MDX (制品) + Node.js/MJS (hooks) | 定义 4 类 schema（pd-driven/arch-driven/spec-driven/test-driven）共 19 种制品的结构、模板、实体字段与分档规则；存储项目级长期规格库与活跃 change 工作区 |
| `tools/` | 基础设施工具链 | TypeScript (Node.js >= 20.19) + commander + zod + Shell (Bash) | openspec-aiko CLI（制品依赖图、多工具命令生成、13 个 Aiko Validator、pipeline 状态机）+ web-artifacts-builder（React + shadcn/ui 单文件 HTML 原型） |
| `plugins/` | AI IDE 编排层 | JavaScript (ESM .mjs) + Markdown (SKILL.md) | 为 Claude Code / Cursor / Codex 提供 skills（起草/校验/归档协议）、commands（11 个 opsx-* 快捷工作流）、hooks（SessionStart 注入 / PostToolUse diagram lint / Stop validate） |
| `scripts/` | 自动化基础设施 | Shell (bash) + Node.js (ESM/mjs) + Python 3 | OpenSpec 全量校验、workflow gate 编排（15+ gate 类型）、dev pipeline 状态机、CI/CD 自动规划（GitLab/GitHub）、demo E2E 验收（pytest + Playwright）、schema-set 打包 |
| `docs/` | 知识层与规则真相源 | Markdown (中文简体) + YAML + TypeScript | 定义四角色 19 制品、5 档 change-type、SSoT、16 个 Validator 规则、Entity Schema、pipeline 节点、CI 集成等所有"怎么做对"的叙事 |
| `examples/` | 示例与演示层 | JavaScript (Express + vitest) + Python (FastAPI + pytest) + TypeScript (Playwright) | 6 个独立 demo（采购订单 / NLP 槽位 / 支付收银台 / 店铺管理 / 商城端到端 / CI-MR 贴图），每个完整映射 OpenSpec changes，验证 spec -> code -> test -> evidence 闭环 |

---

## 二、系统架构图

### 2.1 模块关系图

```mermaid
flowchart TB
    subgraph knowledge["docs/ 知识层"]
        DOCS["docs/<br/>架构/流程/规范文档"]
    end

    subgraph core["openspec/ 规格核心"]
        SCHEMAS["schemas/<br/>4 类 schema 定义<br/>pd/arch/spec/test"]
        CHANGES["changes/<br/>活跃 change 工作区"]
        SPECS["specs/<br/>长期规格库"]
    end

    subgraph toolchain["tools/ 工具链"]
        CLI["openspec-aiko<br/>CLI + 规则引擎<br/>13 Validators"]
        WAB["web-artifacts-builder<br/>HTML 原型构建"]
    end

    subgraph agent["plugins/ AI IDE 编排"]
        SKILLS["skills/<br/>20+ 起草协议"]
        COMMANDS["commands/<br/>11 个 opsx-*"]
        HOOKS["hooks/<br/>3 个生命周期钩子"]
    end

    subgraph auto["scripts/ 自动化"]
        VALIDATE["aiko-validate.sh<br/>全量校验"]
        PIPELINE["pipeline/<br/>dev 状态机"]
        CI["ci/<br/>CI/CD 规划"]
        DEMOE2E["demo E2E<br/>pytest + Playwright"]
    end

    subgraph demo["examples/ 演示"]
        DEMOS["6 个 demo<br/>采购/NLP/支付/店铺/商城/CI贴图"]
    end

    DOCS -->|定义规则| SCHEMAS
    DOCS -->|约束 Validator| CLI
    DOCS -->|指导起草| SKILLS

    SCHEMAS -->|模板 + 实体定义| CHANGES
    CHANGES -->|delta spec sync| SPECS
    CHANGES -->|读取 schema| CLI

    CLI -->|validate/archive/bundle| CHANGES
    CLI -->|instructions 指令| SKILLS
    CLI -->|schema 定义| SCHEMAS

    SKILLS -->|调用 CLI| CLI
    COMMANDS -->|编排 skills| SKILLS
    HOOKS -->|lint + validate| CLI

    VALIDATE -->|调用 CLI| CLI
    PIPELINE -->|读取 .openspec.yaml| CHANGES
    CI -->|触发 validate| VALIDATE
    CI -->|触发 pipeline check| PIPELINE
    DEMOE2E -->|验收 demo| DEMOS

    DEMOS -->|映射| CHANGES
    WAB -->|构建原型| CHANGES
```

### 2.2 端到端工作流图

```mermaid
flowchart LR
    A["需求输入<br/>用户描述功能"] --> B["/opsx:new<br/>创建 change<br/>声明 change-type"]
    B --> C["PD 包起草<br/>vision/stories/<br/>requirements/nfr/<br/>acceptance 等 10 件"]
    C --> D["架构包起草<br/>architecture/adr/<br/>quality-attributes"]
    D --> E["开发包起草<br/>proposal/specs/<br/>design/tasks"]
    E --> F["测试包起草<br/>test-cases/<br/>test-evidence"]
    F --> G["/opsx:apply<br/>按 tasks 实施代码"]
    G --> H["/opsx:verify<br/>三维验证<br/>完整/正确/一致"]
    H --> I["/opsx:archive<br/>归档 + sync<br/>合并到 specs/"]

    style A fill:#e1f5fe
    style I fill:#c8e6c9
```

---

## 三、模块详情

### 3.1 openspec/ -- 规格核心

#### 3.1.1 职责定位

OpenSpec 是 Aiko SDD 方法论的规格核心层。它通过 4 类 schema（pd-driven / arch-driven / spec-driven / test-driven）定义 19 种标准制品的结构、模板、实体字段与分档规则，为 AI Agent 和人类提供统一的制品起草/校验/归档协议。它是整个研发流程的"宪法层"，所有上游需求和下游实现都通过 ID trace 关联到此处。

解决问题：AI 辅助开发中，需求/架构/开发/测试四角色之间缺乏统一的结构化规格语言，导致需求歧义、制品重复、追溯断裂、AI 起草无约束。

#### 3.1.2 技术栈与目录结构

**技术栈：** YAML（schema 定义）+ MDX（制品实例）+ Node.js/MJS（hooks/validators/scripts）；框架依赖 OpenSpec CLI（@fission-ai/openspec）、Aiko SDD 方法论、Claude/Cursor/Codex AI IDE Plugin 体系；关键库 PlantUML（泳道图）、Mermaid（各类图表）、EARS 语法、Gherkin 语法。

**目录结构：**

| 路径 | 用途 |
|------|------|
| `openspec/schemas/pd-driven/` | 产品设计 schema 包：schema.yaml 定义 10 件 PD 制品，entities/ 定义字段类型与校验，templates/ 提供 .mdx 模板 |
| `openspec/schemas/arch-driven/` | 架构师 schema 包：3 件制品（architecture/adr/quality-attributes）的定义、实体与模板 |
| `openspec/schemas/spec-driven/` | 开发层 schema 包：4 件制品（proposal/specs/design/tasks）统一定义，含 apply 节与 changeTypes 分档规则 |
| `openspec/schemas/test-driven/` | 测试 schema 包：2 件制品（test-cases/test-evidence）的定义与模板 |
| `openspec/schemas/*/entities/` | Entity Schema 定义：每个 artifact 的字段类型（type）、布局（layout）、校验（values/idPattern/refPrefixes）、tier（core/extended/full） |
| `openspec/schemas/*/templates/` | MDX 模板：每个 artifact 的骨架，含 front-matter 元数据、索引表、章节占位、禁止列表 |
| `openspec/specs/` | 项目长期规格库：architecture/requirements/acceptance/glossary + capabilities/\<name\>/spec.mdx，由 delta spec sync 合并而来 |
| `openspec/changes/` | 活跃 change 工作区：每个 change 一个目录，含 .openspec.yaml + 按 lane 组织的 .mdx 制品 |
| `openspec/changes/archive/` | 已归档 change：按 YYYY-MM-DD-\<name\>/ 存放，含完整制品与 .openspec.yaml 元数据 |

#### 3.1.3 核心实现

**pd-driven（产品设计工作流）：** 产出 10 件 PD 制品——vision（产品愿景）、stories（用户场景 + PlantUML 泳道图）、requirements（功能需求总表）、nfr（非功能需求 7 大类）、acceptance（验收门禁 predicate 表达式）、product-design（HTML 原型 + IA + 交互）、risks（假设/依赖/风险）、rollout（上线运营）、glossary（术语表）、ai-spec（AI 专属规约）。作为 arch-driven/spec-driven/test-driven 的共同上游。每个制品通过 changeTypes 字段定义 5 档启用规则（required/conditional/optional/skip）。关键文件：`openspec/schemas/pd-driven/schema.yaml`、`openspec/schemas/pd-driven/entities/*.yaml`、`openspec/schemas/pd-driven/templates/*.mdx`。

**arch-driven（架构师工作流）：** 产出 3 件架构制品——architecture（系统级架构概览，只写跨 capability 决策）、adr（架构决策记录 4 段式：Context/Options/Decision/Consequences）、quality-attributes（NFR 目标值的架构实现策略）。上游引用 pd-driven 的 REQ-\*/ACC-\*/NFR-\*，下游供 spec-driven 引用 ARCH-\*/ADR-\*/QA-\*。关键文件：`openspec/schemas/arch-driven/schema.yaml`。

**spec-driven（开发层工作流）：** 产出 4 件开发制品——proposal（工程 change 启动说明）、specs（capability 对外行为契约，EARS + Gherkin 场景，Delta 操作 ADDED/MODIFIED/REMOVED）、design（capability 内部实现设计，含数据流图/降级实现/回滚）、tasks（可执行 checkbox 清单，按档位分 8-10 章）。统一 schema，档位由 change-type 决定哪几件启用。含 apply 节定义实施门禁。关键文件：`openspec/schemas/spec-driven/schema.yaml`。

**test-driven（测试工作流）：** 产出 2 件测试制品——test-cases（测试用例总表，每条 TC-\* trace 到 ACC-\* 或 spec scenario）、test-evidence（测试证据总账，每条 ACC-\* 的实测值与通过状态）。上游引用 acceptance.md 的 ACC-\* 和 specs 的 scenario，归档前所有 ACC-\* 必须 pass。关键文件：`openspec/schemas/test-driven/schema.yaml`。

**Entity Schema 系统：** 定义制品内 `## ID` + yaml 实体的字段类型（entity-id/enum/string/markdown/predicate/plantuml/mermaid/prototype 等）、布局（row/block/list/table/badge/iframe 等）、校验（idPattern/values/refPrefixes）、展示（role:metadata/body/system）和 tier（core/extended/full）规则。每个 artifact 可选关联一个 entitySchema yaml。关键文件：`openspec/schemas/pd-driven/entities/_format.yaml`、`openspec/schemas/spec-driven/entities/_format.yaml`。

**长期规格库（specs/）：** 存储项目级长期活文档——architecture（系统架构 SSoT）、requirements（功能需求总表，合并自各 change）、acceptance（验收门禁）、glossary（术语表）、capabilities/\<name\>/spec.mdx（各 capability 的合并行为契约）。change 的 delta spec 通过 /opsx:sync 合并到此处，group-archive 自动生成合并版本。

**Change 生命周期管理（changes/）：** 每个 change 一个目录，含 .openspec.yaml（schema/change-type/scale/group/status/workflowProfile）+ 制品 .mdx 文件。按 schema 分 lane 组织（pd/arch/dev/test）。完成后 mv 到 archive/YYYY-MM-DD-\<name\>/。group 字段关联同功能的 PD/Arch/Dev/Test 包。status: draft -> ready-to-archive。

#### 3.1.4 对外接口

**CLI 命令：**
- `openspec new change <name> [--schema <name>]` -- 创建新 change 目录
- `openspec status --change <name> [--json]` -- 查看制品状态与依赖图
- `openspec instructions <artifact-id> --change <name> [--json]` -- 获取制品起草指令（template + context + rules）
- `openspec instructions apply --change <name> [--json]` -- 获取实施指令（contextFiles + tasks + progress）
- `openspec list [--json]` -- 列出所有活跃 change
- `openspec schemas [--json]` -- 列出可用 schema 工作流
- `openspec aiko init . [--copy-platform]` -- 消费者项目初始化（slim 模式仅模板）

**Schema 定义：**
- pd-driven（v4, lane=pd, 10 制品）
- arch-driven（v2, lane=arch, 3 制品）
- spec-driven（v1, lane=dev, 4 制品，含 apply 节）
- test-driven（v2, lane=test, 2 制品）
- Entity Schema：每 artifact 关联 entities/\<name\>.yaml，定义 idPattern/fieldType/layout/tier/refPrefixes

**Slash Commands：**
- `/opsx:new` -- 创建新 change，脚手架 + 显示首个制品模板
- `/opsx:propose` -- 一步创建 change 并生成全部所需制品
- `/opsx:continue` -- 继续已有 change，按依赖序创建下一个制品
- `/opsx:ff` -- fast-forward 快速创建全部实施前制品
- `/opsx:explore` -- 探索模式（只读，不实施）
- `/opsx:apply` -- 按 tasks.md checkbox 逐项实施代码变更
- `/opsx:verify` -- 三维度验证（Completeness/Correctness/Coherence）
- `/opsx:sync` -- Agent 驱动 delta spec -> main spec 合并
- `/opsx:archive` -- 归档 change 到 archive/
- `/opsx:bulk-archive` -- 按 group 统一归档 PD/Dev/Test/Arch 包
- `/opsx:onboard` -- 引导式教学完整 OpenSpec 工作流

#### 3.1.5 依赖关系

**外部依赖：** Node.js（hooks/validators/CLI 运行时）、PlantUML（stories.mdx 泳道图渲染）、Mermaid（各类图表）、Claude Code / Cursor / Codex（AI IDE，plugin 加载）、Git（版本控制 + 归档 mv 操作）、YAML 解析器。

**内部依赖：** tools/openspec-aiko（Validator + CLI）、plugins/aiko-openspec（skills + hooks + commands 的 Agent 侧编排）、scripts/（CI/pipeline 脚本）、.cursor/commands/（11 个 opsx-\* slash commands）、.cursor/skills/（21 个 SKILL.md）、docs/（15 篇项目文档）。

#### 3.1.6 关键约束

| 约束名 | 描述 | 来源 |
|--------|------|------|
| 敏捷分档硬约束 | 任何 change 必须显式声明 change-type (xs/s/tech/m/l)，schema 后缀与 change-type 必须一致 | AGENTS.md section 0 |
| 中文语言规范 | 项目内所有人类可读内容默认使用中文（简体），单文件中文字符比例 < 40% 视为可疑 | AGENTS.md section 1 |
| AI 离线与安全约束 | 不调用公网 LLM/API/SaaS，AI 模型与数据不出企业内网，AI 不可用必须降级到手动模式 | AGENTS.md section 0 硬约束 |
| 性能预算 | 指令 <= 5s / 工位 <= 3s / 统计 < 1min / 意图 >= 90% / 推荐 >= 95% | AGENTS.md section 0 硬约束 |
| 19 制品 x 5 档矩阵守门 | 矩阵中标记"跳过"的制品被生成出来，review 拒绝并要求删掉或升档；不确定永远升一档 | AGENTS.md section 0 Review/lint 守门 |
| .openspec.yaml 必填字段 | .openspec.yaml 缺 change-type 或值不在 xs/s/tech/m/l 之内，review 拒绝 | AGENTS.md section 0 |
| 制品总数与 ID 不可变 | PD 10 + 架构 3 + 开发 4 + 测试 2 共 19 制品，一经 approved 不可重命名 ID | AGENTS.md section 0 |

---

### 3.2 plugins/ -- AI IDE 插件

#### 3.2.1 职责定位

Agent 侧编排层：为 AI IDE（Claude Code / Cursor / Codex）提供 skills（起草/校验/归档协议）、commands（opsx-\* 快捷工作流）、hooks（SessionStart 注入 meta skill、PostToolUse diagram lint、Stop 全量 validate）三件套，桥接 IDE Agent 与外部 OpenSpec 规则引擎（tools/openspec-aiko）。

解决问题：AI IDE 中缺少统一的 spec-driven 开发工作流编排能力，Agent 无法按 Aiko 5 档敏捷协议自动起草、校验、流转和归档 OpenSpec 制品。

#### 3.2.2 技术栈与目录结构

**技术栈：** JavaScript (ESM .mjs) + Markdown (SKILL.md)；框架 Claude Code plugin SDK、Cursor plugin format、Codex plugin format；关键库 Node.js built-in modules (fs, path, child_process, url)。

**目录结构：**

| 路径 | 用途 |
|------|------|
| `plugins/aiko-openspec/skills/` | 20+ 技能定义目录，每个子目录含 SKILL.md（Aiko 专用 9 个 + OpenSpec 通用 11 个 + meta skill 1 个） |
| `plugins/aiko-openspec/commands/` | 11 个 opsx-\* slash command 定义（.md 格式），覆盖 change 完整生命周期 |
| `plugins/aiko-openspec/hooks/` | 三个生命周期钩子（SessionStart / PostToolUse / Stop）及其共享 lib |
| `plugins/aiko-openspec/hooks/lib/` | hook 共享工具：hook-output.mjs（跨 IDE JSON 输出）、project-root.mjs（项目根查找 + CLI 入口解析） |
| `plugins/aiko-openspec/.claude-plugin/` | Claude Code / Aiko Studio plugin manifest + marketplace 定义 |
| `plugins/aiko-openspec/.cursor-plugin/` | Cursor IDE plugin manifest（指向 skills/ + commands/ + hooks-cursor.json） |
| `plugins/aiko-openspec/.codex-plugin/` | Codex plugin manifest（skills + commands，无 hooks） |
| `plugins/aiko-openspec/scripts/` | 自检与冒烟测试脚本（self-check.mjs / smoke-all.mjs） |

#### 3.2.3 核心实现

**aiko-new-change：** 所有新 change 的入口——按 5 档决策树判断 change-type，判断 schema（pd/arch/spec/test），写 .openspec.yaml 三字段，创建合规目录骨架。关键文件：`plugins/aiko-openspec/skills/aiko-new-change/SKILL.md`。

**aiko-draft-artifact：** 起草任意 OpenSpec 制品的通用协议——读 change-type 决定启用规则（required/conditional/optional/skip），读 SSoT 决定写什么不能写什么，读 entity schema 决定字段/类型/枚举，PlantUML/Mermaid 生成后必 lint。关键文件：`plugins/aiko-openspec/skills/aiko-draft-artifact/SKILL.md`。

**aiko-pd-package：** PD 包（pd-driven schema）专用工作流——覆盖 vision/stories/requirements/nfr/acceptance/product-design/risks/rollout/glossary/ai-spec 10 件套，按 m/l 档启用范围逐件起草并保证 SSoT 因果链。关键文件：`plugins/aiko-openspec/skills/aiko-pd-package/SKILL.md`。

**aiko-pd-to-arch：** 从 PD 包创建架构包（arch-driven）——读 PD 包 group，用 bundle CLI 写入 references，起草 architecture/adr/quality-attributes。关键文件：`plugins/aiko-openspec/skills/aiko-pd-to-arch/SKILL.md`。

**aiko-pd-to-dev：** 从 PD 包推导开发包（spec-driven）——capability 行为契约 + 工程任务，支持 dev-only/test-first/dev-then-test 三种运行模式，可选 TDD。关键文件：`plugins/aiko-openspec/skills/aiko-pd-to-dev/SKILL.md`。

**aiko-pd-to-test：** 从 PD 包推导测试包（test-driven）——只读 PD acceptance.mdx 的 ACC-\*，写产品级端到端验收用例（API + Browser E2E），不 trace dev spec。关键文件：`plugins/aiko-openspec/skills/aiko-pd-to-test/SKILL.md`。

**aiko-apply-dev：** 开发包代码实施 + PD 验收门禁——阶段 A 完成 capability tasks，阶段 B 生成 PD 级 E2E 脚本（读 test 包），阶段 C 执行 E2E 并回填 test-evidence。关键文件：`plugins/aiko-openspec/skills/aiko-apply-dev/SKILL.md`。

**aiko-dev-pipeline：** 开发执行流水线编排——dor -> impl -> tdd -> e2e_gen -> e2e_run -> evidence -> ready 七阶段，用 aiko.pipeline.node 防跳过，仅 advance-node.sh 可推进。关键文件：`plugins/aiko-openspec/skills/aiko-dev-pipeline/SKILL.md`。

**aiko-validate-and-fix：** 校验与修复指引——覆盖 16 个 Validator（matrix/trace/entity-schema/ai-constraints/perf-budget/ssot/language/pre-archive 等）的错误码与修复方法查找表。关键文件：`plugins/aiko-openspec/skills/aiko-validate-and-fix/SKILL.md`。

**hooks 系统：** 三个生命周期钩子——SessionStart 注入 meta skill、PostToolUse 编辑 .md/.mdx 后 lint PlantUML/Mermaid、Stop 可选全量 validate（AIKO_VALIDATE_ON_STOP=1）。关键文件：`plugins/aiko-openspec/hooks/session-start.mjs`、`plugins/aiko-openspec/hooks/diagram-lint-post-tool-use.mjs`、`plugins/aiko-openspec/hooks/openspec-validate-stop.mjs`。

**opsx-\* slash commands（11 个）：** 面向用户的快捷工作流入口，覆盖 new/apply/propose/continue/ff/archive/bulk-archive/verify/sync/explore/onboard 完整生命周期，每个 command 内含完整的步骤定义与 guardrails。关键文件：`plugins/aiko-openspec/commands/opsx-*.md`。

#### 3.2.4 对外接口

**API 调用（依赖 CLI）：**
- `openspec new change <name> --schema <schema>`
- `openspec status --change <name> --json`
- `openspec instructions <artifact-id> --change <name> --json`
- `openspec instructions apply --change <name> --json`
- `openspec list --json`
- `openspec archive <name>`
- `openspec validate <name> --type change --strict`
- `openspec bundle apply-metadata <group> --role <role>`
- `openspec bundle resolve <group>`
- `./scripts/aiko-validate.sh`
- `./scripts/pipeline/init-pipeline.sh --change <feature> --demo <demo>`
- `./scripts/pipeline/advance-node.sh --change <feature> --to <node>`

**Slash Commands：** `/opsx-new`、`/opsx-apply`、`/opsx-propose`、`/opsx-continue`、`/opsx-ff`、`/opsx-archive`、`/opsx-bulk-archive`、`/opsx-verify`、`/opsx-sync`、`/opsx-explore`、`/opsx-onboard`

#### 3.2.5 依赖关系

**外部依赖：** Node.js（hooks 运行时）、OpenSpec CLI（openspec 命令全集）、Git for Windows（Windows 上 Stop hook 需 bash）、Claude Code / Cursor / Codex IDE（plugin 宿主）、scripts/aiko-validate.sh、scripts/pipeline/ 脚本。

**内部依赖：** tools/openspec-aiko（CLI + 规则引擎，提供 lintDiagramFieldsInFile / formatFileDiagramLintReport / loadEntityArtifactSchemaFile / suggestNextEntityId 等 API）、AGENTS.md（项目宪法）、openspec/config.yaml（消费者项目配置）、openspec/schemas/（四 schema 定义）、docs/agile-tiers.md（19 制品 x 5 档矩阵）、docs/single-source-of-truth.md（SSoT 守则）、docs/validator-catalog.md（Validator 完整规则）。

#### 3.2.6 关键约束

| 约束名 | 描述 | 来源 |
|--------|------|------|
| 规则引擎外置 | Plugin 本身不包含规则引擎，规则引擎在 tools/openspec-aiko；本 plugin 只做 Agent 侧编排与即时反馈 | plugins/aiko-openspec/README.md |
| 真相源在 plugin skills/ | skills/ 是真相源，.cursor/skills/ 是开发副本；重大变更需同步两边 | plugins/aiko-openspec/README.md |
| 敏捷分档硬约束 | 任何 change 必须声明 change-type (xs/s/tech/m/l)，不确定永远升一档 | AGENTS.md section 0 |
| AI 安全约束 | AI 不可用必须降级到手动模式、AI 模型与数据不出企业内网、不调用公网 LLM/API/SaaS | AGENTS.md section 0 |

---

### 3.3 scripts/ -- 脚本与 CI 流水线

#### 3.3.1 职责定位

aiko-sdd 的自动化基础设施层，承担 OpenSpec 校验、workflow gate 编排、dev pipeline 状态机、CI/CD 规划执行、demo E2E 验收、schema 打包分发等核心自动化职责。是连接 openspec 规范层（schemas/changes/config）与 CI 平台（GitLab/GitHub）的桥梁。

解决问题：项目需要在本地开发、pre-commit、CI/CD 三个层面保证 OpenSpec 制品合规性、workflow gate 执行、pipeline 状态推进和 demo E2E 验收，同时支持 GitLab/GitHub 双平台的自动化流水线。

#### 3.3.2 技术栈与目录结构

**技术栈：** Shell (bash) + Node.js (ESM/mjs) + Python 3（辅助）；框架 pre-commit framework、node:test、pytest、Playwright；关键库 yaml（YAML 解析）、node:fs/path/child_process（Node.js 内置模块）、Python pathlib/os/xml.etree。

**目录结构：**

| 路径 | 用途 |
|------|------|
| `scripts/` | 顶层入口脚本（校验、workflow gate、bootstrap、pre-commit 安装、schema 打包、trace 图生成、迁移等） |
| `scripts/ci/` | CI/CD 专用脚本（workflow gates 自动规划、release CD、各 demo E2E、MR 报告、Runner 预拉、触发路径 SSOT） |
| `scripts/lib/` | 共享 Node.js 库（workflow gate runner、atom registry、demo e2e registry、路径解析、config 校验） |
| `scripts/pipeline/` | Dev pipeline 状态机（init/status/check/advance + mjs 核心逻辑） |
| `scripts/hooks/` | pre-commit hook 入口（aiko-validate-precommit.sh） |
| `scripts/demo/` | demo 生命周期演示脚本（payment lifecycle 全流程） |

#### 3.3.3 核心实现

**OpenSpec 校验引擎：** 自动定位 OpenSpec CLI（vendored / workspace / PATH），遍历 `openspec/changes/` 下所有 change 目录逐个执行 `openspec validate --strict`，汇总通过/失败数。作为本地 pre-commit、CI PR 门禁、手动执行三种场景的统一入口。关键文件：`scripts/aiko-validate.sh`、`scripts/hooks/aiko-validate-precommit.sh`、`scripts/bootstrap-openspec.sh`。

**Workflow Gate 编排器：** 根据 `openspec/config.yaml` 中 `aiko.gitPaths`（merge 边 -> gate 列表）和 `aiko.workflowProfiles`（profile -> gate 列表），按顺序执行 gate 序列。支持 15+ 种 gate 类型：validate、pipeline、ci-e2e、unit、integration、release、pre-archive、bundle、archive-group、hook-local 等。关键文件：`scripts/lib/workflow-gate-runner.mjs`、`scripts/lib/workflow-atom-registry.mjs`、`scripts/aiko-merge-gate.sh`、`scripts/aiko-workflow-run.sh`。

**Dev Pipeline 状态机：** 管理开发包的流程状态（dor -> impl -> tdd -> e2e_gen -> e2e_run -> evidence -> ready），状态写入 `.openspec.yaml#aiko.pipeline.node` + history。advance 时检查前置条件（tasks.md 段落完成度）+ 执行 gate（validate / e2e），gate 通过才推进。关键文件：`scripts/pipeline/pipeline.mjs`、`scripts/pipeline/init-pipeline.sh`、`scripts/pipeline/advance-node.sh`。

**CI 自动规划引擎：** GitLab/GitHub MR 触发时，根据 git diff 变更文件自动推导需要执行的 merge targets 和 demo targets。解析 change 的 group/workflowProfile/gitPath 元数据，去重后调用 aiko-merge-gate.sh 执行。`scripts/ci/ci-paths.yaml` 是触发路径的 SSOT。关键文件：`scripts/ci/run-workflow-gates.mjs`、`scripts/ci/run-workflow-gates.sh`。

**Release CD 流水线：** main/tag 发布后执行 release gates + 归档 + 产物打包（npm pack、E2E 报告聚合到 public/）。可选 npm publish（需 NPM_TOKEN）。post-gitlab-release.sh 将 .tgz 产物挂到 GitLab Release。关键文件：`scripts/ci/run-release-cd.mjs`、`scripts/ci/run-release-cd.sh`。

**Demo E2E 测试套件：** 为每个 demo（payment / shop-checkout / store-admin / e2e-mall-flow）提供独立的 E2E 脚本，执行 pytest（API 验收）+ Playwright（浏览器验收）。demo-e2e-registry 从 config.yaml#aiko.demos 读取注册表，避免硬编码。关键文件：`scripts/ci/payment-demo-e2e.sh`、`scripts/ci/shop-checkout-e2e.sh`、`scripts/ci/demo-e2e.template.sh`。

**Schema Set 打包器：** 将 4 条 lane 的 schema.yaml 聚合为 manifest.json + schemas + docs + skills，打成 zip 供 Collab 端消费。SSoT：每个 schema.yaml 的 artifact.changeTypes 是档位启用规则的唯一真相源。关键文件：`scripts/build-schema-set-zip.mjs`。

**路径解析工具库：** 统一解析 Aiko 项目根、OpenSpec CLI 包路径（vendored / runtime / npm 全局）、dist 目录、schemas 目录。所有 mjs 模块共用。关键文件：`scripts/lib/aiko-paths.mjs`。

#### 3.3.4 对外接口

**CLI 命令：**
- `scripts/aiko-validate.sh` -- 全量 OpenSpec change 校验（本地/CI/pre-commit 统一入口）
- `scripts/aiko-validate-workflow-config.sh` -- 校验 config.yaml workflowProfiles + gitPaths
- `scripts/aiko-merge-gate.sh --merge <edge> --change <name>` -- 按 merge 边执行 gate 序列
- `scripts/aiko-workflow-run.sh --profile <name> --change <name>` -- 按 profile 执行 gate 序列
- `scripts/bootstrap-openspec.sh [--force]` -- 初始化/编译 tools/openspec-aiko vendored 副本
- `scripts/install-pre-commit-hook.sh [--uninstall]` -- 安装/卸载 pre-commit hook
- `scripts/build-schema-set-zip.mjs [--out <path>]` -- 打包 schema-set zip
- `scripts/build-trace-graph.sh [--output <path>]` -- 生成 change 互引用 mermaid 图
- `scripts/lint-diagram-fields.mjs <file> [--json]` -- 扫描 PlantUML/Mermaid 字段合规性
- `scripts/pipeline/init-pipeline.sh --change <name> [--demo <demo>]` -- 初始化 pipeline 状态
- `scripts/pipeline/advance-node.sh --change <name> --to <node>` -- 推进 pipeline 节点
- `scripts/pipeline/check-pipeline-gate.sh --change <name> [--min-node <node>]` -- 检查 pipeline 是否达标
- `scripts/ci/run-workflow-gates.sh [--dry-run]` -- CI 自动规划并执行 workflow gates
- `scripts/ci/run-release-cd.sh [--dry-run]` -- CI release CD
- `scripts/ci/payment-demo-e2e.sh` -- payment-demo E2E（pytest + Playwright）
- `scripts/ci/store-admin-e2e.sh` -- store-admin-demo E2E
- `scripts/ci/post-mr-e2e-report.sh` -- 在 GitLab MR 评论中发布 E2E 报告

**配置接口：**
- `openspec/config.yaml#aiko.workflowProfiles` -- profile name -> { tier, packages, sections, tests, gates, bundle, ready-at, archive, pipeline }
- `openspec/config.yaml#aiko.gitPaths` -- path name -> { stages, merges: { edge -> gate[] } }
- `openspec/config.yaml#aiko.demos` -- demo key -> { e2e: script-path, unit: script-path }
- `openspec/config.yaml#aiko.cd` -- { gates, groupGates, npmPack }
- `.openspec.yaml#aiko.pipeline` -- { node, history[], demo } -- pipeline 状态写入点
- `scripts/ci/ci-paths.yaml` -- validate/workflow/release 三类触发路径 SSOT

#### 3.3.5 依赖关系

**外部依赖：** Node.js（ESM runtime）、npm / npm ci、bash、Python 3（迁移脚本 + pytest E2E）、pre-commit framework、shellcheck、gitleaks、Playwright + Chromium、pytest、GitLab CI API、GitHub Actions、Docker、zip、curl。

**内部依赖：** tools/openspec-aiko（vendored OpenSpec CLI）、openspec/config.yaml（配置中心）、openspec/schemas（四条 lane）、openspec/changes（pipeline 状态写入点）、openspec/workflow-vocabulary.yaml（workflow 编排词汇表）、AGENTS.md（全局硬约束）、docs/agile-tiers.md、.pre-commit-config.yaml、.gitlab-ci.yml、.github/workflows/。

#### 3.3.6 关键约束

| 约束名 | 描述 | 来源 |
|--------|------|------|
| Shell 脚本规范 | scripts 中 shell 脚本统一 set -euo pipefail，确保错误不静默传播 | scripts 全部 .sh 文件头部约定 |
| 简洁优先 | 不实现用户没要求的功能；不为只用一次的代码做抽象 | AGENTS.md 通用 LLM 编码准则 section 2 |
| 外科手术式改动 | 只动必须动的；不顺手优化邻近代码；沿用现有风格 | AGENTS.md 通用 LLM 编码准则 section 3 |

---

### 3.4 tools/ -- 工具链

#### 3.4.1 职责定位

aiko-sdd 项目的基础设施工具链层。openspec-aiko 是 OpenSpec CLI 的 Aiko 定制分支，提供 spec-driven 开发框架（4 层 schema、19 制品、5 档 change-type、25+ AI 工具适配）和 Aiko 硬约束校验（13 个 Validator）。web-artifacts-builder 是前端原型构建辅助工具，用于生成 claude.ai 可消费的单文件 HTML artifact。

解决问题：AI 编码助手在需求仅存在于聊天历史时表现不可预测；多工具（25+ AI IDE/CLI）间缺乏统一的 spec-driven 工作流；Aiko 团队的硬约束无法在通用 OpenSpec 中自动校验。

#### 3.4.2 技术栈与目录结构

**技术栈：** TypeScript (Node.js >= 20.19.0) + Shell (Bash)；框架 commander（CLI 框架）、vitest（测试框架）、esbuild（构建打包）；关键库 zod ^4.0.17（schema 校验）、yaml ^2.8.2（YAML 解析）、chalk ^5.5.0、ora ^8.2.0、@inquirer/prompts ^7.8.0、fast-glob ^3.3.3、posthog-node ^5.20.0。web-artifacts-builder：React 18 + Tailwind CSS 3.4.1 + Parcel + shadcn/ui。

**目录结构：**

| 路径 | 用途 |
|------|------|
| `tools/openspec-aiko/src/cli/` | CLI 入口（commander 注册全部子命令、遥测 hook） |
| `tools/openspec-aiko/src/commands/` | CLI 命令实现（init/validate/change/spec/show/config/schema/bundle/aiko-workflow 等） |
| `tools/openspec-aiko/src/core/` | 核心逻辑层（config/init/update/profiles/global-config/migration/artifact-graph/command-generation/completions/templates） |
| `tools/openspec-aiko/src/core/command-generation/adapters/` | 25+ AI 工具适配器（Claude/Cursor/Windsurf/Gemini/Copilot 等） |
| `tools/openspec-aiko/src/core/artifact-graph/` | 制品依赖图引擎（schema 加载/Zod 校验/Kahn 拓扑排序/状态查询） |
| `tools/openspec-aiko/src/aiko/` | Aiko 扩展层（13 个 validators + pipeline + workflow gate + init + tier-matrix） |
| `tools/openspec-aiko/src/aiko/validators/` | 每条硬约束一个文件（matrix/trace/ai-constraints/perf-budget/ssot/language 等） |
| `tools/openspec-aiko/schemas/` | 四层 schema 定义（pd-driven/arch-driven/spec-driven/test-driven） |
| `tools/openspec-aiko/test/` | 测试套件（core 单元测试 + cli-e2e 测试 + aiko 扩展 265 个独立测试） |
| `tools/web-artifacts-builder/scripts/` | Web artifact 构建脚本（init-artifact.sh + bundle-artifact.sh + shadcn-components.tar.gz） |

#### 3.4.3 核心实现

**CLI 命令入口（openspec）：** 基于 commander 的 CLI 入口，注册 init/update/config/validate/show/change/spec/completion/feedback/schema/bundle/aiko 等全部子命令。支持 --no-color、--tools、--profile 等全局选项，含 PostHog 匿名遥测。关键文件：`tools/openspec-aiko/src/cli/index.ts`、`tools/openspec-aiko/src/commands/*.ts`、`tools/openspec-aiko/bin/openspec.js`。

**项目初始化引擎（init）：** 交互式/非交互式初始化 OpenSpec 项目。支持 27 种 AI 工具自动检测（detectionPaths）、Skill/Command 双交付模式、legacy 清理迁移、profile 选择（core/custom）。关键文件：`tools/openspec-aiko/src/core/init.ts`、`tools/openspec-aiko/src/core/config.ts`。

**多工具命令生成器（command-generation）：** 工具无关的命令内容生成框架。CommandContent 定义通用命令数据，ToolCommandAdapter 接口为每种 AI 工具实现路径和 frontmatter 格式。CommandAdapterRegistry 注册 25+ 适配器（Claude/Cursor/Windsurf/Gemini/GitHub Copilot 等）。关键文件：`tools/openspec-aiko/src/core/command-generation/generator.ts`、`tools/openspec-aiko/src/core/command-generation/adapters/*.ts`。

**制品依赖图（artifact-graph）：** 基于 schema.yaml 的制品依赖 DAG。使用 Kahn 算法计算拓扑构建顺序（getBuildOrder），查询就绪制品、阻塞关系和完成状态。Zod 校验 schema 格式，检测重复 ID、悬空 requires 引用和循环依赖。关键文件：`tools/openspec-aiko/src/core/artifact-graph/graph.ts`、`tools/openspec-aiko/src/core/artifact-graph/resolver.ts`。

**四层 Schema 体系：** 定义 4 条工作流 schema——pd-driven（产品 10 制品）、arch-driven（架构 3 制品）、spec-driven（开发 4 制品，统一 5 档）、test-driven（测试 2 制品）。每条 schema 含 artifacts 依赖图、changeTypes 档位矩阵、entitySchema、templates/\*.mdx 模板。关键文件：`tools/openspec-aiko/schemas/*/schema.yaml`。

**Aiko 扩展校验层：** 13 个 Validator 覆盖——change-type 必填、19x5 矩阵合规、trace.upstream 引用真实性、AI 约束（fallback/内网/不调公网 LLM）、性能预算、SSoT 防重复、中文规范、NFR <-> ACC 互覆盖、glossary 使用率、scenario 质量、ID 唯一性、归档前完整性、dev-coverage。Fail-soft + Opt-in 设计（Aiko 扩展默认关闭，需 config.yaml 设 aiko.enabled: true）。关键文件：`tools/openspec-aiko/src/aiko/validators/*.ts`、`tools/openspec-aiko/src/aiko/validate-all-changes.ts`。

**Aiko Pipeline 与 Workflow Gate：** openspec aiko pipeline 子命令集（init/status/check/advance）管理 dev change 的流水线状态推进。openspec aiko workflow 子命令（run/merge-gate）按 workflowProfile 或 gitPath merge 边执行 gates。关键文件：`tools/openspec-aiko/src/commands/aiko-workflow.ts`、`tools/openspec-aiko/src/aiko/pipeline-state.ts`。

**Shell 自动补全（completions）：** 为 bash/zsh/fish/powershell 四种 shell 生成 openspec CLI 命令自动补全脚本。关键文件：`tools/openspec-aiko/src/core/completions/completion-provider.ts`。

**Web Artifacts Builder：** 基于 shell 脚本的 claude.ai HTML 原型构建工具。init-artifact.sh 创建 React 18 + TypeScript + Vite + Tailwind CSS + shadcn/ui 项目（含 40+ 预装组件）；bundle-artifact.sh 使用 Parcel + html-inline 打包为单文件 HTML artifact。关键文件：`tools/web-artifacts-builder/scripts/init-artifact.sh`、`tools/web-artifacts-builder/scripts/bundle-artifact.sh`。

#### 3.4.4 对外接口

**CLI 命令：**
- `openspec init [path]` -- 初始化 OpenSpec 项目（--tools/--force/--profile）
- `openspec update` -- 刷新 agent instructions 和 slash commands
- `openspec config` -- 管理全局配置（profile/delivery）
- `openspec validate <change> --type change` -- 校验单个 change（含 Aiko 扩展校验）
- `openspec change list/show` -- 列出/查看 active changes
- `openspec spec` -- 查看 spec 文件
- `openspec schema` -- schema 管理
- `openspec bundle` -- 打包
- `openspec completion` -- shell 自动补全安装
- `openspec aiko init [path]` -- Aiko 消费者项目初始化
- `openspec aiko validate` -- 校验全部 active changes（13 个 Aiko validators）
- `openspec aiko pipeline init/status/check/advance` -- dev change 流水线状态管理
- `openspec aiko workflow run/merge-gate` -- 按 profile 或 git merge 边执行 gates

**Slash Commands：** `/opsx:propose`、`/opsx:explore`、`/opsx:apply`、`/opsx:archive`、`/opsx:new`、`/opsx:continue`、`/opsx:ff`、`/opsx:sync`、`/opsx:verify`、`/opsx:bulk-archive`、`/opsx:onboard`

#### 3.4.5 依赖关系

**外部依赖：** Node.js >= 20.19.0、commander ^14.0.0、@inquirer/prompts ^7.8.0、chalk ^5.5.0、ora ^8.2.0、yaml ^2.8.2、zod ^4.0.17、fast-glob ^3.3.3、posthog-node ^5.20.0、vitest ^3.2.4、typescript ^5.9.3、eslint ^9.39.2、pnpm、changeset、React 18 + Vite + Parcel + Tailwind CSS 3.4.1 + shadcn/ui。

**内部依赖：** AGENTS.md（全局硬约束）、openspec/config.yaml（aiko.enabled 开关）、openspec/changes/\*\*/.openspec.yaml（每个 change 的声明）、四层 schema 定义之间的上下游引用关系。

#### 3.4.6 关键约束

| 约束名 | 描述 | 来源 |
|--------|------|------|
| Aiko 扩展层 Fail-soft + Opt-in | Aiko 扩展默认关闭，需项目显式在 openspec/config.yaml 设 aiko.enabled: true；Aiko 崩溃不阻塞 OpenSpec 原校验 | tools/openspec-aiko/src/aiko/README.md |
| 简洁优先 | 不实现用户没要求的功能；不做预测性设计；200 行能压成 50 行就重写 | AGENTS.md 通用准则 section 2 |
| 外科手术式改动 | 只动必须动的；不顺手优化邻近代码；沿用现有风格 | AGENTS.md 通用准则 section 3 |

---

### 3.5 docs/ -- 项目文档

#### 3.5.1 职责定位

aiko-sdd 项目的知识层与规则真相源：定义四角色 19 制品、5 档 change-type、SSoT、Validator 规则、Entity Schema、流水线节点、CI 集成等所有"怎么做对"的叙事；不运行、不存储业务实例，只约束与指导其他模块（schemas/changes/scripts/skills）的行为。

解决问题：AI-native 开发团队缺少把"业务到代码"的整个 SDLC 标准化、机器化、可追溯的统一文档与规则源。

#### 3.5.2 技术栈与目录结构

**技术栈：** Markdown（中文简体为主）+ YAML（schema/config）+ TypeScript（工具实现层）；框架 OpenSpec 1.3.x（vendored 在 tools/openspec-aiko/）、pre-commit framework、GitHub Actions / GitLab CI；关键库 mermaid / PlantUML（图表渲染）、yaml / zod（schema 解析与校验）。

**目录结构：**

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
| `docs/walkthroughs/` | 多个 demo 端到端流转实例 |

#### 3.5.3 核心实现

**总览与导航：** `docs/architecture-overview.md` 一图总览开发主流程、Git 分支流转（enterprise 默认 profile）、三层门禁体系；`docs/master-design.md` 提供 SDD 总纲 + 四角色 19 制品 + 全集术语表。

**敏捷分档（change-type）：** `docs/agile-tiers.md` 定义 5 档（xs/s/tech/m/l）决策树、19 制品 x 5 档矩阵、升降档规则、AI 起草协议；是 Validator matrix 规则的叙事源。

**单一事实源（SSoT）：** `docs/single-source-of-truth.md` 裁决 19 个制品各自"什么放在哪里"，定义一处定义 + ID 引用 + 延伸不重复 + 职责单一四条铁律；是 Validator ssot 的规则源。

**原子能力与可编排清单：** `docs/atomic-capabilities.md` 列出所有可独立开关、自由组合的编排原子（ATOM-TIER/PKG-\*/PIPELINE/GATE-\* 等）；定义一体化模块与硬检验分层 L0-L3；workflow profile 配方来源。

**Entity Schema 实现定义：** `docs/entity-schema.md` 定义各 lane 制品内 `## ID` + yaml 实体的字段类型、布局、校验、展示规则；真相源为 `openspec/schemas/<lane>/entities/*.yaml` 与 `tools/openspec-aiko/src/aiko/entity-schema/types.ts`。

**Validator 目录：** `docs/validator-catalog.md` 列出全部 16 个已落地 Validator 的 ID、规则、错误码、配置开关、修复方法；覆盖 matrix/trace/language/ssot/perf-budget/ai-constraints/entity-schema 等。

**Dev 包执行流水线：** `docs/pipeline-state.md` 定义 tasks 勾选与 aiko.pipeline 流程状态的分工；节点枚举 dor -> impl -> tdd -> e2e_gen -> e2e_run -> evidence -> ready；防 AI 绕过 validate/TDD/E2E。

**CI/CD 集成：** `docs/openspec-ci.md` 描述 bootstrap-openspec.sh、aiko-validate.sh、pre-commit hook、GitHub Actions / GitLab CI 三个集成点；路径 SSOT 在 `scripts/ci/ci-paths.yaml`。

**上手与端到端演练：** `docs/quickstart.md` 30 分钟上手路径；`docs/end-to-end-walkthrough.md` 和 `docs/walkthroughs/*.md` 提供真实场景端到端流转日志。

#### 3.5.4 对外接口

**CLI 命令引用：**
- `./scripts/bootstrap-openspec.sh` -- 首次/升级初始化
- `./scripts/aiko-validate.sh` -- 本地手动校验
- `./scripts/install-pre-commit-hook.sh` -- 装 pre-commit hook
- `./scripts/pipeline/init-pipeline.sh --change <feature>` -- 初始化 pipeline
- `./scripts/pipeline/advance-node.sh --change <feature> --to <node>` -- 推进 pipeline
- `./scripts/build-trace-graph.sh` -- 生成跨 change 引用图

**Slash Commands 引用：** `/opsx:new`、`/opsx:apply`、`/opsx:archive`、`/opsx:verify`、`/opsx:propose`、`/opsx:explore`、`/opsx:onboard`

#### 3.5.5 依赖关系

**外部依赖：** OpenSpec 1.3.x（vendored 在 tools/openspec-aiko/）、Node.js >= 20.19、Git（GitLab/GitHub）、pre-commit framework、TypeScript（Validator 与 Entity Schema 实现层）、mermaid / PlantUML。

**内部依赖：** AGENTS.md（项目宪法）、openspec/schemas/（四 lane schema 定义 + entities/\*.yaml 真相源）、openspec/config.yaml（workflowProfiles / gitPaths / demos 配置）、tools/openspec-aiko/src/aiko/（Validator/Entity Schema/pipeline 实现）、scripts/（bootstrap/validate/pipeline/ci 脚本）、.cursor/skills/aiko-\*（AI 起草 skill）、openspec/changes/（业务实例，docs 不存储）。

#### 3.5.6 关键约束

| 约束名 | 描述 | 来源 |
|--------|------|------|
| docs 模块自身不存储业务实例 | docs 只描述规则与流程，不存储业务实例值；业务事实写在 openspec/changes/\*\*/\*.mdx | docs/entity-schema.md section 1 |
| 中文优先 | 所有人类可读内容默认使用中文（简体），技术术语/路径保留英文 | AGENTS.md section 1 |

---

### 3.6 examples/ -- 示例与演示

#### 3.6.1 职责定位

作为 aiko-sdd 仓库的示例与演示层，承载 6 个独立 demo（采购订单 CRUD + 状态机、NLP 槽位抽取、支付收银台、店铺管理后台、商城端到端生命周期、CI/MR 贴图集成），每个 demo 都对应上游 OpenSpec changes，是工具链验证的"活证据"。不属于核心业务代码，不部署到生产环境。

解决问题：Aiko OpenSpec 工具链（PD -> 架构 -> 开发 -> 测试）产出的制品需要真实可运行的代码来验证端到端闭环，而非仅有文档。

#### 3.6.2 技术栈与目录结构

**技术栈：** JavaScript (ESM, Node.js) + Python 3.10+ + TypeScript (Browser E2E 测试)；框架 Express.js ^4.21.0、FastAPI >= 0.115、Vite 5.4.x、React 19、shadcn/ui；关键库 better-sqlite3 ^11.7.0、uvicorn >= 0.32、httpx >= 0.27、PyYAML >= 6.0、@playwright/test 1.60.0、vitest ^3.1.0、supertest ^7.0.0、pytest >= 8.0。

**目录结构：**

| 路径 | 用途 |
|------|------|
| `examples/purchase-order-demo/` | 采购订单 CRUD + 状态机 demo（Node Express + SQLite），含 React 原型 |
| `examples/nlp-slot-demo/` | NLP 楼栋槽位抽取 demo（Python 纯本地），验证 spec -> code -> test -> evidence 闭环 |
| `examples/payment-demo/` | 支付收银台 demo（FastAPI + SQLite + Playwright），验证 PD 验收 E2E 闭环 |
| `examples/store-admin-demo/` | 店铺管理后台 demo（FastAPI + SQLite + Playwright） |
| `examples/e2e-mall-flow-demo/` | 商城端到端生命周期 demo（登录 -> 商品 -> 下单 -> 支付），三包 + Git 分支流转 |
| `examples/ci-mr-e2e-report/` | CI/MR 内嵌 E2E 截图的集成模式文档（纯 README） |
| `examples/*/artifacts/` | 各 demo 真实运行结果（pytest/playwright 报告、截图），供 test-evidence 引用 |
| `examples/*/tests/e2e/browser/` | Playwright Browser E2E 测试（TypeScript spec + evidence 工具） |

#### 3.6.3 核心实现

**purchase-order-demo（采购订单 CRUD + 状态机）：** Node Express + better-sqlite3 实现采购订单 CRUD，含 draft -> submitted -> approved/rejected 状态机，支持分页查询、软删除、乐观锁更新。附带 React 原型（prototype/react-app/）和 PlantUML 流程图。集成测试用 vitest + supertest，10 个用例覆盖创建/更新/删除/状态流转。关键文件：`examples/purchase-order-demo/src/app.js`、`examples/purchase-order-demo/src/repository.js`。

**nlp-slot-demo（NLP 楼栋槽位抽取）：** 纯 Python 本地查表 + 模糊匹配实现楼栋槽位抽取，验证 spec -> code -> test -> evidence 端到端闭环。4 级匹配优先级（标准名/别名/模糊/fallback），置信度阈值可配置（MatchConfig dataclass）。13 个 pytest 用例 + 30 条 benchmark 数据集。NFC 归一化、降级路径均通过测试验证。关键文件：`examples/nlp-slot-demo/aiko_nlp_slot/slot_extractor.py`、`examples/nlp-slot-demo/aiko_nlp_slot/data/building-aliases.yaml`。

**payment-demo（支付收银台）：** FastAPI + SQLite 实现支付创建/查询/回调标记已支付，含 HMAC 签名验证。前端收银台（checkout/pending/success 页面）。能力单测（pytest）+ API E2E + Playwright Browser E2E 三层测试。验证 PD 验收 E2E 闭环（payment-pd -> payment-test -> payment capability）。关键文件：`examples/payment-demo/payment_service/app.py`、`examples/payment-demo/web/checkout.html`。

**store-admin-demo（店铺管理后台）：** FastAPI + SQLite 实现店铺 CRUD + 商品管理，含状态切换（active/inactive）。前端管理后台。pytest 单测 + Playwright E2E。Bearer token 鉴权。关键文件：`examples/store-admin-demo/store_admin_service/app.py`。

**e2e-mall-flow-demo（商城端到端生命周期）：** 端到端业务场景：登录 -> 浏览商品 -> 下单 -> 支付 -> 回调确认。集成商品/订单/支付三个 Repository，Playwright Browser E2E 覆盖完整用户路径。验证三包（PD/Test/Dev）+ Git 分支流转闭环。关键文件：`examples/e2e-mall-flow-demo/shop_checkout_service/app.py`。

**ci-mr-e2e-report（CI/MR 内嵌截图示例）：** 纯文档目录（仅 README.md），描述 GitLab MR 评论里自动贴 E2E 验收截图的 CI 模式。关键文件：`examples/ci-mr-e2e-report/README.md`。

#### 3.6.4 对外接口

**API 端点：**
- `POST /api/purchase-orders` -- 创建采购订单（purchase-order-demo）
- `GET /api/purchase-orders/:id` -- 查询单个订单（purchase-order-demo）
- `PATCH /api/purchase-orders/:id/status` -- 状态流转 submit/approve/reject（purchase-order-demo）
- `POST /api/payments` -- 创建支付（payment-demo / e2e-mall-flow-demo）
- `POST /api/payments/callback` -- 支付渠道回调（HMAC 签名验证）
- `GET /api/stores` -- 店铺列表（store-admin-demo）
- `POST /api/stores/:storeId/products` -- 创建商品（store-admin-demo）
- `GET /api/products` -- 商品列表（e2e-mall-flow-demo）

**CLI 命令：**
- `npm start` -- 启动采购订单服务（端口 3000）
- `npm test` -- 运行 vitest 集成测试（purchase-order-demo）
- `pytest tests/test_payment_service.py` -- 支付能力单测
- `npm run test:e2e:payment` -- Playwright Browser E2E（payment-demo）
- `npm run test:e2e:mall` -- Playwright Browser E2E（e2e-mall-flow-demo）
- `scripts/ci/payment-demo-e2e.sh` -- CI 支付 E2E 全流程
- `scripts/ci/store-admin-e2e.sh` -- CI 店铺管理 E2E 全流程

**数据 Schema：**
- purchase_orders 表（id, supplier, total_amount, status, note, created_at, updated_at, deleted_at）
- payment_order 表（payment_id, order_id, amount, payer_id, status, channel_txn_id）
- store 表（store_id, name, address, status）
- building-aliases.yaml（buildings: [{id, standard, aliases}]）

#### 3.6.5 依赖关系

**外部依赖：** Express.js ^4.21.0、better-sqlite3 ^11.7.0、vitest ^3.1.0 + supertest ^7.0.0、FastAPI >= 0.115、uvicorn >= 0.32、httpx >= 0.27、pytest >= 8.0、@playwright/test 1.60.0、PyYAML >= 6.0、React 19 + Vite 5 + shadcn/ui、PlantUML。

**内部依赖：** openspec/changes/add-nlp-intent-slot-pd/（nlp-slot-demo PD 包）、openspec/changes/payment-pd/（payment-demo PD 包）、openspec/changes/payment/（payment-demo 开发包）、openspec/changes/e2e-mall-flow/（e2e-mall-flow-demo 开发包）、scripts/ci/payment-demo-e2e.sh、scripts/ci/post-mr-e2e-report.sh、.gitlab-ci.yml。

#### 3.6.6 关键约束

| 约束名 | 描述 | 来源 |
|--------|------|------|
| 中文实体名 NFC 归一化 | 中文实体名统一 UTF-8 NFC（unicodedata.normalize('NFC', x)） | AGENTS.md section 0 硬约束 |
| AI 降级路径 | AI 不可用时必须降级到手动模式 | AGENTS.md section 0 硬约束 |
| 硬约束不可省 | AGENTS.md 硬约束在任何档位都不可省；缺字段必须就近塞到现有制品 | AGENTS.md section 0 |

---

## 四、模块依赖关系

```mermaid
graph TD
    AGENTS["AGENTS.md<br/>项目宪法"] --> DOCS["docs/<br/>知识层"]
    AGENTS --> OPENSPEC["openspec/<br/>规格核心"]
    AGENTS --> TOOLS["tools/<br/>工具链"]
    AGENTS --> SCRIPTS["scripts/<br/>CI/流水线"]
    AGENTS --> PLUGINS["plugins/<br/>AI IDE 编排"]

    DOCS -->|定义规则与叙事| OPENSPEC
    DOCS -->|Validator 规则源| TOOLS
    DOCS -->|指导起草协议| PLUGINS

    OPENSPEC -->|schema 定义| TOOLS
    OPENSPEC -->|changes 工作区| SCRIPTS
    OPENSPEC -->|模板 + 实体| PLUGINS

    TOOLS -->|CLI validate/archive/bundle| OPENSPEC
    TOOLS -->|CLI API| PLUGINS
    TOOLS -->|vendored CLI| SCRIPTS

    PLUGINS -->|调用 CLI| TOOLS
    PLUGINS -->|编排 change| OPENSPEC
    PLUGINS -->|调用 scripts| SCRIPTS

    SCRIPTS -->|校验 changes| OPENSPEC
    SCRIPTS -->|调用 CLI| TOOLS
    SCRIPTS -->|E2E 验收| EXAMPLES["examples/<br/>演示层"]

    EXAMPLES -->|映射 changes| OPENSPEC
    EXAMPLES -->|CI 集成| SCRIPTS
```

**依赖层次说明：**
- **AGENTS.md** 是顶层宪法，所有模块都受其硬约束
- **docs/** 是知识层，定义规则和叙事，不执行代码
- **openspec/** 是规格核心，所有模块围绕其 schemas/changes/specs 运作
- **tools/** 提供 CLI 工具链，被 plugins/ 和 scripts/ 共同消费
- **plugins/** 是 Agent 编排层，桥接 IDE 与 tools/ + openspec/
- **scripts/** 是自动化层，桥接 CI 平台与 openspec/ + tools/
- **examples/** 是验证层，通过真实代码映射 openspec/changes/ 证明闭环

---

## 五、核心业务概念

| 概念 | 英文 | 定义 | 贯穿模块 |
|------|------|------|----------|
| OpenSpec | OpenSpec | 规格驱动开发框架，通过 4 类 schema 定义 19 种标准制品的结构、模板与分档规则，为 AI Agent 和人类提供统一的制品起草/校验/归档协议 | openspec/（定义）、tools/（CLI 实现）、plugins/（Agent 编排）、docs/（规则叙事） |
| Change | Change | 一次功能变更的工作单元，包含 .openspec.yaml 元数据（schema/change-type/scale/group/status）和按 lane 组织的 .mdx 制品文件；是 OpenSpec 的最小交付单元 | openspec/changes/（工作区）、scripts/pipeline/（状态管理）、plugins/（创建与流转） |
| Artifact | Artifact（制品） | 每个 change 内按 schema 定义产出的结构化文档（.mdx 格式），共 19 种：PD 10 件 + 架构 3 件 + 开发 4 件 + 测试 2 件；每种制品有固定的 ID 前缀、模板和 entity schema | openspec/schemas/（定义）、tools/（校验）、plugins/（起草）、docs/agile-tiers.md（矩阵） |
| Schema | Schema（模式） | 定义一条工作流 lane 的制品集合、依赖关系、changeTypes 分档规则和 entity schema；项目内置 4 条：pd-driven（产品）、arch-driven（架构）、spec-driven（开发）、test-driven（测试） | openspec/schemas/（定义）、tools/openspec-aiko/schemas/（vendored 副本）、docs/（叙事） |
| Validator | Validator（验证器） | 自动校验制品合规性的规则引擎，共 16 个已落地：matrix（矩阵合规）、trace（引用真实性）、language（中文规范）、ssot（单一事实源）、ai-constraints（AI 降级）、perf-budget（性能预算）、entity-schema（字段校验）等 | tools/openspec-aiko/src/aiko/validators/（实现）、docs/validator-catalog.md（规则）、scripts/aiko-validate.sh（执行入口） |
| Pipeline | Pipeline（流水线） | 开发包（spec-driven change）的执行状态机，7 个节点：dor -> impl -> tdd -> e2e_gen -> e2e_run -> evidence -> ready；状态写入 .openspec.yaml#aiko.pipeline，防 AI 跳过验证步骤 | tools/openspec-aiko/src/aiko/pipeline-state.ts（实现）、scripts/pipeline/（shell 入口）、docs/pipeline-state.md（定义）、plugins/aiko-dev-pipeline（Agent 编排） |
| change-type | change-type（档位） | 敏捷分档机制，5 档：xs（极小）/ s（小）/ tech（技术）/ m（中）/ l（大）；决定每个 change 需要产出哪些制品（19x5 矩阵），不确定永远升一档，不允许降档 | docs/agile-tiers.md（叙事源）、openspec/schemas/\*/schema.yaml（changeTypes 矩阵）、tools/openspec-aiko/src/aiko/tier-matrix.ts（实现）、AGENTS.md section 0（硬约束） |
| SSoT | Single Source of Truth（单一事实源） | 裁决 19 个制品各自"什么放在哪里"的四条铁律：一处定义 + ID 引用 + 延伸不重复 + 职责单一；违反则 Validator ssot 报错 | docs/single-source-of-truth.md（定义）、tools/openspec-aiko/src/aiko/validators/ssot.ts（校验）、openspec/specs/（长期 SSoT 存储） |

---

## 六、关键约束与信任边界

### 6.1 中文语言约束

- **规则：** 项目内所有人类可读内容默认使用中文（简体），技术术语/路径/代码块保留英文
- **细节：** 中英文/数字间留半角空格；中文实体名统一 UTF-8 NFC；单文件中文字符比例 < 40% 视为可疑（EARS/mermaid/glossary 除外）；yaml 含中文冒号/空格时用引号包裹
- **来源：** `AGENTS.md` section 1 语言规范
- **校验：** Validator `language`（`tools/openspec-aiko/src/aiko/validators/language.ts`）

### 6.2 change-type 分档规则

- **规则：** 任何 change 必须显式声明 change-type（xs / s / tech / m / l），决定写哪些制品
- **细节：** 不确定永远升一档，不允许降档求加速；schema 后缀与 change-type 必须一致；19 制品 x 5 档矩阵定义每种制品在每档的启用状态（required / conditional / optional / skip）
- **来源：** `AGENTS.md` section 0 敏捷分档、`docs/agile-tiers.md`
- **校验：** Validator `matrix`（`tools/openspec-aiko/src/aiko/validators/matrix.ts`）、Review/lint 守门

### 6.3 AI 不可用降级

- **规则：** AI 不可用时必须降级到手动模式；所有 AI capability 必须列出降级路径
- **细节：** 不调用公网 LLM/API/SaaS；AI 模型与数据不出企业内网；训练集与评估集严格隔离；AI 不可用在任何档位都不可省掉降级方案
- **来源：** `AGENTS.md` section 0 硬约束
- **校验：** Validator `ai-constraints`（`tools/openspec-aiko/src/aiko/validators/ai-constraints.ts`）

### 6.4 数据不出企业内网

- **规则：** AI 模型与数据不出企业内网；不调用公网 LLM/API/SaaS
- **细节：** 所有 AI 起草必须基于本地 OpenSpec 制品和本地 schema；PostHog 遥测仅收集匿名 CLI 使用数据
- **来源：** `AGENTS.md` section 0 硬约束
- **校验：** Validator `ai-constraints`

### 6.5 性能预算

| 指标 | 阈值 |
|------|------|
| 指令解析 | <= 5s |
| 工位查询 | <= 3s |
| 统计汇总 | < 1min |
| 意图识别准确率 | >= 90% |
| 推荐准确率 | >= 95% |

- **来源：** `AGENTS.md` section 0 硬约束
- **校验：** Validator `perf-budget`（`tools/openspec-aiko/src/aiko/validators/perf-budget.ts`）

### 6.6 Review/lint 守门

- **规则：** .openspec.yaml 缺 change-type 或值不合法 -> review 拒绝；schema 后缀与 change-type 不一致 -> 拒绝；矩阵中标记"跳过"的制品被生成 -> 拒绝并要求删掉或升档
- **细节：** 三层门禁——本地 pre-commit hook（`scripts/hooks/aiko-validate-precommit.sh`）、CI PR 门禁（`scripts/ci/run-workflow-gates.mjs`）、手动全量校验（`scripts/aiko-validate.sh`）
- **来源：** `AGENTS.md` section 0 Review/lint 守门
- **实现：** 16 个 Validator 全部参与守门（`docs/validator-catalog.md`）

---

## 七、数据存储

本项目以文件驱动为主，无数据库，所有状态和配置均以文件形式存储。

### 7.1 YAML Schemas

| 文件 | 用途 |
|------|------|
| `openspec/schemas/pd-driven/schema.yaml` | PD 层 10 制品定义、changeTypes 矩阵、artifacts 依赖图 |
| `openspec/schemas/arch-driven/schema.yaml` | 架构层 3 制品定义 |
| `openspec/schemas/spec-driven/schema.yaml` | 开发层 4 制品定义，含 apply 节 |
| `openspec/schemas/test-driven/schema.yaml` | 测试层 2 制品定义 |
| `openspec/schemas/*/entities/*.yaml` | 每种制品的字段级 Entity Schema（类型/布局/校验/tier） |
| `openspec/config.yaml` | 项目级配置中心：aiko.workflowProfiles / aiko.gitPaths / aiko.demos / aiko.cd / aiko.project |
| `openspec/workflow-vocabulary.yaml` | workflow 编排词汇表：sections / tests / gates / gitStages |
| `openspec/changes/*/.openspec.yaml` | 每个 change 的元数据：schema / change-type / scale / group / status / workflowProfile / aiko.pipeline |
| `scripts/ci/ci-paths.yaml` | CI 触发路径 SSOT：validate / workflow / release 三类 |

### 7.2 Markdown 制品

| 路径 | 用途 |
|------|------|
| `openspec/changes/*/` 下的 .mdx 文件 | 活跃 change 的 19 种制品实例（vision/stories/requirements/nfr/acceptance/product-design/risks/rollout/glossary/ai-spec/architecture/adr/quality-attributes/proposal/specs/design/tasks/test-cases/test-evidence） |
| `openspec/specs/` | 项目长期规格库：architecture.mdx / requirements.mdx / acceptance.mdx / glossary.mdx + capabilities/\<name\>/spec.mdx |
| `openspec/changes/archive/` | 已归档 change 的完整制品集 |
| `plugins/aiko-openspec/skills/*/SKILL.md` | 20+ 技能定义文件（Aiko 起草协议 + OpenSpec 通用工作流） |
| `plugins/aiko-openspec/commands/*.md` | 11 个 opsx-\* slash command 定义 |
| `docs/*.md` | 项目文档（架构/流程/规范/演练） |

### 7.3 Shell 脚本

| 路径 | 用途 |
|------|------|
| `scripts/aiko-validate.sh` | 全量 OpenSpec change 校验入口 |
| `scripts/aiko-merge-gate.sh` | 按 merge 边执行 gate 序列 |
| `scripts/aiko-workflow-run.sh` | 按 profile 执行 gate 序列 |
| `scripts/bootstrap-openspec.sh` | 初始化/编译 vendored CLI |
| `scripts/install-pre-commit-hook.sh` | 安装 pre-commit hook |
| `scripts/build-schema-set-zip.mjs` | 打包 schema-set zip |
| `scripts/build-trace-graph.sh` | 生成跨 change mermaid 引用图 |
| `scripts/lint-diagram-fields.mjs` | PlantUML/Mermaid 字段 lint |
| `scripts/pipeline/init-pipeline.sh` | 初始化 pipeline 状态 |
| `scripts/pipeline/advance-node.sh` | 推进 pipeline 节点 |
| `scripts/pipeline/pipeline-status.sh` | 查看 pipeline 状态 |
| `scripts/pipeline/check-pipeline-gate.sh` | CI pipeline 达标检查 |
| `scripts/ci/run-workflow-gates.sh` | CI 自动规划执行 |
| `scripts/ci/run-release-cd.sh` | Release CD 流水线 |
| `scripts/ci/*-e2e.sh` | 各 demo E2E 测试脚本 |
| `tools/web-artifacts-builder/scripts/init-artifact.sh` | Web artifact 项目初始化 |
| `tools/web-artifacts-builder/scripts/bundle-artifact.sh` | 打包单文件 HTML |

### 7.4 配置文件

| 文件 | 用途 |
|------|------|
| `.openspec.yaml` | 每个 change 的元数据声明 |
| `openspec/config.yaml` | 项目级配置（workflowProfiles / gitPaths / demos / cd / project） |
| `plugins/aiko-openspec/hooks/hooks.json` | IDE hook 注册（SessionStart / PostToolUse / Stop） |
| `.pre-commit-config.yaml` | pre-commit hooks 配置 |
| `.gitlab-ci.yml` | GitLab CI job 定义 |
| `.github/workflows/*.yml` | GitHub Actions workflow |
| `tools/openspec-aiko/package.json` | CLI 包定义（依赖 / scripts / bin） |
| `manifest.json` | schema-set zip 内的聚合清单 |

---

## 八、待确认事项

### openspec 模块

1. **CLI 实现验证：** `tools/openspec-aiko` 目录在当前仓库可能为独立仓库或尚未初始化，CLI 命令（openspec new/status/instructions 等）的实际实现代码无法在消费者仓库验证
2. **Plugin skills 同步：** `plugins/aiko-openspec/skills/` 下的 20+ 个 skill SKILL.md 与 `.cursor/skills/` 开发副本之间的同步机制，README 提到"以后以 plugin 为准"但当前两套并存
3. **Entity Schema 运行时：** entity schema 的运行时消费者（IDE UI 渲染、validator 校验）的具体实现细节，文档提到 openspec-aiko entity-schema validator 但源码可能不在消费者仓库
4. **Group 关联校验：** group 字段关联同功能的 PD/Arch/Dev/Test 包的自动化程度（bulk-archive 依赖命名约定 \*-pd/\*-arch/\*-test），是否有更严格的关联校验
5. **Pipeline 状态机：** `.openspec.yaml` 中 `aiko.pipeline` 字段（node/demo/history/gate）的完整状态机定义需确认 `docs/pipeline-state.md` 的详细说明
6. **workflowProfile 枚举：** workflowProfile 字段（如 new-feature-s/refactor-tech）的完整枚举值与各 schema 的映射关系

### plugins 模块

7. **OpenSpec 通用 skill 同步：** `skills/` 目录下 `openspec-*` 系列 11 个通用 skill 与 `.cursor/skills/` 开发副本之间的同步状态是否一致
8. **Codex hook 支持：** `.codex-plugin/` 目前无 hooks 配置，Codex 平台是否支持 hook 机制尚未明确
9. **Bulk-archive 配置：** `opsx-bulk-archive` 命令依赖 config.yaml 的 `aiko.archive.merge` 和 `aiko.archive.requireReview` 配置项，这些字段在消费者项目中的默认值和普及程度未知
10. **Pipeline 脚本位置：** `aiko-dev-pipeline` 引用的 `scripts/pipeline/init-pipeline.sh` 和 `advance-node.sh` 是否存在于 monorepo 中（Glob 未扫到 scripts/ 目录，可能在 tools/ 或其他位置）
11. **Skill 选用边界：** `openspec-*` 通用 skill 与 `aiko-*` 专用 skill 之间是否有明确的选用边界文档

### scripts 模块

12. **迁移脚本归档：** `migrate-pm-to-pd.sh` 为一次性迁移脚本，是否已执行完毕可归档或删除
13. **PD-to-Dev 测试对齐：** `test-pd-to-dev.sh` 输出的 prompt 是否与最新 SKILL.md 对齐，是否有自动化验证机制
14. **CI 路径同步：** `scripts/ci/ci-paths.yaml` 与 `.gitlab-ci.yml` / `.github/workflows` 的 `rules.changes` 是否已完全同步
15. **Demo E2E 模板：** `demo-e2e.template.sh` 中 `__DEMO_NAME__` 占位符替换是否有自动化 init 脚本
16. **CD 环境变量：** `AIKO_CD_NPM_PUBLISH` 和 `AIKO_CD_ARCHIVE` 环境变量在生产 CI 中是否已启用
17. **Workflow Registry 降级：** `workflow-atom-registry.mjs` 中 `loadWorkflowRegistry` 依赖 `tools/openspec-aiko/dist` 编译产物，若未编译会降级为推断，是否影响 gate 校验准确性

### tools 模块

18. **Runtime 目录：** `runtime/` 目录在当前工作树下为空，pipeline 和 workflow-gate-runner 的 .mjs 脚本是否在 npm publish 时由 build.js 生成
19. **Web Artifacts Builder 发布方式：** `web-artifacts-builder` 目前仅有 3 个文件，无 package.json 也无测试，是否作为独立 npm 包发布还是仅作为 Skill 附件
20. **Pipeline 与 Workflow 关系：** `openspec aiko pipeline` 与 `openspec aiko workflow` 两套机制的关系和适用场景划分是否有统一计划
21. **上游同步：** openspec-aiko 是 Fission-AI/OpenSpec 的 fork 还是独立项目？Aiko 扩展层如何与上游保持同步
22. **Tier Matrix 完整性：** AGENTS.md 提到的 `docs/agile-tiers.md` 中 19 制品 x 5 档矩阵的完整定义是否已完全体现在 `tier-matrix.ts` 中
23. **Review Gate 自动化：** `schemas/spec-driven/schema.yaml` 中 apply 节的 review gate 是否有自动化工具支持还是纯人工流程

### docs 模块

24. **Spikes 文档：** `docs/spikes-and-discovery.md` 在 agile-tiers.md 末尾声明"下一批补"，但当前 docs/ 下未见到该文件，是否已延期
25. **Validator 数量口径：** `docs/master-design.md` 声称"12 Validator 守门体系"，但 `validator-catalog.md` 实际已列出 16 个 Validator，数字口径是否需同步更新
26. **Trace Graph 刷新：** `trace-graph.md` 为自动生成（2026-05-17），是否有 CI 定期刷新机制
27. **Workflow Profile 打通：** `atomic-capabilities.md` section 5 提到的"五种需求类型 workflowProfile"与 `openspec/config.yaml` 的 `aiko.workflowProfiles` 字段是否已与 `.cursor/skills` 内的 skill 完全打通
28. **旧 Schema 别名迁移：** `agile-tiers.md` 中旧 schema 名 `spec-driven-xs/s/tech/m/l` 作为 alias 保留，存量 change 数量与迁移计划是否有时间表

### examples 模块

29. **Purchase Order 原型：** `purchase-order-demo/prototype/react-app/po-prototype` 是独立的 React 原型应用还是主服务的 UI 层
30. **Demo 代码复用：** `e2e-mall-flow-demo` 与 `payment-demo` 共享大量代码模式（signature.py, payment_repository.py 等），是否有计划抽取公共库
31. **Store Admin 三包引用：** `store-admin-demo` 缺少 README 中的 OpenSpec 三包路径引用
32. **CI-MR 模块归属：** `ci-mr-e2e-report` 仅有一个 README.md，`post-mr-e2e-report.sh` 脚本位于 `scripts/ci/` 而非 examples 内部，是否应视为独立模块
33. **NLP Benchmark 扩展：** `nlp-slot-demo` 的 benchmark 数据集（30 条）是否有计划扩展到 README 中提到的 200+ 真实场景规模
34. **Examples 索引：** examples 下是否应有统一的 README.md 或索引文件说明各 demo 之间的关系
