# OpenSpec 规格核心(schemas/specs/changes) — 详情文档

## 1. 引言

OpenSpec 是 Aiko SDD (Spec-Driven Development) 方法论的**规格核心层**,扮演整个研发流程的"宪法层"角色。它通过 4 类 schema(pd-driven / arch-driven / spec-driven / test-driven)定义 **19 种标准制品**的结构、模板、实体字段与分档规则,为 AI Agent 和人类提供统一的制品起草/校验/归档协议。

该模块解决的核心问题是:AI 辅助软件开发中,需求/架构/开发/测试四角色之间缺乏统一的结构化规格语言,导致需求歧义、制品重复、追溯断裂、AI 起草无约束。OpenSpec 通过 ID trace 机制(REQ-* / ACC-* / ARCH-* / SPEC-REQ-* / TC-*)将四角色的制品串联成一条完整的追溯链,确保任何需求变更都能正向追踪到验收证据,反向定位到产品愿景。

OpenSpec 的另一个关键设计是**敏捷分档**:通过 `change-type` (xs/s/tech/m/l) 五档机制,让极小变更只需 1 件制品(tasks),战略级变更覆盖全部 19 件,实现"小变更轻量过、大变更严格审"的弹性治理。

## 2. 项目结构

| 路径 | 用途 |
|------|------|
| `openspec/schemas/pd-driven/` | 产品设计 schema 包:schema.yaml 定义 10 件 PD 制品,entities/ 定义字段类型与校验,templates/ 提供 .mdx 模板 |
| `openspec/schemas/arch-driven/` | 架构师 schema 包:3 件制品(architecture/adr/quality-attributes)的定义、实体与模板 |
| `openspec/schemas/spec-driven/` | 开发层 schema 包:4 件制品(proposal/specs/design/tasks)统一定义,含 apply 节与 changeTypes 分档规则 |
| `openspec/schemas/test-driven/` | 测试 schema 包:2 件制品(test-cases/test-evidence)的定义与模板 |
| `openspec/schemas/*/entities/` | Entity Schema 定义:每个 artifact 的字段类型(type)、布局(layout)、校验(values/idPattern/refPrefixes)、tier(core/extended/full) |
| `openspec/schemas/*/templates/` | MDX 模板:每个 artifact 的骨架,含 front-matter 元数据、索引表、章节占位、禁止列表 |
| `openspec/specs/` | 项目长期规格库:architecture/requirements/acceptance/glossary + capabilities/<name>/spec.mdx,由 delta spec sync 合并而来 |
| `openspec/changes/` | 活跃 change 工作区:每个 change 一个目录,含 .openspec.yaml + 按 lane 组织的 .mdx 制品 |
| `openspec/changes/archive/` | 已归档 change:按 YYYY-MM-DD-<name>/ 存放,含完整制品与 .openspec.yaml 元数据 |
| `openspec/config.yaml` | 项目级配置:aiko 扩展硬约束、workflowProfiles、gitPaths、demos 注册表、merge 策略 |
| `openspec/workflow-vocabulary.yaml` | 工作流词汇表:sections/tests/gates/gitStages 与 pipeline node 的映射关系 |

## 3. 核心组件

### 3.1 pd-driven(产品设计工作流)

产出 10 件 PD 制品,作为 arch-driven/spec-driven/test-driven 的共同上游。每个制品通过 `changeTypes` 字段定义 5 档启用规则(required/conditional/optional/skip)。

10 件制品按依赖序排列:
- **vision** — 产品愿景与决策上下文(VISION-*/GOAL-*/PERSONA-*/SCOPE-*/MILE-* ID 空间)
- **stories** — 用户视角场景与故事,含 PlantUML 跨角色泳道图(SCEN-*/STORY-*)
- **requirements** — 功能需求总表(REQ-FN-*/REQ-ALG-*/REQ-SEC-*/REQ-DOC-*)
- **nfr** — 非功能需求 7 大类:PERF/AVAIL/SEC/OBS/COMPAT/I18N/A11Y(REQ-NFR-*)
- **acceptance** — 验收门禁 predicate 表达式(ACC-*),下游唯一信任的门禁源
- **product-design** — HTML 原型 + IA + 交互逻辑(DESIGN-*/IA-*/INTERACT-*)
- **risks** — 假设/依赖/风险(ASSUM-*/DEP-*/RISK-*)
- **rollout** — 上线运营:灰度/监控/告警/回滚 SOP(ROLL-*/METRIC-*/ALERT-*/SOP-*)
- **glossary** — 术语表(GLOSS-*)
- **ai-spec** — AI 专属规约:问题框架/模型需求/数据需求/评估/失败模式(AI-FRAME-*/MODEL-*/DATA-*/EVAL-*/GUARD-*)

