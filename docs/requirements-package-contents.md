# 需求包内容清单

本文定义 PM 需求层的 **10 个标准制品**。完整覆盖业界专业 PRD 全部章节（含 AI 专属）。模板位于 `openspec/schemas/pm-driven/templates/`。

**实际写哪些制品由 [docs/agile-tiers.md](agile-tiers.md) 的 `change-type` 决定**。本文清单是**全集**（仅 `l` 档全启用）。

## 文件清单（含 change-type 矩阵）

图例：● 必填 / ⚡ 触发条件式必填 / ○ 选填 / ─ 跳过

| 文件 | 装的 PRD 章节 | ID 空间 | xs | s | tech | m | l |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `vision.md` | 1 元信息 + 2 Why + 3 目标 + 4 Personas + 7 范围 + 15 里程碑 | `VISION-/GOAL-/PERSONA-/SCOPE-/MILE-` | ─ | ─ | ─ | ● | ● |
| `stories.md` | 5 用户场景 + 6 用户故事 | `SCEN-/STORY-` | ─ | ─ | ─ | ● | ● |
| `requirements.md` | 8 功能需求 | `REQ-FN/ALG/SEC/DOC-` | ─ | ● | ─ | ● | ● |
| `nfr.md` | 9 非功能 | `REQ-NFR-PERF/AVAIL/SEC/OBS/COMPAT/I18N/A11Y-` | ─ | ⚡ | ─ | ● | ● |
| `acceptance.md` | 10 验收 | `ACC-` | ─ | ● | ⚡ | ● | ● |
| `product-design.md` | 11 设计与技术（产品层）| `DESIGN-/IA-/INTERACT-/INTEG-/CONSTR-` | ─ | ─ | ─ | ○ | ● |
| `risks.md` | 12 假设依赖 + 13 风险 | `ASSUM-/DEP-/RISK-` | ─ | ─ | ─ | ○ | ● |
| `rollout.md` | 14 上线与运营 | `ROLL-/METRIC-/ALERT-/SOP-` | ─ | ○ | ○ | ● | ● |
| `glossary.md` | 16 术语 | `GLOSS-` | ─ | ○ | ─ | ● | ● |
| `ai-spec.md` | A-E AI 专属（仅 AI 项目）| `AI-FRAME-/MODEL-/DATA-/EVAL-/GUARD-` | ─ | ⚡ | ─ | ⚡ | ● |

⚡ 的具体触发条件：

- `nfr.md`（s 档）：本次改动改变性能 / 可用性 / 安全 / 兼容性目标值时必填
- `acceptance.md`（tech 档）：本次改动影响外部可观测行为时必填
- `ai-spec.md`（s/m 档）：本次改动引入或修改 AI / ML / LLM / RAG / 推荐能力时必填

## 双层灵活度：change-type × scale

| 维度 | 决定 | 字段 |
| :--- | :--- | :--- |
| `change-type` | 写哪些**文件** | `.openspec.yaml: change-type` |
| `scale` | 每个文件**内部填多少字段** | `.openspec.yaml: scale` |

字段三档（每个文件内部）：

- **core**：所有项目必填（任何 AGENTS.md 硬约束相关字段都属 core）
- **extended**：中型 + 大型项目必填，小项目可省
- **full**：仅大型项目必填，中小项目可省

`.openspec.yaml` 必填三字段：

```yaml
schema: spec-driven-m
change-type: m                 # xs | s | tech | m | l
scale: medium                  # small | medium | large
```

## 通用 Front-Matter

所有需求层制品必须包含：

```yaml
---
id: <change-name>-pm
schema: pm-driven
artifact: vision | stories | requirements | nfr | acceptance | product-design | risks | rollout | glossary | ai-spec
status: draft | reviewed | approved | blocked | deprecated
owner: 产品.<姓名>
reviewers:
  - 架构.<姓名>
  - 开发.<姓名>
  - 测试.<姓名>
version: 1
last-reviewed: YYYY-MM-DD
language: zh-CN
trace:
  upstream: []
  downstream: []
---
```

## ID 规范（汇总）

| ID 前缀 | 主笔制品 | 用途 | 示例 |
| :--- | :--- | :--- | :--- |
| `VISION-` | vision | 问题陈述 | `VISION-001` |
| `GOAL-` | vision | 目标 / 指标 | `GOAL-001` |
| `PERSONA-` | vision | 目标用户 | `PERSONA-001` |
| `SCOPE-` | vision | 范围 | `SCOPE-001` |
| `MILE-` | vision | 业务里程碑 | `MILE-001` |
| `SCEN-` | stories | 用户场景 | `SCEN-001` |
| `STORY-` | stories | 用户故事 | `STORY-001` |
| `REQ-FN-<模块>-` | requirements | 功能需求 | `REQ-FN-NLP-001` |
| `REQ-ALG-<模块>-` | requirements | 算法需求 | `REQ-ALG-REC-001` |
| `REQ-SEC-<模块>-` | requirements | 安全需求 | `REQ-SEC-AUTH-001` |
| `REQ-DOC-<模块>-` | requirements | 文档需求 | `REQ-DOC-ADMIN-001` |
| `REQ-NFR-<类别>-` | nfr | 非功能需求 | `REQ-NFR-PERF-001` |
| `ACC-<模块>-<指标>` | acceptance | 验收门禁 | `ACC-NLP-LATENCY` |
| `DESIGN-` | product-design | 原型 | `DESIGN-001` |
| `IA-` | product-design | 信息架构 | `IA-001` |
| `INTERACT-` | product-design | 交互逻辑 | `INTERACT-001` |
| `INTEG-` | product-design | 集成点 | `INTEG-001` |
| `CONSTR-` | product-design | 已知约束 | `CONSTR-001` |
| `ASSUM-` | risks | 假设 | `ASSUM-001` |
| `DEP-` | risks | 依赖 | `DEP-001` |
| `RISK-` | risks | 风险 | `RISK-001` |
| `ROLL-` | rollout | 灰度策略 | `ROLL-001` |
| `METRIC-` | rollout | 监控埋点 | `METRIC-001` |
| `ALERT-` | rollout | 告警 | `ALERT-001` |
| `SOP-` | rollout | 标准操作 | `SOP-001` |
| `GLOSS-` | glossary | 术语 | `GLOSS-001` |
| `AI-FRAME-` | ai-spec | AI 问题框架 | `AI-FRAME-001` |
| `MODEL-` | ai-spec | 模型需求 | `MODEL-001` |
| `DATA-` | ai-spec | 数据需求 | `DATA-001` |
| `EVAL-` | ai-spec | 评估标准 | `EVAL-001` |
| `GUARD-` | ai-spec | 失败模式与护栏 | `GUARD-001` |

