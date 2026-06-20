Now I have sufficient information to produce the detailed documentation. Let me compose it.

# aiko-openspec Plugin 详情文档

## 1. 引言

aiko-openspec 是 Aiko 项目为 AI IDE（Claude Code / Cursor / Codex）打造的 OpenSpec 工作流编排插件。它解决的核心问题是：在 spec-driven 开发范式中，AI Agent 缺乏统一的协议来自动起草、校验、流转和归档 OpenSpec 制品，且无法按 Aiko 5 档敏捷分档（xs / s / tech / m / l）进行自适应编排。

该插件在系统中扮演"Agent 侧编排层"角色，由三部分构成：skills（起草与校验协议）、commands（opsx-* 快捷工作流）、hooks（SessionStart 注入、PostToolUse diagram lint、Stop 全量 validate）。它桥接 AI IDE Agent 与外部 OpenSpec 规则引擎（位于 `tools/openspec-aiko`），自身不包含规则引擎逻辑，只负责协议执行与即时反馈。

## 2. 项目结构

| 路径 | 用途 |
| :--- | :--- |
| `plugins/aiko-openspec/` | 插件根目录 |
| `plugins/aiko-openspec/.claude-plugin/` | Claude Code / Aiko Studio plugin manifest 与 marketplace 定义 |
| `plugins/aiko-openspec/.cursor-plugin/` | Cursor IDE plugin manifest（指向 skills / commands / hooks-cursor.json） |
| `plugins/aiko-openspec/.codex-plugin/` | Codex plugin manifest（skills + commands，无 hooks） |
| `plugins/aiko-openspec/skills/` | 20+ 技能定义，每个子目录含 SKILL.md |
| `plugins/aiko-openspec/commands/` | 11 个 opsx-* slash command 定义（.md 格式） |
| `plugins/aiko-openspec/hooks/` | 三个生命周期钩子及 run-hook.cmd polyglot 包装 |
| `plugins/aiko-openspec/hooks/lib/` | hook 共享工具：hook-output.mjs（跨 IDE JSON 输出）、project-root.mjs（项目根查找与 CLI 入口解析） |
| `plugins/aiko-openspec/scripts/` | 自检与冒烟测试脚本（self-check.mjs / smoke-all.mjs）及 lib（paths.mjs / run.mjs） |
| `plugins/aiko-openspec/test-results/` | E2E 生命周期测试报告 |
| `plugins/aiko-openspec/README.md` | 安装与使用说明 |
| `plugins/aiko-openspec/CLAUDE.md` | Claude Code 快速索引 |

## 3. 核心组件

### 3.1 aiko-new-change（新 change 入口）

所有新 change 的入口技能。按 5 档决策树判断 change-type，判断 schema（pd / arch / spec / test），写 `.openspec.yaml` 三字段（schema / change-type / scale），并创建合规目录骨架。决策树按"是否影响外部行为 → 是否跨业务线 → 是否跨子模块 → 是否 1 天内完成"四步自检，铁律为"不确定永远升一档，不允许降档求加速"。关键文件：`plugins/aiko-openspec/skills/aiko-new-change/SKILL.md`

### 3.2 aiko-draft-artifact（制品起草协议）

起草任意 OpenSpec 制品的通用协议。起草前必须完成五步：读 change-type 决定启用规则（required / conditional / optional / skip）；读 SSoT 决定写什么不能写什么；读 entity schema 决定字段、类型、枚举；起草 PlantUML / Mermaid 后立即 lint；自校验。关键文件：`plugins/aiko-openspec/skills/aiko-draft-artifact/SKILL.md`

### 3.3 aiko-pd-package（PD 包工作流）

PD 包（pd-driven schema）专用工作流，覆盖 vision / stories / requirements / nfr / acceptance / product-design / risks / rollout / glossary / ai-spec 10 件套。按 m / l 档启用范围逐件起草，并按 SSoT 因果链（vision → stories → requirements → nfr → acceptance → 其他）保证上游先、下游后。关键文件：`plugins/aiko-openspec/skills/aiko-pd-package/SKILL.md`

### 3.4 aiko-pd-to-arch（PD 到架构包）

从 PD 包创建架构包（arch-driven），读 PD 包 group，用 `bundle` CLI 写入 references，起草 architecture / adr / quality-attributes。关键文件：`plugins/aiko-openspec/skills/aiko-pd-to-arch/SKILL.md`

### 3.5 aiko-pd-to-test（PD 到测试包）

从 PD 包推导测试包（test-driven）。只读 PD acceptance.mdx 的 ACC-*，写产品级端到端验收用例（API + Browser E2E），不 trace dev spec。关键文件：`plugins/aiko-openspec/skills/aiko-pd-to-test/SKILL.md`

### 3.6 aiko-pd-to-dev（PD 到开发包）

