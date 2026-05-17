---
id: nlp-command-intake-pm
schema: pm-driven
artifact: ai-spec
version: 1
status: draft
owner: 产品.李四
reviewers:
  - 架构.王五
  - 开发.赵六
  - 测试.孙七
  - 算法.周八
last-reviewed: 2026-05-16
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pm/requirements.md
    - openspec/changes/nlp-command-intake-pm/acceptance.md
  downstream: []
---

# AI 专属规约：NLP 指令入口

本文是 AI 类需求的**产品视角规约**。技术选型（具体模型品牌 / 版本）放 `adr.md`，代码实现放 `design.md`。

## 索引

| ID | 类型 | 标题 | 状态 |
| :--- | :--- | :--- | :--- |
| AI-FRAME-001 | framing | 问题框架 | draft |
| MODEL-001 | model | NLP 解析模型需求 | draft |
| MODEL-002 | model | 语音转写模型需求 | draft |
| DATA-001 | data | 训练 / 评估数据集 | draft |
| EVAL-001 | eval | 上线门禁评估 | draft |
| EVAL-002 | eval | 持续运营评估 | draft |
| GUARD-001 | guardrail | 失败模式与护栏 | draft |

---

## 1. AI-FRAME-001：问题框架

```yaml
id: AI-FRAME-001
status: draft
why-ai:
  rule-cannot: |
    自然语言表达多样,规则方案无法覆盖 (例: "明天上午"+"3 人"+"会议工位"+"北京大厦" 多实体组合)。
    历史尝试规则 / 关键词匹配方案,意图准确率上限 0.65。
  human-cost: 行政管理员人工兜底每月 ~400 工时,无法规模化。
  expected-improvement: |
    意图准确率 ≥ 0.90,申请耗时从 92s 降到 ≤ 20s,客服工单减少 30%。
output-type:
  - classification        # 意图分类
  - extraction            # 实体抽取
input-modality:
  - text
  - speech
output-format: 结构化 JSON (intent + entities)
decision-weight:
  value: ai-recommend-human-confirm
  rationale: 解析结果必须由用户在表单确认页确认或修改,不自动提交,保留人工兜底。
replaceability:
  fallback-path: 表单 (永久保留作为 fallback,不下线)
  fallback-acc: ACC-NLP-FALLBACK
trace:
  upstream:
    - REQ-FN-NLP-001
    - AGENTS.md §Hard Constraints
```

---

## 2. MODEL-001：NLP 解析模型需求

```yaml
id: MODEL-001
status: draft
task-definition: 中文自然语言申请意图与实体联合解析
input-schema:
  type: text
  fields:
    - name: utterance
      type: string
      max-length: 200
    - name: context
      type: object
      optional: true
      description: 多轮对话上下文 (history)
output-schema:
  type: structured
  fields:
    - name: intent
      type: enum
      values: [seat_apply, seat_query, seat_cancel]
    - name: entities
      type: object
      fields:
        - building
        - floor
        - capacity
        - time
        - purpose
    - name: confidence
      type: float
      range: [0, 1]
latency-budget:
  p50-ms: 1500
  p95-ms: 5000
  p99-ms: 8000
throughput-budget:
  qps: 50
  concurrent-requests: 20
candidate-approaches:
  - approach: 内网 LLM (Dify 工作流 + Qwen) + Few-shot Prompt
    pros: 灵活性高,小样本场景表现好
    cons: 推理成本高,延迟较高
  - approach: 微调小模型 (BERT-base + 实体抽取头)
    pros: 延迟低,成本低
    cons: 需要大规模标注数据
  - approach: 规则 + 小模型混合
    pros: 可解释性高,可控
    cons: 覆盖率受限
training-boundary:
  fine-tuning: 允许 (内网数据集,不出企业内网)
  rag: 不使用 (本期纯解析,不需要检索)
  prompt-engineering: 允许
  tool-calling: 工位字典回查 (内网服务)
deployment-boundary:
  network: enterprise-internal-only
  environment: 私有云 (Dify + vLLM)
cost-budget:
  inference-per-call: <= 0.02 元
  training: <= 5 万元 (一次性)
trace:
  upstream:
    - AI-FRAME-001
    - REQ-FN-NLP-001
    - REQ-ALG-NLP-001
    - REQ-NFR-PERF-001
```

