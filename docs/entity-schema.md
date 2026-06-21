# Entity Schema 实现定义（可选 / legacy）

> ⚠️ **状态变更（AIKO-SDD v2 / 流转为中心）**
>
> 自 v2 起，AIKO-SDD 制品模型**以整体可读的 Markdown 为主**，**几乎不再写 `## ID + ```yaml` 的 entity 实体**。
> 本文所述的 **entity-yaml 体系现为「可选 / legacy」**：
>
> - **默认 `flow` 校验模式下，`entity-schema` 校验器是关闭的**（与 `perf-budget` 等格式类校验器一并关闭）。校验重心转向**流转闭环**（trace / matrix / scenario-quality / coverage / 顺序）。
> - 制品按 4 条 lane 组织为可读 Markdown 文档：`prd.md` / `architecture.md` / `dev.md` + `specs/<cap>/spec.md` / `test.md`，外加 `prototype/` 前端工程。**ID 写在正文标题与行内**，**不强制包成 yaml 块**。
> - **需要结构化校验的项目仍可启用** entity-schema：在 `aiko.validation.mode` 切非 `flow`（或单独打开该校验器）后，下文的字段类型 / 布局 / tier / Validator 规则**依旧成立**，可作为权威参考。
>
> 简言之：**默认不写 entity-yaml、不校验 entity-schema**；本文保留作为**可选结构化校验**与 **Workbench Spec Card 渲染**的技术参考。最新制品 / 分档 / 校验 / 归档标准见 §0。

---

> **（legacy）职责**：定义各 lane 制品内 `## ID + ```yaml` 实体的**规则**（字段类型、布局、校验、展示），**不存储业务实例值**。
> **实例值**写在 change 的 `.mdx` 正文中。
> **机器可读真相源**：`openspec/schemas/<lane>/entities/*.yaml`
> **类型系统真相源**：`tools/openspec-aiko/src/aiko/entity-schema/types.ts`

**一句话（legacy 模式下）**：Entity Schema = **约束怎么写** + **IDE 怎么显** + **给其他工具读规则**；不写「延迟是 5000ms 还是 3000ms」这类业务内容。

---

## 目录

