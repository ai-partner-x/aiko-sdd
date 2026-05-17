---
id: <change-name>-pm
schema: pm-driven
artifact: nfr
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
    - AGENTS.md
  downstream: []
---

# 非功能目标：<名称>

本文只定义**非功能目标值**。架构实现策略写入 `quality-attributes.md`，测试步骤写入 `test-cases.md`。

按 7 大类组织：

| 大类 | ID 前缀 | 等级 | 内容 |
| :--- | :--- | :--- | :--- |
| Performance | `REQ-NFR-PERF-*` | core | 延迟 / 吞吐 / 并发 / 资源占用 |
| Availability | `REQ-NFR-AVAIL-*` | core | SLA / 降级 / 灾备 / 容错 |
| Security | `REQ-NFR-SEC-*` | core | 认证 / 授权 / 加密 / 合规 / 隐私 |
| Observability | `REQ-NFR-OBS-*` | core | 监控 / 日志 / 告警 / trace / 审计 |
| Compatibility | `REQ-NFR-COMPAT-*` | core | 浏览器 / 设备 / OS / 第三方版本 |
| Internationalization | `REQ-NFR-I18N-*` | full | 语言 / 时区 / 币种 / 编码 |
| Accessibility | `REQ-NFR-A11Y-*` | full | 键盘 / 读屏 / 对比度 / 字号 |

## 索引

| ID | 类别 | 度量 | 目标 | 关联验收 |
| :--- | :--- | :--- | :--- | :--- |
| REQ-NFR-PERF-001 | Performance | parse_latency_p95_ms | <= 5000 ms | ACC-NLP-LATENCY |
| REQ-NFR-AVAIL-001 | Availability | manual_fallback_availability | 1.0 | ACC-NLP-FALLBACK |
| REQ-NFR-SEC-001 | Security | network-boundary | enterprise-internal-only | ACC-SEC-NETWORK |
| REQ-NFR-OBS-001 | Observability | trace-coverage | 100% | ACC-OBS-TRACE |

---

## REQ-NFR-PERF-001：解析延迟预算

```yaml
id: REQ-NFR-PERF-001
category: performance              # [core]
priority: P0
status: draft
owner: 产品.<姓名>
requirements:                      # [core] 关联功能需求
  - REQ-FN-NLP-001
acceptance:                        # [core] 关联验收
  - ACC-NLP-LATENCY
metric: parse_latency_p95_ms       # [core]
target: <= 5000                    # [core]
unit: ms                           # [core]
measurement: benchmark             # [core]
dataset: nlp-1000-labeled          # [core]
baseline: current-manual-form      # [core]
trace:
  upstream:
    - AGENTS.md §Performance Budgets
  downstream: []
```

### 说明

端到端解析链路必须满足 `parse_latency_p95_ms <= 5000`，对齐 AGENTS.md §Performance Budgets。

---

## REQ-NFR-AVAIL-001：手动降级可用性

```yaml
id: REQ-NFR-AVAIL-001
category: availability
priority: P0
status: draft
requirements:
  - REQ-FN-NLP-001
acceptance:
  - ACC-NLP-FALLBACK
metric: manual_fallback_availability
target: "= 1.0"
unit: ratio
measurement: chaos-test            # AI 服务故障注入
dataset: fallback-scenario-suite
baseline: current-manual-form
trace:
  upstream:
    - AGENTS.md §Hard Constraints
```

---

## REQ-NFR-SEC-001：网络边界

```yaml
id: REQ-NFR-SEC-001
category: security
priority: P0
status: draft
requirements:
  - REQ-FN-NLP-001
acceptance:
  - ACC-SEC-NETWORK
metric: external-llm-call-count    # 不调用公网 LLM/API/SaaS
target: "= 0"
unit: count
measurement: network-audit
dataset: production-traffic-7d
baseline: "= 0"
hard-constraint: <AGENTS.md §Hard Constraints "AI 模型与数据不出企业内网">
```

---

## REQ-NFR-OBS-001：trace 覆盖率

```yaml
id: REQ-NFR-OBS-001
category: observability
priority: P0
status: draft
metric: trace-coverage
target: ">= 1.0"
unit: ratio
measurement: trace-id-presence-check
dataset: production-traffic-1d
baseline: 0.85
```

---

## REQ-NFR-COMPAT-001：浏览器兼容

```yaml
id: REQ-NFR-COMPAT-001
category: compatibility
priority: P0
status: draft
metric: browser-support-coverage
target: "Chrome >= 90, Edge >= 90"
unit: version
measurement: cross-browser-test
dataset: e2e-suite
baseline: AGENTS.md §Apps / Platform
```

---

## REQ-NFR-<CATEGORY>-<NEXT>：<下一条非功能目标>

<!-- 按 7 大类组织,补充。 -->

---

## Non-Goals（任何 NFR 章节适用）

- 不在本文定义架构实现策略（那是 `quality-attributes.md`）。
- 不在本文定义测试步骤（那是 `test-cases.md`）。
- 不把目标值复制到 `architecture.md` / `design.md`，下游只能引用 `REQ-NFR-*`。

## 三档字段提示

- **core**：PERF / AVAIL / SEC / OBS 全部 + COMPAT 必填项
- **extended**：COMPAT 完整 + 跨平台一致性
- **full**：I18N + A11Y 两大类
