Now I have comprehensive understanding of the codebase. Here is the documentation:

---

# 脚本与 CI 流水线 (scripts) 详情文档

## 1. 引言

scripts 模块是 aiko-sdd 项目的自动化基础设施层，承担着从本地开发到 CI/CD 全链路的自动化职责。在 Aiko SDD（规格驱动开发）体系中，OpenSpec 规范的合规性校验、workflow gate 的编排执行、dev pipeline 的状态推进、demo E2E 的验收回归，以及 schema-set 的打包分发，均由本模块统一承载。

本模块的设计哲学是"SSoT（单一真相源）驱动"：所有配置从 `openspec/config.yaml` 读取，所有档位规则从 `schema.yaml#artifacts[].changeTypes` 聚合，所有 pipeline 节点顺序从 `tools/openspec-aiko/dist/` 编译产物加载。脚本本身不做硬编码枚举，只做解析、校验和执行。这种架构保证了当新增 demo、新增 lane 或调整 workflow profile 时，只需修改配置文件，脚本层无需变动。

模块覆盖本地 pre-commit hook、手动 CLI 执行、GitLab CI / GitHub Actions 三种运行场景，通过统一的 shell 入口 + Node.js ESM 核心逻辑实现行为一致性。整个 scripts 目录约 40 个文件，分为顶层入口、CI 专用、共享库、pipeline 状态机、hook 入口和 demo 生命周期演示六个子目录。

## 2. 项目结构

| 路径 | 用途 |
| :--- | :--- |
| `scripts/` | 顶层入口脚本：校验、workflow gate、bootstrap、pre-commit 安装、schema 打包、trace 图生成、迁移等 |
| `scripts/ci/` | CI/CD 专用脚本：workflow gates 自动规划、release CD、各 demo E2E、MR 报告、Runner 预拉、触发路径 SSOT |
| `scripts/lib/` | 共享 Node.js 库：workflow gate runner、atom registry、demo e2e registry、路径解析、config 校验 |
| `scripts/pipeline/` | Dev pipeline 状态机：init/status/check/advance 命令 + mjs 核心逻辑 |
| `scripts/hooks/` | pre-commit hook 入口（aiko-validate-precommit.sh） |
| `scripts/demo/` | demo 生命周期演示脚本（payment lifecycle 全流程） |
| `scripts/aiko-validate.sh` | 全量 OpenSpec change 校验的统一入口（本地/CI/pre-commit 共用） |
| `scripts/aiko-merge-gate.sh` | 按 merge 边执行 gate 序列的 shell 入口 |
| `scripts/aiko-workflow-run.sh` | 按 workflow profile 执行 gate 序列的 shell 入口 |
| `scripts/bootstrap-openspec.sh` | 初始化/编译 tools/openspec-aiko vendored 副本 |
| `scripts/install-pre-commit-hook.sh` | 安装/卸载 pre-commit framework hook |
| `scripts/build-schema-set-zip.mjs` | 打包 schema-set zip（manifest + schemas + docs + skills） |
| `scripts/build-trace-graph.sh` | 生成 change 互引用 mermaid 图 |
| `scripts/lint-diagram-fields.mjs` | 扫描 .md/.mdx 中 PlantUML/Mermaid 字段合规性 |
| `scripts/migrate-pm-to-pd.sh` | 一次性 PM→PD 命名迁移（Python 批量替换） |
| `scripts/test-pd-to-dev.sh` | PD→Dev 推导测试脚手架（输出 prompt 给 Claude/opencode） |
| `scripts/ci/ci-paths.yaml` | CI 触发路径的 SSOT（validate/workflow/release 三类） |
| `scripts/ci/run-workflow-gates.mjs` | CI 自动规划引擎：根据 git diff 推导 merge targets 和 demo targets |
| `scripts/ci/run-release-cd.mjs` | Release CD 流水线：release gates + 归档 + 产物打包 |
| `scripts/ci/post-mr-e2e-report.sh` | 在 GitLab MR 评论中嵌入 E2E 截图和测试结果摘要 |
| `scripts/ci/post-gitlab-release.sh` | tag 推送后上传 .tgz 产物到 GitLab Release |
| `scripts/lib/workflow-gate-runner.mjs` | Workflow gate 编排核心：解析 gate 列表并按序执行 |
| `scripts/lib/workflow-atom-registry.mjs` | Workflow 原子注册表：从 vocabulary + schemas + dist 聚合 |
| `scripts/lib/demo-e2e-registry.mjs` | Demo E2E 注册表：从 config.yaml#aiko.demos 读取 |
| `scripts/lib/aiko-paths.mjs` | 路径解析工具库：统一解析项目根、CLI 包路径等 |
| `scripts/lib/validate-workflow-config.mjs` | 校验 config.yaml workflow 配置完整性 |
| `scripts/pipeline/pipeline.mjs` | Dev pipeline 状态机核心逻辑（init/status/check/advance） |

