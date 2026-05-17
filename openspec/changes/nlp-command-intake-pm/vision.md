---
id: nlp-command-intake-pm
schema: pm-driven
artifact: vision
version: 1
status: draft
owner: 产品.李四
reviewers:
  - 架构.王五
  - 开发.赵六
  - 测试.孙七
last-reviewed: 2026-05-16
language: zh-CN
scale: medium
changelog:
  - version: 1
    date: 2026-05-16
    author: 产品.李四
    change: 初稿,覆盖 NLP 指令入口产品愿景
trace:
  upstream:
    - 业务输入：员工工位申请效率提升计划
  downstream:
    - openspec/changes/nlp-command-intake-pm/stories.md
    - openspec/changes/nlp-command-intake-pm/requirements.md
---

# 产品愿景：NLP 指令入口

将员工工位申请从"表单 6 步操作"升级为"一句话自然语言"，引入企业内网 AI 解析能力，目标是降低申请门槛、缩短决策耗时、为后续 AI 协同管理铺路。

## 索引

| ID | 类别 | 标题 | 状态 |
| :--- | :--- | :--- | :--- |
| VISION-001 | problem | 现有工位申请效率低 | draft |
| GOAL-001 | north-star | 申请提交完成率 | draft |
| GOAL-002 | kpi | 平均申请耗时 | draft |
| GOAL-003 | guardrail | 客服工单量 | draft |
| GOAL-099 | failure | 灰度失败回退线 | draft |
| PERSONA-001 | primary | 普通员工 | draft |
| PERSONA-002 | secondary | 行政管理员 | draft |
| PERSONA-099 | anti | 一线维护工人 | draft |
| SCOPE-001 | scope | 一期范围 | draft |
| MILE-001 | milestone | 内部灰度上线 | draft |
| MILE-002 | milestone | 全员灰度上线 | draft |

---

## 1. VISION-* 问题陈述

### VISION-001：现有工位申请效率低

```yaml
id: VISION-001
status: draft
current-state: |
  员工申请工位需登录管理后台,填写楼栋 / 楼层 / 工位类型 / 时段 / 人数 / 用途等 6 步表单,
  平均完成耗时 90 秒以上,跨部门临时协作场景需求强但操作门槛高。
pain-points:
  - 表单流程长,移动端体验差,员工放弃率高
  - 跨楼栋协作场景下,字段填写要回看楼层图,容易输错
  - 行政管理员处理超时申请的兜底工单量持续上升
evidence:
  - source: 后台埋点 2026 Q1
    value: 表单平均耗时 92s,放弃率 38%
    date: 2026-03-31
  - source: 客服工单分析 2026 Q1
    value: 工位申请相关工单 1247 单,占比 21%
    date: 2026-03-31
  - source: 员工调研问卷 2026-04
    value: 87% 员工期望"一句话申请"
    date: 2026-04-15
impact-scope:
  affected-users: 全公司约 1.2 万员工
  business-value: 提升空间利用率 + 释放行政人力 + 为 AI 协同管理打地基
timing: |
  AI 内网部署基础设施已就位 (Dify / Qwen / FunASR 已上线),宪法 §Hard Constraints 明确允许内网 LLM。
  Q2 是空间利用率年度考核窗口,完成 NLP 入口后才能驱动后续推荐 / 统计能力。
cost-of-inaction: |
  保留表单将导致 Q3 空间利用率 KPI 持续下滑,行政人力被占用,
  AI 战略路线图整体延期。
owner: 产品.李四
trace:
  upstream: []
```

---

## 2. GOAL-* 目标与成功指标

### GOAL-001：北极星指标

```yaml
id: GOAL-001
status: draft
type: north-star
metric: seat_apply_completion_rate
data-source: 业务后台埋点 seat.apply.completed
baseline: 0.62
target: ">= 0.85"
window: 90d
owner: 产品.李四
trace:
  upstream:
    - VISION-001
```

### GOAL-002：主要 KPI

```yaml
id: GOAL-002
status: draft
type: kpi
metric: seat_apply_avg_duration_seconds
data-source: 业务后台埋点 seat.apply.duration
baseline: 92
target: "<= 20"
window: 90d
owner: 产品.李四
```

### GOAL-003：Guardrail 指标

```yaml
id: GOAL-003
status: draft
type: guardrail
description: NLP 入口上线后,工位申请相关客服工单量不能恶化。
metric: support_ticket_count_weekly
data-source: 客服系统 / 工单分类 seat_apply_*
baseline: 95
target: "<= 100"
window: 30d
owner: 产品.李四
```