从 PD 包推导开发包（spec-driven）。支持 capability 行为契约与工程任务，提供 dev-only / test-first / dev-then-test 三种运行模式，可选 TDD。关键文件：`plugins/aiko-openspec/skills/aiko-pd-to-dev/SKILL.md`

### 3.7 aiko-apply-dev（开发实施与 PD 验收门禁）

开发包代码实施，三阶段：阶段 A 完成 capability tasks；阶段 B 生成 PD 级 E2E 脚本（读 test 包）；阶段 C 执行 E2E 并回填 test-evidence。阶段 A 未全部完成前禁止进入阶段 B。关键文件：`plugins/aiko-openspec/skills/aiko-apply-dev/SKILL.md`

### 3.8 aiko-dev-pipeline（流水线编排）

开发执行流水线，dor → impl → tdd → e2e_gen → e2e_run → evidence → ready 七阶段。用 `aiko.pipeline.node` 防跳过，仅 `advance-node.sh` 可推进。关键文件：`plugins/aiko-openspec/skills/aiko-dev-pipeline/SKILL.md`

### 3.9 aiko-validate-and-fix（校验与修复指引）

覆盖 16 个 Validator（matrix / trace / entity-schema / ai-constraints / perf-budget / ssot / language / pre-archive 等）的错误码与修复方法查找表。关键文件：`plugins/aiko-openspec/skills/aiko-validate-and-fix/SKILL.md`

### 3.10 using-aiko-openspec（meta skill）

SessionStart 注入的元技能，声明 OpenSpec 制品必须走 Aiko 协议，提供 skill 索引表，定义 diagram 字段规范。关键文件：`plugins/aiko-openspec/skills/using-aiko-openspec/SKILL.md`

### 3.11 hooks 系统

三个生命周期钩子：SessionStart 注入 meta skill；PostToolUse 编辑 `.md/.mdx` 后 lint PlantUML / Mermaid；Stop 可选全量 validate（`AIKO_VALIDATE_ON_STOP=1`）。关键文件：`plugins/aiko-openspec/hooks/hooks.json`、`plugins/aiko-openspec/hooks/session-start.mjs`、`plugins/aiko-openspec/hooks/diagram-lint-post-tool-use.mjs`、`plugins/aiko-openspec/hooks/openspec-validate-stop.mjs`

### 3.12 opsx-* slash commands（11 个）

面向用户的快捷工作流入口，覆盖 new / apply / propose / continue / ff / archive / bulk-archive / verify / sync / explore / onboard 完整生命周期。关键文件：`plugins/aiko-openspec/commands/*.md`

## 4. 架构总览

```mermaid
flowchart TB
    subgraph IDE[AI IDE 宿主]
        CC[Claude Code]
        CU[Cursor]
        CX[Codex]
    end

    subgraph Plugin[aiko-openspec Plugin]
        SK[skills/<br/>20+ SKILL.md]
        CM[commands/<br/>11 个 opsx-*]
        HK[hooks/<br/>SessionStart<br/>PostToolUse<br/>Stop]
    end

    subgraph Engine[规则引擎 tools/openspec-aiko]
        CLI[openspec CLI]
        LINT[lintDiagramFieldsInFile]
        VAL[validate 规则]
    end

    subgraph Consumer[消费者项目]
        CFG[openspec/config.yaml]
        SCH[openspec/schemas/]
        CHG[openspec/changes/]
        SCR[scripts/]
    end

    CC & CU & CX --> Plugin
    SK --> Engine
    CM --> CLI
    HK --> LINT
    HK --> SCR
    Plugin --> Consumer
```

AI IDE 宿主加载 aiko-openspec 插件后，skills 提供起草协议、commands 提供用户入口、hooks 提供生命周期注入。插件自身不含规则引擎，通过调用 `tools/openspec-aiko` 的 CLI 与 API 完成校验、lint、bundle 等操作。消费者项目提供配置、schema 与 change 目录。

## 5. 详细组件分析

### 5.1 SessionStart hook 注入机制

`session-start.mjs` 在会话启动时读取 `skills/using-aiko-openspec/SKILL.md` 全文，用 `<EXTREMELY_IMPORTANT>` 标签包裹后通过 `emitHookContext('SessionStart', ...)` 注入 Agent 上下文。`emitHookContext` 函数（`hooks/lib/hook-output.mjs`）根据环境变量自动适配三种输出格式：Cursor 用 `additional_context`，Claude Code 用 `hookSpecificOutput.additionalContext`，兜底用 `additionalContext`。