关键文件:`openspec/schemas/pd-driven/schema.yaml`(430 行,定义全部 10 件制品的 instruction/changeTypes/requires)

### 3.2 arch-driven(架构师工作流)

产出 3 件架构制品,上游引用 pd-driven 的 REQ-*/ACC-*/NFR-*,下游供 spec-driven 引用 ARCH-*/ADR-*/QA-*。

- **architecture** — 系统级架构概览,只写跨 capability 决策,不重复 PRD 业务规则,不写 capability 内部实现
- **adr** — 架构决策记录,4 段式:Context / Options / Decision / Consequences,status 含 proposed/accepted/deprecated/superseded
- **quality-attributes** — NFR 目标值的架构实现策略,连接 nfr.md(业务侧目标)与 architecture.md(技术侧实现)的桥梁

关键文件:`openspec/schemas/arch-driven/schema.yaml`(148 行)

### 3.3 spec-driven(开发层工作流)

产出 4 件开发制品,统一 schema,档位由 change-type 决定哪几件启用。含 `apply` 节定义实施门禁。

- **proposal** — 工程 change 启动说明(Why / What Changes / Impact),引用上游 ID 不重述
- **specs** — capability 对外行为契约,使用 EARS 语法(SHALL/MUST) + Gherkin 场景(WHEN/THEN/AND),Delta 操作 ADDED/MODIFIED/REMOVED
- **design** — capability 内部实现设计,含数据流图/降级实现/回滚,引用 ARCH-*/ADR-*/QA-*
- **tasks** — 可执行 checkbox 清单,按档位分 8-10 章(准备/实现/测试/性能/降级/兼容/灰度/回滚)

apply 节的 review gate 规则:
- xs: 自测 + PR review
- s: 合并 review(产品+开发+测试一起开会一次过)
- tech: 架构 review + 开发 review,生产实施前必须完成 stage 演练
- m: 需求 review + 开发 review(含架构同步) + 测试 review
- l: 需求/设计/开发/测试 4 个 review gate 全过 + 变更单批准 + 灰度阶段 1 演练通过

关键文件:`openspec/schemas/spec-driven/schema.yaml`(199 行)

### 3.4 test-driven(测试工作流)

产出 2 件测试制品,上游引用 acceptance.md 的 ACC-* 和 specs 的 scenario。

- **test-cases** — 测试用例总表,每条 TC-* trace 到 ACC-* 或 spec scenario,覆盖 7 种类型:unit/integration/e2e/performance/accuracy/security/fallback
- **test-evidence** — 测试证据总账,每条 ACC-* 的实测值与通过状态,归档前所有 ACC-* 必须 pass

关键文件:`openspec/schemas/test-driven/schema.yaml`(94 行)

### 3.5 Entity Schema 系统

