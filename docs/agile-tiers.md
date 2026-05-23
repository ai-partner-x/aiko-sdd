# 敏捷分档（change-type）

本文是项目敏捷性守门文档。**所有 change 必须显式声明 change-type，AI 与人类按本表决定写哪些制品**。原则：「Match documentation rigor to risk level（IdeaPlan 2026 PRD 指南）」「Dependencies are enablers, not gates（OpenSpec concepts.md）」。

## 为什么要分档

我们一共有 19 个标准制品（PD 10 + 架构 3 + 开发 4 + 测试 2）。如果**每个 change 都按 19 件套走**，敏捷宣言里的「响应变化优于遵循计划」「可工作软件优于详尽文档」都会被流程吃掉。

业界共识（arc42 v9 / Agile Manifesto / IdeaPlan PRD 2026 / OpenSpec 1.0）：

- **arc42** 自带 3 档标签 `Lean / Thorough / Essential`
- **PRD 实践** 区分 Full PRD（4+ 周、跨多团队、3-5 页）/ Mini PRD（1-3 周、单团队、1-2 页）/ Skip PRD（几天）
- **OpenSpec** 第一条哲学就是 `fluid not rigid — no phase gates`

我们对应落地为 **5 档 change-type**，下文称「档位」。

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

## 19 制品 × 5 档矩阵

图例：

- ● **必填**（不写就不能 review approved）
- ⚡ **触发条件式必填**（含 NFR 字段 / 含 AI 能力 / 引入新依赖时必填）
- ○ **选填**（团队按情况判断，多写无罪）
- ─ **跳过**（本档位明确不要写，AI 不应主动生成）

| 层 | 制品 | xs | s | tech | m | l |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **PD** | `vision.md` | ─ | ─ | ─ | ● | ● |
| **PD** | `stories.md` | ─ | ─ | ─ | ● | ● |
| **PD** | `requirements.md` | ─ | ● | ─ | ● | ● |
| **PD** | `nfr.md` | ─ | ⚡ | ─ | ● | ● |
| **PD** | `acceptance.md` | ─ | ● | ⚡ | ● | ● |
| **PD** | `product-design.md` | ─ | ─ | ─ | ○ | ● |
| **PD** | `risks.md` | ─ | ─ | ─ | ○ | ● |
| **PD** | `rollout.md` | ─ | ○ | ○ | ● | ● |
| **PD** | `glossary.md` | ─ | ○ | ─ | ● | ● |
| **PD** | `ai-spec.md` | ─ | ⚡ | ─ | ⚡ | ● |
| **架构** | `architecture.md` | ─ | ─ | ○ | ● | ● |
| **架构** | `adr.md` | ─ | ⚡ | ● | ● | ● |
| **架构** | `quality-attributes.md` | ─ | ─ | ─ | ○ | ● |
| **开发** | `proposal.md` | ─ | ● | ─ | ● | ● |
| **开发** | `specs/**/*.md` | ─ | ● | ─ | ● | ● |
| **开发** | `design.md` | ─ | ─ | ● | ● | ● |
| **开发** | `tasks.md` | ● | ● | ● | ● | ● |
| **测试** | `test-cases.md` | ○ | ● | ● | ● | ● |
| **测试** | `test-evidence.md` | ─ | ○ | ○ | ● | ● |

⚡ 的具体触发条件：

- `nfr.md`（s 档）：本次改动改变性能 / 可用性 / 安全 / 兼容性目标值时必填
- `acceptance.md`（tech 档）：本次改动影响外部可观测行为时必填（性能数字、API 行为、用户可感知错误码）
- `ai-spec.md`（s/m 档）：本次改动引入或修改 AI / ML / LLM / RAG / 推荐能力时必填
- `adr.md`（s 档）：本次改动引入新依赖、新选型、新协议时必填

## 各档位制品总数

