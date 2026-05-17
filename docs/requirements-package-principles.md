# 需求包设计原则

本文定义 PM 需求层的写作原则。需求包由 10 个标准制品组成，完整覆盖业界专业 PRD 全部章节，是架构、开发、测试共同消费的上游。

## 设计立场

- 需求包是产品 / 业务 / 用户 / 算法 / 数据 / 安全 / 文档 / 性能 / 运营目标的统一入口。
- 下游只通过 ID 引用需求包，不复制文字。
- 需求包给人看，也给 AI 看；因此必须结构化、可验证、可追溯。
- 需求包不写架构设计、开发实现、测试步骤。
- 字段三档（core / extended / full）按项目规模差异化要求，但**AGENTS.md 硬约束相关字段任何规模都不可省**。

## 原则总表

| ID | 原则 | 一句话 | 校验方式 |
| :--- | :--- | :--- | :--- |
| P1 | Requirement-SSoT | 需求事实只在需求包定义 | 下游只能引用需求包 ID |
| P2 | Acceptance-Gated | 下游只信 `ACC-*` 验收门禁 | spec / test 必须 trace 到 `ACC-*` |
| P3 | Verifiable-Predicate | 验收必须可断言 | 禁用模糊形容词 |
| P4 | AI-Degradation-Mandatory | AI 能力必须可降级 | 每个 AI 需求有 fallback ACC + `GUARD-*.fallback-chain` |
| P5 | Performance-By-Numbers | 性能 / 准确率必须有数字 | 五字段 metric/target/measurement/dataset/baseline |
| P6 | Structured-Requirement | 需求条目必须结构化 | YAML + Markdown 固定段落 |
| P7 | Scenario-Coverage | 行为必须覆盖正常与异常 | spec / test 至少 happy + fallback |
| P8 | Metadata-First | 元数据优先给 AI 读取 | front-matter 可解析 |
| P9 | ID-Stable-Reference | ID 稳定不可重命名 | deprecated 替代删除 |
| P10 | Out-Of-Scope-Explicit | 必须写不做什么 | 每条需求有 Non-Goals / AI-Boundary |
| P11 | Tiered-Fields | 字段按 core / extended / full 三档 | 项目规模在 `.openspec.yaml` 声明，schema 不强制 |
| P12 | Data-Isolation-Strict | 训练集与评估集严格隔离 | AI 项目 `DATA-*.isolation: strict` |
| P13 | Enterprise-Network-Only | 不调用公网 LLM/API/SaaS | AI 项目 `deployment-boundary.network: enterprise-internal-only` |
| P14 | Tiered-Change-Type | 制品按 5 档 change-type 取舍 | `.openspec.yaml: change-type ∈ {xs,s,tech,m,l}`，AI 按 [agile-tiers.md](agile-tiers.md) 矩阵决定启用 |

## P1 Requirement-SSoT

需求事实只在需求包中定义。开发 proposal、spec、design 和测试用例不得重新解释需求。

正例：

```yaml
# 在 specs/**/*.md 中
trace:
  requirement:
    - openspec/changes/nlp-command-intake-pm/requirements.md#REQ-FN-NLP-001
    - openspec/changes/nlp-command-intake-pm/acceptance.md#ACC-NLP-LATENCY
```

检查项：

- `REQ-*` 只在 `requirements.md` 中定义。
- 业务目标和 Personas 只在 `vision.md` 中定义。
- 下游只能引用 ID，不能复制需求正文。

## P2 Acceptance-Gated

`acceptance.md` 是下游唯一验收门禁。

检查项：

- 每条 spec requirement 至少引用一个 `ACC-*`。
- 每条 test case 至少引用一个 `ACC-*` 或 spec scenario。
- `acceptance.md` 未 approved 时，下游不得 approved。

## P3 Verifiable-Predicate

验收表达必须可断言，不能只写感受词。

反例：

```text
响应要快，推荐要准，系统要稳定。
```

