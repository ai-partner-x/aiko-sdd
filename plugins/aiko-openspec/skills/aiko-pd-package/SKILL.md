---
name: aiko-pd-package
description: 产品设计起草 PD 包(pd-driven schema)的角色专用工作流。覆盖 vision/stories/requirements/nfr/acceptance/product-design/risks/rollout/glossary/ai-spec 10 件套,按矩阵决定 m/l 档启用范围,逐件起草并保证 SSoT。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI
metadata:
  author: aiko-team
  version: "1.0"
---

# PD 包起草协议

仅当 change 的 schema 是 `pd-driven` 时使用本 skill。其他角色用对应 skill(arch / spec / test)。

## 适用范围

| change-type | 适用? | 启用件数 |
| :--- | :--- | :--- |
| xs / s / tech | 否 | s 档可选只起草 requirements / acceptance / glossary 三件,但更适合用 aiko-draft-artifact 单件起草 |
| **m** | 是 | 7-10 件(标准档) |
| **l** | 是 | 10 件(完整档) |

## 起草前:PD 包 metadata

PD 包 `.openspec.yaml` 除 schema / change-type / scale 外,**必须**写:

```yaml
group: <feature>   # 与开发包 slug 相同,归档 --group 与 Collab 依赖图 L1 SSoT
```

其他角色包的 `references` 不要手写,用 `openspec bundle apply-metadata <feature>`。

## 起草顺序(m / l 档)

按 SSoT 因果链:上游先,下游后,**不能跳序**。

```text
1. vision.mdx          ← 从 0 起草:为什么做、给谁、范围、里程碑
2. stories.mdx         ← 引 vision,写用户视角场景
3. requirements.mdx    ← 引 vision + stories,写系统功能能力
4. nfr.mdx             ← 引 requirements,写非功能数字目标
5. acceptance.mdx      ← 引 nfr + requirements,写门禁 predicate
6. product-design.mdx  ← 引 stories + requirements,写 IA / 交互(m 档 ○、l 档 ●)
7. risks.mdx           ← 全局视角,写产品风险(m 档 ○、l 档 ●)
8. rollout.mdx         ← 引 acceptance,写灰度 + 监控 + 告警 + SOP
9. glossary.mdx        ← 全局术语
10. ai-spec.mdx        ← 引 requirements + ai-boundary 字段,写 AI 详细规约(⚡ 仅 AI 项目)
```

理由:vision 提供决策背景与范围,stories 用户视角,requirements 系统视角,nfr 数字,acceptance 门禁(基于 nfr),其他 PD 件并列。下游件引上游 ID,不复述上游事实。

## 每件制品的核心要素

### 1. vision.mdx(SSoT:为什么做、给谁、范围、何时)

必含 ID:`VISION-* / GOAL-* / PERSONA-* / SCOPE-* / MILE-*`。

```yaml
id: VISION-001
status: draft
problem: 员工申请工位需要平均填 8 个字段 / 92 秒,流程冗长。
business-value: 提升效率减少表单焦虑;预计 GOAL-001 提升 0.3。
in-scope:
  - SCOPE-001: 总部 600 人申请流程
out-of-scope:
  - 工位推荐(下一期)
  - 多公司多租户
metrics:
  - GOAL-001: seat_apply_completion_rate >= 0.85(4 周持续)
  - GOAL-002: avg_apply_duration <= 30s
milestones:
  - MILE-001: 2026-07-01 内部灰度
  - MILE-002: 2026-08-12 全员开放
```

⚠ **严禁写**:功能能力(归 requirements)、NFR 数字(归 nfr)、AI 模型方案(归 ai-spec)、技术架构。

### 2. stories.mdx(SSoT:用户视角)

必含 ID:`SCEN-* / STORY-*`。

每个 STORY 用 "作为...我想...以便..." 三段式:

```yaml
id: STORY-001
narrative: |
  作为普通员工,
  我想用一句话描述我要的工位,
  以便不必填表单就能快速发起申请。
priority: P0
persona: PERSONA-001
scenarios:
  - SCEN-001
acceptance:
  - ACC-NLP-LATENCY
  - ACC-NLP-ACCURACY
```

⚠ **严禁写**:"系统 SHALL/MUST..." 句式(归 requirements)。

### 3. requirements.mdx(SSoT:系统功能能力)

必含 ID:`REQ-FN-* / REQ-ALG-* / REQ-SEC-* / REQ-DOC-*`。

