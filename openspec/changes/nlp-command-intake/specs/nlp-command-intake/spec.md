## ADDED Requirements

<!--
trace.upstream(本 spec 实现 PM 包以下 REQ / ACC):
  - openspec/changes/nlp-command-intake-pm/requirements.md#REQ-FN-NLP-001(自然语言文本解析)
  - openspec/changes/nlp-command-intake-pm/requirements.md#REQ-FN-NLP-002(语音转写入口)
  - openspec/changes/nlp-command-intake-pm/requirements.md#REQ-FN-NLP-003(实体校验与字典回查)
  - openspec/changes/nlp-command-intake-pm/requirements.md#REQ-FN-NLP-004(多轮补全与降级)
  - openspec/changes/nlp-command-intake-pm/acceptance.md#ACC-NLP-LATENCY
  - openspec/changes/nlp-command-intake-pm/acceptance.md#ACC-NLP-ACCURACY
  - openspec/changes/nlp-command-intake-pm/acceptance.md#ACC-NLP-FALLBACK
  - openspec/changes/nlp-command-intake-pm/acceptance.md#ACC-NLP-MULTI-TURN
  - openspec/changes/nlp-command-intake-pm/acceptance.md#ACC-SEC-NETWORK
  - openspec/changes/nlp-command-intake-pm/acceptance.md#ACC-OBS-TRACE
  - openspec/changes/nlp-command-intake-pm/acceptance.md#ACC-COMPAT-BROWSERS
-->

### Requirement: 系统应解析中文文本指令为结构化结果

The system SHALL accept text commands of length 1..200 chars and return structured JSON containing intent, entities, confidence, and trace_id within 5000 ms (P95).

#### Scenario: 文本指令成功解析

- **GIVEN** 用户在 NLP 输入页输入"帮我申请明天上午北京大厦 3 人会议工位"
- **AND** 内网 LLM 服务可用,字典服务可用
- **WHEN** 客户端调用 POST /api/ai/nlp/parse,Header 含 X-Trace-Id
- **THEN** 系统在 P95 ≤ 5000 ms 内返回 200,body 含 intent="seat_apply"、entities 含 building / capacity / time / purpose、confidence ≥ 0.85、trace_id

#### Scenario: 输入长度超限自动截断

- **GIVEN** 用户输入文本超过 200 字符
- **WHEN** 调用 /api/ai/nlp/parse
- **THEN** 系统截断到前 200 字符并解析,response 含 truncated=true 标记

#### Scenario: 空输入拒绝

- **GIVEN** 用户提交空字符串或纯空白
- **WHEN** 调用 /api/ai/nlp/parse
- **THEN** 系统返回 400,error_code="EMPTY_INPUT",提示"请描述您的需求"

#### Scenario: 不可识别意图触发 fallback

- **GIVEN** 用户输入与 seat_* 无关的自由文本(如"今天天气怎么样")
- **WHEN** 系统推理后 intent confidence < 0.6
- **THEN** 响应 fallback=true、fallback_reason="low_confidence"、保留原始输入

### Requirement: 系统应支持中文短语音转写为文本

The system SHALL accept Chinese audio of length ≤ 30 seconds and return transcribed text within 3000 ms (P95).

#### Scenario: 语音成功转写

- **GIVEN** 用户在企业微信内录制 10 秒中文语音(背景噪音 < 60 dB)
- **WHEN** 客户端调用 POST /api/ai/speech/transcribe,Header 含 X-Trace-Id
- **THEN** 系统在 P95 ≤ 3000 ms 返回 200,body 含 transcript(非空)、confidence ≥ 0.7、trace_id

#### Scenario: 转写置信度低提示重说

- **GIVEN** 用户语音含强背景噪音,转写 confidence < 0.7
- **WHEN** 调用 /api/ai/speech/transcribe
- **THEN** 系统返回 200 但 transcript_quality="low",提示"未能识别,请再说一次"

#### Scenario: 语音超长拒绝

- **GIVEN** 用户上传超过 30 秒音频
- **WHEN** 调用 /api/ai/speech/transcribe
- **THEN** 系统返回 413,error_code="AUDIO_TOO_LONG"

### Requirement: 系统应回查工位字典验证实体合法性

The system SHALL validate extracted entities against the seat dictionary service and trigger multi-turn completion or fallback when entity is missing or unknown.

#### Scenario: 实体命中字典直接通过

- **GIVEN** LLM 抽取 building="北京大厦"
- **WHEN** 字典回查命中且无别名
- **THEN** 解析结果直接返回给用户

#### Scenario: 实体命中字典别名

- **GIVEN** LLM 抽取 building="北京大楼"(实际标准名"北京大厦")
- **WHEN** 字典回查命中别名映射
- **THEN** 系统替换为标准名"北京大厦"返回

#### Scenario: 实体未命中字典触发多轮补全

- **GIVEN** LLM 抽取 building="某楼"(字典无匹配)
- **WHEN** 字典回查未命中
- **THEN** 系统进入多轮补全,提问"请问在哪个楼栋?"