## 3. 核心组件

### 3.1 OpenSpec 校验引擎

以 `scripts/aiko-validate.sh` 为统一入口，自动定位 OpenSpec CLI（按优先级：环境变量 `AIKO_OPENSPEC_CLI` → vendored 副本 `tools/openspec-aiko/bin/openspec.js` → workspace 同级目录 → PATH 上的 npm 全局安装），遍历 `openspec/changes/` 下所有含 `.openspec.yaml` 的 change 目录（排除 `archive/` 和隐藏目录），逐个执行 `openspec validate <name> --type change --strict`，汇总通过/失败数。任一失败则 exit 1。脚本同时会先调用 `scripts/aiko-validate-workflow-config.sh` 校验 workflow config 的完整性。该引擎被本地手动执行、pre-commit hook、CI PR 门禁三种场景共用，保证了校验行为的一致性。

关键文件：`scripts/aiko-validate.sh`、`scripts/hooks/aiko-validate-precommit.sh`、`scripts/bootstrap-openspec.sh`、`scripts/install-pre-commit-hook.sh`

### 3.2 Workflow Gate 编排器

以 `scripts/lib/workflow-gate-runner.mjs` 为核心，支持两种驱动模式：按 merge 边（`--merge feature→main`）从 `config.yaml#aiko.gitPaths` 读取 gate 列表，或按 workflow profile（`--profile new-feature-s`）从 `config.yaml#aiko.workflowProfiles` 读取 gate 列表。`scripts/lib/workflow-atom-registry.mjs` 负责从 `workflow-vocabulary.yaml`（sections/tests/gates/gitStages 等词汇）、`openspec/schemas/`（packageRoles/tiers/entitySchemas）和 `tools/openspec-aiko/dist/`（PIPELINE_NODE_ORDER/PROFILE_ROLES_BY_TIER）三个数据源聚合注册表，并校验配置的完整性（tier 合法性、packages 与 tier 的对应关系、gate 键是否存在于注册表中等）。

当前实现的 gate 类型包括：`validate`、`pipeline`、`ci-e2e`/`change-e2e`、`unit`、`integration`、`release`、`pre-archive`、`bundle`、`archive-group`、`hook-local`。gate 按顺序执行，任一失败则中断整个序列。

关键文件：`scripts/lib/workflow-gate-runner.mjs`、`scripts/lib/workflow-atom-registry.mjs`、`scripts/aiko-merge-gate.sh`、`scripts/aiko-workflow-run.sh`、`scripts/lib/validate-workflow-config.mjs`

### 3.3 Dev Pipeline 状态机

`scripts/pipeline/pipeline.mjs` 管理开发包的流程状态，节点序列为 `dor → impl → tdd → e2e_gen → e2e_run → evidence → ready`。状态写入 change 目录下的 `.openspec.yaml#aiko.pipeline`（含 `node`、`history[]`、`demo` 字段）。advance 操作执行三重检查：assertAdvanceAllowed 检查节点跳转合法性、prerequisitesForAdvance 检查 tasks.md 段落完成度、gateRequiredForAdvance 执行对应 gate（`validate` 或 `e2e`）。gate 通过后才写入新节点状态。`check` 命令用于 CI 判断当前 change 是否达到最低节点要求。