| Type | PD | 架构 | 开发 | 测试 | 合计（无触发） | 合计（含触发） |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `xs` | 0 | 0 | 1 | 0-1 | **1** | 1-2 |
| `s` | 3-5 | 0-1 | 1 | 1-2 | **6** | 7-9 |
| `tech` | 0-1 | 1-3 | 2 | 1-2 | **4** | 5-7 |
| `m` | 7-10 | 2 | 4 | 2 | **15** | 15-18 |
| `l` | 10 | 3 | 4 | 2 | **19** | 19 |

`s` 档典型 6 件套：`requirements + acceptance + glossary` (PD 3) + `proposal + specs + tasks` (开发 3) + 可选 `test-cases` 与 `nfr/ai-spec/adr` 触发件。

## 每档对应的 Schema

**SSoT**: 4 条流程线对应 4 个 schema（`pd-driven` / `arch-driven` / `spec-driven` / `test-driven`）。
每个档位写哪些 artifact 由对应 `schema.yaml` 中 artifact 的 `changeTypes` 字段决定（唯一真相源），
本文表格仅作为人读叙事；如需查询某档具体启用清单，请直接读对应 schema.yaml 或运行 Validator。

| 档位 | 开发层 schema | PD/架构/测试 schema | review gate 数 |
| :--- | :--- | :--- | :---: |
| `xs` | `spec-driven`（只写 tasks） | 全跳 | 0（自测 + PR review）|
| `s` | `spec-driven`（proposal+specs+tasks） | 各 schema 按 artifact.changeTypes 启用 | 1（开发主导，产品同步）|
| `tech` | `spec-driven`（design+tasks） | PD 默认全跳；架构 ADR 必填 | 1（架构 + 开发）|
| `m` | `spec-driven`（全 4 件） | 三层全启用，标准档 | 2（需求 + 开发/测试）|
| `l` | `spec-driven`（全 4 件，最严 instruction） | 三层全启用，最严档 | 4（需求 / 设计 / 开发 / 测试）|

每个 change 的 `.openspec.yaml` 必填三个字段：

```yaml
schema: spec-driven            # 4 条 lane 之一（pd-driven / arch-driven / spec-driven / test-driven）
change-type: s                 # 5 档之一，决定 schema 内哪些 artifact 启用
scale: small                   # 字段三档（small=core 必填，medium=+extended，large=+full）
```

**注意**：

- 旧 `spec-driven-xs/s/tech/m/l` schema 名作为 **alias 保留**，仅用于存量 change 兼容，**不再校验后缀一致**（以前那条「后缀必须等于 change-type」的铁律已废弃）。
- 新建 change 统一使用 `schema: spec-driven` + 显式 `change-type`。
- `change-type=tech` 时 schema 不能为 `pd-driven`（Validator 会拒）。

## Review Gate 弹性

| 档位 | 需求 Review | 设计 Review | 开发 Review | 测试 Review |
| :--- | :--- | :--- | :--- | :--- |
| `xs` | ─ | ─ | PR review（同事 1 人）| 自测 |
| `s` | 合并到「合并 review」 | 合并 | **合并 review**（产品 + 开发 + 测试）| 合并 |
| `tech` | ─ | **架构 review** | **开发 review** | 自测 + 1 人复测 |
| `m` | **需求 review** | 合并到「开发 review」 | **开发 review**（含架构同步）| **测试 review** |
| `l` | **需求 review** | **设计 review** | **开发 review** | **测试 review** |

「合并 review」= 一次开会一次过，所有相关角色到场，不分阶段。

## 升降档规则

实施过程中发现档位选错，必须显式升降档：

```text
xs → s     发现需要改外部行为契约：补 requirements + acceptance + proposal + specs
s → m      发现跨子模块或需要新增 NFR：补 vision/stories/rollout 等
m → l      发现影响范围扩散到第二个业务线：补 quality-attributes + product-design + risks
任何 → tech 不允许：tech 是工程主导分支，与产品 change 互斥
tech → m   发现需要改外部行为：开新 m 档 change 引用本 tech change
任何降档    禁止（已有的 PD/架构 制品保留，不删）
```