### GOAL-099：失败标准

```yaml
id: GOAL-099
status: draft
type: failure
description: 灰度阶段若 GOAL-001 三周连续低于基线,或 GOAL-003 突破阈值,触发整体回退。
threshold: |
  seat_apply_completion_rate < 0.55 持续 3 周
  OR support_ticket_count_weekly > 110 持续 2 周
```

---

## 3. PERSONA-* 目标用户

### PERSONA-001：普通员工

```yaml
id: PERSONA-001
status: draft
type: primary
role: 普通员工 (研发 / 销售 / 行政等岗位)
scale: 约 1.1 万人,占总用户 90%
typical-work: |
  日常需要在固定 / 共享 / 会议工位之间切换,临时协作场景频繁,移动端使用占比高。
pain-points:
  - 想"一句话搞定"申请,不想找楼层图
  - 经常在通勤 / 会议间隙提交,操作时间窗 < 30 秒
tech-level: 普通,熟悉企业微信 / 钉钉,但不熟工位字典
device: 手机 (60%) / PC (40%)
research-source: 2026-04 员工问卷 + 5 场深访
```

### PERSONA-002：行政管理员

```yaml
id: PERSONA-002
status: draft
type: secondary
role: 园区 / 楼栋行政管理员
scale: 约 30 人,占总用户 < 1%
typical-work: 处理工位异常工单 / 协调跨部门临时申请 / 统计利用率
pain-points:
  - 大量重复性兜底工单消耗时间
  - 跨楼栋协调需要打电话核对字段
tech-level: 高,熟悉后台和工位字典
device: PC (90%) / 手机 (10%)
```

### PERSONA-099：反 persona

```yaml
id: PERSONA-099
status: draft
type: anti
description: |
  一线维护工人 (清洁 / 保安 / 设备维护),不会申请工位,本期不服务。
  另:外部访客也不在本期 NLP 入口范围内。
```

---

## 4. SCOPE-* 范围

### SCOPE-001：一期范围

```yaml
id: SCOPE-001
status: draft
version: v1.0
in-scope:
  - 自然语言文本输入解析为结构化工位申请意图
  - 语音输入 (企业微信内置麦克风) 转写后走相同链路
  - 多轮对话补全 (实体缺失时追问)
  - AI 不可用时降级到表单
  - 解析成功后进入既有表单确认页 (不自动提交)
out-of-scope:
  - 自动审批 / 跳过审批人
  - 跨园区调度建议 (推荐能力在二期)
  - 历史申请数据回填学习
  - 外部访客 / 多租户场景
wont-do:
  - item: 调用公网 LLM 服务
    reason: AGENTS.md §Hard Constraints 禁止
  - item: 在 NLP 链路里采集生物特征 (声纹)
    reason: 不符合合规要求
boundaries:
  vs-previous-version: 不删除现有表单入口,作为永久 fallback。
  vs-next-version: 二期接入推荐能力,需另立 change。
```

---

## 5. MILE-* 业务里程碑

### MILE-001：内部灰度上线

```yaml
id: MILE-001
status: draft
phase: 内部 5% 灰度
date: 2026-07-01
deliverable: NLP 入口对总部 600 名员工开放,3 周观察期
owner: 产品.李四
review-gate: 需求 Review + 设计 Review + 测试报告 approved
external-dependency: AI 服务运维就绪 (Dify / Qwen / FunASR 容量评估)
risk-buffer: 14 天
```

### MILE-002：全员灰度上线

```yaml
id: MILE-002
status: draft
phase: 全员 100%
date: 2026-09-15
deliverable: 全员可用,GOAL-001 / GOAL-002 持续达标
owner: 产品.李四
review-gate: 内部灰度 3 周指标达标 + Guardrail 未恶化
external-dependency: 客服培训完成
risk-buffer: 21 天
```

---

## 关联调研与原型

- 员工调研报告：内部链接 `wiki://research/seat-apply-2026q1`
- 竞品分析（Slack workflow / 飞书审批）：`wiki://research/competitor-seat-2026q1`
- 高保真原型：`figma://aiko-sdd/seat-apply-nlp-v1`（详细原型在 `product-design.md`）

## 禁止

- 不写功能能力（在 `requirements.md`）。
- 不写非功能数字（在 `nfr.md`）。
- 不写 AI 模型方案（在 `ai-spec.md`）。