定义制品内 `## ID + ```yaml` 实体的字段类型、布局、校验、展示和 tier 规则。每个 artifact 可选关联一个 entitySchema yaml。

字段类型(type)枚举:entity-id / enum / string / markdown / predicate / string-list / entity-ref / entity-ref-list / object / object-list / number / plantuml / mermaid / prototype / table

布局(layout)枚举:row / block / list / code-block / table / badge / readonly / diagram-block / iframe

字段角色(role):metadata(元数据) / body(正文) / system(系统计算)

tier 分层:core(所有项目必填) / extended(中大项目必填) / full(仅大项目必填),与 .openspec.yaml 的 scale 字段联动。

关键文件:
- `openspec/schemas/pd-driven/entities/_format.yaml` — 格式规范说明
- `openspec/schemas/pd-driven/entities/vision.yaml` — VISION/GOAL/PERSONA/SCOPE/MILE 实体定义
- `openspec/schemas/spec-driven/entities/specs.yaml` — SPEC-REQ/SPEC-SCEN 实体定义,含 delta-op 和 scenario-type 枚举

### 3.6 长期规格库(specs/)

存储项目级长期活文档,change 的 delta spec 通过 `/opsx:sync` 合并到此处,group-archive 自动生成合并版本。

目录结构:
- `specs/architecture/` — architecture.mdx + adr.mdx(系统架构 SSoT)
- `specs/requirements/` — requirements.mdx + acceptance.mdx + glossary.mdx(需求总表)
- `specs/capabilities/<name>/spec.mdx` — 各 capability 的合并行为契约

合并策略在 `openspec/config.yaml` 的 `aiko.archive.merge` 段定义:
- specs → capabilities:strategy: delta
- architecture → architecture:strategy: append, matchBy: id
- requirements → requirements:strategy: append, matchBy: id

### 3.7 Change 生命周期管理(changes/)

每个 change 一个目录,含 `.openspec.yaml`(元数据) + 按 lane 组织的 .mdx 制品文件。

`.openspec.yaml` 必填字段:
- `schema`:pd-driven / arch-driven / spec-driven / test-driven
- `change-type`:xs / s / tech / m / l
- `scale`:small / medium / large
- `group`:关联同功能的 PD/Arch/Dev/Test 包(如 store-admin)
- `status`:draft → ready-to-archive
- `workflowProfile`:如 new-feature-s / refactor-tech / strategy-l

`aiko.pipeline` 字段记录流水线状态:node(impl/tdd/e2e_gen/e2e_run/evidence/ready) + demo + history(每个节点的 at/by/gate/exit 记录)。

完成后 mv 到 `archive/YYYY-MM-DD-<name>/`。group 字段 + `*-pd/*-arch/*-test` 命名约定支持 bulk-archive 批量归档。

## 4. 架构总览

### 4.1 四类 Schema 协作与制品追溯关系

```mermaid
graph TD
    subgraph "pd-driven (Lane 0: 产品, 10 制品)"
        V[vision] --> ST[stories]
        ST --> REQ[requirements]
        REQ --> NFR[nfr]
        REQ --> ACC[acceptance]
        NFR --> ACC
        REQ --> PD[product-design]
        REQ --> RISKS[risks]
        REQ --> RO[rollout]
        REQ --> AI[ai-spec]
        ACC --> AI
        GLOSS[glossary]
    end

    subgraph "arch-driven (Lane 1: 架构, 3 制品)"
        ARCH[architecture] --> ADR[adr]
        ARCH --> QA[quality-attributes]
    end

    subgraph "spec-driven (Lane 2: 开发, 4 制品)"
        PROP[proposal] --> SPECS[specs]
        PROP --> DES[design]
        SPECS --> TASKS[tasks]
        DES --> TASKS
    end

    subgraph "test-driven (Lane 3: 测试, 2 制品)"
        TC[test-cases] --> TE[test-evidence]
    end

    REQ -. "REQ-*" .-> PROP
    ACC -. "ACC-*" .-> PROP
    ARCH -. "ARCH-*/ADR-*" .-> DES
    REQ -. "REQ-*" .-> SPECS
    ACC -. "ACC-*" .-> SPECS
    ACC -. "ACC-*" .-> TC
    SPECS -. "scenario" .-> TC
    NFR -. "REQ-NFR-*" .-> QA
