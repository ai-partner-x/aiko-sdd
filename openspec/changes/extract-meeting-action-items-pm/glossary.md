---
id: extract-meeting-action-items-pm
schema: pm-driven
artifact: glossary
version: 1
status: draft
owner: 产品.李四
language: zh-CN
trace:
  upstream: []
  downstream:
    - openspec/changes/extract-meeting-action-items-pm/requirements.md
---

# 术语表:会议要点与待办抽取

## 索引

| ID | 中文 | 英文 | 别名 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| GLOSS-MTG-001 | 会议文字稿 | meeting transcript | 文字稿、转写文本 | draft |
| GLOSS-MTG-002 | 会议要点 | key points | 要点、纪要 | draft |
| GLOSS-MTG-003 | 待办事项 | action item | 跟进事项、任务 | draft |
| GLOSS-MTG-004 | 抽取结果 | extraction result | 抽取产物 | draft |

---

## GLOSS-MTG-001:会议文字稿

```yaml
id: GLOSS-MTG-001
status: draft
term: 会议文字稿
english: meeting transcript
aliases:
  - 文字稿
  - 转写文本
encoding: UTF-8 NFC
owner: 产品.李四
domain: 会议 / NLP
```

### 定义

由企业微信会议或上游 ASR 服务产出的会议文字记录,通常含说话人标签 + 时间戳。本 capability 不生产文字稿,只消费。

### 示例

```text
[10:15:32] 李四:Q3 我们要把 NLP 入口铺到 5% 内部用户...
[10:16:08] 王五:架构层我会在下周给出 ADR...
[10:18:42] 赵六:我负责 LLM 适配器,预计 2 周完成...
```

### 反例

- "会议录音":文字稿不是录音,本 capability 不处理音频
- "实时转写":文字稿在会议结束后整体提供,不是流式

---

## GLOSS-MTG-002:会议要点

```yaml
id: GLOSS-MTG-002
status: draft
term: 会议要点
english: key points
aliases:
  - 要点
  - 纪要
encoding: UTF-8 NFC
owner: 产品.李四
domain: 会议 / NLP
```

### 定义

从会议文字稿中抽取的、可独立成句的核心信息(决策 / 共识 / 关键问题)。区别于会议摘要(summary 是连贯段落,要点是离散条目)。

### 示例

- "Q3 NLP 入口将铺到内部 5% 用户"
- "架构 ADR 预计下周给出"
- "LLM 适配器 2 周完成"

---

## GLOSS-MTG-003:待办事项

```yaml
id: GLOSS-MTG-003
status: draft
term: 待办事项
english: action item
aliases:
  - 跟进事项
  - 任务
encoding: UTF-8 NFC
owner: 产品.李四
domain: 会议 / 协作
```

### 定义

从会议文字稿抽取的、有明确执行要求的条目。每条待办应含:

- 内容(text)
- 负责人候选(owner_candidate,可空)
- 截止日期候选(due_date_candidate,可空)

候选字段由 AI 抽取后,与会人在确认页可调整。

### 示例

```yaml
text: 完成 LLM 适配器实现
owner_candidate: emp-007  # 赵六
due_date_candidate: 2026-06-15
```

---

## GLOSS-MTG-004:抽取结果

```yaml
id: GLOSS-MTG-004
status: draft
term: 抽取结果
english: extraction result
encoding: UTF-8 NFC
owner: 产品.李四
domain: 会议 / NLP
```

### 定义

会议文字稿经过 AI 抽取后的结构化产物,含:

- meeting_summary(连贯段落摘要,200-500 字)
- key_points(GLOSS-MTG-002,3-10 条)
- action_items(GLOSS-MTG-003,0-N 条)
- confidence(0..1)
- transcript_quality(high / medium / low)

抽取结果在与会人确认前是 draft 状态,确认后变 finalized 只读。