关键文件：`scripts/pipeline/pipeline.mjs`、`scripts/pipeline/init-pipeline.sh`、`scripts/pipeline/advance-node.sh`、`scripts/pipeline/check-pipeline-gate.sh`、`scripts/pipeline/pipeline-status.sh`

### 3.4 CI 自动规划引擎

`scripts/ci/run-workflow-gates.mjs` 在 GitLab/GitHub MR 触发时运行。首先通过 `git diff` 获取变更文件列表（支持 `CI_COMMIT_SHA`/`GITHUB_SHA` 等多种 CI 环境变量），然后解析每个 change 的 `.openspec.yaml` 元数据（group/workflowProfile/gitPath），推导出需要执行的 merge targets（去重到 dev change 级别）和 demo targets。对于 group 内的多个 change（pd/test/arch/dev），自动找到 dev change 作为 merge target。推导结果打印为 plan 后，逐个调用 `scripts/aiko-merge-gate.sh` 执行。`scripts/ci/ci-paths.yaml` 是触发路径的 SSOT，需与 `.gitlab-ci.yml` 和 `.github/workflows/` 同步。

关键文件：`scripts/ci/run-workflow-gates.mjs`、`scripts/ci/run-workflow-gates.sh`、`scripts/ci/ci-paths.yaml`

### 3.5 Release CD 流水线

`scripts/ci/run-release-cd.mjs` 在 main 分支或 tag 发布后执行。首先从 `config.yaml#aiko.cd` 读取 release gates 和 group gates（若未配置则从 `gitPaths` 的指向 main 的 merge 边推导），扫描 `openspec/changes/` 找出所有 ready-to-archive 的 group，按序执行全局 gates（如 release、integration）和每个 group 的 gates（如 archive-group、pre-archive、bundle）。最后调用 `buildReleaseArtifacts` 聚合 E2E 报告到 `public/` 目录、执行 `npm pack` 生成 .tgz 产物。可选 npm publish（需 `AIKO_CD_NPM_PUBLISH=1` + `NPM_TOKEN`）。`post-gitlab-release.sh` 将 .tgz 产物挂到 GitLab Release。

关键文件：`scripts/ci/run-release-cd.mjs`、`scripts/ci/run-release-cd.sh`、`scripts/ci/post-gitlab-release.sh`、`scripts/ci/post-mr-e2e-report.sh`

### 3.6 Demo E2E 测试套件

每个 demo（payment / shop-checkout / store-admin / e2e-mall-flow）有独立的 E2E 脚本，执行 pytest（API 验收）+ Playwright（浏览器验收）。`scripts/lib/demo-e2e-registry.mjs` 从 `config.yaml#aiko.demos` 读取注册表，避免硬编码 demo 列表。`scripts/ci/demo-e2e.template.sh` 为新 demo 提供复制模板（需替换 `__DEMO_NAME__` 占位符）。`scripts/demo/run-payment-lifecycle.sh` 演示完整生命周期：validate → bundle resolve → E2E → archive → post-archive validate → list。

关键文件：`scripts/ci/payment-demo-e2e.sh`、`scripts/ci/shop-checkout-e2e.sh`、`scripts/ci/store-admin-e2e.sh`、`scripts/ci/e2e-mall-flow-demo-e2e.sh`、`scripts/ci/demo-e2e.template.sh`、`scripts/lib/demo-e2e-registry.mjs`、`scripts/demo/run-payment-lifecycle.sh`

### 3.7 Schema Set 打包器