#### Scenario: 字典服务超时降级到多轮

- **GIVEN** 字典 RPC 超时 > 2000 ms
- **WHEN** 调用 dict-rpc.lookup
- **THEN** 系统视为字典不可用,跳过校验,直接给用户下拉列表选择

### Requirement: 系统应支持多轮补全,最多 3 轮 90 秒

The system SHALL support multi-turn completion with at most 3 turns and 90 seconds session lifetime, falling back to manual form when exceeded.

#### Scenario: 多轮成功补全

- **GIVEN** 第 1 轮缺少 building 实体
- **WHEN** 系统追问"请问在哪个楼栋?",用户回答"北京大厦"
- **THEN** 第 2 轮补全成功,系统进入确认页

#### Scenario: 多轮 3 轮未完成降级

- **GIVEN** 用户连续 3 轮回答都无法补全必填实体
- **WHEN** 第 3 轮仍未成功
- **THEN** 系统降级到表单,fallback_reason="multi_turn_exhausted",保留所有用户输入

#### Scenario: 会话超时降级

- **GIVEN** 多轮会话已开启
- **WHEN** 90 秒后无新输入
- **THEN** 系统过期会话,fallback_reason="session_timeout",跳转表单

#### Scenario: 用户主动取消

- **GIVEN** 多轮会话进行中
- **WHEN** 用户点击"取消"按钮
- **THEN** 系统释放会话状态,无残留

### Requirement: 系统应在 AI 不可用时自动降级到手动表单

The system SHALL automatically fallback to the manual form path when AI components are unavailable, preserving the user's original input and recording the fallback reason with trace_id.

#### Scenario: LLM 服务超时降级

- **GIVEN** 用户已输入"申请工位"
- **WHEN** llm-client 调用超时(> 8 秒)
- **THEN** 系统返回 fallback=true、fallback_reason="ai_service_timeout"、user_input_preserved=原始输入、trace_id

#### Scenario: LLM 服务返回 5xx 降级

- **GIVEN** 内网 LLM 服务返回 503
- **WHEN** 调用 /api/ai/nlp/parse
- **THEN** 系统返回 fallback=true、fallback_reason="ai_service_5xx"、保留输入

#### Scenario: 熔断打开期间直接降级

- **GIVEN** llm-client 连续失败 5 次,熔断开启
- **WHEN** 后续请求到达
- **THEN** 系统直接返回 fallback,不调 LLM,半开 30 秒后重试

### Requirement: 系统应禁止任何公网 LLM/SaaS 调用

The system SHALL only call enterprise-internal LLM and ASR services and MUST NOT call any public LLM, SaaS, or cloud AI API.

#### Scenario: 网络审计无公网调用

- **GIVEN** 系统已部署到生产环境
- **WHEN** 进行 7 天网络审计扫描
- **THEN** external_llm_call_count == 0(无任何公网域名 / IP 出向调用)

#### Scenario: 配置含公网 endpoint 部署拒绝

- **GIVEN** 配置文件错误地包含公网 LLM endpoint(此为严禁场景,必须被拦截)
- **WHEN** 部署 CI 构建镜像
- **THEN** CI 拦截构建,提示"hard-constraint violation",不允许调用任何 openai.com / anthropic.com / claude.ai 等公网域名

### Requirement: 系统应在所有调用中携带 trace_id 与核心 metric

The system SHALL inject X-Trace-Id on all inbound requests and propagate it to all downstream calls; SHALL emit business / AI quality / technical metrics on every parse invocation.

#### Scenario: 入站请求自动注入 trace_id

- **GIVEN** 客户端请求未携带 X-Trace-Id
- **WHEN** 请求进入 api-gateway
- **THEN** 网关生成 UUID 作为 trace_id 注入

#### Scenario: trace_id 全链路透传

- **GIVEN** 请求带 trace_id="abc-123"
- **WHEN** 触发 llm-client → dict-rpc → guard-checker 调用链
- **THEN** 所有下游 span 与日志条目均含 trace_id="abc-123"

#### Scenario: metric 在每次解析后异步发射

- **GIVEN** 一次成功的 /api/ai/nlp/parse 调用
- **WHEN** 响应已返回客户端
- **THEN** metric-emitter 在 100 ms 内发射 seat_apply.nlp_parse_invoked 事件

### Requirement: 系统应对所有用户输入做 PII 脱敏后再写日志

The system SHALL mask PII (phone, email, employee_id) before persisting any user input to logs or audit storage.

#### Scenario: 输入含手机号入库前脱敏

- **GIVEN** 用户输入包含 "13812345678"
- **WHEN** audit-logger 写日志
- **THEN** 日志中手机号被替换为 "138****5678"

#### Scenario: 语音文件 24 小时后自动清理

- **GIVEN** 用户上传的音频已存对象存储
- **WHEN** 写入超过 24 小时
- **THEN** 后台清理任务删除该音频文件,不可恢复
