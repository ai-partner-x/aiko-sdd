---
id: nlp-command-intake-pm
schema: pm-driven
artifact: risks
version: 1
status: draft
owner: 产品.李四
reviewers:
  - 架构.王五
  - 开发.赵六
  - 测试.孙七
  - 安全.吴九
last-reviewed: 2026-05-16
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pm/requirements.md
  downstream: []
---

# 假设、依赖与风险：NLP 指令入口

## 索引

| ID | 类型 | 标题 | 等级 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| ASSUM-001 | business | 员工愿意用自然语言 | core | draft |
| ASSUM-002 | technical | 内网 AI 服务容量充足 | core | draft |
| DEP-001 | upstream | 内网 LLM 平台 (Dify+Qwen) | core | draft |
| DEP-002 | upstream | FunASR 语音转写服务 | core | draft |
| DEP-003 | upstream | 工位字典服务 | core | draft |
| RISK-001 | value | 员工不接受 AI 解析 | extended | draft |
| RISK-002 | usability | 用户不知道何时该用 NLP | extended | draft |
| RISK-003 | feasibility | 推理延迟超预算 | extended | draft |
| RISK-004 | viability | 输入含 PII 合规风险 | extended | draft |

---

## 1. ASSUM-* 假设

### ASSUM-001：员工愿意用自然语言

```yaml
id: ASSUM-001
status: draft
type: business
description: |
  根据 2026-04 员工调研,87% 员工期望"一句话申请"。
  假设上线后实际使用率 >= 50%。
confidence: medium
verification:
  method: 灰度阶段埋点 + 用户访谈 (10 人)
  by-date: 2026-07-15
  owner: 产品.李四
impact-if-false: |
  如果使用率 < 30%,北极星指标 GOAL-001 难以达标,需要重新评估投入。
fallback: 保留表单入口,继续优化表单体验,作为长期 fallback
owner: 产品.李四
trace:
  upstream:
    - VISION-001
```

### ASSUM-002：内网 AI 服务容量充足

```yaml
id: ASSUM-002
status: draft
type: technical
description: 假设内网 Dify + Qwen + FunASR 当前容量能支撑 50 QPS,可水平扩展。
confidence: medium
verification:
  method: 压测 (REQ-NFR-PERF-001 数据集) + 与运维确认容量评估
  by-date: 2026-06-15
  owner: 架构.王五
impact-if-false: |
  容量不足将导致 P95 延迟超预算,触发 ACC-NLP-LATENCY 不通过,影响上线。
fallback: 申请扩容 + 引入推理缓存层 + 限流
trace:
  upstream:
    - REQ-NFR-PERF-001
```

---

## 2. DEP-* 依赖

### DEP-001：内网 LLM 平台

```yaml
id: DEP-001
status: draft
type: upstream
target: Dify Workflow + Qwen 推理服务 (内网)
owner-team: AI 平台组
required-by: 2026-06-15 (压测开始前)
current-status: 已上线 v1.2,容量评估进行中
contract: wiki://ai-platform/dify-api-v1
alternative: 内网 vLLM + Qwen-7B 直接部署 (备选方案)
escalation-path: 容量不足时升级到 AI 平台组负责人
trace:
  upstream:
    - MODEL-001
```

### DEP-002：FunASR 语音转写

```yaml
id: DEP-002
status: draft
type: upstream
target: FunASR 中文语音转写服务 (内网)
owner-team: AI 平台组
required-by: 2026-06-15
current-status: 已上线
contract: wiki://ai-platform/funasr-api-v1
alternative: 暂停语音入口,仅支持文本 (降级方案)
trace:
  upstream:
    - MODEL-002
```

### DEP-003：工位字典服务

```yaml
id: DEP-003
status: draft
type: upstream
target: 既有工位字典查询接口
owner-team: 空间业务后台组
required-by: 2026-06-01
current-status: 已上线,但接口稳定性 < 99.9%,需要优化
contract: wiki://space-backend/dict-api-v3
alternative: 本地缓存 (1 小时刷新) 作为备用
escalation-path: 接口超时持续 > 5min 升级到业务后台 oncall
trace:
  upstream:
    - REQ-FN-NLP-003
```

---

## 3. RISK-* 风险（Marty Cagan 4 类）