`scripts/build-schema-set-zip.mjs` 将 4 条 lane（pd-driven / arch-driven / spec-driven / test-driven）的 `schema.yaml` 聚合为 `manifest.json`（v5.0.0），包含每个 schema 的 artifacts 列表及其 changeTypes 规则矩阵。打包内容包括 schemas 目录、精选 docs（agile-tiers.md 等）和 skills 目录。使用 regex 解析 schema.yaml 避免引入额外 yaml 依赖。SSoT：每个 `schema.yaml` 的 `artifact.changeTypes` 是档位启用规则的唯一真相源，脚本不做硬编码。

关键文件：`scripts/build-schema-set-zip.mjs`

### 3.8 路径解析工具库

`scripts/lib/aiko-paths.mjs` 提供统一的路径解析函数：`findAikoProjectRoot`（向上查找含 `openspec/config.yaml` + `openspec/changes` 的目录）、`resolveOpenspecPackageRoot`（vendored / runtime / npm 全局包路径）、`resolveSchemasRoot`（项目 fork / CLI 包内置 schemas）、`resolveWorkflowVocabularyPath`（项目 override / CLI runtime）、`resolveBundledScript`（runtime 优先，项目 scripts 为 monorepo override）。所有 mjs 模块共用这些函数，避免路径查找逻辑散布在各处。

关键文件：`scripts/lib/aiko-paths.mjs`

## 4. 架构总览

```mermaid
graph TD
    subgraph 触发层
        PC["pre-commit hook<br/>hooks/aiko-validate-precommit.sh"]
        CLI["手动 CLI 执行"]
        CI_MR["GitLab/GitHub MR"]
        CI_CD["main/tag 发布"]
    end

    subgraph 入口层
        AV["aiko-validate.sh"]
        AMG["aiko-merge-gate.sh"]
        AWR["aiko-workflow-run.sh"]
        RWC["ci/run-workflow-gates.mjs"]
        RCD["ci/run-release-cd.mjs"]
    end

    subgraph 核心逻辑层
        WGR["lib/workflow-gate-runner.mjs<br/>gate 编排 + 执行"]
        WAR["lib/workflow-atom-registry.mjs<br/>词汇 + schema + dist 聚合"]
        PM["pipeline/pipeline.mjs<br/>状态机 init/advance/check"]
        DER["lib/demo-e2e-registry.mjs<br/>demo E2E 注册表"]
        AP["lib/aiko-paths.mjs<br/>路径解析"]
    end

    subgraph 数据源层
        CFG["openspec/config.yaml<br/>workflowProfiles / gitPaths / demos / cd"]
        VOCAB["openspec/workflow-vocabulary.yaml<br/>sections / tests / gates"]
        SCHEMAS["openspec/schemas/*/schema.yaml<br/>lanes / tiers / changeTypes"]
        DIST["tools/openspec-aiko/dist/<br/>PIPELINE_NODE_ORDER / PROFILE_ROLES_BY_TIER"]
        CHANGES["openspec/changes/*/<br/>.openspec.yaml pipeline 状态"]
    end

    PC --> AV
    CLI --> AV & AMG & AWR
    CI_MR --> RWC --> AMG
    CI_CD --> RCD --> AMG

    AV -->|"遍历 changes"| CHANGES
    AMG --> WGR
    AWR --> WGR

    WGR --> WAR
    WGR --> DER
    WGR --> PM
    WGR --> AP
    PM --> AP
    WAR --> AP

    WAR --> VOCAB & SCHEMAS & DIST
    WGR --> CFG
    DER --> CFG
    PM --> CHANGES & DIST
    RWC --> CFG
    RCD --> CFG
```

## 5. 详细组件分析

### 5.1 OpenSpec CLI 定位策略

`aiko-validate.sh` 实现了五级降级定位 OpenSpec CLI 的策略：

1. **环境变量显式指定**（`AIKO_OPENSPEC_CLI`）：最高优先级，文件不存在则直接报错退出。
2. **Vendored 副本**（`tools/openspec-aiko/bin/openspec.js`）：推荐方式，需要 `dist/index.js` 存在（已编译），否则提示运行 bootstrap。
3. **Workspace 同级布局**（`../openspec/OpenSpec-1.3.1/bin/openspec.js`）：兼容旧的 monorepo 布局。
4. **开发机绝对路径**（`~/Documents/code/local/openspec/OpenSpec-1.3.1/`）：开发环境兜底。
5. **PATH 全局命令**（`openspec`）：npm 发布后的最终形态。

