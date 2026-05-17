---
id: <change-name>-pm
schema: pm-driven
artifact: ai-spec
version: 1
status: draft
owner: 产品.<姓名>
reviewers:
  - 架构.<姓名>
  - 开发.<姓名>
  - 测试.<姓名>
  - 算法.<姓名>
last-reviewed: YYYY-MM-DD
language: zh-CN
trace:
  upstream:
    - requirements.md
    - acceptance.md
  downstream: []
---

# AI 专属规约：<名称>

仅当产品包含 AI / ML / LLM / RAG / 推荐能力时填写。本文是 AI 类需求的**产品视角规约**：
- 不写技术选型（那是 `adr.md`），不写代码实现（那是 `design.md`）。
- 必含**可测试的非 AI / 手动 fallback**（与 ACC-*-FALLBACK 一一对应）。
- 必须遵守 AGENTS.md §Hard Constraints：不调用公网 LLM/API/SaaS、训练 / 评估隔离、数据合规显式声明。

## 索引

| ID | 类型 | 标题 | 等级 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| AI-FRAME-001 | framing | 问题框架 | core | draft |
| MODEL-001 | model | 模型需求 | core | draft |
| DATA-001 | data | 数据需求 | core | draft |
| EVAL-001 | eval | 上线门禁评估 | core | draft |
| EVAL-002 | eval | 持续运营评估 | extended | draft |
| GUARD-001 | guardrail | 失败模式与护栏 | core | draft |

---

## 1. AI-FRAME-* 问题框架

### AI-FRAME-001：<AI 能力名称>

```yaml
id: AI-FRAME-001
status: draft
why-ai:                            # [core] 为什么必须用 AI
  rule-cannot: <规则方案做不到的具体例子>
  human-cost: <人工成本 / 不可接受的延迟 / 不可规模化>
  expected-improvement: <用户体验 / 业务指标具体改善>
output-type:                       # [core] 模型产出类型
  - classification | generation | prediction | ranking | extraction | clustering | recommendation
input-modality:                    # [core]
  - text | speech | image | video | multimodal | structured
output-format: <结构化 JSON / 自由文本 / 选项列表>  # [core]
decision-weight:                   # [core] AI 决策权重
  value: ai-recommend-human-confirm  # ai-execute-direct | ai-recommend-human-confirm | ai-assist-only
  rationale: <为什么选这个权重>
replaceability:                    # [core] 可替代性 (AGENTS.md 硬约束)
  fallback-path: <AI 不可用时退到什么>
  fallback-acc: ACC-NLP-FALLBACK
trace:
  upstream:
    - REQ-FN-NLP-001
```

---

## 2. MODEL-* 模型需求

### MODEL-001：<模型任务名称>

```yaml
id: MODEL-001
status: draft
task-definition: <一句话定义这个模型要做什么>  # [core]
input-schema:                      # [core]
  type: text
  fields:
    - name: utterance
      type: string
      max-length: 200
output-schema:                     # [core]
  type: structured
  fields:
    - name: intent
      type: enum
      values: [seat_apply, seat_query, seat_cancel]
    - name: entities
      type: object
latency-budget:                    # [core] 不能省 (AGENTS.md §Performance Budgets)
  p50-ms: 1500
  p95-ms: 5000
  p99-ms: 8000
throughput-budget:                 # [core]
  qps: 50
  concurrent-requests: 20
candidate-approaches:              # [extended] 不锁死具体模型
  - approach: <方案 A,例: 本地 Qwen + 工具调用>
    pros: <优点>
    cons: <缺点>
  - approach: <方案 B,例: 规则 + 小模型混合>
training-boundary:                 # [extended] 训练 / 微调 / RAG / Prompt 边界
  fine-tuning: <允许 / 不允许 / 条件>
  rag: <是否使用 / 检索范围>
  prompt-engineering: <允许范围>
  tool-calling: <允许哪些工具>
deployment-boundary:               # [core] (AGENTS.md 硬约束)
  network: enterprise-internal-only  # 不调用公网 LLM/API/SaaS
  environment: <本地 / 私有云 / 边缘>
cost-budget:                       # [full]
  inference-per-call: <预算>
  training: <预算>
trace:
  upstream:
    - AI-FRAME-001
    - REQ-FN-NLP-001
    - REQ-NFR-PERF-001
```

---

## 3. DATA-* 数据需求

### DATA-001：训练 / 评估数据集

```yaml
id: DATA-001
status: draft
training-dataset:                  # [core]
  name: nlp-train-v1
  source: <来源>
  size: <规模>
  annotation: <标注规范链接>
  ownership: <数据所有权>
evaluation-dataset:                # [core] 必须与训练集严格隔离
  name: nlp-eval-v1
  size: <规模>
  coverage:
    - <类别 1 占比>
    - <类别 2 占比>
  difficult-cases-ratio: <难例占比>
  isolation: strict                # strict | partial | none (任何 AI 项目必须 strict)
quality-gates:                     # [extended]
  annotation-consistency: <标注一致性阈值>
  coverage-threshold: <覆盖度阈值>
  freshness: <新鲜度要求>
privacy-compliance:                # [core] (AGENTS.md 硬约束)
  pii-handling: <PII 处理策略>
  cross-border: <跨境约束>
  retention: <留存周期>
  audit-trail: <审计要求>
pipeline:                          # [extended] 采集 / 清洗 / 标注 / 入库 / 退役
  - stage: 采集
    method: <方法>
    owner: <负责人>
  - stage: 清洗
    method: <方法>
  - stage: 标注
    method: <方法>
update-frequency: <更新频率>        # [extended]
owner: 数据.<姓名>
trace:
  upstream:
    - MODEL-001
```