```javascript
// hooks/lib/hook-output.mjs 核心逻辑
if (process.env.CURSOR_PLUGIN_ROOT) {
  process.stdout.write(`{\n  "additional_context": "${escaped}"\n}\n`);
} else if (process.env.CLAUDE_PLUGIN_ROOT && !process.env.COPILOT_CLI) {
  process.stdout.write(`{\n  "hookSpecificOutput": {...}\n}\n`);
} else {
  process.stdout.write(`{\n  "additionalContext": "${escaped}"\n}\n`);
}
```

### 5.2 PostToolUse diagram lint

`diagram-lint-post-tool-use.mjs` 在 Write / Edit / MultiEdit / StrReplace / ApplyPatch / NotebookEdit 工具执行后触发。流程：从 stdin 读取 tool_input，提取被编辑文件路径；过滤非 `.md/.mdx` 文件；通过 `findProjectRootFromFile` 向上查找含 `openspec/config.yaml` 与 `openspec/changes` 的目录作为项目根；通过 `resolveAikoEntry` 定位 `tools/openspec-aiko/dist/aiko/index.js` 入口；调用 `aiko.lintDiagramFieldsInFile(absPath, projectRoot)` 执行 lint；有 ERROR 时通过 `additionalContext` 注入纠正上下文，要求 Agent 当场修正。

### 5.3 Stop hook 全量 validate

`openspec-validate-stop.mjs` 在会话结束时触发，仅当 `AIKO_VALIDATE_ON_STOP=1` 时生效。通过 `findRepoRoot` 向上查找含 `scripts/aiko-validate.sh` 的目录，解析 bash 可执行路径（Windows 优先 Git for Windows），spawnSync 运行校验脚本。失败时将 stdout + stderr 注入上下文提示修复。

### 5.4 5 档决策树（aiko-new-change）

决策树按以下顺序自检：改动是否影响外部行为（否 → tech）；是否跨多业务线（是 → l）；是否跨子模块（是 → m）；是否 1 天内完成（是 → xs）；默认 → s。档位决定 `.openspec.yaml` 的 `change-type` 字段，并联动 `scale`（small / medium / large）与典型包组合（xs: 1 包 spec-driven；s: 3 包 pd + spec + test；tech: 2 包 arch + spec；m/l: 4 包 pd + arch + spec + test）。

### 5.5 制品起草协议（aiko-draft-artifact）

五步协议：第一步读 `.openspec.yaml` 的 change-type 与 `schema.yaml` 中 artifact 的 `changeTypes` 字段，按 required / conditional / optional / skip 决定行为；第二步读 entity schema（`openspec/schemas/<schema>/entities/<artifact>.yaml`）决定字段、类型、枚举，可用 `suggestNextEntityId` API 建议下一 ID；第三步按 AGENTS.md 5 类硬约束就近落地（AI 降级门禁 / 内网部署 / 禁公网 LLM / 数据集隔离 / 性能预算 5 数字）；第四步格式规范（EARS 句式仅 specs / YAML block / 中文 NFC / trace 引用）；第五步自校验。

### 5.6 开发执行流水线（aiko-dev-pipeline）

流水线用两层状态管理：任务状态存于 `tasks.mdx` 的 `- [ ]` / `- [x]`；流程状态存于 `.openspec.yaml` 的 `aiko.pipeline`。七个节点顺序：dor → impl → tdd → e2e_gen → e2e_run → evidence → ready。推进唯一入口为 `scripts/pipeline/advance-node.sh --change <feature> --to <node>`，内置 gate（如 dor → impl 自动跑 `aiko-validate.sh`）。禁止手改 `aiko.pipeline.node` / `history`，`pipeline-gate` Validator 校验两层状态一致性。

### 5.7 16 个 Validator 查找表（aiko-validate-and-fix）

覆盖 metadata / matrix / trace / entity-schema / template-entity-schema / ai-constraints / perf-budget / ssot / language / pre-archive 等 Validator。每个 Validator 的错误码与修复方法整理成查找表。严重度三级：ERROR 必修（strict 模式 + CI 拒绝）；WARNING 必修或显式豁免；INFO 提示可在 review-log 备注。

## 6. 依赖分析

### 内部依赖

| 依赖项 | 说明 |
| :--- | :--- |
| `tools/openspec-aiko` | CLI + 规则引擎，提供 `lintDiagramFieldsInFile` / `formatFileDiagramLintReport` / `loadEntityArtifactSchemaFile` / `suggestNextEntityId` 等 API |
| `AGENTS.md` | 项目宪法，定义硬约束与分档规则 |
| `openspec/config.yaml` | 消费者项目配置（aiko.demos / aiko.archive 等） |
| `openspec/schemas/` | pd-driven / arch-driven / spec-driven / test-driven 四个 schema 定义 |
| `docs/agile-tiers.md` | 19 制品 × 5 档矩阵 |
| `docs/single-source-of-truth.md` | SSoT 守则 |
| `docs/validator-catalog.md` | Validator 完整规则 |