对于 `.js` 文件使用 `node` 运行，二进制文件直接调用。这个策略确保了从新成员 clone 到 CI 环境的无缝体验。

### 5.2 Gate 执行机制

`workflow-gate-runner.mjs` 的 `runGate` 函数是 gate 执行的核心 switch-case 分发器。每种 gate 类型的实现逻辑：

- **validate**：直接调用 `scripts/aiko-validate.sh`。
- **pipeline**：根据 workflow profile 的 sections 判断最低节点要求（有 e2e 段落则 `e2e_run`，否则 `tdd`），调用 `pipeline.mjs check`。
- **ci-e2e / change-e2e**：从 demo 注册表解析 E2E 脚本路径，优先从 context 的 demo 字段读取，降级到 change 元数据的 `aiko.pipeline.demo`。
- **unit**：从 `aiko.demos[demoKey].unit` 读取脚本，未配置时默认 SKIP（除非 `AIKO_STRICT_GATES=1`）。
- **integration**：跨 demo 回归，跑 config 内全部 demo E2E（跳过当前 change 已跑的 demo）。
- **release**：全量 validate + pre-archive 条件校验。
- **bundle**：调用 `openspec bundle resolve <group>` 解析 feature bundle。
- **archive-group**：调用 `openspec archive --group <group>`，默认 dry-run 模式（`AIKO_DRY_RUN_ARCHIVE` 环境变量控制）。
- **hook-local**：调用 `pre-commit run --all-files`，未安装 pre-commit 时 SKIP。

`runGateSequence` 按顺序执行 gate 列表，任一 gate 失败则立即中断并返回错误信息。

### 5.3 Workflow 配置完整性校验

`workflow-atom-registry.mjs` 的 `validateWorkflowConfig` 函数执行多维度校验：

- **tier 合法性**：profile 的 tier 必须在从 schema.yaml 解析的 tiers 集合内。
- **packages 与 tier 对应**：profile 的 packages 数组必须与 `PROFILE_ROLES_BY_TIER[tier]` 完全匹配。
- **词汇表引用检查**：packages/sections/tests/gates 中的每个键必须在对应注册表中存在。
- **枚举值校验**：bundle/ready-at/archive/pipeline 字段的值必须在 vocabulary 定义的合法枚举内。
- **gitPaths 结构检查**：stages 为必填数组，每个 stage 必须在 vocabulary.gitStages 内；merge 边格式必须为 `from→to`，端点必须在 stages 内，gate 列表中的键必须在注册表内。
- **Entity Schema 检查**：每个 schema lane 的 `entitySchema` 指针文件必须存在且可解析，entityTypes 不能为空。

### 5.4 Pipeline 状态推进的三重守卫

`pipeline.mjs` 的 `cmdAdvance` 函数在推进节点前执行三重检查：

1. **`assertAdvanceAllowed(from, to, activeSections)`**：检查节点跳转的合法性（不能跳跃、不能倒退），activeSections 根据 workflow profile 决定哪些 tasks.md 段落生效。
2. **`prerequisitesForAdvance(to, sections, history, activeSections)`**：检查目标节点的前置条件（如推进到 `tdd` 需要 §1 impl 段落全部完成，推进到 `e2e_run` 需要 §3 e2e-gen 段落完成）。
3. **`gateRequiredForAdvance(to)`**：返回该节点需要的 gate 类型（`validate` 或 `e2e`），执行对应 gate 命令。`validate` gate 优先调用 `scripts/aiko-validate.sh`，降级到 `openspec aiko validate`。`e2e` gate 从 pipeline 的 `e2e-gate` 字段或 demo 注册表解析脚本。

