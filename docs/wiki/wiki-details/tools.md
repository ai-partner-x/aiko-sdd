# 工具链（openspec-aiko / web-artifacts-builder）详情文档

---

## 1. 引言

工具链层（`tools/`）是 Aiko SDD 项目的基础设施支柱，承载着"制品驱动开发"（Spec-Driven Development）从需求到交付的全流程自动化能力。它由两个核心子系统组成：**openspec-aiko** 与 **web-artifacts-builder**。

openspec-aiko 是 Fission-AI/OpenSpec CLI 的 Aiko 定制分支，提供了一套完整的 spec-driven 开发框架。它定义了四层 schema 体系（pd-driven / arch-driven / spec-driven / test-driven），覆盖 19 个制品、5 档 change-type 的敏捷分档矩阵，并通过 25+ AI 工具适配器（Claude、Cursor、Windsurf、Gemini 等）实现跨 IDE 的统一工作流。更重要的是，它在通用 OpenSpec 之上叠加了 Aiko 团队的硬约束校验层——13 个 Validator 覆盖了中文规范、AI 降级路径、性能预算、SSoT 防重复等关键约束，确保 AI 起草的制品始终符合企业规范。

web-artifacts-builder 则是一个轻量的 Shell 脚本工具，专注于为 claude.ai 生成单文件 HTML 原型 artifact。它通过 `init-artifact.sh` 一键初始化 React 18 + TypeScript + Vite + Tailwind CSS + shadcn/ui 项目，再通过 `bundle-artifact.sh` 打包为可直接粘贴到 claude.ai 的单文件 HTML，是前端快速原型的重要辅助工具。

---

## 2. 项目结构

| 路径 | 用途 |
|------|------|
| `tools/openspec-aiko/src/cli/` | CLI 入口，commander 注册全部子命令、PostHog 遥测 hook |
| `tools/openspec-aiko/src/commands/` | CLI 命令实现（init/validate/change/spec/show/config/schema/bundle/aiko-workflow 等） |
| `tools/openspec-aiko/src/core/` | 核心逻辑层（config/init/update/profiles/global-config/artifact-graph/command-generation/completions/templates） |
| `tools/openspec-aiko/src/core/command-generation/adapters/` | 25+ AI 工具适配器，每个实现 `ToolCommandAdapter` 接口 |
| `tools/openspec-aiko/src/core/artifact-graph/` | 制品依赖图引擎（schema 加载 / Zod 校验 / Kahn 拓扑排序 / 状态查询） |
| `tools/openspec-aiko/src/aiko/` | Aiko 扩展层（13 个 validators + pipeline + workflow gate + tier-matrix） |
| `tools/openspec-aiko/src/aiko/validators/` | 每条硬约束一个文件（matrix/trace/ai-constraints/perf-budget/ssot/language 等） |
| `tools/openspec-aiko/schemas/` | 四层 schema 定义（pd-driven / arch-driven / spec-driven / test-driven） |
| `tools/openspec-aiko/schemas/*/entities/` | 每种制品的字段级 schema 定义（类型/布局/校验规则） |
| `tools/openspec-aiko/schemas/*/templates/` | 每种制品的 Markdown 模板（.mdx） |
| `tools/openspec-aiko/test/` | 测试套件（core 单元测试 + cli-e2e 测试 + aiko 扩展 265 个独立测试） |
| `tools/openspec-aiko/docs/` | 项目文档（concepts/opsx/installation/supported-tools/customization） |
| `tools/web-artifacts-builder/scripts/` | Web artifact 构建脚本（init-artifact.sh + bundle-artifact.sh + shadcn-components.tar.gz） |

---

## 3. 核心组件

**CLI 命令入口（openspec）**
基于 commander 的命令行入口，注册了 init、update、config、validate、change、spec、show、schema、bundle、completion、feedback、aiko 等全部子命令。支持 `--no-color`、`--tools`、`--profile` 等全局选项，并通过 PostHog 进行匿名遥测。入口文件位于 `tools/openspec-aiko/src/cli/index.ts`，bin 入口为 `tools/openspec-aiko/bin/openspec.js`。

**项目初始化引擎（init）**
交互式/非交互式初始化 OpenSpec 项目，支持 27 种 AI 工具的自动检测（detectionPaths），提供 Skill 和 Command 双交付模式。支持 legacy 清理迁移和 profile 选择（core / custom）。非交互模式通过 `--tools claude,cursor` 指定工具列表。核心文件：`tools/openspec-aiko/src/core/init.ts`、`tools/openspec-aiko/src/core/config-prompts.ts`。

