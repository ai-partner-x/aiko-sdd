# 敏捷分档（change-type）

本文是项目敏捷性守门文档。**所有 change 必须显式声明 change-type，AI 与人类按本文决定启用哪些 lane 文档**。原则：「Match documentation rigor to risk level（IdeaPlan 2026 PRD 指南）」「Dependencies are enablers, not gates（OpenSpec concepts.md）」。

## 为什么要分档

AIKO-SDD v2 把交付收成 **4 条 lane（产品 PD / 架构 arch / 开发 dev / 测试 test）**，每条 lane 收成一份「整体 Markdown 文档」（prd.md / architecture.md / dev.md / test.md）。**制品内容随项目自由；制品之间怎么「流转」(trace) 才是核心资产。** 如果**每个 change 都把 4 条 lane 全写满**，敏捷宣言里的「响应变化优于遵循计划」「可工作软件优于详尽文档」都会被流程吃掉。

业界共识（arc42 v9 / Agile Manifesto / IdeaPlan PRD 2026 / OpenSpec 1.0）：

- **arc42** 自带 3 档标签 `Lean / Thorough / Essential`
- **PRD 实践** 区分 Full PRD（4+ 周、跨多团队、3-5 页）/ Mini PRD（1-3 周、单团队、1-2 页）/ Skip PRD（几天）
- **OpenSpec** 第一条哲学就是 `fluid not rigid — no phase gates`

我们对应落地为 **5 档 change-type**，下文称「档位」。**change-type 是 lane 级开关**：它决定本次 change 启用哪几条 lane 的整体文档，而不再决定「19 件套里写哪几件」。

## 5 档定义

| Type | 中文 | 适用场景 | 工期 | 跨团队 | 风险 | 例子 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `xs` | 极小 | hotfix / 配置 / 文案 / 一次性脚本 | < 1 天 | 单人 | 极低 | 改阈值、修文案、紧急回滚命令 |
| `s` | 小 | 单 capability 小特性 | 1-3 周 | 单团队 | 低 | 给 NLP 加一个新意图槽位 |
| `tech` | 工程 | 重构 / 性能优化 / 依赖升级 / 安全补丁 / 基建迁移 | 1-3 周 | 单团队 | 中 | Spring Boot 升级、模型版本切换、K8s 节点替换 |
| `m` | 中 | 跨子模块 / 含 NFR 调整 / 引入小幅新能力 | 4-8 周 | 单业务线 | 中-高 | NLP 多轮补全完整能力 |
| `l` | 大 | 跨业务线 / 战略级 / 全新 AI 引入 | 2 月+ | 多团队 | 高 | 工位推荐系统从 0 到 1 |

## 决策树

新建 change 时按本树选 type：

```text
┌─ 改动是否影响外部行为？
│  └─ 否（重构 / 性能 / 升级 / 基建）── tech
│  └─ 是 ──→ 是否跨业务线 / 含战略级决策？
│            └─ 是 ── l
│            └─ 否 ──→ 是否跨子模块 / 调整 NFR / 引入新能力？
│                       └─ 是 ── m
│                       └─ 否 ──→ 是否能在 1 天内完成且不改产品行为契约？
│                                  └─ 是 ── xs
│                                  └─ 否 ── s
```

判断辅助：

- 任一条命中 `l`：跨多业务线、引入全新 AI 模型、影响 ≥ 2 个团队、需要董事/总监级评审
- 任一条命中 `m`：调整 NFR 数字、跨 2+ capability、新增产品交互
- 任一条命中 `tech`：仅技术内部、无产品需求文档变化、外部行为不变
- 任一条命中 `s`：单 capability 内、外部行为变化、单团队 1-3 周搞定
- 任一条命中 `xs`：1 天内可完成、不改 spec 行为、不引入新依赖

不确定就升一档。**永远不要降档以求加速**。

## 4 条 lane 的整体文档

不再有「19 制品」。每条 lane 收成一份可读优先的整体 Markdown 文档，ID 用 `###` 标题或加粗承载，几乎不写 entity-yaml，只在文件顶部 frontmatter 用少量 yaml（`trace.upstream` / `prototype` 等）。

| Lane | 文档 | 主要内容（ID 前缀） |
| :--- | :--- | :--- |
| **产品 PD** | `prd.md` | 整体 PRD：1 背景与目标 `VISION-`/`GOAL-` · 2 用户与场景 `PERSONA-`/`SCEN-` · 3 功能需求 `REQ-FN-`/`REQ-SEC-`（各带优先级 + 「验收→`ACC-`」）· 4 非功能（表格 `REQ-NFR-`）· 5 验收门禁 `ACC-`（←REQ，含可断言判据+例）· 6 术语 `GLOSS-` · 7 上线 `ROLL-`/`ALERT-`/`SOP-` |
| 产品 PD（附） | `prototype/` | 一个完整前端工程（html / react / vue）；`prd.md` frontmatter 的 `prototype:` 字段指向它 |
| **架构 arch** | `architecture.md` | 系统分层 mermaid / 跨服务集成拓扑 / 关键边界 / ADR 决策（Context-Options-Decision-Consequences）/ 全局降级 / 安全 / 可观测；ID `ARCH-`/`ADR-`；引用上游 `REQ-`/`ACC-` 不重写 |
| **开发 dev** | `dev.md` | 1 方案（引上游 ID 不重写）· 2 内部设计（mermaid 数据流 + 关键决策，引 `ARCH-`/`ADR-`）· 3 任务 `- [ ]` |
| 开发 dev（附） | `specs/<capability>/spec.md` | 对外行为契约 delta：`## ADDED Requirements` + `### Requirement:` + `#### Scenario:` GIVEN/WHEN/THEN，每条 trace `REQ-`/`ACC-`，含 happy + fallback |
| **测试 test** | `test.md` | 1 测试用例 `### TC-*`（引 `ACC-`/scenario）· 2 证据 `ACC↔TC` 对账表（pass / 实测值）|