---

## 3. MODEL-002：语音转写模型需求

```yaml
id: MODEL-002
status: draft
task-definition: 中文短语音转写为文本
input-schema:
  type: audio
  format: wav / m4a
  max-duration-seconds: 30
output-schema:
  type: text
  fields:
    - name: transcript
      type: string
    - name: confidence
      type: float
latency-budget:
  p50-ms: 1000
  p95-ms: 3000
throughput-budget:
  qps: 30
candidate-approaches:
  - approach: 内网 FunASR
    pros: 中文表现好,内网部署可控
    cons: 资源占用较高
deployment-boundary:
  network: enterprise-internal-only
  environment: 私有云
trace:
  upstream:
    - REQ-FN-NLP-002
    - REQ-NFR-PERF-002
```

---

## 4. DATA-001：训练 / 评估数据集

```yaml
id: DATA-001
status: draft
training-dataset:
  name: nlp-train-v1
  source: 历史工位申请 + 人工生成多样化样本
  size: 5000 条
  annotation: 内部标注规范 v1.0 (intent + 5 个实体)
  ownership: 数据.<姓名>
evaluation-dataset:
  name: nlp-eval-v1
  size: 1000 条 (每意图类别 ≥ 300 条)
  coverage:
    - seat_apply: 60%
    - seat_query: 25%
    - seat_cancel: 15%
  difficult-cases-ratio: 0.2
  isolation: strict
quality-gates:
  annotation-consistency: 0.92
  coverage-threshold: 全部 5 个实体类别均有 ≥ 100 条样本
  freshness: 每季度补 200 条新样本
privacy-compliance:
  pii-handling: 入库前脱敏 (手机号 / 邮箱 / 工号 mask)
  cross-border: 不允许跨境
  retention: 30 天后归档,1 年后清理
  audit-trail: 数据访问需 traceId + 操作日志
pipeline:
  - stage: 采集
    method: 从生产脱敏日志按比例抽样
    owner: 数据.<姓名>
  - stage: 清洗
    method: 自动清洗 + 人工抽检
  - stage: 标注
    method: 双人标注 + 仲裁
update-frequency: 每季度
owner: 数据.<姓名>
trace:
  upstream:
    - MODEL-001
    - REQ-SEC-NLP-001
```

---

## 5. EVAL-001：上线门禁评估

```yaml
id: EVAL-001
status: draft
type: launch-gate
metrics:
  - name: intent_accuracy
    target: ">= 0.90"
    dataset: nlp-eval-v1
  - name: entity_f1
    target: ">= 0.85"
    dataset: nlp-eval-v1
  - name: hallucination_rate
    target: "<= 0.05"
    dataset: nlp-eval-v1
  - name: safety_violation_rate
    target: "<= 0.001"
    dataset: nlp-safety-eval-v1
per-category-thresholds:
  - category: seat_apply
    accuracy-min: 0.92
  - category: seat_query
    accuracy-min: 0.88
  - category: seat_cancel
    accuracy-min: 0.85
user-perception:
  - metric: user_completion_rate
    target: ">= 0.85"
offline-evaluation:
  method: 离线批量推理 + 自动评估脚本
  dataset: nlp-eval-v1
  frequency: 每次模型更新
  owner: 算法.周八
related-acceptance:
  - ACC-NLP-ACCURACY
trace:
  upstream:
    - MODEL-001
    - REQ-ALG-NLP-001
```

---

## 6. EVAL-002：持续运营评估

