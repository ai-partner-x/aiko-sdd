---
id: <change-name>-pm
schema: pm-driven
artifact: glossary
version: 1
status: draft
owner: 产品.<姓名>
reviewers:
  - 架构.<姓名>
  - 开发.<姓名>
  - 测试.<姓名>
last-reviewed: YYYY-MM-DD
language: zh-CN
trace:
  upstream: []
  downstream: []
---

# 术语表：<名称>

本文是术语**唯一事实源**。其他制品引用 `GLOSS-*`，不得重复定义术语。

## 索引

| ID | 中文 | 英文 | 别名 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| GLOSS-001 | 工位 | seat / workstation | 座位、卡位 | draft |

---

## GLOSS-001：工位

```yaml
id: GLOSS-001
status: draft
term: 工位                         # [core]
english: seat / workstation        # [core]
aliases:                           # [core]
  - 座位
  - 卡位
avoid:                             # [core] 不要使用的同义词
  - 桌位
encoding: UTF-8 NFC                # [extended] AGENTS.md §Hard Constraints
owner: 产品.<姓名>                 # [extended]
domain: 空间管理                   # [extended] 关联业务领域
last-reviewed: YYYY-MM-DD
trace:
  upstream: []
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

## GLOSS-099：状态机术语（可选）

> [full] 大项目建议为关键状态机维护一份术语对照。

```yaml
id: GLOSS-099
status: draft
term: 申请状态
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

---

## GLOSS-<NEXT>：<下一个术语>

<!-- 复制上方区块,补全字段。 -->

---

## 三档字段提示

- **core**：中文 + 英文 + 别名 + 定义 + 示例 + 反例
- **extended**：编码、owner、关联业务领域
- **full**：状态机术语、跨系统映射表

## 禁止

- 不在其他制品重复定义同一术语，只引用 `GLOSS-*`。
- 不写流程、需求、架构（那是其他制品）。
- 中文术语必须 UTF-8 NFC（AGENTS.md §Hard Constraints）。
