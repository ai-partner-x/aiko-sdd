---
id: add-meeting-room-apply-test
schema: test-driven
artifact: review-log
status: ready-to-archive
owner: 测试.孙七
language: zh-CN
trace:
  upstream:
    - openspec/changes/add-meeting-room-apply-test/.openspec.yaml
---

# 评审日志:会议室预订意图(测试包)

## 1. 起草决策

按 test-driven schema:test-cases ● + test-evidence ○(s 档选填,本样板起草)。

5 个 TC 覆盖:2 happy(完整 / 多轮)+ 2 fallback(低置信度 / AI 超时)+ 1 回归(不破坏 seat_*)。

每个 TC 对应一个 EV(实测),形成完整 ACC ← TC ← EV 三段链路。

## 2. 实施过程要点

### 2.1 回归 EV-MR-105 是关键

加新意图最大风险是"破坏旧意图准确率"。EV-MR-105 用 seat-eval-v1 做回归,确认 seat_* 三类全部不下降,且因 few-shot 示例间接提升。这条 EV 让上线决策有底。

### 2.2 EV-MR-AGGREGATE 解释 purpose 低 F1

purpose 实体 F1 0.78 低于其他实体,但已在 EV 里说明:purpose 用户表达多样,且本 ACC 主指标是 intent_accuracy 与 entity_f1 整体值,不强制单实体级。

## 3. 评审会议

| 日期 | 主题 | 与会 | 结论 |
| :--- | :--- | :--- | :--- |
| 2026-05-17 | 测试用例 review(合并到开发 review) | 产品.李四 / 开发.赵六 / 测试.孙七 | 通过 |
| 2026-05-17 | 测试证据 review | 开发.赵六 / 测试.孙七 | 通过,可归档 |

## 4. 升降档记录

无。

## 5. 归档动作

- [x] 全部 EV verdict=pass
- [x] CI run-id 留痕(ci-run-9901..9905)
- [x] trace_id 留痕
- [x] 回归测试通过(seat_* 不下降)
- 状态:ready-to-archive
