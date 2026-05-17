---
id: nlp-command-intake-pm
schema: pm-driven
artifact: glossary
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
  upstream: []
  downstream:
    - openspec/changes/nlp-command-intake-pm/vision.md
    - openspec/changes/nlp-command-intake-pm/requirements.md
---

# 术语表：NLP 指令入口

## 索引

| ID | 中文 | 英文 | 别名 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| GLOSS-001 | 工位 | seat / workstation | 座位、卡位 | draft |
| GLOSS-002 | 工位申请 | seat application | 申请、预订 | draft |
| GLOSS-003 | 意图 | intent | 用户目的 | draft |
| GLOSS-004 | 实体 | entity | 槽位、字段 | draft |
| GLOSS-005 | 多轮补全 | multi-turn slot filling | 反问、补全 | draft |
| GLOSS-006 | 降级 | degradation / fallback | 兜底、回退 | draft |
| GLOSS-007 | 申请状态 | application status | — | draft |

---

## GLOSS-001：工位

```yaml
id: GLOSS-001
status: draft
term: 工位
english: seat / workstation
aliases:
  - 座位
  - 卡位
avoid:
  - 桌位
encoding: UTF-8 NFC
owner: 产品.李四
domain: 空间管理
last-reviewed: 2026-05-16
trace:
  downstream:
    - REQ-FN-NLP-001
```

### 定义

员工可预约或分配的办公空间资源，是工位管理中的最小空间单元。

### 示例

- 北京大厦 3 层 A 区 021 工位。
- 上海中心 12 层共享工位 08。

### 反例

- "桌位"：旧系统口径，新制品统一使用"工位"。

---

## GLOSS-002：工位申请

```yaml
id: GLOSS-002
status: draft
term: 工位申请
english: seat application
aliases:
  - 申请
  - 预订
avoid:
  - 工位预约 (与会议室预约口径混淆)
encoding: UTF-8 NFC
owner: 产品.李四
domain: 空间管理
```

### 定义

员工对工位资源的占用请求，含使用时段、容量、用途等字段，需经审批流。

### 示例

- "帮我申请明天上午北京大厦 3 人会议工位" → 形成一条工位申请记录。

### 反例

- "预订工位"：不使用，会与会议室预订混淆。

---

## GLOSS-003：意图

```yaml
id: GLOSS-003
status: draft
term: 意图
english: intent
aliases:
  - 用户目的
encoding: UTF-8 NFC
owner: 产品.李四
domain: NLP / 业务输入
```

### 定义

用户在自然语言输入中表达的目的类别。本期支持的意图：`seat_apply` / `seat_query` / `seat_cancel`。

### 示例

- "帮我申请工位" → intent: seat_apply。
- "我的工位在哪" → intent: seat_query。

### 反例

- "需求"：业务团队中"需求"含义过广，统一改用"意图"。

---

## GLOSS-004：实体

```yaml
id: GLOSS-004
status: draft
term: 实体
english: entity
aliases:
  - 槽位
  - 字段
encoding: UTF-8 NFC
owner: 产品.李四
domain: NLP / 业务输入
```

### 定义

意图中需要提取的结构化字段。本期实体：`building`（楼栋）/ `floor`（楼层）/ `capacity`（容量）/ `time`（时段）/ `purpose`（用途）。

### 示例

- 输入：「帮我申请明天上午北京大厦 3 人会议工位」
- 提取实体：building=北京大厦, capacity=3, time=明天上午, purpose=会议。

---

## GLOSS-005：多轮补全

```yaml
id: GLOSS-005
status: draft
term: 多轮补全
english: multi-turn slot filling
aliases:
  - 反问
  - 补全
encoding: UTF-8 NFC
owner: 产品.李四
domain: NLP / 业务输入
```

### 定义

当首轮输入缺少必填实体时，系统通过追问让用户补全。本期补全轮数上限 3 轮，超过则降级。

### 反例

- "对话上下文"：避免使用，含义过宽。

---

## GLOSS-006：降级

```yaml
id: GLOSS-006
status: draft
term: 降级
english: degradation / fallback
aliases:
  - 兜底
  - 回退
encoding: UTF-8 NFC
owner: 产品.李四
domain: AI / 业务输入
```

### 定义

AI 不可用、置信度不足或多轮补全失败时，系统自动切换到表单的过程。AGENTS.md §Hard Constraints 要求所有 AI 能力必须有可测试降级路径。

### 示例

- AI 服务超时 → 自动跳转手动表单，保留用户原始输入。

---

## GLOSS-007：申请状态

```yaml
id: GLOSS-007
status: draft
term: 申请状态
english: application status
type: state-machine
states:
  - id: draft
    label: 草稿
    description: 用户未提交
  - id: pending
    label: 待审批
    description: 已提交,等待审批人处置
  - id: approved
    label: 已批准
    description: 审批通过
  - id: rejected
    label: 已驳回
    description: 审批不通过
transitions:
  - from: draft
    to: pending
    trigger: submit
  - from: pending
    to: approved
    trigger: approve
  - from: pending
    to: rejected
    trigger: reject
```

### 定义

工位申请记录在系统中的生命周期状态。