```yaml
id: EVAL-002
status: draft
type: continuous-monitoring
online-evaluation:
  method:
    - human-spot-check       # 人工抽检
    - user-feedback          # 用户反馈通道
    - admin-dashboard        # 管理员看板
  frequency: weekly
  owner: 算法.周八 + 产品.李四
regression-thresholds:
  - metric: intent_accuracy
    drop-from-baseline: 0.05
    action: freeze-and-investigate
  - metric: hallucination_rate
    rise-from-baseline: 0.02
    action: rollback
review-cadence:
  daily: 运营值班看 ALERT-* 触发情况
  weekly: 算法 + 产品 看 evaluation dashboard
  monthly: 跨团队 review,决定模型是否升级
```

---

## 7. GUARD-001：失败模式与护栏

```yaml
id: GUARD-001
status: draft
known-failure-modes:
  - mode: hallucination
    description: 编造不存在的楼栋 / 楼层名
    detection: 实体回查字典失败
    handling: 触发多轮补全或降级到表单
  - mode: bias
    description: 模型偏向高频楼栋,忽略小众楼栋
    detection: 每周类别级评估,偏差 > 5% 报警
    handling: 重训样本 rebalance
  - mode: safety-violation
    description: 用户输入包含敏感话题或攻击性内容
    detection: 关键词分类器 + 模型 safety 头
    handling: 拦截 + 记录 + 告警
  - mode: adversarial-input
    description: prompt injection / 提示词攻击
    detection: 输入检测器 + 输出可解析性检查
    handling: 拒绝执行 + 切回表单
  - mode: long-tail-input
    description: 极少见输入 (OOD)
    detection: 置信度 < 0.6
    handling: 多轮补全或降级
confidence-tiers:
  high:
    threshold: ">= 0.85"
    action: ai-direct-handle (直接显示解析结果给用户确认)
  medium:
    threshold: "0.6 <= x < 0.85"
    action: ai-recommend-human-confirm (高亮可能错误字段)
  low:
    threshold: "< 0.6"
    action: fallback-to-manual (切表单或多轮补全)
fallback-chain:
  - condition: AI 服务不可用 (超时 > 8s 或 5xx)
    action: 自动跳转手动表单,保留原始输入
    related-acc: ACC-NLP-FALLBACK
  - condition: 模型置信度 < 0.6
    action: 多轮补全或转表单
    related-acc: ACC-NLP-FALLBACK
  - condition: 实体校验失败 (字典回查不通过)
    action: 让用户从下拉列表选择
    related-acc: ACC-NLP-MULTI-TURN
  - condition: 多轮补全 > 3 轮仍未完成
    action: 切表单
    related-acc: ACC-NLP-FALLBACK
human-in-the-loop:
  - point: 用户确认
    when: 任何 AI 解析结果显示后
    who: 普通员工 (PERSONA-001)
  - point: 行政兜底
    when: 用户申诉 / AI 重复失败
    who: 行政管理员 (PERSONA-002)
user-notification:
  ai-disclosure: 在解析结果页显示"AI 协助解析"标签
  feedback-channel: 提供"反馈识别错误"按钮
  undo-mechanism: 用户可随时切换到表单
auditability:
  retention-days: 90
  trace-fields:
    - trace_id
    - model-version
    - input
    - output
    - confidence
    - decision-path
    - fallback-reason (如降级)
explainability: 后台可以按 trace_id 回放完整 AI 决策路径 (输入 / 模型 / 置信度 / 实体 / 降级原因)
trace:
  upstream:
    - AI-FRAME-001
    - MODEL-001
    - ACC-NLP-FALLBACK
    - AGENTS.md §Hard Constraints
```

---

## AI 项目硬约束清单

- ✅ `replaceability.fallback-path`：表单
- ✅ `deployment-boundary.network: enterprise-internal-only`
- ✅ `DATA-* isolation: strict`
- ✅ `privacy-compliance` 显式声明
- ✅ `GUARD-*.fallback-chain` 与 `ACC-NLP-FALLBACK` 一一对应
- ✅ 上线门禁 `EVAL-001` 与持续运营 `EVAL-002` 分开
