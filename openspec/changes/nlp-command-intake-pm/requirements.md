---
id: nlp-command-intake-pm
schema: pm-driven
artifact: requirements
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
    - openspec/changes/nlp-command-intake-pm/stories.md
    - openspec/changes/nlp-command-intake-pm/vision.md
  downstream:
    - openspec/changes/nlp-command-intake-pm/acceptance.md
---

# 需求目标总表：NLP 指令入口

## 索引

| ID | 名称 | 类型 | 优先级 | 状态 | 关联验收 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| REQ-FN-NLP-001 | 自然语言文本解析 | functional | P0 | draft | ACC-NLP-LATENCY, ACC-NLP-ACCURACY, ACC-NLP-FALLBACK |
| REQ-FN-NLP-002 | 语音转写入口 | functional | P1 | draft | ACC-NLP-LATENCY, ACC-NLP-FALLBACK |
| REQ-FN-NLP-003 | 实体校验与字典回查 | functional | P0 | draft | ACC-NLP-ACCURACY, ACC-NLP-MULTI-TURN |
| REQ-FN-NLP-004 | 多轮补全与降级 | functional | P0 | draft | ACC-NLP-MULTI-TURN, ACC-NLP-FALLBACK |
| REQ-ALG-NLP-001 | 意图识别准确率 | algorithm | P0 | draft | ACC-NLP-ACCURACY |
| REQ-SEC-NLP-001 | 隐私与脱敏 | security | P0 | draft | ACC-SEC-NETWORK |

---

## REQ-FN-NLP-001：自然语言文本解析

```yaml
id: REQ-FN-NLP-001
category: functional
priority: P0
status: draft
owner: 产品.李四
reviewers:
  - 架构.王五
  - 开发.赵六
  - 测试.孙七
acceptance:
  - ACC-NLP-LATENCY
  - ACC-NLP-ACCURACY
  - ACC-NLP-FALLBACK
non-goals:
  - 不自动提交申请,仅生成结构化解析结果
  - 不绕过既有审批流
  - 不调用公网 LLM/API/SaaS (AGENTS.md §Hard Constraints)
stories:
  - STORY-001
scenarios:
  - SCEN-001
business-rules:
  - 单次输入文本长度 ≤ 200 字符
  - 解析结果必须包含意图 + 至少 1 个实体
  - 解析后强制进入既有表单确认页,由用户最终提交
edge-cases:
  - 空输入: 提示"请描述您的需求"
  - 超长输入: 截断到 200 字符并提示
  - 不可识别意图: 跳转表单 + 记录降级原因
ai-boundary:
  enabled: true
  allowed:
    - 意图识别
    - 实体抽取
    - 多轮补全
  forbidden:
    - 自动审批
    - 绕过人工确认
    - 调用公网 LLM
  fallback: 手动表单
  detailed-spec:
    - AI-FRAME-001
    - MODEL-001
    - GUARD-001
trace:
  upstream:
    - STORY-001
    - SCEN-001
```

### 目标摘要

员工输入一段中文自然语言，系统在 5 秒内返回结构化解析结果（意图 + 实体），引导用户进入既有表单确认页。

### 边界

- 只解析和校验，不执行最终提交（仍走既有审批流）。
- AI 不可用时进入手动表单，详见 `GUARD-001`。

---

## REQ-FN-NLP-002：语音转写入口

```yaml
id: REQ-FN-NLP-002
category: functional
priority: P1
status: draft
owner: 产品.李四
acceptance:
  - ACC-NLP-LATENCY
  - ACC-NLP-FALLBACK
non-goals:
  - 不存储原始语音文件超过 24 小时
  - 不做声纹识别
stories:
  - STORY-002
scenarios:
  - SCEN-002
business-rules:
  - 单次语音输入 ≤ 30 秒
  - 转写后文本进入 REQ-FN-NLP-001 流程
  - 转写置信度低于 0.7 时提示用户重说
edge-cases:
  - 静默 > 5 秒自动结束
  - 转写失败: 切换文本输入
ai-boundary:
  enabled: true
  allowed:
    - 中文语音转写
  forbidden:
    - 跨语种转写
    - 声纹识别
  fallback: 切换文本输入或表单
  detailed-spec:
    - MODEL-001
    - GUARD-001
trace:
  upstream:
    - STORY-002
    - SCEN-002
```