正例：

```yaml
id: ACC-NLP-LATENCY
expr: parse_latency_p95_ms <= 5000
measurement: benchmark
dataset: nlp-1000-labeled
baseline: current-manual-form
```

## P4 AI-Degradation-Mandatory

任何 NLP、RAG、推荐、LLM 相关能力都必须有非 AI 或手动降级路径，且必须**可测试**。

检查项：

- 需求条目有 `ai-boundary`，含 `fallback`。
- `acceptance.md` 有 `ACC-*-FALLBACK` predicate（`fallback_path_pass_rate == 1.0`）。
- `ai-spec.md` 的 `GUARD-*.fallback-chain` 与 `ACC-*-FALLBACK` 一一对应。
- `test-cases.md` 有 fallback 用例。
- `test-evidence.md` 有 fallback 证据。

## P5 Performance-By-Numbers

性能、准确率、可用性目标必须写成数字。

必填字段：

```yaml
metric: parse_latency_p95_ms
target: <= 5000
unit: ms
measurement: benchmark
dataset: nlp-1000-labeled
baseline: current-manual-form
```

## P6 Structured-Requirement

每条需求至少包含：

```yaml
id: REQ-FN-NLP-001
category: functional
priority: P0
status: draft
owner: 产品.<姓名>
acceptance:
  - ACC-NLP-LATENCY
non-goals:
  - 不自动提交申请
ai-boundary:
  enabled: true
  fallback: 手动表单
```

正文只写目标摘要和边界，不写实现方案。

## P7 Scenario-Coverage

场景的完整行为契约主要落在 `specs/**/*.md`，测试验证落在 `test-cases.md`。需求包要求每条需求能追溯到至少一个正常路径和一个 fallback / error 验收。

检查项：

- `stories.md` 有 `SCEN-001` happy-path 与 `SCEN-002` error-path。
- `acceptance.md` 有 fallback `ACC-*`。
- AI 类需求有 `GUARD-*` 失败模式枚举。
- spec 中有对应 fallback scenario。
- test-cases 中有对应 fallback 用例。

## P8 Metadata-First

所有需求层制品都用 YAML front-matter 表达机器可读元数据：

```yaml
---
id: nlp-command-intake-pm
schema: pm-driven
artifact: requirements
status: draft
owner: 产品.<姓名>
version: 1
language: zh-CN
scale: medium
trace:
  upstream: []
---
```

## P9 ID-Stable-Reference

ID 一经 approved 不可重命名。废弃时：

```yaml
status: deprecated
deprecated-reason: 被 REQ-FN-NLP-009 替代
deprecated-at: 2026-05-15
```

## P10 Out-Of-Scope-Explicit

每条需求必须明确不做什么，尤其 AI 能力不能让下游猜边界。

正例：

```yaml
non-goals:
  - 不自动提交工位申请
  - 不调用公网 LLM/API/SaaS
ai-boundary:
  enabled: true
  allowed:
    - 意图识别
    - 实体抽取
  forbidden:
    - 自动审批
    - 绕过人工确认
  fallback: 手动表单
```

`vision.md` 也必须含 `SCOPE-* out-of-scope`，避免项目级范围蔓延。

## P11 Tiered-Fields

字段按项目规模三档差异化：

- **core**：所有项目必填（AGENTS.md 硬约束相关字段都属 core）
- **extended**：中型 + 大型项目必填，小项目可省
- **full**：仅大型项目必填，中小项目可省

项目规模在 `.openspec.yaml` 中声明：

```yaml
scale: medium                  # small | medium | large
```

schema 不强制校验三档，但 review 流程必须按规模检查。模板中用 `[core]` / `[extended]` / `[full]` 标签提示。

## P12 Data-Isolation-Strict

AI 项目的训练集与评估集必须严格隔离：

```yaml
# ai-spec.md
training-dataset:
  name: nlp-train-v1
evaluation-dataset:
  name: nlp-eval-v1
  isolation: strict            # strict | partial | none
                               # AI 项目必须 strict,否则评估指标无意义
```