只有三重检查全部通过，才会写入 `.openspec.yaml#aiko.pipeline.node` 并追加 history 记录（含时间戳、执行者、gate 命令和退出码）。

### 5.5 CI 自动规划的推导逻辑

`run-workflow-gates.mjs` 的 `planWorkflowCiTargets` 函数实现了从 git diff 到执行计划的推导：

1. 扫描变更文件，识别 `openspec/changes/<name>/` 路径提取 touchedChanges，识别 `examples/<demo>/` 路径提取 touchedDemos，识别 `scripts/ci/<demo>-e2e.sh` 路径也提取 touchedDemos。
2. 对每个 touchedChange，读取 `.openspec.yaml` 元数据。如果有 `group` 字段，去重到 group 级别（同一 group 只执行一次 merge gate），并通过 `resolveDevChangeForGroup` 找到该 group 的 dev change 作为执行目标。
3. 非 dev change（pd/test/arch 后缀）跳过 merge gate，其验收由 group 级别的 bundle gate 覆盖。
4. 如果 dev change 的 `aiko.pipeline.demo` 存在，从 demo targets 中移除该 demo（避免重复执行）。
5. 最终输出 merge targets 和 demo targets，逐个调用 `aiko-merge-gate.sh`。

## 6. 依赖分析

### 内部依赖

| 依赖项 | 作用 |
| :--- | :--- |
| `tools/openspec-aiko` | Vendored OpenSpec CLI，提供 validate/archive/bundle/list 命令 + pipeline-state.js + feature-bundle.js 编译产物 |
| `openspec/config.yaml` | 配置中心：aiko.workflowProfiles / aiko.gitPaths / aiko.demos / aiko.cd / aiko.project |
| `openspec/schemas/` | 四条 lane 的 schema.yaml（pd-driven / arch-driven / spec-driven / test-driven） |
| `openspec/changes/` | Change 目录，pipeline 状态写入各 change 的 .openspec.yaml#aiko.pipeline |
| `openspec/workflow-vocabulary.yaml` | Workflow 编排词汇表：sections / tests / gates / gitStages / bundleTriggers 等 |
| `AGENTS.md` | 全局硬约束（change-type 必填、中文规范、AI 安全、性能预算等） |
| `docs/agile-tiers.md` | 19 制品 x 5 档矩阵文档 |
| `.pre-commit-config.yaml` | Pre-commit hooks 配置 |
| `.gitlab-ci.yml` | GitLab CI job 定义 |
| `.github/workflows/` | GitHub Actions workflow 定义 |

### 外部依赖

| 依赖项 | 用途 |
| :--- | :--- |
| Node.js (ESM runtime) | 运行 .mjs 脚本（workflow-gate-runner、pipeline、CI 规划引擎等） |
| Bash | 运行 shell 脚本入口（所有 .sh 文件） |
| Python 3 | 迁移脚本（migrate-pm-to-pd.sh）、CI inline checks、pytest E2E 测试 |
| pre-commit framework | Git hook 管理（install/uninstall/run） |
| shellcheck | Shell 脚本静态检查（pre-commit hook 中） |
| gitleaks | 密钥泄露扫描（pre-commit hook 中） |
| Playwright + Chromium | 浏览器 E2E 测试（demo E2E 脚本中） |
| pytest | Python API E2E 测试（demo E2E 脚本中） |
| GitLab CI API | MR 评论发布（post-mr-e2e-report.sh）、Release 上传（post-gitlab-release.sh） |
| GitHub Actions | 备用 CI 平台 |
| Docker | CI 镜像管理（gitlab-runner-prepull.sh） |
| zip | Schema-set 打包（build-schema-set-zip.mjs） |
| curl | GitLab API 调用 |
| npm | 依赖安装（npm ci）、产物打包（npm pack）、发布（npm publish） |

## 7. 性能考虑

本模块遵循 AGENTS.md 定义的性能预算约束：