0. [v2 最新标准速览（默认）](#0-v2-最新标准速览默认)
1. [设计目标：三个问题](#1-设计目标三个问题)
2. [架构分层](#2-架构分层)
3. [制品正文格式](#3-制品正文格式)
4. [字段类型与布局](#4-字段类型与布局)
5. [PD 包：PRD 叙事 + 原型](#5-pd-包prd-叙事--原型)
6. [四 lane 制品 × Entity 清单](#6-四-lane-制品--entity-清单)
7. [图表与原型字段速查](#7-图表与原型字段速查)
8. [运行时消费方](#8-运行时消费方)
9. [Validator：entity-schema](#9-validatorentity-schema)
10. [Workbench 渲染](#10-workbench-渲染)
11. [与正文混排块的关系](#11-与正文混排块的关系)
12. [新增 / 修改 Entity Schema](#12-新增--修改-entity-schema)
13. [模板迁移状态](#13-模板迁移状态)
14. [相关文件索引](#14-相关文件索引)

> §1–§14 描述的是 **legacy / 可选结构化** 体系。日常工作请先读 §0。

---

## 0. v2 最新标准速览（默认）

本节是当前**默认有效**的标准；§1 之后是可选 entity-schema 的实现参考。

### 0.1 制品模型（4 条 lane，整体可读 Markdown）

| lane | 主制品 | 内容 |
| :--- | :--- | :--- |
| **产品 (PD)** | `prd.md` + `prototype/` | VISION / GOAL / PERSONA / SCEN / REQ-FN / REQ-SEC / REQ-NFR / ACC / GLOSS / ROLL / ALERT / SOP；`prototype/` 为前端工程（html / react / vue） |
| **架构 (arch)** | `architecture.md` | 分层 / 集成 / 边界 / `ARCH-` / `ADR-` / 降级 / 安全 / 可观测 |
| **开发 (dev)** | `dev.md` + `specs/<cap>/spec.md` | `dev.md` 写方案 / 设计 / 任务；每个 capability 一个 `spec.md` 写行为契约 delta（Scenario GIVEN/WHEN/THEN，trace REQ / ACC） |
| **测试 (test)** | `test.md` | `TC-*` 引 ACC + ACC↔TC 证据对账 |

制品**整体即可读 Markdown**，ID 写在标题 / 行内，**几乎不写 entity-yaml**。

### 0.2 分档（change-type）= lane 级开关

| 档 | 启用 lane |
| :--- | :--- |
| **xs** | 仅 dev |
| **s** | prd + dev + spec + test |
| **tech** | arch + dev + spec + test（无 PD） |
| **m / l** | 全 lane |

### 0.3 流转（trace）

- 下游制品 **frontmatter 的 `trace.upstream`** 用**全路径**指向上游文件。
- 正文**引上游 ID 不重写**（不复制上游内容，只引用）。

### 0.4 校验（flow 模式）

`config` 中 `aiko.validation.mode: flow`：

- **关闭**格式类校验器：`entity-schema`、`perf-budget`（schema 结构 / 性能预算格式等）。
- **保留**流转类校验器：`matrix`、`trace`（闭环）、`scenario-quality`、`coverage`、顺序校验。

需要结构化校验的项目可切非 `flow` 模式重新启用 entity-schema（见 §9）。

### 0.5 归档（archive）

`openspec archive --group <feat>` → 将 change 内制品 **merge 进 `specs/`**：

| 来源 | 归档目标 |
| :--- | :--- |
| 架构 | `specs/architecture` |
| dev spec | `specs/capabilities` |
| prd | `specs/requirements` |
| test | `specs/test-baseline` |

并把 change 目录移入 `changes/archive/`。

### 0.6 硬约束（勿删）

- **中文优先**（文档 / 制品默认中文）。
- **AI 手动降级**（不自动调用、需人工触发降级）。
- **不调公网 SaaS**、**数据不出内网**。
- **性能预算**须满足。
- 中文文本统一 **NFC** 规范化。

---

## 1. 设计目标：三个问题

> **legacy / 可选**：以下内容仅在启用 entity-schema 校验（非 `flow` 模式）时强制。默认 `flow` 模式下制品以可读 Markdown 为主，不写 entity-yaml。

Entity Schema 的存在，是为了解决下面三类问题。前两类是**主路径**；第三类是**同一套规则的延伸消费**。

### 1.1 检验（validation / 约束）

检的是 YAML 块的**结构和值是否合法**，不是替文档存业务事实。

| 能力 | 例子 | 落地 |
| :--- | :--- | :---: |
| 字段类型 | `status` 必须是 `enum`，不能乱写字符串；`table` 必须是对象数组 | ✅ |
| 必填 / tier | `scale: small` 时 extended 字段可缺，`medium/large` 时 `tier: core` 必填 | ✅ |
| ID 规则 | `ACC-{domain}-{slug}` 是否符合 `entityTypes.*.idPattern` | ✅ |
| 引用前缀 | `requirements` 列表项须符合 `refPrefixes`（如 `REQ-FN`） | ✅ |
| 结构 | `permissions` 是 `object-list`，不能写成裸 `string` | ✅ |
| 跨文件引用存在性 | `REQ-*` 是否在上游 change 真实存在 | ⚠️ 归 `trace` 等 Validator，非 entity-schema |
| 字段继承 | `REQ-ALG extends REQ-FN` 合并 detailLayout / idGenerator | ✅ `resolveEntityTypeDef` |

**消费方**：`openspec validate` → `entity-schema` Validator（`validate-block.ts`）。**注意**：`flow` 模式下该 Validator 默认关闭。

### 1.2 展示（presentation / 编辑 UI）

决定 Workbench Spec Card / 表单**怎么画**，不决定具体写「延迟 ≤ 5000ms」还是「≤ 3000ms」。

| 能力 | 例子 | 落地 |
| :--- | :--- | :---: |
| 布局 | `markdown` → 标题+内容块；`string` → 左右一行；`table` → 表格 | ✅ |
| 控件 | `enum` → badge；`entity-id` → 只读；`predicate` → code 块；`diagram-block` → 源码编辑 | ✅ |
| 元数据 vs 正文 | `id` / `status` 只读 badge，不进 `contenteditable` | ✅ |
| 行内样式 | `markdown` + `inline: true` → 工具栏 B/I/S | ✅ |
| 图表 / 原型预览 | yaml 内 `plantuml` SVG、`prototype` iframe；`mermaid` 源码预览块 | ✅ PlantUML + prototype；Mermaid 待 SVG 渲染 |

**消费方**：aiko-workbench `spec-card-schema-render.ts`（按 `detailLayout.sections` + `layout` 渲染）。Spec Card 渲染**不依赖 flow 开关**，仅在制品确有 entity-yaml 块时生效。

### 1.3 还会被谁用（规则消费，不替代文档）

同一份 `entities/*.yaml` 是**规则真相源**；change `.mdx` 是**内容真相源**。除检验与展示外，schema 还 intended 给：

| 消费者 | 用途 | 落地 |
| :--- | :--- | :---: |
| **AI 起草** | 按 `tier` 知该填哪些字段、`enum` 候选有哪些 | ✅ `aiko-draft-artifact` 强制读 `entities/*.yaml` |
| **ID 生成** | 下一条 `ACC-NLP-*` / `REQ-FN-*` 怎么编号 | ✅ `id-generator.ts` + skill 示例 |
| **template lint** | 示例 template 是否与 schema 字段一致 | ✅ `template-entity-schema` Validator（WARNING） |
| **openspec validate** | 结构 / 类型 / tier 守门 | ✅（`flow` 模式默认关闭） |
| **Workbench** | Spec Card 渲染与行内编辑 | ✅ |

这些都是**规则消费**，不是**内容存储**。模板 `templates/*.mdx` 是起草样例，权威字段定义以 `entities/*.yaml` 为准。

### 1.4 与「定义 / 实例分离」的关系

| 层 | 路径 | 存什么 |
| :--- | :--- | :--- |
| **定义（规则）** | `openspec/schemas/<lane>/entities/<artifact>.yaml` | 字段名、type、layout、tier、idPattern |
| **实例（内容）** | `openspec/changes/<name>/*.mdx` | 每条实体的具体 YAML 值 |
| **样例（起草参考）** | `openspec/schemas/<lane>/templates/*.mdx` | 占位示例，需与 schema 对齐但非规则 SSoT |

> 在 v2 默认模式下，「实例（内容）」改为整体可读的 lane 制品 Markdown（`prd.md` / `architecture.md` / `dev.md` + `specs/<cap>/spec.md` / `test.md`），不再要求逐条包成 yaml 块。

---

## 2. 架构分层

> **legacy / 可选**。下述目录结构仍适用于启用 entity-schema 校验的项目。

```text
openspec/schemas/<lane>/
├── schema.yaml              # artifacts[].entitySchema → entities/<artifact>.yaml
├── templates/*.mdx          # 起草样例（逐步对齐 ## ID + yaml）
└── entities/
    ├── _format.yaml         # 格式说明（人读）
    └── <artifact>.yaml      # 实体类型 + 字段定义（机读）

change 实例（openspec/changes/<name>/）
└── *.mdx                    # frontmatter + ## ID + yaml 块（实例值）
```

| 层 | 存什么 | 谁维护 |
| :--- | :--- | :--- |
| **Entity Schema** | 字段名、type、layout、tier、idPattern | schema 包（随 OpenSpec 版本演进） |
| **制品实例** | 每条实体的具体 YAML 值 | change 主笔人 / AI 起草 |
| **模板** | 占位样例 + 写作说明 | schema 包 `templates/` |

---

## 3. 制品正文格式

> **legacy / 可选**。默认模式下制品为整体可读 Markdown，ID 写在标题与行内，不要求紧跟 yaml 块。

Entity Schema **只校验**符合以下模式的块（与 `validate-block.ts` 一致）：

```markdown
## SCEN-001：主路径场景

```yaml
id: SCEN-001
status: draft
type: happy-path
swimlane-diagram: |
  @startuml
  |采购员|
  start
  :提交采购单;
  @enduml
trace:
  upstream:
    - VISION-001
```
```

规则：

- 标题：`##` 或 `###` + **大写 ID** + `：` 或 `:` + 标题文本
- 紧跟一个 ` ```yaml `  fenced block
- `yaml.id` 若存在，必须与标题 ID 一致

---

## 4. 字段类型与布局

> **legacy / 可选**：字段 role / type / layout / tier 仅在使用 entity-yaml 时生效。

### 4.1 字段 role

| role | 含义 | 典型字段 |
| :--- | :--- | :--- |
| `metadata` | 卡片徽章 / 索引列 | `status`, `priority`, `category` |
| `body` | 可编辑正文 | `description`, `steps`, 图表源码 |
| `system` | 追溯 / 只读 | `trace`, `owner` |

### 4.2 字段 type（完整列表）

| type | 校验规则 | 典型用途 |
| :--- | :--- | :--- |
| `entity-id` | 非空字符串 | `id` |
| `enum` | 必须在 `values` 内 | `status`, `type` |
| `string` | 字符串 | 路径、摘要 |
| `markdown` | 字符串（可 inline 渲染） | 说明、Context |
| `predicate` | 字符串 | ACC 表达式 |
| `string-list` | 字符串数组 | 步骤列表、前置条件 |
| `entity-ref` | 字符串 + `refPrefixes` | 单条上游引用 |
| `entity-ref-list` | 字符串数组 + 前缀 | `requirements`, `acc-ref` |
| `object` | 对象 | `trace`, `navigation` |
| `object-list` | 对象数组 | 通用列表 |
| `number` | 数字 | 步骤序号 |
| **`plantuml`** | 非空 + 含 `@start` | 泳道 / 活动图 |
| **`mermaid`** | 非空字符串 | 分层 / 时序 / 状态机 |
| **`prototype`** | 路径字符串或 `{ src, height? }` | HTML 原型 |
| **`table`** | 对象数组 | 步骤矩阵、对账表、API 表 |

### 4.3 字段 layout（Workbench 展示）

| layout | 展示 |
| :--- | :--- |
| `row` | dt/dd 单行 |
| `block` | 块级 markdown 编辑区 |
| `list` | 换行分隔列表 |
| `code-block` | 等宽 predicate |
| `table` | HTML 表格预览 + JSON 编辑 |
| `badge` | 元数据徽章 |
| `readonly` | 只读 |
| **`diagram-block`** | PlantUML / Mermaid 源码编辑 + 类型徽章 |
| **`iframe`** | 原型路径编辑 + 占位预览 |

### 4.4 字段 tier

与 change 根目录 `.openspec.yaml` 的 `scale: small | medium | large` 联动：

- `core`：所有项目必填（`enforceCoreTier` 时校验非空）
- `extended`：中型 + 大型必填
- `full`：仅大型必填

> v2 的 lane 级**分档（change-type）**（xs / s / tech / m / l，见 §0.2）是**流转层面**的 lane 开关；此处 `tier` 是 entity 字段层面的必填档，二者不冲突，但默认 `flow` 模式下不强制 entity `tier`。

---

## 5. PD 包：PRD 叙事 + 原型

> **legacy / 可选**：在 v2 默认模式下，PD lane 收敛为单一可读制品 `prd.md` + `prototype/` 前端工程（见 §0.1）；以下两半拆分为旧 schema 结构。

PD 需求包在概念上拆为两半（已在 `pd-driven/schema.yaml` 与模板中声明）：

| 半边 | 制品 | 放什么 |
| :--- | :--- | :--- |
| **PRD 叙事** | vision / **stories** / requirements / nfr / acceptance / risks / rollout / glossary / ai-spec | 文字需求、场景、故事、验收 |
| **可交互原型** | **product-design** | HTML 原型、IA、交互、集成约束 |

**跨角色泳道流程** → `stories.mdx` 每条 **`SCEN-*`** 的 `swimlane-diagram`（PlantUML，`core`）
**HTML 原型** → `product-design.mdx` 的 **`DESIGN-*`** 的 `prototype` 字段

追溯：`SCEN-*` → `DESIGN-*`（`trace.downstream` / `trace.upstream`）。

> v2 对应关系：上面这些 PD 内容在默认模式下统一写进 `prd.md`（VISION / GOAL / PERSONA / SCEN / REQ-* / ACC / GLOSS / ROLL / ALERT / SOP），HTML 原型移入 `prototype/` 前端工程目录。

---

## 6. 四 lane 制品 × Entity 清单

> **legacy / 可选**：以下逐制品 entity 清单属旧 schema 包结构。v2 默认每条 lane 收敛为少量可读 Markdown 制品（§0.1），不再一一对应 entity 文件。

### 6.1 PD 层（`pd-driven`）— 10 件，全部已定义

| 制品 | entity 文件 | 主要 entityTypes | 版本 |
| :--- | :--- | :--- | :---: |
| vision | `entities/vision.yaml` | VISION, GOAL, PERSONA, SCOPE, MILE | 1 |
| stories | `entities/stories.yaml` | SCEN, STORY | **2** |
| requirements | `entities/requirements.yaml` | REQ-FN, REQ-ALG, REQ-SEC, REQ-DOC | 1 |
| nfr | `entities/nfr.yaml` | REQ-NFR-* | 1 |
| acceptance | `entities/acceptance.yaml` | ACC | 1 |
| product-design | `entities/product-design.yaml` | DESIGN, IA, INTERACT, INTEG, CONSTR | **2** |
| risks | `entities/risks.yaml` | ASSUM, DEP, RISK | 1 |
| rollout | `entities/rollout.yaml` | ROLL, METRIC, ALERT, SOP | 1 |
| glossary | `entities/glossary.yaml` | GLOSS | 1 |
| ai-spec | `entities/ai-spec.yaml` | AI-FRAME, MODEL, DATA, EVAL, GUARD | 1 |

### 6.2 架构层（`arch-driven`）— 3 件，全部已定义

| 制品 | entity 文件 | 主要 entityTypes | 版本 |
| :--- | :--- | :--- | :---: |
| architecture | `entities/architecture.yaml` | ARCH | **2** |
| adr | `entities/adr.yaml` | ADR | **2** |
| quality-attributes | `entities/quality-attributes.yaml` | QA-PERF/AVAIL/SEC/OBS/COMPAT-* | **2** |

### 6.3 开发层（`spec-driven`）— 4 件，全部已定义

| 制品 | entity 文件 | 主要 entityTypes | 版本 |
| :--- | :--- | :--- | :---: |
| proposal | `entities/proposal.yaml` | PROP | 1 |
| specs | `entities/specs.yaml` | SPEC-REQ, SPEC-SCEN | 1 |
| design | `entities/design.yaml` | **DEV-DESIGN**（与 PD 的 DESIGN-* 区分） | **2** |
| tasks | `entities/tasks.yaml` | TASK-GRP | 1 |

> **注意**：开发层 capability 设计实体 ID 为 `DEV-DESIGN-001`，避免与 PD 原型实体 `DESIGN-001` 混淆。

### 6.4 测试层（`test-driven`）— 2 件，全部已定义

| 制品 | entity 文件 | 主要 entityTypes | 版本 |
| :--- | :--- | :--- | :---: |
| test-cases | `entities/test-cases.yaml` | TC-* | **2** |
| test-evidence | `entities/test-evidence.yaml` | TE-*, **ACC-***（标题即 ACC-ID） | **2** |

**合计**：4 lane × **19 制品**，**19 个** `entities/<artifact>.yaml`（与标准制品一一对应）。

> v2 默认收敛对照：PD → `prd.md`；arch → `architecture.md`；dev → `dev.md` + `specs/<cap>/spec.md`；test → `test.md`。

---

## 7. 图表与原型字段速查

> **legacy / 可选**：以下字段名属 entity-yaml。默认模式下图表 / 原型直接以正文 ` ```plantuml ` / ` ```mermaid ` 混排块或 `prototype/` 前端工程承载。

| lane | 制品 | 字段 | type | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| PD | stories | `swimlane-diagram` | plantuml | SCEN 跨角色泳道（**core**） |
| PD | product-design | `prototype` | prototype | HTML 相对路径 |
| PD | product-design | `hierarchy-diagram` / `state-diagram` / `data-flow-diagram` | mermaid | IA / 交互 / 集成 |
| PD | product-design | `changes` / `states` / `content-classification` | table | 变更表、状态表 |
| arch | architecture | `layering-diagram` / `integration-diagram` | mermaid | 分层、时序 |
| arch | architecture | `swimlane-diagram` | plantuml | 跨 capability 协作（extended） |
| arch | architecture | `boundaries` | table | 边界清单 |
| arch | adr | `options-table` | table | 方案对比 |
| arch | quality-attributes | `implementation-diagram` | mermaid | 实现片段 |
| arch | quality-attributes | `risks-table` | table | 风险缓解 |
| dev | design | `data-flow-diagram` / `sequence-diagram` | mermaid | capability 内数据流 |
| dev | design | `swimlane-diagram` | plantuml | capability 内泳道（extended） |
| dev | design | `data-model-table` / `api-table` / `compat-matrix` | table | 模型、API、兼容性 |
| dev | specs | `scenarios` | table | Requirement → Scenario 索引 |
| dev | proposal | `capabilities-new` / `capabilities-modified` / `constraints-checklist` | table | 能力影响、自检 |
| dev | tasks | `items` | table | 分阶段 checkbox 任务 |
| test | test-cases | `steps` | table | 用例步骤矩阵 |
| test | test-cases | `flow-diagram` | mermaid | 用例流程（extended） |
| test | test-evidence | `acc-matrix` | table | ACC 对账（TE 实体） |

---

## 8. 运行时消费方

> **legacy / 可选**：以下代码路径在启用 entity-schema 时生效。

本节是 §1.3 的**实现索引**（代码路径与挂载方式）。

| 消费方 | 路径 | 行为 |
| :--- | :--- | :--- |
| **Schema 加载器** | `tools/openspec-aiko/src/aiko/entity-schema/load.ts` | 从 `schema.yaml` 的 `entitySchema` 指针加载 YAML |
| **Registry 聚合** | `scripts/lib/workflow-atom-registry.mjs` → `loadEntitySchemaCatalog()` | 启动时校验全部 `entitySchema:` 指针与 `entities/*.yaml` 存在（见 [atomic-capabilities.md](atomic-capabilities.md) §7） |
| **块校验器** | `tools/openspec-aiko/src/aiko/entity-schema/validate-block.ts` | 按 type 校验单个 yaml 块 |
| **entity-schema Validator** | `tools/openspec-aiko/src/aiko/validators/entity-schema.ts` | 扫描 change 内制品文件并报错（`flow` 模式默认关闭） |
| **Workbench 加载** | `ai-aiko/ide-extensions/aiko-workbench/src/entity-schema.ts` | 读工作区 `openspec/schemas` |
| **Spec Card 渲染** | `ai-aiko/ide-extensions/aiko-workbench/src/spec-card-schema-render.ts` | 按 `detailLayout.sections` 渲染 HTML |

`schema.yaml` 挂载方式（每个 artifact 一行）：

```yaml
- id: stories
  generates: stories.mdx
  entitySchema: entities/stories.yaml
```

---

## 9. Validator：entity-schema

> ⚠️ **默认关闭**：`aiko.validation.mode: flow` 时，`entity-schema`（连同 `perf-budget`）这类**格式类校验器是关闭的**。本节描述其在**非 flow 模式 / 显式启用**时的行为，供需要结构化校验的项目参考。
>
> 历史上本校验器曾标注为 L0「不可通过 workflow profile 关闭」。在 v2 流转为中心的设计中，**校验模式（`validation.mode`）取代了 profile 子开关**：`flow` 模式整体关闭格式类校验器，守流转类（matrix / trace 闭环 / scenario-quality / coverage / 顺序）。

本节是 §1.1 的**实现细节**。

**ID**：`entity-schema`
**分类**：格式类校验器（`flow` 模式下关闭；非 `flow` 模式可启用）
**代码**：`src/aiko/validators/entity-schema.ts`
**测试**：`test/aiko/entity-schema-validator.test.ts`

### 扫描范围

| artifact.id | 扫描路径 |
| :--- | :--- |
| 普通制品（如 `acceptance`） | change 根目录 `<artifact>.mdx`（`.md` 回退） |
| **`specs`** | `specs/**/spec.mdx`（每个 capability 目录下的 spec 文件） |

### 典型 ERROR

| 场景 | 示例消息 |
| :--- | :--- |
| 未定义字段 | `未在 entity schema 中定义的字段 "unknown-field"` |
| enum 越界 | `取值 "invalid" 不在允许范围 [...] 内` |
| PlantUML 缺标记 | `PlantUML 必须以 @startuml 或 @start 开头` |
| PlantUML 缺结束 | `PlantUML 缺少 @enduml 结束标记` |
| 语言混用 | `PlantUML 字段中混入了 Mermaid 语法` / 反之 |
| Mermaid 首行非法 | `Mermaid 首行必须是合法 diagram 类型` |
| ID 不匹配 | `标题 ID "X" 与 yaml id "Y" 不一致` |
| core 字段缺失 | `core 字段 "swimlane-diagram" 缺失或为空`（`scale !== small` 时） |

### Diagram lint（PlantUML / Mermaid）

**代码**：`src/aiko/entity-schema/diagram-lint.ts`（静态规则）；可选 `AIKO_DIAGRAM_LINT_RENDER=1` + `plantuml` CLI / `AIKO_PLANTUML_JAR` 做渲染校验。
**CLI**：`node scripts/lint-diagram-fields.mjs openspec/changes/<change>/<file>.mdx`
**Agent hook（推荐）**：安装 **`plugins/aiko-openspec`** Claude/Cursor plugin → `PostToolUse` 编辑 `.md/.mdx` 后注入纠正上下文（`hooks/diagram-lint-hook.mjs`）。
**向后兼容**：仓库 `.cursor/hooks.json` 已委托到同一脚本；Aiko Studio 请用 `.claude-plugin/marketplace.json` 安装。

扫描范围除 yaml 实体内 `plantuml` / `mermaid` 字段外，还包括正文 ` ```plantuml` / ` ```mermaid` 与 `<PlantUML>` 块。

> Diagram lint 对**正文混排**的图表块同样适用，与是否启用 entity-schema 无关；默认模式下图表多以正文混排块承载，仍可被 lint。

---

## 10. Workbench 渲染

> **legacy / 可选**：仅当制品确含 entity-yaml 块时，Spec Card schema 驱动渲染才生效；否则 fallback 到硬编码 `cardKind` 或纯 Markdown 渲染。

本节是 §1.2 的**实现细节**。

Spec Card 解析流程：

1. 从 frontmatter 读 `schema` + `artifact`
2. 加载对应 `entities/<artifact>.yaml`
3. `buildSpecCardHtml(..., entitySchema)` 优先 schema 驱动渲染
4. 无 schema 时 fallback 到硬编码 `cardKind`

新类型渲染要点：

- **diagram-block**：`<pre contenteditable>` 存源码，`data-diagram-kind=plantuml|mermaid`
- **iframe / prototype**：路径可编辑；完整 iframe 预览仍可用正文 `<PrototypeFrame>`
- **table**：HTML 表格预览 + `<details>` 内 JSON 编辑（`data-yaml-type=json`）

支持的 Spec Card ID 前缀（`spec-card.ts` `OPEN_SPEC_ID_RE`）：

`ARCH-`, `ADR-`, `QA-`, `TC-`, `TE-`, `PROP-`, `SPEC-REQ-`, `SPEC-SCEN-`, `TASK-GRP-`, `DEV-DESIGN-` 以及全部 PD 前缀。

---

## 11. 与正文混排块的关系

> 在 v2 默认模式下，**正文混排块成为图表 / 原型的主路径**：制品整体为可读 Markdown，图表直接以 ` ```plantuml ` / ` ```mermaid ` 写在正文，原型走 `prototype/` 前端工程。entity-yaml 实体字段为可选 legacy 路径。

除 `## ID + yaml` 外，Workbench 还支持**正文级**混排（不经过 entity-schema Validator）：

| 语法 | 用途 | 示例位置 |
| :--- | :--- | :--- |
| `<PlantUML>...</PlantUML>` | 内联 PlantUML 预览 | `examples/purchase-order-demo/prototype/product-design.mdx` |
| `<PrototypeFrame src="..." />` | HTML 原型 iframe | 同上 |
| `<PlantFrame src="..." />` | 外部 `.puml` 文件 | 旧 demo |
| markdown ` ```mermaid ` | 正文 mermaid | 架构模板（待迁入 yaml 字段） |

**推荐方向（v2）**：制品以整体可读 Markdown + 正文混排图表为主；entity-yaml 实体字段仅在需要结构化校验时使用。

---

## 12. 新增 / 修改 Entity Schema

> **legacy / 可选**：仅在维护 entity-schema 体系（结构化校验项目）时需要执行以下步骤。

1. 编辑 `openspec/schemas/<lane>/entities/<artifact>.yaml`（升 `version`）
2. 同步 `openspec/schemas/<lane>/schema.yaml` 的 `entitySchema` 指针（新制品时）
3. 若新增 **field type** 或 **layout**：
   - 更新 `tools/openspec-aiko/src/aiko/entity-schema/types.ts`
   - 更新 `validate-block.ts` 校验分支
   - 更新 `aiko-workbench` 的 `entity-schema.ts` + `spec-card-schema-render.ts`
4. 补测试 `test/aiko/entity-schema-validator.test.ts`
5. 更新模板 `templates/<artifact>.mdx`（可选但推荐）
6. **更新本文档** §1 / §6 / §7

`extends`（如 `REQ-ALG extends REQ-FN`）通过 `resolveEntityTypeDef` 合并父类型的 `detailLayout` / `idGenerator`；子类型可覆盖 `idPattern` / `label`。

---

## 13. 模板迁移状态

> **legacy / 可选**：此表反映 entity-yaml 模板的历史对齐进度。v2 默认不再以 entity-yaml 为制品主形态，本表仅供结构化校验项目参考。

| lane | 制品 | entity 已定义 | 模板已对齐 `## ID + yaml` |
| :--- | :--- | :---: | :---: |
| PD | 全部 10 件 | ✅ | stories / product-design **已对齐**；其余部分仍为旧格式 |
| arch | 3 件 | ✅ | ❌ 仍以 markdown + mermaid 混排为主 |
| dev | 4 件 | ✅ | ❌ proposal/spec/tasks/design 仍为章节式 |
| test | 2 件 | ✅ | ❌ 部分 yaml 字段名与 schema 不完全一致 |

对齐模板时以 `entities/*.yaml` 为权威，不以旧模板为准。

---

## 14. 相关文件索引

```text
docs/entity-schema.md                          ← 本文档（legacy / 可选参考）

openspec/schemas/
├── pd-driven/entities/*.yaml                  (10)
├── arch-driven/entities/*.yaml                (3)
├── spec-driven/entities/*.yaml                (4)
└── test-driven/entities/*.yaml                (2)

tools/openspec-aiko/src/aiko/entity-schema/
├── types.ts
├── load.ts
└── validate-block.ts

tools/openspec-aiko/src/aiko/validators/entity-schema.ts

ai-aiko/ide-extensions/aiko-workbench/src/
├── entity-schema.ts
├── spec-card-schema-render.ts
├── spec-card.ts
└── spec-card-serialize.ts
```

---

## 维护说明

- **状态**：Entity Schema 为 v2 下的**可选 / legacy** 体系。默认 `flow` 校验模式关闭 `entity-schema` 校验器；制品以整体可读 Markdown（4 lane：`prd.md` / `architecture.md` / `dev.md` + `specs/<cap>/spec.md` / `test.md`）为主。需要结构化校验的项目可显式启用。
- Entity Schema 变更属于 schema 包契约，需同步本文档 + [validator-catalog.md](validator-catalog.md) + [atomic-capabilities.md](atomic-capabilities.md)。
- 最新制品模型 / 分档 / 流转 / 校验 / 归档 / 硬约束标准见 §0。
- 实例 demo 见 `examples/purchase-order-demo/`（混排格式）。