## change-type × lane 开关表

change-type 不再是「19 制品 × 5 档」的格子矩阵，而是「启用哪几条 lane 文档」的开关：

| 档位 | `prd.md`（+原型）| `architecture.md` | `dev.md`（+`spec.md`）| `test.md` | 一句话 |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `xs` | ─ | ─ | ● dev.md（可只写任务）| ─ | 仅 dev.md |
| `s` | ●（原型选填）| ─ | ● dev.md + spec | ● | PD + dev + test，无架构 |
| `tech` | ─（无 PD）| ● | ● dev.md + spec | ● | architecture + dev + test，无 PD |
| `m` | ●（含原型）| ● | ● dev.md + spec | ● | 全 lane |
| `l` | ●（含原型）| ● | ● dev.md + spec | ● | 同 `m`，最严 instruction |

图例：● 启用本档必写 ｜ ─ 本档跳过（AI 不应主动生成）。

要点：

- **`xs`**：只动 `dev.md`（一份方案 + 任务即可，spec 可省）。
- **`s`**：起 `prd.md`（PRD 整体文档）+ `dev.md` & 对应 `spec.md` + `test.md`；`prototype/` 选填。
- **`tech`**：无 PD lane（外部行为不变），起 `architecture.md`（含 ADR）+ `dev.md` & `spec.md` + `test.md`。
- **`m` / `l`**：4 条 lane 全启用（`prd.md` + `prototype/` + `architecture.md` + `dev.md` & `spec.md` + `test.md`）；`l` 用最严 instruction，review gate 最多。

## 流转（trace）

trace 是 v2 的核心资产，下游靠它锚定上游，**不重写上游内容**：

- 下游文档 frontmatter 的 `trace.upstream` 用**工作区根相对全路径**指向上游文件，例如 `openspec/changes/<feat>-pd/prd.md`。
- 正文引用上游 ID（`REQ-*` / `ACC-*` / `ARCH-*` / `ADR-*` 等），只引不抄。
- 典型流向：`prd.md`（REQ/ACC）→ `architecture.md`（ARCH/ADR，引 REQ/ACC）→ `dev.md` & `spec.md`（引 ARCH/ADR/REQ/ACC）→ `test.md`（TC 引 ACC/scenario）。

## 校验：flow 模式

`config.yaml: aiko.validation.mode: flow`。校验**从宽**——只守「制品齐全 + trace 闭环 + 场景质量 + 顺序」，不卡单个制品的内部格式：

- **关掉**格式类校验器：`entity-schema`、`perf-budget` 等（不再校验 entity-yaml 字段格式）。
- **保留**流转类校验器：
  - `matrix`：按 change-type 检查该启用的 lane 文档是否齐全。
  - `trace`：检查 `trace.upstream` 路径与正文 ID 引用闭环（无悬空引用、无孤儿）。
  - `scenario-quality`：检查 `spec.md` 的 scenario 质量（GIVEN/WHEN/THEN，含 happy + fallback）。
  - `coverage`：检查 `ACC ↔ TC` 覆盖。
  - 顺序：检查 lane 之间的产出顺序。

## 升降档规则

实施过程中发现档位选错，必须显式升降档（按 lane 增减整体文档，而非补单个 19 制品件）：

```text
xs → s     发现需要改外部行为契约：补 prd.md + 对应 spec.md + test.md
s → m      发现跨子模块 / 需要新增 NFR 或架构决策：补 architecture.md，并把 NFR/术语等收进 prd.md
m → l      发现影响范围扩散到第二个业务线：维持全 lane，切换到最严 instruction，加 review gate
任何 → tech 不允许：tech 是工程主导分支（无 PD lane），与产品 change 互斥
tech → m   发现需要改外部行为：开新 m 档 change，frontmatter trace.upstream 引用本 tech change
任何降档    禁止（已启用的 lane 文档保留，不删，trace 不断）
```

升档时 review-log 必须显式记录原因，升档前已 approved 的 lane 文档保留其 ID 与状态，新启用的 lane 按目标档位补齐并补全 `trace.upstream`。

## Spike / Discovery（在主流程之外）

非正式 change，用于 1-3 天验证假设。不走 5 档、不启用任何 lane：

