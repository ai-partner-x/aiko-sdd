## ADDED Requirements

<!--
trace.upstream:
  - openspec/changes/add-meeting-room-apply-pm/requirements.md#REQ-FN-NLP-020
  - openspec/changes/add-meeting-room-apply-pm/acceptance.md#ACC-NLP-MEETING-ROOM
  - openspec/changes/add-meeting-room-apply-pm/acceptance.md#ACC-NLP-MEETING-ROOM-FALLBACK

本 Requirement 实现 PM 包 REQ-FN-NLP-020(会议室预订意图识别)。
-->

### Requirement: 系统应识别会议室预订意图并抽取实体

The system SHALL recognize the `meeting_room_apply` intent from Chinese natural language utterances and extract entities (room_size, time, duration, purpose) with confidence ≥ 0.85, falling back to manual form when confidence < 0.6 or AI unavailable.

#### Scenario: happy path 完整实体

- **GIVEN** 用户已登录企业微信,NLP 服务可用,内网 LLM 可用
- **WHEN** 用户输入 "帮我订明天下午 2 点的 5 人会议室开 1 小时,做季度 review"
- **THEN** 响应 200,intent="meeting_room_apply"
- **AND** entities 含 room_size=5 / time="明天下午 2 点" / duration="1 小时" / purpose="季度 review"
- **AND** confidence >= 0.85
- **AND** trace_id 全链路覆盖

#### Scenario: happy path 缺时长进多轮

- **GIVEN** NLP 服务可用,多轮会话功能开启
- **WHEN** 用户输入 "订明天下午的 5 人会议室"(缺 duration)
- **THEN** 系统识别 intent="meeting_room_apply" 但 missing=["duration"]
- **AND** 系统追问 "请问开多久?"
- **AND** 用户回答 "1 小时" 后,实体补全完成,confidence >= 0.80

#### Scenario: fallback 低置信度

- **GIVEN** 用户输入与会议室无关或表达模糊
- **WHEN** 用户输入 "订个房间"(信息严重不足)
- **AND** 系统推理 intent confidence < 0.6
- **THEN** 响应 fallback=true,fallbackReason="low_confidence"
- **AND** userInputPreserved="订个房间"
- **AND** 跳转既有会议室申请表单

#### Scenario: fallback AI 服务超时

- **GIVEN** 内网 LLM 服务超时(> 8 秒)
- **WHEN** 调用 /api/ai/nlp/parse 处理会议室相关 utterance
- **THEN** 系统熔断后返回 fallback=true,fallbackReason="ai_service_timeout"
- **AND** 用户输入完整保留

#### Scenario: 不破坏既有 seat_* 意图

- **GIVEN** 系统已部署 add-meeting-room-apply 改动
- **WHEN** 用户输入 "申请明天上午北京大厦 3 人会议工位"(seat_apply 类)
- **THEN** intent="seat_apply"(不被误识为 meeting_room_apply)
- **AND** seat_apply 类别准确率不下降(EVAL-001 重跑结果不低于上一版本)
