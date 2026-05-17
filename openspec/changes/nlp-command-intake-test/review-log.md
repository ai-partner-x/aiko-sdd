---
id: nlp-command-intake-test
schema: test-driven
artifact: review-log
version: 1
status: draft
owner: 测试.孙七
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-test/.openspec.yaml
---

# 评审日志:NLP 指令入口(测试包)

## 1. 起草决策

### 1.1 test-evidence.md 当前为骨架(EV-* verdict=pending)

- 现状:全部 EV verdict=pending,内容为模板 + 字段占位。
- 原因:本 change 仍在开发阶段,实测证据须等 nlp-command-intake 开发完成 + 灰度验证后填写。
- 触发归档前完整性检查时(`AIKO_PRE_ARCHIVE=1`),pre-archive Validator 会因 test-evidence 字符数 < 阈值而报 ERROR(预期)。
  开发完成后填齐实测结果即可通过。

## 2. 测试范围与上游契合

| ACC | TC | 数据集 |
| :--- | :--- | :--- |
| ACC-NLP-LATENCY | TC-NLP-PERF-001 | nlp-1000-labeled |
| ACC-NLP-ACCURACY | TC-NLP-ACC-001 | nlp-eval-v1 |
| ACC-NLP-FALLBACK | TC-NLP-FALLBACK-001..005 | chaos-suite |
| ACC-NLP-MULTI-TURN | TC-NLP-MT-001..004 | multi-turn-scenario-suite |
| ACC-SEC-NETWORK | TC-SEC-NETWORK-001 | production-traffic-7d |
| ACC-OBS-TRACE | TC-OBS-TRACE-001 | production-traffic-1d |

## 3. 升降档记录

无。本 change 自始为 m 档,未发生升降。

## 4. 后续行动

- [ ] 配合 nlp-command-intake 开发,跑 PR 集成测试套
- [ ] 灰度 stage 1 完成后跑 7d 网络审计 + nightly 性能 + 周 chaos
- [ ] 全部 EV verdict=pass 后归档