- 路径 `openspec/spikes/<topic>/findings.md`
- 不绑定 change-type，不进入 review gate，不进 flow 校验
- 验证结论回填到正式 change 的对应 lane 文档（`prd.md` 的 `VISION-`/上线段、`architecture.md` 的 `ADR-`、`dev.md` 的方案段等）
- 适用：模型选型对比、性能 PoC、用户访谈、技术可行性验证

> 本机制详细规则未在本批落地，下一批补 `docs/spikes-and-discovery.md`。

## Review Gate 弹性

| 档位 | 需求 Review | 设计 Review | 开发 Review | 测试 Review |
| :--- | :--- | :--- | :--- | :--- |
| `xs` | ─ | ─ | PR review（同事 1 人）| 自测 |
| `s` | 合并到「合并 review」 | 合并 | **合并 review**（产品 + 开发 + 测试）| 合并 |
| `tech` | ─ | **架构 review** | **开发 review** | 自测 + 1 人复测 |
| `m` | **需求 review** | 合并到「开发 review」 | **开发 review**（含架构同步）| **测试 review** |
| `l` | **需求 review** | **设计 review** | **开发 review** | **测试 review** |

「合并 review」= 一次开会一次过，所有相关角色到场，不分阶段。

## AI 起草协议（按档位）

AI 起草任何 lane 文档前必须读 change 配置的 `change-type` 字段，对照上面的「change-type × lane 开关表」决定行为：

| lane 在本档是 | AI 行为 |
| :--- | :--- |
| ● 启用 | 直接起草整份 lane 文档，正文引用上游 ID、frontmatter 写 `trace.upstream` |
| ─ 跳过 | 不生成；如果用户强制要求，提示「档位不匹配，建议升档而非补该 lane」 |
| 原型 `prototype/`（s 档选填）| 询问主笔人是否需要；不需要则在 `prd.md` frontmatter 留空 `prototype:` |

无论哪档，只要 lane 文档启用，AI 都必须保证 trace 闭环（下游 `trace.upstream` 指到位、正文 ID 不悬空）。

## 与归档晋升的关系

change 完成后用 `openspec archive --group <feat>` 晋升：把同一特性下的 PD / arch / dev / test 四条 lane 文档一起 merge 进 `openspec/specs/` 基线，并把 change 目录移入 `changes/archive/`。lane 模型让「一组相关文档整体归档」成为天然单位。

## AGENTS.md 硬约束（任何档位不可省）

来源：`AGENTS.md §Hard Constraints` 与 `§Performance Budgets`。**任何 change 任何档位**只要触及 AI 能力，下列硬约束必须散布到对应 lane 文档中：

- **中文优先**：所有 lane 文档以中文为主。
- **AI 必须有手动降级**：AI 不可用必须降级到手动模式（写在 `prd.md` 的 `ACC-*` fallback、`architecture.md` 的全局降级段、或 `spec.md` scenario 的 fallback 分支）。
- **不调公网 LLM / API / SaaS**：写在 `prd.md` 的 `REQ-NFR-SEC-*` 或 `architecture.md` 的 `ADR-`/安全段。
- **数据不出企业内网**：AI 模型与数据不出内网，写在 `architecture.md` 的安全段或对应 `ADR-`。
- **关键性能预算**：5s 解析 / 3s 加载 / 1min 统计 / 90% 意图 / 95% 推荐，写在 `prd.md` 的 `REQ-NFR-` 表格。
- **中文实体名 UTF-8 NFC**：任何引入中文匹配的 change。

档位**只决定启用哪几条 lane**。如果某档位没有承载某硬约束的 lane（例如 `xs` 无 PD/arch），必须把该字段就近塞到现有 lane 文档（`dev.md` 的方案段或任务验证步骤）里，**不能省**。

## Review Checklist

```text
[ ] change 配置含 change-type 字段且取值合法（xs/s/tech/m/l）。
[ ] config.yaml 的 aiko.validation.mode 为 flow（格式类校验已关、流转类校验已开）。
[ ] 本档该启用的 lane 文档全部存在（matrix 校验通过）：见「change-type × lane 开关表」。
[ ] 本档该跳过的 lane 文档不存在（如存在则升档，不降档保留）。
[ ] 每份下游 lane 文档 frontmatter 的 trace.upstream 指向正确，正文 ID 引用闭环无悬空（trace 校验通过）。
[ ] spec.md 的 scenario 含 happy + fallback（scenario-quality 校验通过）。
[ ] ACC ↔ TC 覆盖齐全（coverage 校验通过）。
[ ] AGENTS.md 硬约束散布到对应 lane 文档（不论档位，不能省）。
[ ] 升降档操作在 review-log 留痕。
[ ] xs/tech 档不补不必要的 PD lane。
```

## 相关文档

- [总纲 + 全集术语表](master-design.md)
- [单一事实源](single-source-of-truth.md)
- [Validator 目录](validator-catalog.md)
- [快速上手](quickstart.md)
- 项目宪法：[../AGENTS.md](../AGENTS.md)