## P13 Enterprise-Network-Only

AI 模型与数据不出企业内网（AGENTS.md §Hard Constraints）：

```yaml
# ai-spec.md MODEL-*
deployment-boundary:
  network: enterprise-internal-only
```

```yaml
# nfr.md REQ-NFR-SEC-*
metric: external-llm-call-count
target: "= 0"
```

任何调用公网 LLM / API / SaaS 的方案，review 直接拒绝。

## P14 Tiered-Change-Type

**任何 change 必须按 5 档 `change-type` 决定写哪些制品**，不允许统一按全 19 件套走。

来源：业界共识（arc42 v9 `Lean / Thorough / Essential` / Agile Manifesto / IdeaPlan PRD 2026 / OpenSpec 1.0 `fluid not rigid`）。

档位：

```yaml
# .openspec.yaml
change-type: s                 # xs | s | tech | m | l
```

矩阵（详见 [agile-tiers.md](agile-tiers.md)）：

| Type | 适用 | 制品总数（无触发）|
| :--- | :--- | :---: |
| `xs` | hotfix / 配置 / 文案 | **1**（仅 tasks）|
| `s` | 单 capability 小特性 | **6**（PM 3 + 开发 3）|
| `tech` | 重构 / 升级 / 基建 | **4**（架构 1 + 开发 3）|
| `m` | 跨子模块标准档 | **15** |
| `l` | 战略级 / 跨业务线 | **19** |

决策树：

1. 改动是否影响外部行为? **否** → `tech`
2. 是否跨多业务线 / 战略级? **是** → `l`
3. 是否跨子模块 / 调 NFR / 引入新能力? **是** → `m`
4. 1 天内能完成且不改 spec? **是** → `xs`
5. 默认 → `s`

不确定**永远升一档**。

与 P11 的关系：

- P11（`scale`）控制每个文件**内部填多少字段**
- P14（`change-type`）控制**写哪些文件**
- 两者正交，正确组合：`change-type=m / scale=medium`、`change-type=l / scale=large` 等

任何 change-type 都不可省的硬约束（AGENTS.md）：

- AI 必须可降级（P4）
- 不调用公网 LLM/API/SaaS（P13）
- 训练集与评估集严格隔离（P12）
- 中文 UTF-8 NFC

档位**只决定文件容器**。如果某档位没有对应容器，硬约束字段必须就近塞到现有制品（如 tasks 的注释、adr 的 Consequences）。

## Review Checklist

```text
[ ] .openspec.yaml 含 change-type + scale 双字段。
[ ] 矩阵中标记 ● 的制品都存在(参 agile-tiers.md)。
[ ] 矩阵中标记 ⚡ 的制品按触发条件处理。
[ ] 矩阵中标记 ─ 的制品不存在。
[ ] 每条需求有稳定 REQ-* ID。
[ ] 每条需求至少关联一个 ACC-*(有 requirements 时)。
[ ] 每条 ACC-* 可断言,有输入输出样例。
[ ] 性能 / 准确率目标有 metric、target、measurement、dataset、baseline。
[ ] AI 能力有降级路径,ACC-*-FALLBACK 与 GUARD-*.fallback-chain 一一对应。
[ ] AI 项目: DATA-* isolation: strict。
[ ] AI 项目: deployment-boundary.network: enterprise-internal-only。
[ ] 需求包不写架构、实现、测试步骤。
[ ] 下游引用 ID,不复制需求正文。
[ ] 字段三档按 scale 检查。
```

## 相关文档

- [敏捷分档（change-type）](agile-tiers.md)
- [需求包内容清单](requirements-package-contents.md)
- [角色与制品流转契约](roles-and-handoff.md)
- [单一事实源](single-source-of-truth.md)
- [制品生命周期](lifecycle.md)
- [PRD 内容参考清单](prd-content-reference.md)