### RISK-001：员工不接受 AI 解析（价值风险）

```yaml
id: RISK-001
status: draft
category: value
description: |
  尽管调研显示员工期望 NLP 入口,实际上线后可能因不信任 AI、
  担心解析错误而不愿使用,导致使用率低,GOAL-001 不达标。
probability: medium
impact: high
mitigation: |
  - 灰度阶段提供清晰的"AI 协助解析"标识 + 反馈通道
  - 在解析结果页保留"修改"按钮,降低纠错成本
  - 灰度第 1 周开展用户访谈,获取定性反馈
owner: 产品.李四
plan-b: 如果灰度 4 周使用率 < 30%,暂停推广,重做用户研究
trigger-metric:
  metric: nlp_entry_usage_rate
  threshold: < 0.30 持续 4 周
time-window: post-launch
trace:
  upstream:
    - GOAL-001
    - ASSUM-001
```

### RISK-002：用户不知道何时用 NLP（可用性风险）

```yaml
id: RISK-002
status: draft
category: usability
description: |
  用户进入"工位申请"后看到 NLP 输入页和表单按钮,可能困惑选哪个,
  或者输入后不知道如何修改字段。
probability: high
impact: medium
mitigation: |
  - 首次使用引导 (3 屏教程,首次进入触发)
  - 输入框默认显示 3 个示例气泡
  - 表单入口位置降级为"切换到表单"链接,不抢主入口
owner: 设计.郑十
plan-b: 如果灰度 2 周转化率 < 50%,默认进表单,NLP 作为可选
trigger-metric:
  metric: nlp_to_form_conversion_rate
  threshold: > 50% 用户主动切回表单
time-window: post-launch
trace:
  upstream:
    - INTERACT-001
```

### RISK-003：推理延迟超预算（可行性风险）

```yaml
id: RISK-003
status: draft
category: feasibility
description: |
  内网 Qwen 在高并发下 P95 延迟可能超过 5 秒,触发 ACC-NLP-LATENCY 不通过。
  历史压测数据:单实例 20 QPS 时 P95 ~ 4500 ms,接近边界。
probability: medium
impact: high
mitigation: |
  - 压测先行 (2026-06-15 前完成),根据数据决定是否扩容
  - 引入推理结果缓存 (相同输入命中率预计 15%)
  - 优化 Prompt,减少 token 数 (目标 < 800 tokens)
  - 异步推理 + 流式返回,改善用户感知
owner: 架构.王五
plan-b: 降级方案:置信度低于 0.85 时直接转表单,减少模型调用
trigger-metric:
  metric: parse_latency_p95_ms
  threshold: > 5500 ms 持续 1 周
time-window: pre-launch
trace:
  upstream:
    - REQ-NFR-PERF-001
    - DEP-001
```

### RISK-004：输入含 PII 合规风险（商业可行性风险）

```yaml
id: RISK-004
status: draft
category: viability
description: |
  用户在自然语言输入中可能包含手机号 / 工号 / 邮箱等 PII,
  若未及时脱敏入库,违反公司隐私合规要求。
probability: high
impact: high
mitigation: |
  - 入库前强制脱敏 (REQ-SEC-NLP-001)
  - 模型推理日志只保留 trace_id + 解析结果,不存原始输入
  - 30 天后归档,1 年清理
  - 安全团队 review 通过后上线
owner: 安全.吴九
plan-b: 如发现 PII 入库,立即下线并执行数据清理,启动 incident review
trigger-metric:
  metric: pii_in_log_count
  threshold: > 0
time-window: post-launch
trace:
  upstream:
    - REQ-SEC-NLP-001
    - REQ-NFR-SEC-002
```

---

## 4. 风险时间窗

| 时间窗 | 主要风险 | 监控指标 |
| :--- | :--- | :--- |
| pre-launch | RISK-003 | 压测延迟数据、容量评估报告 |
| post-launch | RISK-001, RISK-002, RISK-004 | nlp_entry_usage_rate / conversion_rate / pii_in_log_count |

## 禁止

- 不重复写工程实施风险（在 `proposal.md`）。
- 不在本文写技术解决方案细节（缓解措施只写策略，细节在 `design.md` / `adr.md`）。
