---
id: <change-name>-pm
schema: pm-driven
artifact: requirements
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
  upstream:
    - stories.md
    - vision.md
  downstream: []
---

# 需求目标总表：<名称>

本文是**系统功能能力**的唯一事实源。
- 行为契约写入 `specs/**/*.md`，验收标准写入 `acceptance.md`。
- 非功能放 `nfr.md`，AI 模型 / 数据 / 评估方案放 `ai-spec.md`。
- 用户场景与故事在 `stories.md`，本文通过 `SCEN-* / STORY-*` 引用。

## 索引

| ID | 名称 | 类型 | 优先级 | 状态 | 关联验收 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| REQ-FN-NLP-001 | 自然语言申请解析 | functional | P0 | draft | ACC-NLP-LATENCY, ACC-NLP-FALLBACK |

---

## REQ-FN-NLP-001：自然语言申请解析

```yaml
id: REQ-FN-NLP-001
category: functional               # functional | algorithm | security | doc
priority: P0                       # [core] P0 | P1 | P2
status: draft
owner: 产品.<姓名>
reviewers:
  - 架构.<姓名>
  - 开发.<姓名>
  - 测试.<姓名>
acceptance:                        # [core] 必须关联 ACC-*
  - ACC-NLP-LATENCY
  - ACC-NLP-FALLBACK
non-goals:                         # [core] 显式声明不做什么
  - 不自动提交申请
  - 不绕过人工确认
stories:                           # [extended] 关联 stories.md
  - STORY-001
scenarios:                         # [extended] 关联 stories.md
  - SCEN-001
  - SCEN-002
business-rules:                    # [core] 业务规则
  - <规则 1>
  - <规则 2>
edge-cases:                        # [extended] 边界条件
  - <空输入处理>
  - <超长输入处理>
permissions:                       # [full] 权限可见性矩阵
  - role: 普通员工
    visible: true
    allowed-actions: [parse, submit]
  - role: 访客
    visible: false
ai-boundary:                       # AI 类需求必填 (详细方案见 ai-spec.md)
  enabled: true
  allowed:
    - 意图识别
    - 实体抽取
  forbidden:
    - 自动审批
    - 绕过人工确认
  fallback: 手动表单
  detailed-spec:                   # [extended] 引用 ai-spec.md
    - AI-FRAME-001
    - MODEL-001
    - GUARD-001
trace:
  upstream:
    - STORY-001
    - SCEN-001
  downstream: []
```

### 目标摘要

用户可以用自然语言表达工位申请意图，系统返回结构化解析结果。

### 边界

- 只解析和校验，不执行最终提交。
- AI 不可用时进入手动表单。

---

## REQ-<NEXT>：<下一条需求>

<!-- 复制上方区块，补全字段。 -->

---

## ID 规范

| ID | 用途 | 示例 |
| :--- | :--- | :--- |
| `REQ-FN-<模块>-<序号>` | 功能需求 | `REQ-FN-NLP-001` |
| `REQ-ALG-<模块>-<序号>` | 算法需求 | `REQ-ALG-REC-001` |
| `REQ-SEC-<模块>-<序号>` | 安全需求 | `REQ-SEC-AUTH-001` |
| `REQ-DOC-<模块>-<序号>` | 文档需求 | `REQ-DOC-ADMIN-001` |

非功能放 `nfr.md`（`REQ-NFR-*`）。ID 一经 approved 不可重命名。

## 禁止

- 不写完整 `WHEN/THEN/SHALL` 行为契约（那是 `specs/**/*.md`）。
- 不写接口字段、数据库表、缓存 key（那是 `architecture.md` / `design.md`）。
- 不写 AI 模型方案 / 训练数据 / 评估指标（那是 `ai-spec.md`）。
- 不重写 `acceptance.md` 中的 predicate。
