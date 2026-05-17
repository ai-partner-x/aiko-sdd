---
id: nlp-command-intake-pm
schema: pm-driven
artifact: stories
version: 1
status: draft
owner: 产品.李四
reviewers:
  - 架构.王五
  - 开发.赵六
  - 测试.孙七
last-reviewed: 2026-05-16
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pm/vision.md
  downstream:
    - openspec/changes/nlp-command-intake-pm/requirements.md
---

# 用户场景与故事：NLP 指令入口

## 索引

| ID | 类型 | 标题 | 关联 persona | 优先级 | 状态 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| SCEN-001 | happy-path | 文本一句话申请 | PERSONA-001 | — | draft |
| SCEN-002 | happy-path | 语音一句话申请 | PERSONA-001 | — | draft |
| SCEN-003 | error-path | AI 服务不可用 | PERSONA-001 | — | draft |
| SCEN-004 | error-path | 实体缺失多轮补全 | PERSONA-001 | — | draft |
| STORY-001 | story | 文本快速申请 | PERSONA-001 | P0 | draft |
| STORY-002 | story | 语音快速申请 | PERSONA-001 | P1 | draft |
| STORY-003 | story | 降级到表单 | PERSONA-001 | P0 | draft |
| STORY-004 | story | 多轮补全 | PERSONA-001 | P1 | draft |
| STORY-005 | story | 行政管理员监督 | PERSONA-002 | P1 | draft |

---

## 1. SCEN-* 用户场景

### SCEN-001：文本一句话申请（主路径）

```yaml
id: SCEN-001
status: draft
type: happy-path
trigger: 员工在企业微信工作台点击"工位申请"入口,使用 PC 或手机
persona: PERSONA-001
main-flow:
  - 用户进入 NLP 输入页,看到"你想申请什么样的工位?"提示
  - 输入"帮我申请明天上午北京大厦 3 人会议工位"
  - 系统在 5 秒内返回解析结果 (意图 + 实体卡片)
  - 用户确认或微调字段
  - 跳转既有表单确认页,等待用户最终提交
expected-outcome: 用户在 ≤ 20 秒内完成申请提交
constraints:
  - 网络:企业内网或 4G 以上
  - 权限:已登录企业微信
related-scenarios:
  - SCEN-003
  - SCEN-004
trace:
  upstream:
    - VISION-001
    - PERSONA-001
```

### SCEN-002：语音一句话申请（主路径）

```yaml
id: SCEN-002
status: draft
type: happy-path
trigger: 员工在通勤 / 会议间隙,双手不便,在企业微信内点击麦克风按钮
persona: PERSONA-001
main-flow:
  - 用户长按麦克风,说出申请意图
  - 系统调用 FunASR 转写为文本 (内网)
  - 转写文本进入 SCEN-001 流程
expected-outcome: 端到端 ≤ 30 秒完成
constraints:
  - 静态背景噪音 < 60 dB
  - 单次语音输入 ≤ 30 秒
related-scenarios:
  - SCEN-001
```

### SCEN-003：AI 服务不可用（异常路径）

```yaml
id: SCEN-003
status: draft
type: error-path
trigger: AI 网关返回 5xx / 超时 / 内网模型服务不可用
persona: PERSONA-001
main-flow:
  - 用户输入文本或语音
  - 系统检测到 AI 服务不可用 (超时 > 8s 或网关错误)
  - 自动跳转到表单页,保留用户原始输入
  - 在表单页提示"AI 解析暂不可用,请使用表单"
expected-outcome: 用户仍可通过表单完成申请,流程不中断
constraints:
  - 必须保留原始输入,避免用户重复输入
  - 必须记录降级原因 (日志 + trace_id)
related-scenarios:
  - SCEN-001
trace:
  upstream:
    - AGENTS.md §Hard Constraints "AI 不可用时必须自动降级到手动模式"
```

### SCEN-004：实体缺失多轮补全（异常路径）

```yaml
id: SCEN-004
status: draft
type: error-path
trigger: 首轮输入缺少必填实体 (例如未指明楼栋)
persona: PERSONA-001
main-flow:
  - 用户输入"申请明天会议工位"
  - 系统识别 intent=seat_apply,缺少 building 实体
  - 系统追问"请问在哪个楼栋?"
  - 用户回答"北京大厦"
  - 系统补全后进入确认页
expected-outcome: 单次补全不超过 3 轮,3 轮未完成则降级到表单
constraints:
  - 最大补全轮数:3
  - 单次会话超时:90 秒
```

---

## 2. STORY-* 用户故事

### STORY-001：文本快速申请

```yaml
id: STORY-001
status: draft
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
owner: 产品.李四
trace:
  upstream:
    - PERSONA-001
    - SCEN-001
```

### STORY-002：语音快速申请

```yaml
id: STORY-002
status: draft
narrative: |
  作为普通员工,
  我想在双手不便时用语音说出申请意图,
  以便在通勤 / 会议间隙也能快速完成申请。
priority: P1
persona: PERSONA-001
scenarios:
  - SCEN-002
acceptance:
  - ACC-NLP-LATENCY
  - ACC-NLP-ACCURACY
```

### STORY-003：降级到表单（任何 AI 项目必备）

```yaml
id: STORY-003
status: draft
narrative: |
  作为普通员工,
  我想在 AI 不可用时仍能完成申请,
  以便业务流程不会因 AI 故障中断。
priority: P0
persona: PERSONA-001
scenarios:
  - SCEN-003
acceptance:
  - ACC-NLP-FALLBACK
trace:
  upstream:
    - AGENTS.md §Hard Constraints
```

### STORY-004：多轮补全

```yaml
id: STORY-004
status: draft
narrative: |
  作为普通员工,
  我想在缺少关键信息时被引导补全,
  以便不必从头重写一遍输入。
priority: P1
persona: PERSONA-001
scenarios:
  - SCEN-004
acceptance:
  - ACC-NLP-MULTI-TURN
```

### STORY-005：行政管理员监督

```yaml
id: STORY-005
status: draft
narrative: |
  作为行政管理员,
  我想看到 AI 解析失败 / 降级的统计与日志,
  以便定位常见问题并向开发团队反馈。
priority: P1
persona: PERSONA-002
scenarios: []
acceptance:
  - ACC-OBS-TRACE
```

---

## 用户旅程图（节选）

```mermaid
journey
  title 普通员工申请工位旅程
  section 旧流程 (表单)
    打开后台: 3: 员工
    选楼栋楼层: 2: 员工
    选时段人数: 3: 员工
    提交并等待: 4: 员工
  section 新流程 (NLP)
    输入一句话: 5: 员工
    确认解析结果: 5: 员工
    提交: 5: 员工
```

## 禁止

- 不写"作为系统..."（必须用户视角）。
- 一个 story 只描述一件用户能感知的事。
- 不写业务规则、AI 模型方案（在 `requirements.md` / `ai-spec.md`）。