```

### 4.2 change-type 五档启用矩阵(19 制品 x 5 档)

| 制品 | xs | s | tech | m | l |
|------|----|----|------|----|----|
| vision | skip | skip | skip | required | required |
| stories | skip | skip | skip | required | required |
| requirements | skip | required | skip | required | required |
| nfr | skip | conditional | skip | required | required |
| acceptance | skip | required | conditional | required | required |
| product-design | skip | skip | skip | optional | required |
| risks | skip | skip | skip | optional | required |
| rollout | skip | optional | optional | required | required |
| glossary | skip | optional | skip | required | required |
| ai-spec | skip | conditional | skip | conditional | required |
| architecture | skip | skip | optional | required | required |
| adr | skip | conditional | required | required | required |
| quality-attributes | skip | skip | skip | optional | required |
| proposal | skip | required | skip | required | required |
| specs | skip | required | skip | required | required |
| design | skip | skip | required | required | required |
| tasks | required | required | required | required | required |
| test-cases | optional | required | required | required | required |
| test-evidence | skip | optional | optional | required | required |

conditional 触发条件示例:
- nfr (s 档):本次改动改变性能/可用性/安全/兼容性目标值
- acceptance (tech 档):本次改动影响外部可观测行为
- adr (s 档):本次改动引入新依赖/新选型/新协议
- ai-spec (s 档):本次改动引入或修改 AI/ML/LLM/RAG/推荐能力

## 5. 详细组件分析

### 5.1 change-type 分档机制

分档机制是 OpenSpec 最核心的设计之一。它在 `schema.yaml` 中通过每个 artifact 的 `changeTypes` 字段定义启用规则,作为**唯一真相源(SSoT)**。AI 起草前的流程:

1. 读取 `.openspec.yaml` 的 `change-type` 字段(如 `s`)
2. 查询当前 artifact 的 `changeTypes.s` 值(required/conditional/optional/skip)
3. 按值决定行为:
   - **required**:直接起草
   - **conditional**:询问触发条件是否成立(条件在 `conditionalWhen` 字段定义),成立才起草,不成立留 SKIPPED-CONDITIONAL
   - **optional**:询问主笔人是否需要,不需要留 SKIPPED-OPTIONAL
   - **skip**:不生成,提示用户"档位不匹配,如需该制品请升档"

关键约束:不确定永远升一档,不允许降档。矩阵中标记"跳过"的制品被生成出来,review 拒绝并要求删掉或升档。

### 5.2 ID trace 追溯链

OpenSpec 通过结构化 ID 实现四角色制品的完整追溯:

```
VISION-001 → GOAL-001 → REQ-FN-001 → ACC-FN-001 → SPEC-REQ-001 → SPEC-SCEN-001 → TC-FN-001 → TE-FN-001
```

Entity Schema 中的 `refPrefixes` 字段定义引用约束,如 specs.yaml 中:
```yaml
trace-requirement:
  type: entity-ref-list
  refPrefixes: [REQ-FN, REQ-ALG, REQ-SEC, REQ-DOC]
trace-acceptance:
  type: entity-ref-list
  refPrefixes: [ACC]