---

## 4. EVAL-* 评估标准

### EVAL-001：上线门禁

```yaml
id: EVAL-001
status: draft
type: launch-gate                  # [core] 上线前必须达到的指标
metrics:                           # [core]
  - name: accuracy
    target: ">= 0.90"
    dataset: nlp-eval-v1
  - name: hallucination_rate
    target: "<= 0.05"
    dataset: nlp-eval-v1
  - name: safety_violation_rate
    target: "<= 0.001"
    dataset: nlp-safety-eval-v1
per-category-thresholds:           # [full] 类别级最低阈值
  - category: seat_apply
    accuracy-min: 0.92
  - category: seat_query
    accuracy-min: 0.88
user-perception:                   # [extended] 用户感知指标
  - metric: user-completion-rate
    target: ">= 0.85"
offline-evaluation:                # [extended]
  method: <离线评估方法>
  dataset: nlp-eval-v1
  frequency: 每次模型更新
  owner: 算法.<姓名>
related-acceptance:
  - ACC-NLP-ACCURACY
trace:
  upstream:
    - MODEL-001
```

### EVAL-002：持续运营评估

```yaml
id: EVAL-002
status: draft
type: continuous-monitoring        # [extended]
online-evaluation:
  method:                          # 多种方法可组合
    - a-b-experiment
    - human-spot-check
    - user-feedback
  frequency: weekly
  owner: 算法.<姓名> + 产品.<姓名>
regression-thresholds:             # [extended] 回归阈值,跌穿即冻结 / 回滚
  - metric: accuracy
    drop-from-baseline: 0.05      # 跌幅 5% 触发冻结
    action: freeze-and-investigate
  - metric: hallucination_rate
    rise-from-baseline: 0.02
    action: rollback
review-cadence:                    # 持续评估节奏
  daily: <谁看什么>
  weekly: <谁看什么>
  monthly: <谁看什么>
```

---

## 5. GUARD-* 失败模式与护栏

### GUARD-001：失败模式

```yaml
id: GUARD-001
status: draft
known-failure-modes:               # [core] 已知失败枚举
  - mode: hallucination
    description: <例: 编造不存在的工位号>
    detection: <检测方法>
    handling: <处置方法>
  - mode: bias
    description: <例: 某楼层推荐过载>
    detection: <检测方法>
    handling: <处置方法>
  - mode: safety-violation
    description: <例: 处理敏感话题>
    detection: <关键词 / 分类器>
    handling: <拦截 + 告警>
  - mode: adversarial-input
    description: <例: prompt injection>
    detection: <检测方法>
    handling: <拦截>
  - mode: long-tail-input
    description: <罕见 / OOD 输入>
    detection: <置信度阈值>
    handling: <降级>
confidence-tiers:                  # [core] 置信度三档行为
  high:
    threshold: ">= 0.85"
    action: ai-direct-handle
  medium:
    threshold: "0.6 <= x < 0.85"
    action: ai-recommend-human-confirm
  low:
    threshold: "< 0.6"
    action: fallback-to-manual
fallback-chain:                    # [core] AGENTS.md 硬约束,必须可测试
  - condition: AI 服务不可用
    action: 降级到表单
    related-acc: ACC-NLP-FALLBACK
  - condition: 置信度 < 0.6
    action: 多轮补全或转表单
    related-acc: ACC-NLP-FALLBACK
  - condition: 实体校验失败
    action: 让用户确认或修正
    related-acc: ACC-NLP-FALLBACK
human-in-the-loop:                 # [extended] HITL 节点
  - point: 审核
    when: <条件>
    who: <角色>
  - point: 仲裁
    when: <置信度 medium 时>
    who: <角色>
  - point: 兜底
    when: <争议或申诉>
    who: <角色>
user-notification:                 # [extended] 用户告知
  ai-disclosure: <如何标识"由 AI 生成">
  feedback-channel: <如何提供反馈>
  undo-mechanism: <如何撤销>
auditability:                      # [full] 审计与可解释性
  retention-days: 90
  trace-fields:
    - trace_id
    - model-version
    - input
    - output
    - confidence
    - decision-path
explainability: <能否事后追溯 AI 决策依据>
trace:
  upstream:
    - AI-FRAME-001
    - MODEL-001
    - ACC-NLP-FALLBACK
```

---

## 禁止

- 不在本文指定具体模型品牌或版本（Qwen / Dify / Milvus / FunASR 等放 `adr.md`）。
- 不在本文写 Prompt 工程的具体话术（放 `design.md`）。
- 不省略 `replaceability` 和 `fallback-chain`（AGENTS.md 硬约束）。
- 不省略训练 / 评估集隔离声明（任何规模 strict）。
- 不省略 `deployment-boundary` 的"不调用公网 LLM/API/SaaS"声明。
