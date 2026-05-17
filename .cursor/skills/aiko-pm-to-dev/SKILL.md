---
name: aiko-pm-to-dev
description: 从 PM 包(<feature>-pm)推导开发包(<feature>)与测试包(<feature>-test)。AI 先读 PM 包,提工程视角问题与用户探讨,再调用原生 /opsx:propose 生成,最后用 dev-coverage Validator 兜底确保不漏 PM 功能。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI + 配套的 PM 包已存在于 openspec/changes/<feature>-pm/
metadata:
  author: aiko-team
  version: "1.0"
---

# 从 PM 包推导开发包(Aiko 协议)

本 skill 是 PM ↔ 开发跨仓库协作的核心。**让 AI 读懂 PM 业务视角,补充工程视角,生成可控、高质量、不漏功能的开发制品**。

> **不重复造轮子**:本 skill 复用 OpenSpec 原生 `/opsx:propose` / `/opsx:new` 生成机制,只在前面加"PM 理解 + 探讨"层,后面靠 `dev-coverage` Validator 兜底覆盖率。

## 适用场景

```text
PM 仓库写完 PM 包(pm-driven schema)
  ↓ PM 包通过任意方式(zip / git / rsync)送达开发仓库
  ↓ 进入 openspec/changes/<feature>-pm/  (开发仓库)
  ↓ 调用本 skill
开发仓库生成 <feature> + <feature>-test 两个 change
```

## 输入

用户对话中提供以下任一形式:

- "用 PM 包 add-meeting-room-apply-pm 推导开发包"
- "我已经把 PM 包放到 openspec/changes/xxx-pm/,帮我生成开发包"
- "PM 包就绪,起开发"

如果用户没指明 PM 包,先用 **AskUserQuestion 工具**问:

> "PM 包目录在哪?"(列出 `openspec/changes/*-pm/` 让用户选)

## 工作流程(7 步)

### Step 1:读懂 PM 包

强制行为:**逐文件读 PM 包**,不能跳过。

```bash
ls openspec/changes/<feature>-pm/
cat openspec/changes/<feature>-pm/.openspec.yaml
```

按 SSoT 一份份读:

| PM 制品 | 读出什么 |
| :--- | :--- |
| `requirements.md` | 全部 REQ-FN-* / REQ-ALG-* / REQ-SEC-*,记 ID + 业务规则 + ai-boundary |
| `acceptance.md` | 全部 ACC-* + predicate + 数据集 |
| `nfr.md`(若存在) | 全部 REQ-NFR-*(性能 / 可用性 / 安全数字) |
| `ai-spec.md`(若存在) | MODEL-* / DATA-* / GUARD-*(AI 项目硬约束) |
| `glossary.md`(若存在) | GLOSS-*(术语表,工程实现可能用作配置/枚举) |
| `vision.md` / `stories.md`(若 m/l 档存在) | 业务背景,工程视角不直接落地但要心里有数 |

读完后,**列出所有 REQ-FN-* / ACC-* / REQ-NFR-* 清单**给用户看,确认无遗漏:

```text
## PM 包 add-meeting-room-apply-pm 摘要

档位:s
功能需求(REQ-FN-*):
  - REQ-FN-NLP-020:会议室预订意图识别(P0)
    ai-boundary.fallback: 切换到既有会议室申请表单,保留用户输入

验收门禁(ACC-*):
  - ACC-NLP-MEETING-ROOM(准确率 >= 0.92)
  - ACC-NLP-MEETING-ROOM-FALLBACK(降级 = 1.0)

非功能(REQ-NFR-*):
  - 沿用上游 nlp-command-intake-pm 的 PERF/AVAIL/SEC 全部 NFR

我读完了。下一步从工程视角和你确认几个问题。
```

### Step 2:工程视角探讨(关键 — 不要跳过)

**强制使用 AskUserQuestion 工具**,逐条提问。常见的工程视角问题(按 PM 包内容定制):

**A. 服务拆分**

> "这个 capability 是放在既有 `nlp-command-intake` 服务,还是新建独立服务?"
> 选项:
> 1. 放在既有(简单,共享 LLM client / 字典服务)
> 2. 新建独立服务(灵活,但需新 deployment)

**B. 数据存储**