**多工具命令生成器（command-generation）**
工具无关的命令内容生成框架。`CommandContent` 定义通用命令数据结构，`ToolCommandAdapter` 接口为每种 AI 工具实现路径和 frontmatter 格式。`CommandAdapterRegistry` 注册了 25+ 适配器，覆盖 Claude、Cursor、Windsurf、Gemini、GitHub Copilot 等主流工具，支持 skills 和 commands 双产出。关键文件：`tools/openspec-aiko/src/core/command-generation/generator.ts`、`tools/openspec-aiko/src/core/command-generation/registry.ts`。

**制品依赖图（artifact-graph）**
基于 `schema.yaml` 的制品依赖 DAG。使用 Kahn 算法计算拓扑构建顺序（`getBuildOrder`），支持查询就绪制品、阻塞关系和完成状态。Zod 负责 schema 格式校验，能自动检测重复 ID、悬空 requires 引用和循环依赖。核心文件：`tools/openspec-aiko/src/core/artifact-graph/graph.ts`、`tools/openspec-aiko/src/core/artifact-graph/resolver.ts`。

**四层 Schema 体系**
定义了四条工作流 schema：pd-driven（产品层 10 制品）、arch-driven（架构层 3 制品）、spec-driven（开发层 4 制品，统一 5 档）、test-driven（测试层 2 制品）。每条 schema 包含 artifacts 依赖图、changeTypes 档位矩阵、entitySchema 和 templates/*.mdx 模板。schema 文件位于 `tools/openspec-aiko/schemas/` 下各子目录。

**Aiko 扩展校验层**
Aiko 团队的硬约束扩展层，共 13 个 Validator，覆盖：change-type 必填、19×5 矩阵合规、trace.upstream 引用真实性、AI 约束（fallback/内网/不调公网 LLM）、性能预算、SSoT 防重复、中文规范、NFR↔ACC 互覆盖、glossary 使用率、scenario 质量、ID 唯一性、归档前完整性、dev-coverage。Fail-soft 设计保证 Aiko 扩展崩溃不阻塞 OpenSpec 原校验。核心文件：`tools/openspec-aiko/src/aiko/validators/*.ts`。

**Aiko Pipeline 与 Workflow Gate**
`openspec aiko pipeline` 子命令集（init/status/check/advance）管理 dev change 的流水线状态推进；`openspec aiko workflow` 子命令（run/merge-gate）按 workflowProfile 或 gitPath merge 边执行 gates。支持 `--dry-run`、`--demo` 等调试选项。关键文件：`tools/openspec-aiko/src/commands/aiko-workflow.ts`、`tools/openspec-aiko/src/aiko/pipeline-state.ts`。

**Skill 模板与 Profile 系统**
为 11 个 OPSX 工作流（propose/explore/new/continue/apply/ff/sync/archive/bulk-archive/verify/onboard）生成 Skill 和 Command 模板。Profile 系统控制 core（4 个核心工作流）或 custom（全部 11 个）的安装范围。文件：`tools/openspec-aiko/src/core/templates/skill-templates.ts`。

**Shell 自动补全（completions）**
为 bash/zsh/fish/powershell 四种 shell 生成 openspec CLI 命令的自动补全脚本，每种 shell 有独立的 generator 和 installer。文件：`tools/openspec-aiko/src/core/completions/`。

**Web Artifacts Builder**
基于 Shell 脚本的 claude.ai HTML 原型构建工具。`init-artifact.sh` 创建 React 18 + TypeScript + Vite + Tailwind CSS + shadcn/ui 项目（含 40+ 预装组件）；`bundle-artifact.sh` 使用 Parcel + html-inline 打包为单文件 HTML artifact。自动检测 Node 版本（>= 18），Node 18 兼容模式锁定 Vite 5.4.11。文件：`tools/web-artifacts-builder/scripts/`。

---

## 4. 架构总览

```mermaid
graph TB
    subgraph "CLI 入口层"
        CLI["openspec CLI<br/>commander + PostHog"]
    end

    subgraph "命令层"
        CMD_INIT["init"]
        CMD_VALIDATE["validate"]
        CMD_CHANGE["change"]
        CMD_AIKO["aiko *"]
        CMD_OTHER["spec/show/config/schema/bundle"]
    end

    subgraph "核心逻辑层 (core/)"
        INIT_ENGINE["项目初始化引擎<br/>27 工具自动检测"]
        CMD_GEN["命令生成器<br/>25+ Adapter Registry"]
        ART_GRAPH["制品依赖图<br/>Kahn 拓扑排序"]
        TEMPLATES["Skill/Profile 模板系统"]
        COMPLETIONS["Shell 补全"]
    end

    subgraph "Aiko 扩展层 (aiko/)"
        TIER["tier-matrix<br/>19×5 矩阵"]
        PIPELINE["Pipeline 状态机"]
        WORKFLOW["Workflow Gate"]
        subgraph "13 Validators"
            V_MATRIX["matrix"]
            V_TRACE["trace"]
            V_AI["ai-constraints"]
            V_PERF["perf-budget"]
            V_SSOT["ssot"]
            V_LANG["language"]
            V_OTHER["nfr-acceptance / glossary / scenario / id / pre-archive / dev-coverage / bundle"]
        end
    end

    subgraph "Schema 层 (schemas/)"
        S_PD["pd-driven<br/>10 制品"]
        S_ARCH["arch-driven<br/>3 制品"]
        S_SPEC["spec-driven<br/>4 制品"]
        S_TEST["test-driven<br/>2 制品"]
    end

    subgraph "外部工具"
        CLAUDE["Claude"]
        CURSOR["Cursor"]
        WINDSURF["Windsurf"]
        OTHERS["25+ AI IDEs"]
    end

    CLI --> CMD_INIT & CMD_VALIDATE & CMD_CHANGE & CMD_AIKO & CMD_OTHER
    CMD_INIT --> INIT_ENGINE
    CMD_VALIDATE --> ART_GRAPH & TIER
    CMD_AIKO --> PIPELINE & WORKFLOW & V_MATRIX & V_TRACE & V_AI & V_PERF & V_SSOT & V_LANG & V_OTHER
    INIT_ENGINE --> CMD_GEN & TEMPLATES
    CMD_GEN --> CLAUDE & CURSOR & WINDSURF & OTHERS
    ART_GRAPH --> S_PD & S_ARCH & S_SPEC & S_TEST
    TIER --> S_PD & S_ARCH & S_SPEC & S_TEST
    V_MATRIX --> TIER
```

---

## 5. 详细组件分析

**制品依赖图（artifact-graph）实现细节**

`graph.ts` 使用 Kahn 算法实现拓扑排序：从入度为 0 的制品开始，逐层移除已完成的节点，最终得到构建顺序。`schema.ts` 使用 Zod 对 schema.yaml 进行结构校验，确保每个 artifact 节点都有合法的 `id`、`requires` 引用。`resolver.ts` 负责查询就绪制品（所有依赖已完成）和阻塞关系（哪些制品阻塞了当前制品）。`state.ts` 维护制品的当前状态（pending / in-progress / done），`instruction-loader.ts` 加载每个制品的 instruction 模板内容。校验阶段会检测三类错误：重复 ID（同一 schema 内 id 冲突）、悬空引用（requires 指向不存在的制品）、循环依赖（Kahn 算法处理完仍有剩余节点）。

**多工具命令生成器（command-generation）实现细节**

`types.ts` 定义 `CommandContent` 通用数据结构，包含 name、description、instructions、parameters 等字段。`CommandAdapterRegistry` 注册每个适配器，适配器实现 `ToolCommandAdapter` 接口，包含两个核心方法：`getCommandPath(name)` 返回该工具期望的命令文件路径（如 Claude 的 `.claude/commands/` 或 Cursor 的 `.cursor/rules/`），`formatFrontmatter(content)` 生成该工具要求的 frontmatter 格式（YAML / JSON / 自定义）。`generator.ts` 将 CommandContent 通过 Registry 分发给所有启用的适配器，生成对应的命令文件。这种适配器模式使得新增 AI 工具支持只需添加一个适配器文件，不影响核心生成逻辑。

**Aiko 扩展校验层实现细节**

13 个 Validator 每个独立一个文件，实现统一接口。`matrix.ts` 读取 `.openspec.yaml` 的 `change-type` 字段，对照 `tier-matrix.ts` 中定义的 19×5 矩阵，判断哪些制品应生成、哪些应跳过。`trace.ts` 验证 `trace.upstream` 引用的真实性——即引用的上游制品是否真实存在且状态合法。`ai-constraints.ts` 扫描制品内容，要求所有 AI capability 必须列出降级路径（fallback），且不得调用公网 LLM/API/SaaS。`perf-budget.ts` 校验性能预算声明是否符合硬约束（指令 ≤ 5s / 工位 ≤ 3s / 统计 < 1min / 意图 ≥ 90% / 推荐 ≥ 95%）。`ssot.ts` 防止同一事实被多个制品重复定义（Single Source of Truth）。`language.ts` 检查中文实体名是否 UTF-8 NFC，yaml 中含中文冒号/空格时是否用引号包裹，单文件中文字符比例是否 < 40%（EARS/mermaid/glossary 除外）。校验层整体采用 Fail-soft 设计：Aiko 扩展崩溃时 OpenSpec 原校验继续运行；采用 Opt-in 设计：需在 `openspec/config.yaml` 显式设置 `aiko.enabled: true` 才激活。

**项目初始化引擎（init）实现细节**

`init.ts` 首先扫描目标目录，通过 `detectionPaths` 配置自动识别 27 种 AI 工具的存在（如检测 `.claude/` 目录判断 Claude，`.cursor/` 判断 Cursor）。`config-prompts.ts` 使用 `@inquirer/prompts` 提供交互式配置，支持用户选择 profile（core 安装 4 个核心工作流 / custom 安装全部 11 个）和 delivery 模式（Skill / Command / 双交付）。非交互模式通过 `--tools claude,cursor --profile core` 参数跳过所有提示。初始化完成后，`config.ts` 将配置写入 `openspec/config.yaml`，`global-config.ts` 维护全局用户偏好。legacy 迁移逻辑负责清理旧版本的配置文件和目录结构。

**Pipeline 与 Workflow Gate 实现细节**

`pipeline-state.ts` 维护 dev change 的流水线状态机，状态包括 draft → in-review → approved → implemented → archived。`openspec aiko pipeline advance` 命令尝试推进到下一状态，每次推进前执行对应的 gate 检查。`workflow-config.ts` 定义了不同 `workflowProfile` 的 gate 序列；`group-archive.ts` 支持批量归档操作。`openspec aiko workflow merge-gate` 基于 git merge 边（当前分支与目标分支的差异）执行 gates，确保 merge 前所有校验通过。`--dry-run` 选项允许预览 gate 执行结果而不实际修改状态。

**Web Artifacts Builder 实现细节**

`init-artifact.sh` 首先检测 Node 版本（要求 >= 18），若为 Node 18 则启用兼容模式（锁定 Vite 5.4.11 以避免 ESM 兼容问题）。脚本创建 Vite + React + TypeScript 项目，配置 Tailwind CSS 3.4.1，解压 `shadcn-components.tar.gz` 预装的 40+ shadcn/ui 组件到项目中。`bundle-artifact.sh` 使用 Parcel 构建项目，再用 html-inline 将所有 CSS/JS 内联到单个 HTML 文件，该文件可直接粘贴到 claude.ai 的 artifact 中运行。

---

## 6. 依赖分析

**内部依赖**

工具链层与 Aiko SDD 项目的其他模块存在紧密的依赖关系。AGENTS.md 是全局硬约束的来源，被 Aiko 扩展层的 13 个 validators 直接消费。`openspec/config.yaml` 是项目级配置，控制 aiko.enabled 开关和工具列表。`openspec/changes/**/.openspec.yaml` 是每个 change 的元数据声明，包含 change-type 和 scale 字段，被 matrix validator 和 tier-matrix 消费。四层 schema 之间存在层级依赖：arch-driven 消费 pd-driven 的产出，spec-driven 消费 pd-driven + arch-driven 的产出，test-driven 消费 pd-driven 的 acceptance 和 spec-driven 的 specs。

**外部依赖**

| 依赖 | 版本 | 用途 |
|------|------|------|
| Node.js | >= 20.19.0 | CLI 运行时 |
| commander | ^14.0.0 | CLI 框架 |
| @inquirer/prompts | ^7.8.0 | 交互式提示 |
| chalk | ^5.5.0 | 终端颜色 |
| ora | ^8.2.0 | spinner 动画 |
| yaml | ^2.8.2 | YAML 解析 |
| zod | ^4.0.17 | schema 校验 |
| fast-glob | ^3.3.3 | 文件匹配 |
| posthog-node | ^5.20.0 | 匿名遥测 |
| vitest | ^3.2.4 | 测试框架 |
| typescript | ^5.9.3 | 类型系统 |
| eslint | ^9.39.2 | 代码质量 |
| pnpm | - | 包管理 |
| esbuild | - | 构建打包（build.js） |
| React 18 + Vite + Parcel + Tailwind CSS 3.4.1 + shadcn/ui | - | web-artifacts-builder 技术栈 |

---

## 7. 性能考虑

工具链层本身有明确的性能预算硬约束（来源于 AGENTS.md §0）：

- **指令响应 ≤ 5s**：CLI 命令从执行到返回结果的总耗时上限
- **工位操作 ≤ 3s**：单个制品操作的响应时间
- **统计生成 < 1min**：全项目统计信息的生成时间上限
- **意图识别 ≥ 90%**：slash command 意图识别的准确率
- **推荐准确率 ≥ 95%**：制品推荐的准确率

实现层面，制品依赖图使用 Kahn 算法（O(V+E) 复杂度）保证拓扑排序的效率；`fast-glob` 库用于高效文件匹配；esbuild 作为构建工具保证 CLI 自身的打包速度。web-artifacts-builder 的 `init-artifact.sh` 对 Node 18 启用兼容模式锁定 Vite 5.4.11，避免版本不兼容导致的启动失败。

---

## 8. 故障排查指南

**问题 1：`openspec validate` 报错 "missing change-type"**
排查方法：检查目标 change 目录下的 `.openspec.yaml` 文件是否包含 `change-type` 字段，值必须是 schema 定义的合法值之一（如 `feature`、`bugfix`、`refactor` 等）。参考 `schemas/spec-driven/schema.yaml` 的 `changeTypes` 节。

**问题 2：Aiko 校验层未生效**
排查方法：确认 `openspec/config.yaml` 中是否设置了 `aiko.enabled: true`（Opt-in 机制）。若文件不存在或值为 false，Aiko 扩展校验不会运行。同时检查 `openspec aiko validate` 命令输出是否有 Fail-soft 警告。

**问题 3：命令生成后 AI 工具无法识别 slash command**
排查方法：首先确认使用的 AI 工具是否在已注册适配器列表中（`openspec init` 时自动检测或 `--tools` 手动指定）。然后检查生成的命令文件路径是否正确——Claude 期望 `.claude/commands/*.md`，Cursor 期望 `.cursor/rules/*.mdc`。可通过 `openspec show` 查看当前配置的工具列表和交付模式。

**问题 4：`bundle-artifact.sh` 打包失败**
排查方法：检查 Node 版本是否 >= 18（`node -v`）。若为 Node 18，脚本应自动启用兼容模式（Vite 5.4.11）。若报错涉及 Parcel 或 html-inline，检查 `node_modules` 是否完整安装（`pnpm install`）。若 shadcn 组件缺失，检查 `shadcn-components.tar.gz` 是否完整解压。

**问题 5：制品依赖图报 "circular dependency"**
排查方法：运行 `openspec schema` 查看当前 schema 的制品依赖关系。循环依赖通常由 schema.yaml 中 `requires` 字段的错误引用引起。检查是否有制品 A requires B、B requires A 的情况。

---

## 9. 结论

工具链层是 Aiko SDD 项目从"需求到交付"全流程自动化的核心基础设施。openspec-aiko 通过四层 schema 体系（19 制品 × 5 档 change-type）实现了敏捷分档的制品驱动开发，25+ AI 工具适配器保证了跨 IDE 的统一工作流体验，13 个 Aiko Validator 将团队的硬约束（中文规范、AI 降级、性能预算、SSoT 防重复）编码为可自动校验的规则。web-artifacts-builder 作为轻量辅助工具，为前端快速原型提供了高效的单文件 HTML 生成能力。整体架构在可扩展性（适配器模式、Fail-soft 扩展层）和约束严格性（硬约束校验、schema 守门）之间取得了良好平衡。

---

## 10. 附录

`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/src/cli/index.ts`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/src/core/init.ts`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/src/core/config.ts`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/src/core/command-generation/generator.ts`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/src/core/command-generation/registry.ts`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/src/core/artifact-graph/graph.ts`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/src/core/artifact-graph/resolver.ts`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/src/aiko/tier-matrix.ts`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/src/aiko/validators/ai-constraints.ts`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/src/aiko/validators/matrix.ts`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/src/aiko/validators/perf-budget.ts`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/src/aiko/validators/language.ts`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/src/aiko/pipeline-state.ts`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/src/commands/aiko-workflow.ts`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/schemas/pd-driven/schema.yaml`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/schemas/arch-driven/schema.yaml`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/schemas/spec-driven/schema.yaml`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/openspec-aiko/schemas/test-driven/schema.yaml`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/web-artifacts-builder/scripts/init-artifact.sh`
`file:///Users/moyin/Documents/code/local/ai/aiko-demo/aiko-studio-landing/tools/web-artifacts-builder/scripts/bundle-artifact.sh`