### 目标摘要

员工通过企业微信麦克风按钮输入中文语音，系统转写为文本后进入 NLP 解析流程。

---

## REQ-FN-NLP-003：实体校验与字典回查

```yaml
id: REQ-FN-NLP-003
category: functional
priority: P0
status: draft
owner: 产品.李四
acceptance:
  - ACC-NLP-ACCURACY
  - ACC-NLP-MULTI-TURN
non-goals:
  - 不自动创建新的楼栋 / 楼层条目
business-rules:
  - 实体抽取后必须回查工位字典 (内网服务) 校验有效性
  - 未识别的楼栋 / 楼层进入多轮补全
  - 字典回查超时 (> 2s) 视为不可用,触发 fallback
edge-cases:
  - 同名楼栋: 提示用户选择
  - 别名命中: 替换为标准名 (引用 GLOSS-001)
ai-boundary:
  enabled: true
  fallback: 手动选择
trace:
  upstream:
    - STORY-001
```

---

## REQ-FN-NLP-004：多轮补全与降级

```yaml
id: REQ-FN-NLP-004
category: functional
priority: P0
status: draft
owner: 产品.李四
acceptance:
  - ACC-NLP-MULTI-TURN
  - ACC-NLP-FALLBACK
non-goals:
  - 不无限追问 (上限 3 轮)
business-rules:
  - 单轮缺少必填实体时追问
  - 最大追问轮数 3 轮,超过则降级
  - 单次会话最长 90 秒,超时降级
edge-cases:
  - 用户中途取消: 释放会话
  - 用户连续无关回答: 第 2 轮提示降级
ai-boundary:
  enabled: true
  fallback: 表单
  detailed-spec:
    - GUARD-001
trace:
  upstream:
    - STORY-004
    - SCEN-004
```

---

## REQ-ALG-NLP-001：意图识别准确率

```yaml
id: REQ-ALG-NLP-001
category: algorithm
priority: P0
status: draft
owner: 算法.周八
acceptance:
  - ACC-NLP-ACCURACY
non-goals:
  - 不在本期支持除 seat_* 之外的意图
business-rules:
  - 支持意图: seat_apply / seat_query / seat_cancel
  - 评估集每类样本数 ≥ 200
  - 整体准确率 ≥ 0.90,每类 ≥ 0.85
ai-boundary:
  enabled: true
  detailed-spec:
    - MODEL-001
    - EVAL-001
trace:
  upstream:
    - STORY-001
```

---

## REQ-SEC-NLP-001：隐私与脱敏

```yaml
id: REQ-SEC-NLP-001
category: security
priority: P0
status: draft
owner: 产品.李四
reviewers:
  - 安全.吴九
acceptance:
  - ACC-SEC-NETWORK
non-goals:
  - 不在日志中持久化用户原始语音
business-rules:
  - 所有模型推理在企业内网,不调用公网
  - 用户原始输入脱敏后入库,保留 30 天
  - 语音原始文件保留 ≤ 24 小时,过期自动清理
edge-cases:
  - 输入含手机号 / 邮箱 / 工号: 入库前脱敏
ai-boundary:
  enabled: true
  detailed-spec:
    - DATA-001
trace:
  upstream:
    - AGENTS.md §Hard Constraints
```

---

## ID 规范

详见 [docs/requirements-package-contents.md](../../../docs/requirements-package-contents.md)。

## 禁止

- 不写完整 GIVEN/WHEN/THEN 行为契约（在 `specs/**/*.md`）。
- 不写表名、接口字段、缓存 key（在 `architecture.md` / `design.md`）。
- 不写 AI 模型方案细节（在 `ai-spec.md`）。
