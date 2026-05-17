---
id: <change-name>-pm
schema: pm-driven
artifact: risks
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
    - requirements.md
  downstream: []
---

# 假设、依赖与风险：<名称>

本文记录**所有不确定性**及验证 / 缓解方案。产品视角的"做之前可能踩什么坑"。

## 索引

| ID | 类型 | 标题 | 等级 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| ASSUM-001 | assumption | 业务假设 | core | draft |
| DEP-001 | dependency | 关键依赖 | core | draft |
| RISK-001 | value-risk | 价值风险 | extended | draft |

---

## 1. ASSUM-* 假设

### ASSUM-001：<假设描述>

```yaml
id: ASSUM-001
status: draft
type: business                     # business | technical | user-behavior | market
description: <假设内容>             # [core]
confidence: medium                 # high | medium | low
verification:                      # [extended] 中大项目必填
  method: <验证方法,例: 灰度实验 / 用户访谈 / 数据分析>
  by-date: YYYY-MM-DD
  owner: 产品.<姓名>
impact-if-false: <假设不成立的影响>  # [core]
fallback: <假设不成立时的应对>       # [extended]
owner: 产品.<姓名>
trace:
  upstream:
    - VISION-001
```

---

## 2. DEP-* 依赖

### DEP-001：<依赖对象>

```yaml
id: DEP-001
status: draft
type: upstream                     # upstream | third-party | model | data-source | org
target: <依赖对象,例: 工位字典服务 / 企业微信 OAuth / Qwen 推理服务>
owner-team: <负责团队>              # [core]
required-by: <什么时候必须就绪>      # [core]
current-status: <当前进度>          # [core]
contract: <接口或约定的链接>         # [extended]
alternative: <替代方案>             # [extended]
escalation-path: <升级路径>         # [full]
trace:
  upstream:
    - REQ-FN-<...>
```

---

## 3. RISK-* 风险（Marty Cagan 4 类）

### 风险分类

| 类别 | 含义 | 主要负责人 |
| :--- | :--- | :--- |
| value     | 价值风险：用户不会用、解决不了真问题 | 产品 |
| usability | 可用性风险：用户不知道怎么用、用错 | 产品 + 设计 |
| feasibility | 可行性风险：做不出来 / 太慢 / 太贵 | 架构 + 开发 |
| viability | 商业可行性风险：合规 / 品牌 / 收入 / 法务 / 安全 | 产品 + 业务 |

### RISK-001：<风险简述>

```yaml
id: RISK-001
status: draft
category: value                    # [extended] 中大项目必填 4 类完整覆盖
description: <风险描述>             # [core]
probability: medium                # [core] high | medium | low
impact: high                       # [core] high | medium | low
mitigation: <缓解措施>              # [core]
owner: 产品.<姓名>                  # [core]
plan-b: <Plan B 兜底方案>           # [extended]
trigger-metric:                    # [full] 触发该风险的可观测指标
  metric: <指标名>
  threshold: <阈值>
time-window: pre-launch            # [full] pre-launch | post-launch
trace:
  upstream:
    - REQ-FN-<...>
```

### RISK-002：可用性风险示例

```yaml
id: RISK-002
status: draft
category: usability                # 用户不会用 / 用错
description: <例: 用户不知道何时该用自然语言输入>
probability: high
impact: medium
mitigation: <首次使用引导 + 输入示例 + 错误情况下回退表单>
plan-b: <若灰度首周转化 < 30%,默认进表单>
```

### RISK-003：可行性风险示例

```yaml
id: RISK-003
status: draft
category: feasibility              # 做不出来 / 太慢 / 太贵
description: <例: 推理延迟 P95 可能超过 5 秒>
probability: medium
impact: high
mitigation: <压缩 prompt + 模型缓存 + 异步推理>
plan-b: <降级到规则解析>
```

### RISK-004：商业可行性风险示例

```yaml
id: RISK-004
status: draft
category: viability                # 合规 / 法务 / 安全
description: <例: 用户输入可能包含 PII>
probability: high
impact: high
mitigation: <脱敏 + 不出企业内网 + 留存 30 天>
```

---

## 4. 风险时间窗（可选）

> [full] 大项目必填

按"做完之前 / 做完之后"两个时间窗分开追踪：

| 时间窗 | 主要风险 | 监控指标 |
| :--- | :--- | :--- |
| pre-launch | RISK-001, RISK-003 | 模型评估指标 / 灰度准入指标 |
| post-launch | RISK-002, RISK-004 | 用户行为指标 / 客诉率 / 合规审计 |

---

## 禁止

- 不把工程实施风险重复写到 `proposal.md`。本文是**产品视角**风险。
- 不把"目标延期"作为唯一风险（必须覆盖 4 类）。
- 不在本文写技术解决方案细节（缓解措施只写策略，细节放 `design.md` / `adr.md`）。