### 外部依赖

| 依赖项 | 说明 |
| :--- | :--- |
| Node.js | hooks 运行时，跨平台 `.mjs` |
| OpenSpec CLI | `openspec` 命令（new / status / instructions / validate / archive / schemas / list / bundle） |
| Git for Windows | Windows 上 Stop hook 需 bash |
| Claude Code / Cursor / Codex IDE | plugin 宿主 |
| `scripts/aiko-validate.sh` | monorepo 级全量校验脚本 |
| `scripts/pipeline/init-pipeline.sh` + `advance-node.sh` | 流水线 gate 脚本 |

## 7. 性能考虑

aiko-openspec 本身是协议与编排层，性能约束主要来自 AGENTS.md §0 定义的项目级硬约束：指令解析 ≤ 5s、工位查询 ≤ 3s、统计汇总 < 1min、意图识别 ≥ 90%、推荐准确率 ≥ 95%。这些性能预算作为 `nfr.mdx` 中的 REQ-NFR-PERF-* 条目由 Validator 强制校验，而非插件自身的运行时约束。

插件的 hooks 执行路径已优化：PostToolUse diagram lint 在非 `.md/.mdx` 文件时立即 exit(0)；SessionStart 只读取一个 SKILL.md 文件；Stop validate 仅在显式环境变量启用时运行。整体 hook 开销在毫秒级，不影响 IDE 交互体验。

## 8. 故障排查指南

**1. "未找到 OpenSpec Aiko CLI，跳过 diagram lint"**

原因：`resolveAikoEntry` 未找到 `tools/openspec-aiko/dist/aiko/index.js`。排查：确认已执行 `cd tools/openspec-aiko && npm run build`；或设置环境变量 `AIKO_OPENSPEC_PACKAGE_ROOT` 指向编译后的包根目录。

**2. "change-type 字段必填" 或 "schema 与 change-type 不一致"**

原因：`.openspec.yaml` 缺少 `change-type` 或使用了旧的 `spec-driven-<X>` alias。修复：统一写 `schema: spec-driven` + `change-type: <档位>`，不要用 `spec-driven-xs` 等旧命名。

**3. PostToolUse 注入 "Diagram Lint ERROR" 但文件已手动修正**

原因：lint 在文件写入后立即执行，Agent 可能未等到修正就继续。修复：按注入的提示运行 `node scripts/lint-diagram-fields.mjs <file>` 确认 lint 通过后再继续。

**4. Windows 上 Stop hook 报 "未找到 bash"**

原因：`openspec-validate-stop.mjs` 需 bash 运行 `aiko-validate.sh`。修复：安装 Git for Windows 提供 bash，或设置 `BASH_PATH` 环境变量指向 bash 可执行路径。

**5. `aiko.pipeline.node` 与 tasks 勾选状态不一致**

原因：Agent 手改了 `.openspec.yaml` 的 pipeline 字段或越级勾 task。修复：删手改内容，通过 `scripts/pipeline/advance-node.sh` 重新推进；`pipeline-gate` Validator 会校验两层状态一致性。

## 9. 结论

aiko-openspec 通过 skills / commands / hooks 三件套，为 AI IDE 提供了完整的 spec-driven 开发工作流编排能力。它将 Aiko 5 档敏捷协议、SSoT 单一事实源守则、16 个 Validator 校验规则与 7 阶段开发流水线统一封装为 Agent 可执行的协议，确保 AI 起草的制品符合项目宪法（AGENTS.md）的硬约束。

插件自身不含规则引擎，仅做编排与即时反馈，这种"薄客户端"设计使其可随 `tools/openspec-aiko` 独立升级而不产生 drift。同时支持 Claude Code / Cursor / Codex 三种 IDE 宿主，通过环境变量自适应输出格式，具备良好的跨平台兼容性。

## 10. 附录

- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/README.md`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/skills/aiko-new-change/SKILL.md`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/skills/aiko-draft-artifact/SKILL.md`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/skills/aiko-pd-package/SKILL.md`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/skills/aiko-pd-to-arch/SKILL.md`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/skills/aiko-pd-to-test/SKILL.md`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/skills/aiko-pd-to-dev/SKILL.md`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/skills/aiko-apply-dev/SKILL.md`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/skills/aiko-dev-pipeline/SKILL.md`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/skills/aiko-validate-and-fix/SKILL.md`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/skills/using-aiko-openspec/SKILL.md`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/hooks/hooks.json`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/hooks/session-start.mjs`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/hooks/diagram-lint-post-tool-use.mjs`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/hooks/openspec-validate-stop.mjs`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/hooks/lib/hook-output.mjs`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/hooks/lib/project-root.mjs`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/commands/opsx-new.md`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/plugins/aiko-openspec/commands/opsx-apply.md`
