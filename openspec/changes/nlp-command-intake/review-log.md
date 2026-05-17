---
id: nlp-command-intake
schema: spec-driven-m
artifact: review-log
version: 1
status: draft
owner: 开发.赵六
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake/.openspec.yaml
---

# 评审日志:NLP 指令入口(开发包)

## 1. 起草决策

### 1.1 specs Scenario 覆盖

按 docs/agile-tiers.md m 档矩阵,specs 必填(●)。已起草 8 个 Requirement + 23 个 Scenario,覆盖:

- 文本解析(成功 / 截断 / 空 / 不可识别 4 个 Scenario)
- 语音转写(成功 / 低置信 / 超长 3 个)
- 字典回查(命中 / 别名 / 未命中 / 超时 4 个)
- 多轮补全(成功 / 3 轮 / 90s 超时 / 取消 4 个)
- 降级(LLM 超时 / 5xx / 熔断 3 个)
- 公网 LLM 禁用(网络审计 / CI 拦截 2 个)
- 可观测(trace 注入 / 透传 / metric 异步 3 个)

## 2. 豁免与备注

### 2.1 design.md 中文字符比例 25%

- 触发:Aiko language Validator 报 INFO,design.md 中文比例 < 30% 阈值。
- 豁免理由:本制品按 SSoT 应该写"capability 内部实现",含大量:
  - 模块树(英文路径)
  - Java 类签名 / 伪代码
  - YAML 配置块(字段名英文)
  - HTTP 请求 / 响应 JSON 样例
  - 错误码常量
- AGENTS.md §1 §「允许保留英文(不算违规)」明确允许 yaml key / 字段名 / 路径 / 代码块 / 错误码等英文。
- 处理:**接受 INFO**,不强制中文化。注释与说明性段落已尽量中文。
- 决策时间:2026-05-17
- 决策人:开发.赵六

## 3. 上游契合检查

| 上游 | 落地点 |
| :--- | :--- |
| nlp-command-intake-pm/requirements.md REQ-FN-NLP-001..004 | specs/ 完整 EARS + Scenario 契约 |
| nlp-command-intake-pm/acceptance.md ACC-NLP-* | tasks 完工 ACC checklist |
| nlp-command-intake-pm/ai-spec.md GUARD-001 | guard-checker 组件 + design.md §3.1 / §4.1 |
| nlp-command-intake-arch/architecture.md ARCH-001..006 | design.md 模块结构 / 流程对应 |
| nlp-command-intake-arch/adr.md ADR-001..004 | design.md §1 模块结构 + §6 配置 |

## 4. 升降档记录

无。本 change 自始为 m 档,未发生升降。

## 5. 后续行动

- [ ] 实施 tasks.md 全部 task,逐项跑通验收
- [ ] 完成后跑 chaos-test 验证全部 fallback 场景
- [ ] 性能压测填 test-evidence.md EV-PERF-001
- [ ] 网络审计 7 天填 EV-SEC-001
- [ ] 全部 EV 通过 + 灰度阶段 1 通过后归档
