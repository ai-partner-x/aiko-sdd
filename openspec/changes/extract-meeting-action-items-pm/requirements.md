---
id: extract-meeting-action-items-pm
schema: pm-driven
artifact: requirements
version: 1
status: draft
owner: 产品.李四
reviewers:
  - 架构.王五
  - 开发.赵六
  - 测试.孙七
last-reviewed: 2026-05-17
language: zh-CN
trace:
  upstream:
    - "业务输入(行政部门 2026-Q1 投诉:会议没人记笔记 / 待办没人跟进)"
  downstream:
    - openspec/changes/extract-meeting-action-items-pm/acceptance.md
---

# 需求目标:会议要点与待办自动抽取

## 索引

| ID | 名称 | 类型 | 优先级 | 状态 | 关联验收 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| REQ-FN-MTG-001 | 会议结束后自动抽取要点与待办 | functional | P0 | draft | ACC-MTG-EXTRACT-LATENCY, ACC-MTG-EXTRACT-ACCURACY, ACC-MTG-EXTRACT-FALLBACK |
| REQ-FN-MTG-002 | 与会人编辑抽取结果 | functional | P0 | draft | ACC-MTG-EDIT-LATENCY |
| REQ-FN-MTG-003 | 待办推送到企业微信待办应用 | functional | P1 | draft | ACC-MTG-PUSH-SUCCESS |
| REQ-SEC-MTG-001 | 会议内容隐私边界 | security | P0 | draft | ACC-MTG-SEC-NETWORK |

---

## REQ-FN-MTG-001:会议结束后自动抽取要点与待办

```yaml
id: REQ-FN-MTG-001
category: functional
priority: P0
status: draft
owner: 产品.李四
reviewers:
  - 架构.王五
  - 开发.赵六
acceptance:
  - ACC-MTG-EXTRACT-LATENCY
  - ACC-MTG-EXTRACT-ACCURACY
  - ACC-MTG-EXTRACT-FALLBACK
non-goals:
  - 不做实时(会议中)抽取,只在会议结束后异步处理
  - 不做语音转写本身(假定会议系统已提供文字稿)
  - 不调用公网 LLM/API/SaaS(AGENTS.md §Hard Constraints)
business-rules:
  - 会议结束 5 分钟内推送结果给与会人(SLA)
  - 抽取至少包含:meeting_summary(摘要)/ key_points(要点)/ action_items(待办,含 owner + due_date 候选)
  - 单次会议文字稿长度上限:25000 字(超长截断 + 提示)
  - 抽取结果必须经主持人或与会人确认后才推送(避免错误信息扩散)
edge-cases:
  - 会议时长 < 5 分钟:不触发抽取(无价值)
  - 会议没有任何待办内容:返回空 action_items 数组,要点仍输出
  - 文字稿质量极差(转写置信度低):标记 transcript_quality=low,要求主持人手动确认
ai-boundary:
  enabled: true
  allowed:
    - 会议要点摘要
    - 待办事项识别
    - 待办负责人 / 截止日期候选推断
  forbidden:
    - 自动派发待办(必须人工确认)
    - 调公网 LLM
    - 跨企业访问会议内容
  fallback: 抽取失败 / 置信度低 → 提供空白模板由主持人手动填写,流程不阻塞
trace:
  upstream:
    - "业务输入(行政部门 2026-Q1 投诉 #234, #267)"
```

### 目标摘要

每场企业内部会议结束后 5 分钟内,系统自动从会议文字稿抽取**摘要 + 要点 + 待办**,经主持人 / 与会人确认后推送至企业微信。AI 不可用或置信度低时降级到手动模板。

### 边界

- 仅处理已结束会议(异步 batch),不做实时
- 假定文字稿已存在(由企业微信会议或上游 ASR 提供)
- 不实现派发流程(交由 REQ-FN-MTG-003 与既有审批流)

---

## REQ-FN-MTG-002:与会人编辑抽取结果

```yaml
id: REQ-FN-MTG-002
category: functional
priority: P0
status: draft
owner: 产品.李四
acceptance:
  - ACC-MTG-EDIT-LATENCY
non-goals:
  - 不做协同编辑(同一时间一人编辑)
  - 不保留 N 个历史版本(只保留最近一次提交版本)
business-rules:
  - 与会人可编辑 meeting_summary / key_points / action_items 全部字段
  - 任意字段被编辑过,记录 was_ai_edited=true(便于后续 EVAL 反馈)
  - 提交确认后变只读,不可再改(若需修改,走"重置 + 重抽取"路径)
edge-cases:
  - 多人同时打开:后保存者覆盖,UI 提示"已被他人更新"
  - 编辑超时 24 小时未提交:系统自动按 AI 原始结果发送,但标记"未确认"
ai-boundary:
  enabled: false
  fallback: 不涉及 AI(纯编辑)
trace:
  upstream:
    - REQ-FN-MTG-001
```

### 目标摘要

与会人在企业微信内打开"会议要点确认页",可编辑摘要 / 要点 / 待办全部字段,提交即固化为只读版本。

---

## REQ-FN-MTG-003:待办推送到企业微信待办应用

```yaml
id: REQ-FN-MTG-003
category: functional
priority: P1
status: draft
owner: 产品.李四
acceptance:
  - ACC-MTG-PUSH-SUCCESS
non-goals:
  - 不实现待办应用本身(由企业微信原生待办承载)
  - 不做跨企业推送
business-rules:
  - 主持人/与会人确认后,每条 action_item 调用企业微信待办 API 创建一条待办
  - 待办 owner 为 action_item.owner,未指定时由会议创建人承担
  - 待办 due_date 为 action_item.due_date,未指定时取"会议结束后 7 天"
edge-cases:
  - 待办应用 API 5xx:重试 3 次,仍失败则降级到企业微信文字消息推送
  - owner 已离职:推送给他直接上级,记录降级原因
ai-boundary:
  enabled: false
  fallback: 推送失败时改用企业微信文字消息(保证不丢)
trace:
  upstream:
    - REQ-FN-MTG-001
```

---

## REQ-SEC-MTG-001:会议内容隐私边界

```yaml
id: REQ-SEC-MTG-001
category: security
priority: P0
status: draft
owner: 产品.李四
reviewers:
  - 安全.吴九
acceptance:
  - ACC-MTG-SEC-NETWORK
non-goals:
  - 不在第三方 SaaS 处理任何会议文字稿
business-rules:
  - 所有 LLM 推理在企业内网(沿用 nlp-command-intake-pm/ai-spec MODEL-001 边界)
  - 会议文字稿在抽取后 30 天清理,抽取结果保留 1 年
  - 文字稿中含的手机号 / 邮箱 / 工号在写入抽取结果前必须脱敏
edge-cases:
  - 会议涉及高敏分类(标"密"/"商密"):不触发自动抽取,直接降级到模板
ai-boundary:
  enabled: true
  detailed-spec:
    - 沿用 nlp-command-intake-pm ai-spec.md 已声明的 deployment-boundary 与 DATA isolation
trace:
  upstream:
    - AGENTS.md §Hard Constraints
```

---

## ID 规范

详见 [docs/requirements-package-contents.md](../../../docs/requirements-package-contents.md)。

## 禁止

- 不写完整 GIVEN/WHEN/THEN(归 specs)
- 不写表名 / API 字段(归 design)
- 不写 AI 模型方案细节(归 ai-spec)