```yaml
id: REQ-FN-NLP-001
title: 文本指令解析
description: 系统应解析用户文本输入,返回意图 + 实体结构化结果。
priority: P0
input:
  - text: 1..200 字符
output:
  - intent: enum
  - entities: object
  - confidence: 0..1
ai-boundary:
  enabled: true
  fallback: 解析失败 / 置信度 < 0.6 时自动切换到表单
acceptance:
  - ACC-NLP-LATENCY
  - ACC-NLP-ACCURACY
trace:
  upstream:
    - VISION-001
    - STORY-001
```

⚠ **严禁写**:完整 EARS / GIVEN-WHEN-THEN(归 specs)、表名 / API 字段、AI 模型品牌。

### 4. nfr.mdx(SSoT:非功能数字)

必含 ID:`REQ-NFR-PERF-* / REQ-NFR-AVAIL-* / REQ-NFR-SEC-* / REQ-NFR-OBS-* / REQ-NFR-COMPAT-*`。

每个 metric **5 字段必填**(perf-budget Validator 强制):

```yaml
id: REQ-NFR-PERF-001
metric: parse_latency_p95_ms
target: "<= 5000"
unit: ms
measurement: benchmark
dataset: nlp-1000-labeled
baseline: 92000
acceptance:
  - ACC-NLP-LATENCY
```

**项目级硬约束 5 数字必须有对应 metric**(AGENTS.md §0):

| 硬约束 | 建议 metric 命名 | target |
| :--- | :--- | :--- |
| 指令解析延迟 | `parse_latency_p95_ms` | `<= 5000` |
| 工位查询/匹配延迟 | `seat_match_latency_p95_ms` | `<= 3000` |
| 统计汇总耗时 | `stat_aggregate_duration_ms` | `<= 60000` |
| 意图识别准确率 | `intent_accuracy` | `>= 0.90` |
| 推荐准确率 | `recommend_accuracy` | `>= 0.95` |

不直接覆盖时,在 acceptance 中等价覆盖,并在 review-log 显式备注豁免理由(参考 `nlp-command-intake-pd/review-log.md`)。

⚠ **严禁写**:功能行为(归 requirements)、实现策略(归 architecture / design)。

### 5. acceptance.mdx(SSoT:门禁 predicate)

必含 ID:`ACC-*`。

```yaml
id: ACC-NLP-LATENCY
status: draft
predicate: parse_latency_p95_ms <= 5000
dataset: nlp-1000-labeled
sample-size: 1000
measurement: benchmark on Spring Boot endpoint /api/ai/nlp/parse
pass-condition: P95 <= 5000 ms over 1000 samples
trace:
  upstream:
    - REQ-NFR-PERF-001
    - REQ-FN-NLP-001
```

**AI 项目必含**:至少一条 `ACC-*-FALLBACK`(ai-constraints Validator 强制)。

```yaml
id: ACC-NLP-FALLBACK
predicate: fallback_path_pass_rate == 1.0
dataset: fallback-scenario-suite(模拟 AI 不可用 5 类场景)
pass-condition: 100% 场景成功降级到表单,不丢失用户输入
```

⚠ **严禁写**:需求叙述(归 requirements)、测试执行步骤(归 test-cases)、实现方案。

### 6. product-design.mdx(SSoT:产品设计约束)

必含 ID:`DESIGN-* / IA-* / INTERACT-* / INTEG-* / CONSTR-*`。

只写产品层(原型 / IA / loading-空-错三态 / 集成点 / 已知约束),严禁写表结构 / API 字段 / 视觉规范。

### 7. risks.mdx(SSoT:产品风险)

必含 ID:`ASSUM-* / DEP-* / RISK-*`。

按 4 类风险归档(价值 / 可用性 / 可行性 / 商业可行性),每个 RISK 需 mitigation + owner + due-date。

### 8. rollout.mdx(SSoT:发布运营)

必含 ID:`ROLL-* / METRIC-* / ALERT-* / SOP-*`。

**SOP-001 rollback** 任何规模必填(AGENTS.md 硬约束)。

### 9. glossary.mdx(SSoT:术语)

必含 ID:`GLOSS-*`。每个术语:定义 + 别名 + 示例。

⚠ **严禁写**:mermaid 图块(归 architecture / product-design)。

### 10. ai-spec.mdx(⚡ 触发条件式)

仅当 change 引入或修改 AI / ML / LLM / RAG / 推荐能力时起草。

必含 ID:`AI-FRAME-* / MODEL-* / DATA-* / EVAL-* / GUARD-*`。