- **指令响应 ≤ 5s**：shell 入口脚本使用 `exec` 直接替换进程（如 `aiko-merge-gate.sh` 的 `exec node ...`），避免额外 fork 开销。
- **工位延迟 ≤ 3s**：pipeline 状态读写直接操作 `.openspec.yaml` 文件，无数据库或网络 I/O。
- **统计 < 1min**：`aiko-validate.sh` 对 changes 的遍历使用 `find -print0` + `read -d ''` 管道模式，避免子 shell 逐条处理。
- **增量编译优化**：`bootstrap-openspec.sh` 对比 `src/` 和 `dist/` 的时间戳，仅在源码更新时重编译 TypeScript，避免不必要的编译等待。
- **YAML 解析复用**：通过 `createRequire` 从 vendored 包的 node_modules 加载 yaml 模块，避免重复 require 和模块解析开销。
- **CI 并行度**：`run-workflow-gates.mjs` 对同一 group 的多个 change 去重到 dev change 级别执行，避免重复跑 gate。

当前无特殊的内存或 CPU 密集场景，主要瓶颈在外部命令（openspec validate、pytest、playwright）的执行时间。

## 8. 故障排查指南

### 8.1 OpenSpec CLI 找不到

**现象**：`aiko-validate.sh` 报 `未找到 OpenSpec CLI`。

**排查**：
1. 检查 `tools/openspec-aiko/` 目录是否存在，不存在需要 rsync 或 git submodule 方式拷贝 OpenSpec Aiko fork。
2. 检查 `tools/openspec-aiko/dist/index.js` 是否存在，不存在则运行 `./scripts/bootstrap-openspec.sh`。
3. 如果 bootstrap 失败，检查 `tools/openspec-aiko/package.json` 和 `package-lock.json` 是否完整，运行 `cd tools/openspec-aiko && npm ci && npm run build`。
4. 可通过 `export AIKO_OPENSPEC_CLI=/path/to/openspec.js` 显式指定 CLI 路径绕过自动定位。

### 8.2 Workflow config 校验失败

**现象**：`aiko-validate-workflow-config.sh` 报 `workflow config: FAILED`。

**排查**：
1. 查看具体错误信息，常见错误包括：tier 值不在 schema.yaml 定义的合法集合内、packages 数组与 tier 不匹配、gate 键不在 vocabulary 的 gates/tests 注册表内。
2. 检查 `openspec/config.yaml` 的 `aiko.workflowProfiles` 和 `aiko.gitPaths` 配置是否与最新的 `workflow-vocabulary.yaml` 和 schema lane 对齐。
3. 如果报 `openspec-aiko 未编译` 警告，先运行 `./scripts/bootstrap-openspec.sh` 确保 dist 产物存在，否则 pipeline nodes 和 profile roles 会从 vocabulary 推断，可能不完整。

### 8.3 Pipeline advance 失败

**现象**：`advance-node.sh --change <name> --to <node>` 报 `[pipeline] ... 错误`。

**排查**：
1. 检查当前节点（`pipeline-status.sh --change <name>`），确认跳转方向合法（不能倒退、不能跨多步）。
2. 检查 `tasks.md` 的段落完成度：推进到 `tdd` 需要 §1 impl 段落全部 `[x]`，推进到 `e2e_run` 需要 §3 e2e-gen 段落全部完成。
3. 如果 gate 失败（exit 非 0），查看具体的 validate 或 E2E 输出日志。对于 E2E gate，确认 demo 的 E2E 脚本路径已在 `config.yaml#aiko.demos` 中正确注册。
4. 确认 `tools/openspec-aiko/dist/aiko/pipeline-state.js` 存在且可加载，否则 pipeline 状态机的核心函数（`isPipelineNode`/`nodeIndex`/`assertAdvanceAllowed`）不可用。

### 8.4 CI 自动规划无目标

**现象**：`run-workflow-gates.mjs` 输出 `(无 workflow 目标)`。