ID 一经 approved 不可重命名。废弃时保留原条目并标记 `deprecated`。

## 状态机

```text
draft       初稿,允许迭代
reviewed    已审阅,仍可小改
approved    已批准,下游可消费
blocked     有阻塞,不可下游消费
deprecated  已废弃,保留但不可消费
```

`approved → draft/blocked` 必须写入 `review-log.md` 并触发下游影响评估。

## 编写顺序（依赖图）

```text
glossary    ←──────────── 谁都可以先建（术语先行）
   ↓
vision      ←──────────── 产品的根
   ↓
stories     ←──────────── 用户视角故事（依赖 vision 的 personas）
   ↓
requirements ←─────────── 功能拆解（依赖 stories）
   ↓
nfr  +  ai-spec      ←─── 系统属性 + AI 专属（依赖 requirements）
   ↓
product-design ←───────── 设计 / 交互 / 集成约束
   ↓
risks   ←──────────────── 假设 / 依赖 / 风险
   ↓
rollout ←──────────────── 发布 / 监控 / 回滚
   ↓
acceptance ←───────────── 把上面所有可验证项汇总为门禁（最后写）
```

## AI 项目硬性核心（任何规模不可省）

来源：AGENTS.md §Hard Constraints。

- `acceptance.md` 含 fallback ACC（`ACC-*-FALLBACK`）
- `ai-spec.md` `GUARD-* fallback-chain` 与上述 ACC 一一对应
- `ai-spec.md` 声明 `deployment-boundary.network: enterprise-internal-only`
- `ai-spec.md` `DATA-* isolation: strict`
- `ai-spec.md` `DATA-* privacy-compliance` 显式声明
- `rollout.md` `SOP-* type: rollback` 步骤可执行
- `rollout.md` `METRIC-*` 覆盖核心业务路径
- `rollout.md` `ALERT-*` 接收人非空

## 拆分规则

| 情况 | 做法 |
| :--- | :--- |
| 单文件超过 1500 行 | 按 capability 拆多个 PM change |
| `REQ-*` 超过 30 条 | 拆 capability，不在同一个 requirements.md 堆叠 |
| `ACC-*` 超过 50 条 | 拆 capability 或按场景分组 |
| 新增术语超过 50 条 | 仍保留 `glossary.md`，按业务域分章节 |
| `STORY-*` 超过 40 条 | 按 persona 或 epic 拆 `stories.md` 章节 |
| `ASSUM-* / DEP-* / RISK-*` 总数超过 30 | 按类别分章节，不拆文件 |

## Review Checklist（按档位调整）

```text
[ ] .openspec.yaml change-type 与上述矩阵一致。
[ ] 矩阵中标记 ● 的制品都存在且 approved。
[ ] 矩阵中标记 ⚡ 的制品按触发条件正确处理（approved 或 SKIPPED-CONDITIONAL）。
[ ] 矩阵中标记 ─ 的制品不存在（如存在则升档）。
[ ] 每个启用文件 front-matter 齐全,含 scale 字段。
[ ] 每条 REQ-* 至少关联一个 ACC-*（有 requirements.md 时）。
[ ] 每条 ACC-* 至少 trace 到一个 REQ-* 或 REQ-NFR-*。
[ ] 每条 REQ-NFR-* 含 metric/target/measurement/dataset/baseline 五字段。
[ ] AI 项目: GUARD-*.fallback-chain 与 ACC-*-FALLBACK 一一对应。
[ ] AI 项目: DATA-* isolation: strict。
[ ] AI 项目: deployment-boundary.network: enterprise-internal-only。
[ ] rollout SOP-* type: rollback 步骤可执行（有 rollout 时）。
[ ] 新术语都有 GLOSS-*（有 glossary 时）。
[ ] 需求层没有架构、实现、测试步骤。
```

## 相关文档

- [敏捷分档（change-type）](agile-tiers.md)
- [需求包设计原则](requirements-package-principles.md)
- [单一事实源](single-source-of-truth.md)
- [角色与制品流转契约](roles-and-handoff.md)
- [PRD 内容参考清单](prd-content-reference.md)