> "REQ-FN-NLP-020 的实体抽取结果要持久化吗?如果要,选哪种存储?"
> 选项:Redis(临时会话) / MySQL(申请记录) / 不存(只解析后给前端)

**C. 性能预算落地**

> "NFR 里 REQ-NFR-PERF-001(P95 ≤ 5s)在本 capability 怎么分配子调用预算?"
> 询问:LLM 调用预算 / 字典回查预算 / 后处理预算

**D. AI 模型选型(若 PM 包含 ai-boundary,但未指定品牌)**

> "PM 包 ai-spec.md 没指定模型品牌(SSoT 要求 — 品牌选型归 ADR)。本次复用上游 ADR-001(Qwen-2.5-14B)还是另选?"

**E. 错误码与降级路径**

> "PM 包 ai-boundary.fallback 写'切表单'。具体降级路径有哪几条?"
> 询问:LLM 超时 / 5xx / 置信度低 / 多轮超限,各对应哪条 ACC-*-FALLBACK Scenario

**F. 回归保护**

> "新加这个意图,要不要做回归测试守住既有 seat_apply / seat_query 等意图准确率不下降?"

**G. 档位确认**

> "PM 包是 s 档(单 capability)。开发包档位通常一致。本次确认 s 档,还是因为工程复杂度需要升 m?"

**注意**:不必每个问题都问,**按 PM 包实际内容选 3-5 个最相关的**。提问要给选项,不要让用户"自由发挥"。

### Step 3:沉淀决策

把用户回答**先记录到内存**,不要立即写文件。整理成:

```text
## 工程决策摘要

- 服务归属:扩展既有 nlp-command-intake 服务(选项 1)
- 存储:不持久化(只解析,提交时走既有审批流)
- 子调用预算:LLM 3.5s / 字典 0.8s / 后处理 0.7s(同既有)
- 模型选型:复用 ADR-001 Qwen-2.5-14B
- 降级路径:LLM 超时 / 置信度低 / 多轮超限 → 跳表单
- 回归测试:必须,跑 seat-eval-v1 确认不下降
- 档位:s(同 PM 包)
- 配套测试包:必须,test-driven schema

确认这些决策吗?如果有要调的告诉我,确认后我开始生成开发包。
```

**等用户确认**(AskUserQuestion 工具,选项:确认 / 修改 / 取消)。

### Step 4:推导开发包名 + schema

按规则:

| PM 包 | 开发包 | 测试包 |
| :--- | :--- | :--- |
| `<x>-pm`(pm-driven · <档位>) | `<x>`(spec-driven-<档位>) | `<x>-test`(test-driven · <档位>) |

例:
- `add-meeting-room-apply-pm`(pm · s) → `add-meeting-room-apply`(spec-driven-s · s) + `add-meeting-room-apply-test`(test-driven · s)

### Step 5:用原生 /opsx:propose 生成开发包

```bash
node tools/openspec-aiko/bin/openspec.js new change "<feature>" --schema spec-driven-<档位>
```

CLI 会创建骨架。然后**逐件填充**(参考原生 `openspec-propose` skill 工作流):

#### 5.1 proposal.md

只写**工程视角**:

```markdown
## Why
满足 [PM 包 REQ-FN-* 链接]。

## What Changes
按 Step 3 决策摘要(服务归属 / 存储 / 子预算 / 选型)。

## Impact
- 代码:`...`
- 配置:`...`
- 不引入新依赖 / 不改 API 签名(若属实)

## AGENTS.md 硬约束自检
- [ ] 不调公网 LLM
- [ ] AI 降级路径完整
- [ ] 不出企业内网
- [ ] 中文 NFC

## 升档自检
- [ ] 跨多业务线? [否/是]
- [ ] 跨子模块? [否/是]
- [ ] 1 周内完成? [是/否]
- 档位:[与 PM 包一致 / 升一档,理由 X]
```

#### 5.2 specs/<capability>/spec.md

**关键**:每个 PM 包 REQ-FN-* 必须对应一个 `### Requirement`。在 `## ADDED Requirements` 下加 trace 注释:

```markdown
## ADDED Requirements

<!--
trace.upstream(本 spec 实现 PM 包以下 REQ / ACC):
  - openspec/changes/<feature>-pm/requirements.md#REQ-FN-NLP-020
  - openspec/changes/<feature>-pm/acceptance.md#ACC-NLP-MEETING-ROOM
  - openspec/changes/<feature>-pm/acceptance.md#ACC-NLP-MEETING-ROOM-FALLBACK
-->

### Requirement: <对应 REQ-FN-* 的工程化标题>

<EARS 句式 SHALL/MUST>

#### Scenario: happy path 主路径
- **GIVEN** ...
- **WHEN** ...
- **THEN** ...(对应 ACC-* 的 predicate)

#### Scenario: fallback path
- **GIVEN** AI 不可用
- **WHEN** ...
- **THEN** ...(对应 ACC-*-FALLBACK)

(每个 PM REQ → 至少 2 个 Scenario:happy + fallback;边界场景按需)
```

**SSoT 守门**(本 skill 强制):

- ❌ 不要复述 PM 包业务背景(stories / vision 内容)
- ❌ 不要重新定义 NFR 数字(只引 PM 包 REQ-NFR-* ID)
- ❌ 不要锁模型品牌(归 adr.md / 引上游 ADR)
- ✅ 写"系统应做什么 + 怎么算成功"(EARS + Gherkin)

#### 5.3 design.md(s 档可选;m / tech 档必填)

只写"内部怎么实现":模块结构 / 关键算法 / API 契约 / 配置项 / 错误码 / 性能落地策略。

#### 5.4 tasks.md

**每个 PM 包 ACC-* 必须在 tasks.md 中至少出现 1 次**(dev-coverage Validator 强制):

```markdown
## 1. 实现
- [ ] 1.1 ...
- [ ] 1.2 ...

## 2. 验证
- [ ] 2.1 单元测试
- [ ] 2.2 集成测试

## 3. 性能 / 准确率验证
- [ ] 3.1 跑 benchmark
       期望:ACC-NLP-MEETING-ROOM = `meeting_room_intent_accuracy >= 0.92`

## 4. 降级验证
- [ ] 4.1 chaos-test 验证 ACC-NLP-MEETING-ROOM-FALLBACK
- [ ] 4.2 fallback_path_pass_rate == 1.0

## 关联 ACC checklist(完工时这些 ACC 必须实测通过)
| ACC | 待 test-evidence |
| :--- | :--- |
| ACC-NLP-MEETING-ROOM | 准确率 >= 0.92 |
| ACC-NLP-MEETING-ROOM-FALLBACK | fallback 1.0 |
```

#### 5.5 review-log.md

记录:

- 档位决策与升降档自检
- Step 2 探讨中决定的关键问题(SKIPPED-CONDITIONAL / SKIPPED-OPTIONAL)
- 与 PM 包对齐:每个 REQ-FN-* / ACC-* 在哪里覆盖

### Step 6:生成测试包

```bash
node tools/openspec-aiko/bin/openspec.js new change "<feature>-test" --schema test-driven
```

#### test-cases.md

**每个 PM 包 ACC-* 至少对应 1 个 TC-***:

```markdown
## TC-MR-101 happy path
- type: integration
- trace:
  - openspec/changes/<feature>-pm/acceptance.md#ACC-NLP-MEETING-ROOM
  - openspec/changes/<feature>/specs/.../spec.md (Scenario "happy path 主路径")
- 输入: ...
- 预期: ...
- 测试脚本: tests/integration/test_xxx.py::test_happy

## TC-MR-102 fallback
- trace:
  - openspec/changes/<feature>-pm/acceptance.md#ACC-NLP-MEETING-ROOM-FALLBACK
- ...

## TC-MR-103 回归(若 Step 2 决策包含)
- ...
```

#### test-evidence.md(暂留模板,真实跑 CI 后回填)

```yaml
id: EV-MR-101
status: pending
related-tc: TC-MR-101
related-acc: ACC-NLP-MEETING-ROOM
verdict: pending
notes: 待开发完成 + CI 跑通后填实测
```

### Step 7:跑校验,**dev-coverage 必须全过**

```bash
./scripts/aiko-validate.sh
```

期望:全部 change `is valid`。

**特别看 `dev-coverage` Validator** 的报告:

