---
id: announcement
schema: prd-driven
change-type: m
scale: medium
status: draft
owner: 产品.示例
prototype: ./prototype          # 原型工程（html / react / vue），独立目录
---

# PRD · 站内公告

> 一份整体 PRD。原型见 [`./prototype`](./prototype)。下游架构/开发/测试通过本文的 `REQ-*` / `ACC-*` 引用，不重写。

## 1. 背景与目标

**VISION-001** 运营需要把版本更新、活动、风控等关键信息触达在线用户，目前只能靠站外渠道（邮件/IM），触达滞后、打开率低、无法确认用户是否看过；缺一个站内的、可量化已读的公告通道。

**GOAL-001 北极星**：公告已读率（announcement_read_rate）≥ **0.8**（基线 0.4，统计窗口=上线后 4 周）。
- metric=`announcement_read_rate` ｜ baseline=`0.4` ｜ target=`">= 0.8"` ｜ window=上线后 4 周
- Guardrail：公告服务故障不得拖累主业务（见 ACC-ANN-FALLBACK）｜ 失败标准：已读率 < 0.6 或公告故障引发主业务可用性下降

## 2. 用户与场景

- **PERSONA-001 运营**（主）：发布/管理公告，圈定目标人群，关注触达与已读率。
- **PERSONA-002 用户**（次）：在站内被动接收公告，查看并消化信息。

**SCEN-001 主路径 发布→查看→已读**：运营填写标题/正文/生效时间/目标人群并发布 → 在线用户在公告中心看到列表（未读优先、未读高亮）→ 点开详情阅读 → 标记/自动已读。交互见 [`./prototype`](./prototype)。
**SCEN-002 异常（降级）**：公告服务不可用 → 公告区域降级（隐藏/占位提示），主业务页面与功能不受影响。原型见 [`./prototype`](./prototype)。

## 3. 功能需求

### REQ-FN-ANN-001 运营发布公告 · `P0`
运营可创建并发布公告，字段含**标题、正文、生效时间、目标人群**；发布后对命中人群的在线用户可见。
验收 → **ACC-ANN-001** ｜ 非目标：不含富文本审批流、不含 A/B 投放

### REQ-FN-ANN-002 用户查看公告列表 · `P0`
用户在公告中心查看面向自己的公告列表，**未读优先**排序、未读项视觉高亮，可进入详情。
验收 → **ACC-ANN-002**

### REQ-FN-ANN-003 标记已读 · `P0`
用户查看公告后可标记已读（或满足规则自动已读），已读状态持久化、跨设备一致、不重复计数。
验收 → **ACC-ANN-003**

## 4. 非功能需求

| ID | 类别 | 目标 | 验收 |
|---|---|---|---|
| **REQ-NFR-PERF-001** | 性能 | 公告列表加载 P95 ≤ 1000ms | ACC-ANN-PERF |
| **REQ-NFR-AVAIL-001** | 可用性 | 公告服务降级时主业务不受影响 | ACC-ANN-FALLBACK |

## 5. 验收门禁

> 下游 spec / test 只信任这里的 `ACC-*`，每条是可断言判据。

- **ACC-ANN-001** 发布成功 ← REQ-FN-ANN-001
  `announcement_publish_success_rate == 1.0 且 公告对命中人群在线用户可见`（例：运营发布「系统维护通知」目标人群=全体 → 命中用户列表出现该公告）
- **ACC-ANN-002** 列表未读优先 ← REQ-FN-ANN-002
  `list 顶部均为 unread 且 unread 项标记 highlighted==true`（例：3 未读 2 已读 → 未读排前且高亮）
- **ACC-ANN-003** 标记已读 ← REQ-FN-ANN-003
  `mark_read 后 read_status == "read" 且重复标记 read_count 不增长（幂等）`
- **ACC-ANN-PERF** 列表性能 ← REQ-FN-ANN-002, REQ-NFR-PERF-001
  `list_latency_p95_ms <= 1000`
- **ACC-ANN-FALLBACK** 降级隔离 ← REQ-NFR-AVAIL-001
  `公告服务宕机时 main_business_available == true 且公告区域降级展示（不报错阻断页面）`

## 6. 术语

- **GLOSS-001 公告**（Announcement）：运营发布、面向站内用户触达关键信息的一条内容，含标题/正文/生效时间/目标人群。
- **GLOSS-002 已读状态**（Read Status）：某用户对某条公告是否已阅读的持久化状态，取值 unread/read，幂等更新、跨设备一致。

## 7. 上线（精简）

- **灰度** `ROLL-001`：内部运营 → 部分人群 → 全量；开关 `announcement.enabled`
- **告警** `ALERT-001`：已读率 < 0.6 或公告服务降级率 > 1% → 运营 + SRE
- **回滚** `SOP-001`：关 `announcement.enabled`，公告区域降级占位 → 确认主业务无影响 → 通知运营