**排查**：
1. 确认 `git diff` 能正确获取变更文件。检查 CI 环境变量 `CI_COMMIT_SHA`/`CI_MERGE_REQUEST_DIFF_BASE_SHA` 是否正确设置。
2. 确认变更的 change 目录有 `.openspec.yaml` 文件，且其中包含 `workflowProfile` 字段。
3. 如果是非 dev change（以 `-pd`/`-test`/`-arch` 结尾），需要有 `group` 字段指向同一 group 的 dev change。
4. 运行 `node scripts/ci/run-workflow-gates.mjs --dry-run` 查看 plan 输出，检查 skip 原因。

### 8.5 Pre-commit hook 不生效

**现象**：`git commit` 时未触发 OpenSpec 校验。

**排查**：
1. 运行 `./scripts/install-pre-commit-hook.sh` 重新安装。确认 `pre-commit` CLI 已安装（`pip install pre-commit` 或 `brew install pre-commit`）。
2. 检查 `.pre-commit-config.yaml` 文件是否存在且格式正确。
3. 如果设置了 `SKIP_AIKO_VALIDATE=1` 环境变量，hook 会被跳过。检查 shell profile 中是否误设了此变量。
4. 使用 `git commit --no-verify` 可临时跳过所有 hook（紧急情况使用）。

## 9. 结论

scripts 模块作为 aiko-sdd 的自动化基础设施层，通过 SSoT 驱动的架构设计实现了配置与执行的彻底分离。所有枚举值（tier、gate 类型、pipeline 节点、workflow sections）均在 vocabulary/schema/config 中定义，脚本层只做解析和分发，确保了扩展性——新增 demo 只需在 config.yaml 注册，新增 lane 只需添加 schema.yaml 目录，新增 workflow profile 只需在 config.yaml 声明，脚本层无需修改。

模块的分层设计（shell 入口 → Node.js 核心逻辑 → 数据源配置）兼顾了易用性（shell 脚本可直接 `./` 执行）和可维护性（核心逻辑在 .mjs 中，可单元测试）。三种运行场景（本地/CI/pre-commit）共用同一套入口和逻辑，避免了行为不一致的风险。CI 自动规划引擎通过 git diff 推导执行计划，实现了"不改 CI 配置即可增删 feature"的零配置体验。

## 10. 附录

### 相关文件列表

**顶层入口脚本**
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/aiko-validate.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/aiko-merge-gate.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/aiko-workflow-run.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/aiko-validate-workflow-config.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/bootstrap-openspec.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/install-pre-commit-hook.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/build-schema-set-zip.mjs`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/build-trace-graph.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/lint-diagram-fields.mjs`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/migrate-pm-to-pd.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/test-pd-to-dev.sh`

**CI/CD 脚本**
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/ci/run-workflow-gates.mjs`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/ci/run-workflow-gates.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/ci/run-release-cd.mjs`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/ci/run-release-cd.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/ci/post-mr-e2e-report.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/ci/post-gitlab-release.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/ci/run-precommit-checks.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/ci/payment-demo-e2e.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/ci/shop-checkout-e2e.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/ci/store-admin-e2e.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/ci/e2e-mall-flow-demo-e2e.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/ci/demo-e2e.template.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/ci/gitlab-runner-prepull.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/ci/ci-paths.yaml`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/ci/run-workflow-gates.test.mjs`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/ci/run-release-cd.test.mjs`

**共享库**
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/lib/workflow-gate-runner.mjs`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/lib/workflow-atom-registry.mjs`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/lib/demo-e2e-registry.mjs`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/lib/aiko-paths.mjs`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/lib/validate-workflow-config.mjs`

**Pipeline 状态机**
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/pipeline/pipeline.mjs`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/pipeline/init-pipeline.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/pipeline/advance-node.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/pipeline/check-pipeline-gate.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/pipeline/pipeline-status.sh`

**Hook 与 Demo**
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/hooks/aiko-validate-precommit.sh`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/scripts/demo/run-payment-lifecycle.sh`