- ERROR `REQ-FN-* 没在 specs/ 中被引用` → 漏功能,**不允许漏**。回 Step 5.2 补对应 Requirement(带 Scenario)。
- ERROR `ACC-* 没在 tasks.md 中被引用` → 漏验收挂钩。回 Step 5.4 补任务。
- WARNING `ai-boundary.fallback 没对应 fallback Scenario` → 强烈建议在 spec 里补一条 fallback Scenario。

如果 ERROR / WARNING 修不了(确实有理由不覆盖),**必须在 review-log.md 显式 SKIPPED-CONDITIONAL 备注理由**。

### Step 8:报告

```text
## 推导完成

PM 包:openspec/changes/<feature>-pm/(REQ-FN: 1 个,ACC: 2 个)
开发包:openspec/changes/<feature>/(<档位>)
  - proposal.md ✓
  - specs/<cap>/spec.md ✓(2 个 Requirement,5 个 Scenario)
  - design.md ✓(若档位需要)
  - tasks.md ✓(N 个任务,2 个 ACC checklist)
  - review-log.md ✓
测试包:openspec/changes/<feature>-test/
  - test-cases.md ✓(3 个 TC,trace 完整)
  - test-evidence.md ✓(模板,等开发完成后回填)
  - review-log.md ✓

Aiko 校验:N/N 全过(11 个 Validator + dev-coverage)
覆盖率:
  ✓ 所有 PM REQ-FN-* 在开发 specs 中被覆盖(1/1)
  ✓ 所有 PM ACC-* 在开发 tasks 中被覆盖(2/2)
  ✓ AI fallback 在开发 spec 中有对应 Scenario

下一步:
  - 实施 tasks.md(用 /opsx:apply 或手工)
  - 完成后 test-evidence 填实测
  - tasks 全勾 + EV pass + status: ready-to-archive → 归档
```

## 反例(本 skill 严禁的行为)

❌ **不读 PM 包就生成**:必先 Step 1 列出全部 REQ / ACC 给用户确认
❌ **不探讨直接生成**:必经 Step 2 至少 3 个工程视角问题
❌ **PM REQ 漏覆盖**:dev-coverage Validator 抓到必修
❌ **复述 PM 包业务背景到 spec**:SSoT 违规,只引 ID
❌ **在 ai-spec / spec 里锁定模型品牌**:归 adr.md
❌ **在 spec 里写表名 / API 字段细节**:归 design.md
❌ **跳过测试包**:s+ 档必生成 -test 配套包

## 守门体系(本 skill 信任的)

| 守门点 | 由谁兜底 |
| :--- | :--- |
| matrix(档位必填件) | matrix Validator |
| trace 引用真实性 | trace Validator(项目级 ID 兜底) |
| AI 5 类硬约束 | ai-constraints Validator |
| 性能字段规范 | perf-budget Validator |
| SSoT 防重复 | ssot Validator |
| **PM REQ / ACC 覆盖率** | **dev-coverage Validator(本 skill 的关键守门)** |
| Scenario Gherkin 完整性 | scenario-quality Validator |
| 中文规范 | language Validator |
| ID 唯一 | id-uniqueness Validator |
| 归档前完整性 | pre-archive Validator |

**任何 Validator ERROR 必修,WARNING 必修或 review-log 显式豁免**。

## 配套样板

参考已 ready-to-archive 的真实样板:

| PM 包 | 开发包 | 测试包 |
| :--- | :--- | :--- |
| add-meeting-room-apply-pm | add-meeting-room-apply | add-meeting-room-apply-test |
| add-nlp-intent-slot-pm | add-nlp-intent-slot | add-nlp-intent-slot-test |
| nlp-command-intake-pm(m 档) | nlp-command-intake | nlp-command-intake-test + nlp-command-intake-arch |

## 相关 skill / 文档

- `.cursor/skills/aiko-pm-package/SKILL.md`(PM 端写 PM 包用)
- `.cursor/skills/aiko-validate-and-fix/SKILL.md`(任何 Validator ERROR 修复指引)
- `docs/agile-tiers.md`(档位决策树 + 19×5 矩阵)
- `docs/single-source-of-truth.md`(SSoT 准则)
- `docs/end-to-end-walkthrough.md`(端到端真实日志)
- `docs/validator-catalog.md`(11 个 Validator 完整规则)
