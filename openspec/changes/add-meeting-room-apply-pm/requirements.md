---
id: add-meeting-room-apply-pm
schema: pm-driven
artifact: requirements
version: 1
status: ready-to-archive
owner: 产品.李四
reviewers:
  - 架构.王五
  - 开发.赵六
  - 测试.孙七
last-reviewed: 2026-05-17
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pm/requirements.md
    - openspec/changes/nlp-command-intake-pm/glossary.md
  downstream:
    - openspec/changes/add-meeting-room-apply-pm/acceptance.md
---

# 需求目标:NLP 会议室预订意图

## 索引

| ID | 名称 | 类型 | 优先级 | 状态 | 关联验收 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| REQ-FN-NLP-020 | 会议室预订意图识别 | functional | P0 | draft | ACC-NLP-MEETING-ROOM, ACC-NLP-MEETING-ROOM-FALLBACK |

---

## REQ-FN-NLP-020:会议室预订意图识别

```yaml
id: REQ-FN-NLP-020
category: functional
priority: P0
status: draft
owner: 产品.李四
acceptance:
  - ACC-NLP-MEETING-ROOM
  - ACC-NLP-MEETING-ROOM-FALLBACK
non-goals:
  - 不实现真实预订(本 change 仅识别意图与抽取实体,真实预订调既有审批流)
  - 不调用公网 LLM/API/SaaS(AGENTS.md §Hard Constraints)
business-rules:
  - 识别意图:meeting_room_apply
  - 抽取实体:room_size(人数)/ time(时段)/ duration(时长)/ purpose(用途)
  - 解析结果必须进入既有表单确认页,由用户最终提交
  - 解析延迟 P95 ≤ 5000 ms(沿用 nlp-command-intake-pm REQ-NFR-PERF-001)
edge-cases:
  - 缺 time/duration:进入多轮补全(沿用 nlp-command-intake-pm REQ-FN-NLP-004 多轮逻辑)
  - 用户输入时长但缺起始时间:追问"什么时候开始?"
  - 置信度 < 0.6:fallback 到表单
ai-boundary:
  enabled: true
  allowed:
    - 意图识别
    - 实体抽取
    - 多轮补全
  forbidden:
    - 自动提交预订
    - 调公网 LLM
    - 跨企业访问
  fallback: 切换到既有会议室申请表单,保留用户输入
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pm/requirements.md#REQ-FN-NLP-001
    - openspec/changes/nlp-command-intake-pm/requirements.md#REQ-FN-NLP-004
    - AGENTS.md §Hard Constraints
```

### 目标摘要

员工说"帮我订下午 2 点的 5 人会议室开 1 小时",系统在 5 秒内返回结构化 JSON(intent=meeting_room_apply,实体齐全),进入既有表单确认页。AI 不可用 / 置信度低自动降级到表单。

### 边界

- 仅识别 + 抽取,不做匹配也不做预订(匹配与可用性查询是后续 change)
- 沿用 nlp-command-intake-pm 的全部 NFR / fallback 标准,不重新定义

## 禁止

- 不写完整 GIVEN/WHEN/THEN 行为契约(在 specs)
- 不写 AI 模型方案细节(沿用 nlp-command-intake-pm/ai-spec.md MODEL-001)
- 不重写 NFR 数字(沿用 nlp-command-intake-pm/nfr.md)