升档时 review-log 必须显式记录原因，升档前已 approved 的制品保留 ID 与状态，新增制品按目标档位补齐。

## Spike / Discovery（在主流程之外）

非正式 change，用于 1-3 天验证假设。不走 5 档：

- 路径 `openspec/spikes/<topic>/findings.md`
- 不绑定 schema，不进入 review gate
- 验证结论回填到正式 change 的 `vision / risks / ai-spec`
- 适用：模型选型对比、性能 PoC、用户访谈、技术可行性验证

> 本机制详细规则未在本批落地，下一批补 `docs/spikes-and-discovery.md`。

## AI 起草协议（按档位）

AI 起草任何制品前必须读 `.openspec.yaml` 的 `change-type` 字段，并按下表决定行为：

| 制品在矩阵中是 | AI 行为 |
| :--- | :--- |
| ● 必填 | 直接起草完整内容 |
| ⚡ 触发条件式必填 | 询问触发条件是否成立；成立则起草，不成立则在 change-readme 留 `SKIPPED-CONDITIONAL`|
| ○ 选填 | 询问主笔人是否需要；不需要则在 change-readme 留 `SKIPPED-OPTIONAL`|
| ─ 跳过 | 不生成；如果用户强制要求，提示「档位不匹配，建议升档而非补该制品」|

## 与现有字段三档的关系

| 维度 | 决定什么 | 字段 |
| :--- | :--- | :--- |
| **change-type** | **写哪些制品文件** | `.openspec.yaml: change-type` |
| **scale**（已有）| 每个制品**内部填多少字段** | `.openspec.yaml: scale` |

两者正交：

- 一个 `m` 档 change 可以是 `scale: medium`（默认）或 `scale: large`（关键模块）
- 一个 `s` 档 change 默认 `scale: small`，但要求多平台兼容时也可以 `scale: medium`

字段三档（core / extended / full）规则不变。change-type 是更上层的「文件级开关」，scale 是「字段级开关」。

## AGENTS.md 硬约束（任何档位不可省）

来源：`AGENTS.md §Hard Constraints` 与 `§Performance Budgets`。**任何 change 任何档位**只要触及 AI 能力，下列字段必须散布到对应制品中：

- AI 不可用必须降级到手动模式（写在 `acceptance.md ACC-*-FALLBACK` 或 tasks 验证步骤）
- AI 模型与数据不出企业内网（写在 `ai-spec.md` 或 `adr.md`）
- 不调用公网 LLM / API / SaaS（写在 `nfr.md REQ-NFR-SEC-*` 或 `adr.md`）
- 中文实体名 UTF-8 NFC（任何引入中文匹配的 change）
- 关键性能预算（5s 解析 / 3s 加载 / 1min 统计 / 90% 意图 / 95% 推荐）

档位**只决定有没有**「装载」上述字段的「容器制品」。如果某档位没有对应容器，必须把字段就近塞到现有制品的注释或 tasks 验证步骤里，**不能省**。

## Review Checklist

```text
[ ] .openspec.yaml 含 change-type 字段且取值合法（xs/s/tech/m/l）。
[ ] schema 与 change-type 的开发层后缀一致。
[ ] 矩阵中标记 ● 的制品全部存在。
[ ] 矩阵中标记 ⚡ 的制品按触发条件正确处理（存在或留 SKIPPED-CONDITIONAL）。
[ ] 矩阵中标记 ─ 的制品不存在（如存在则升档）。
[ ] AI 项目硬约束散布到对应制品（不论档位）。
[ ] 升降档操作在 review-log 留痕。
[ ] xs/tech 档不补不必要的 PD 制品。
```

## 相关文档

- [总纲 + 全集术语表](master-design.md)
- [单一事实源](single-source-of-truth.md)
- [Validator 目录](validator-catalog.md)
- [快速上手](quickstart.md)
- 项目宪法：[../AGENTS.md](../AGENTS.md)