```yaml
id: MODEL-001
task: NLP 意图识别 + 实体抽取
input-output: text → JSON { intent, entities, confidence }
deployment-boundary:
  network: enterprise-internal-only
  data-residency: 内网集群
data:
  - DATA-001:
      isolation: strict
      train-eval-overlap: 0
      datasets:
        - train: nlp-train-v1(7000 条)
        - eval: nlp-eval-v1(1000 条)
guards:
  - GUARD-001: confidence < 0.6 触发 ACC-NLP-FALLBACK
trace:
  upstream:
    - REQ-FN-NLP-001
  downstream:
    - openspec/changes/<arch>/adr.md (具体模型品牌选型)
```

⚠ **严禁写**:具体模型品牌 / 版本(GPT-4 / Qwen-2.5 / Claude / 通义千问 X.X.X) — 选型归 adr.md。
⚠ **严禁出现**公网 LLM/SaaS 关键词(openai.com / chatgpt / anthropic 等)。

## 起草过程的协作要点

### 与上游 change 的引用关系

PD 包 change(`<feature>-pd`)通常被以下 change 引用:

```text
arch-driven(<feature>-arch):           上游 PD 包的 requirements / nfr / acceptance / ai-spec
spec-driven-*(<feature>):               上游 arch 包 + PD 包 requirements / specs / acceptance
test-driven(<feature>-test):            上游 PD 包 acceptance + spec 包 specs
```

写 trace.downstream 时引用这些下游(如已建);未建则留空,以后下游建好可补。

### 起草节奏

- **m 档** 7-10 件 PD 制品,通常 **3-5 天完成草稿**,1-2 轮内部 review 收敛。
- **l 档** 10 件全件 + 多次评审,**1-2 周** 完成 PD 包草稿。

### 跨件 SSoT 自检

每写完一件就跑一次 `./scripts/aiko-validate.sh`,trace 与 SSoT 错误立即修。**不要积累到最后批量修**——上游 ID 命名变更会牵动多个下游件。

## 第 N 步:全件完成后

1. 跑 `./scripts/aiko-validate.sh`,期望 strict 模式 valid。
2. 起草 `review-log.md`,记录:
   - 各 ⚡ 触发件的触发条件确认(成立 / SKIPPED-CONDITIONAL)
   - 各 ○ 选填件的取舍决策
   - 项目级硬约束 5 数字的覆盖情况(全部命中 / 部分豁免)
3. 提交 PR(标题中文优先),邀请架构 / 开发 / 测试 review。
4. review 通过后,启动同 feature 的 arch / spec / test 包 change。

## 反例(AI 必须避免)

❌ **跨件复制粘贴上游事实**(vision 写功能、requirements 写场景等)
✅ 每件只写自己的事实,引上游 ID

❌ **xs / tech 档跑 PD 包工作流**
✅ 仅 m / l 档用本 skill;s 档单件用 aiko-draft-artifact

❌ **把"系统 SHALL/MUST"写在 stories**
✅ stories 用户视角 "作为...我想...以便...",系统视角归 requirements

❌ **acceptance 写测试步骤**
✅ acceptance 写 predicate + 数据集;步骤归 test-cases

❌ **ai-spec 锁品牌(Qwen-2.5 / Claude-3-Opus)**
✅ ai-spec 写"任务定义、IO、评估、护栏";品牌归 adr.md

## 相关 skill

- `aiko-new-change`:建 PD 包 change(.openspec.yaml + 目录)
- `aiko-draft-artifact`:逐件起草时调用(矩阵 + SSoT 守则)
- `aiko-validate-and-fix`:每件完成后跑校验
- `aiko-pd-to-arch`:PD 定稿后 → 架构包
- `aiko-pd-to-test`:PD 定稿后 → 测试包(可与 arch 并行)
- `aiko-pd-to-dev`:PD(+arch)就绪 → 开发包(可选编排测试)
- `aiko-apply-dev`:三包就绪 → 代码实施 + PD 验收 E2E 门禁

## 相关文档

- [敏捷分档矩阵](../../../../docs/agile-tiers.md)
- [单一事实源](../../../../docs/single-source-of-truth.md)
- [架构总览](../../../../docs/architecture-overview.md)
- 标杆样板:[openspec/changes/nlp-command-intake-pd/](../../../../openspec/changes/nlp-command-intake-pd/)
- [项目宪法 AGENTS.md](../../../../AGENTS.md)