```

validator 可据此校验每条 spec 是否正确引用了上游 REQ-* 和 ACC-*。

### 5.3 scale 字段级三档可选

scale(small/medium/large)控制每个制品**填多少字段**,与 change-type 控制**写哪些制品**形成正交的两维治理:

- **core**:所有项目必填(任何 AGENTS.md 硬约束相关字段)
- **extended**:中型+大型项目必填,小项目可省
- **full**:仅大型项目必填

示例(vision.yaml):
- core:现状陈述、痛点、业务目标、北极星指标、主 persona、In-Scope、Out-of-Scope
- extended:定量证据、KPI、Guardrail、Won't Do、次 persona、业务里程碑
- full:失败标准、反 persona、changelog、关联调研/原型链接、风险缓冲

### 5.4 workflowProfile 与 Pipeline 状态机

`config.yaml` 中定义了 5 种 workflowProfile,每种绑定不同的 tier/packages/sections/tests/gates:

| Profile | Tier | Packages | Sections | Tests | Gates |
|---------|------|----------|----------|-------|-------|
| new-feature-s | s | pd, test, dev | impl, tdd, e2e-gen, e2e-run, evidence | unit, change-e2e, integration, release | validate, pipeline, ci-e2e |
| defect-xs | xs | dev | impl, tdd | unit | validate |
| refactor-tech | tech | arch, dev | impl, tdd | unit | validate |
| strategy-l | l | pd, arch, test, dev | impl, tdd, e2e-gen, e2e-run, evidence | unit, change-e2e, integration, release | validate, pipeline, ci-e2e |
| docs-chore | - | (none) | - | - | hook-local |

Pipeline 状态机节点:`impl → tdd → e2e_gen → e2e_run → evidence → ready`,每个节点转换由 `scripts/pipeline/advance-node.sh` 驱动,gate 由 `scripts/aiko-validate.sh` 或 `scripts/ci/*-e2e.sh` 校验。

### 5.5 Delta Spec 合并机制

spec-driven 的 specs 制品采用 Delta 操作模式:
- **ADDED Requirements**:新增能力(每条 ID 在 PD requirements.md 已有 REQ-)
- **MODIFIED Requirements**:行为变更(必须复制完整原条目再改)
- **REMOVED Requirements**:废弃(含 Reason + Migration)

归档时,`/opsx:sync` 或 group-archive 自动将 delta spec 合并到 `specs/capabilities/<name>/spec.mdx`,合并策略为 `delta`,按 ID 匹配。

### 5.6 AGENTS.md 硬约束贯穿

以下硬约束在所有档位都不可省略,通过 config.yaml 的 rules 段注入每个制品的起草指令:

1. **敏捷分档**:`change-type` 必填,值必须在 xs|s|tech|m|l 之内
2. **中文语言规范**:项目内所有人类可读内容默认中文(简体)
3. **AI 离线与安全**:不调用公网 LLM/API/SaaS,AI 不可用必须降级到手动模式
4. **性能预算**:指令 ≤5s / 工位 ≤3s / 统计 <1min / 意图 ≥90% / 推荐 ≥95%
5. **UTF-8 NFC 编码**:中文实体名统一规范化
6. **19 制品 x 5 档矩阵守门**:跳过的制品不允许生成,不确定升档不允许降档
7. **制品 ID 不可变**:一经 approved 不可重命名

## 6. 依赖分析

### 6.1 内部依赖

| 依赖方 | 关系 | 说明 |
|--------|------|------|
| tools/openspec-aiko | CLI + Validator | `openspec new/status/instructions/list/schemas` 等命令的实际实现,含 entity-schema validator、pipeline-gate、pre-archive 校验 |
| plugins/aiko-openspec | Agent 侧编排 | skills + hooks + commands,将 schema 定义转化为 Agent 可执行的起草/校验/归档流程 |
| scripts/ | CI/Pipeline | `aiko-validate.sh`(制品校验)、`advance-node.sh`(流水线推进)、`lint-diagram-fields.mjs`(图表字段 lint) |
| .cursor/commands/ | Slash Commands | 11 个 opsx-* 命令(new/propose/continue/ff/explore/apply/verify/sync/archive/bulk-archive/onboard) |
| .cursor/skills/ | SKILL.md | 21 个 Agent 技能文件,对应各制品的起草/校验/归档操作 |
| .cursor/hooks.json | PostToolUse | diagram lint hook,在 Agent 写入 PlantUML/Mermaid 后自动校验字段 |
| docs/ | 项目文档 | 15 篇约束文档:agile-tiers/master-design/validator-catalog/entity-schema/pipeline-state 等 |

### 6.2 外部依赖

| 依赖 | 用途 |
|------|------|
| Node.js | hooks/validators/CLI 运行时(.mjs 脚本、TypeScript validator) |
| PlantUML | stories.mdx 泳道图渲染(`|角色|` 泳道语法) |
| Mermaid | 各类图表:分层图/数据流图/站点地图/时序图/状态机图 |
| Claude Code / Cursor / Codex | AI IDE,plugin 加载 schema 定义,驱动 Agent 起草制品 |
| Git | 版本控制 + 归档 mv 操作(changes/ → changes/archive/) |
| YAML 解析器 | schema/entity/config 定义消费(js-yaml 或同类) |

## 7. 性能考虑

OpenSpec 本身是规格定义层,不直接参与运行时性能。但 AGENTS.md 对其服务的系统定义了硬约束性能预算:

- 指令响应 ≤ 5s
- 工位操作 ≤ 3s
- 统计报表 < 1min
- 意图识别准确率 ≥ 90%
- 推荐准确率 ≥ 95%

这些数字通过 nfr.md 的 REQ-NFR-PERF-* 定义,在 acceptance.md 的 ACC-* 中转化为可断言的 predicate(如 `parse_latency_p95_ms <= 5000`),最终在 test-evidence.md 中以实测数据对账。

在 OpenSpec 工具链层面,CLI 命令和 validator 脚本的执行速度受 change 目录大小影响。`openspec status` 需要扫描 changes/ 下所有目录的 `.openspec.yaml`,`openspec instructions` 需要解析 schema.yaml + entity yaml + template 三层定义。当前实现为本地文件系统操作,无网络延迟。

## 8. 故障排查指南

### 8.1 制品起草后 review 被拒绝:"该档位不应生成此制品"

**原因**:change-type 矩阵中该制品标记为 skip,但 Agent 仍然生成了文件。
**排查**:检查 `.openspec.yaml` 的 `change-type` 值,对照 schema.yaml 中对应 artifact 的 `changeTypes` 字段。如果确实需要该制品,应升档(如 s → m)。

### 8.2 ID trace 校验失败:"找不到上游引用"

**原因**:spec 中的 `trace-requirement` 引用了不存在的 REQ-* ID,或 test-cases 中的 TC-* 未 trace 到任何 ACC-*。
**排查**:检查 Entity Schema 中 `refPrefixes` 定义的允许引用前缀,确认上游制品中确实存在该 ID。常见错误:ID 拼写不一致、上游制品尚未 approved、或 ID 已被 deprecated 但下游未更新。

### 8.3 `.openspec.yaml` 缺少 `change-type` 或值不合法

**原因**:AGENTS.md 硬约束要求 `.openspec.yaml` 必须声明 `change-type`,值必须在 xs|s|tech|m|l 之内。
**排查**:确认 `.openspec.yaml` 中 `change-type` 字段存在且值合法。注意旧版 `spec-driven-xs/s/tech/m/l` 5 个 schema 名仅作 alias 保留,新建 change 应统一使用 `schema: spec-driven` + 显式 `change-type`。

### 8.4 group-archive 批量归档失败:"找不到关联包"

**原因**:bulk-archive 依赖 `*-pd/*-arch/*-test` 命名约定自动识别关联包,group 字段不一致或命名不符合约定会导致关联失败。
**排查**:检查同 group 下所有 change 的 `.openspec.yaml` 中 `group` 字段是否一致,目录命名是否符合 `<group>-pd / <group>-arch / <group>-test` 模式。

### 8.5 Entity Schema 校验报错:"字段类型不匹配"

**原因**:制品正文中的 YAML 实体字段值与 entity schema 定义的 type/values/idPattern 不匹配。
**排查**:检查 entity schema yaml 中的 `idPattern`(如 `'^VISION-[0-9]{3}$'`)和 `values` 枚举(如 status 必须是 draft/review/approved 之一),确认实例值符合约束。

## 9. 结论

OpenSpec 规格核心通过 4 类 schema、19 种标准制品、5 档敏捷分档和 ID trace 机制,构建了一套完整的 AI 辅助研发规格协议。它不仅是制品的"模板库",更是四角色协作的"宪法层"——所有上游需求和下游实现都通过结构化 ID 关联到此处,确保需求歧义可消除、制品重复可检测、追溯断裂可发现、AI 起草有约束。

该模块的核心价值在于将"人脑中的隐性知识"转化为"机器可校验的显性规格",使 AI Agent 能在严格约束下高效起草制品,同时保留人类 review 的最终决定权。敏捷分档机制则让治理成本与变更规模成正比,避免"小变更大流程"的效率陷阱。

## 10. 附录

### 关键源码文件

- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/pd-driven/schema.yaml` — PD schema 定义(430 行,10 件制品)
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/arch-driven/schema.yaml` — Arch schema 定义(148 行,3 件制品)
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/spec-driven/schema.yaml` — Dev schema 定义(199 行,4 件制品+apply)
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/test-driven/schema.yaml` — Test schema 定义(94 行,2 件制品)
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/pd-driven/entities/_format.yaml` — Entity Schema 格式规范
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/pd-driven/entities/vision.yaml` — vision 实体定义(VISION/GOAL/PERSONA/SCOPE/MILE)
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/spec-driven/entities/specs.yaml` — specs 实体定义(SPEC-REQ/SPEC-SCEN)
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/config.yaml` — 项目级配置(aiko扩展/workflowProfiles/gitPaths)
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/workflow-vocabulary.yaml` — 工作流词汇表
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/changes/store-admin-pd/.openspec.yaml` — PD change 示例
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/changes/store-admin/.openspec.yaml` — Dev change 示例(含 pipeline history)

### Entity Schema 文件完整列表

- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/pd-driven/entities/acceptance.yaml`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/pd-driven/entities/ai-spec.yaml`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/pd-driven/entities/glossary.yaml`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/pd-driven/entities/nfr.yaml`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/pd-driven/entities/product-design.yaml`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/pd-driven/entities/requirements.yaml`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/pd-driven/entities/risks.yaml`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/pd-driven/entities/rollout.yaml`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/pd-driven/entities/stories.yaml`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/pd-driven/entities/vision.yaml`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/spec-driven/entities/design.yaml`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/spec-driven/entities/proposal.yaml`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/spec-driven/entities/specs.yaml`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/schemas/spec-driven/entities/tasks.yaml`

### 长期规格库

- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/specs/architecture/architecture.mdx`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/specs/architecture/adr.mdx`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/specs/requirements/requirements.mdx`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/specs/requirements/acceptance.mdx`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/specs/requirements/glossary.mdx`
- `file:///Users/moyin/Documents/code/local/ai/aiko-sdd/openspec/specs/capabilities/` — 各 capability 合并规格
