---
id: add-nlp-intent-slot-test
schema: test-driven
artifact: review-log
status: ready-to-archive
owner: 测试.示例
language: zh-CN
trace:
  upstream:
    - openspec/changes/add-nlp-intent-slot-test/.openspec.yaml
---

# 评审日志:楼栋槽位识别(测试包)

## 1. 起草决策

### 1.1 制品选择(按 s 档 test-driven schema)

| 制品 | 规则 | 落地 |
| :--- | :--- | :--- |
| test-cases.md | ● | 已起草 4 个 TC(2 happy / 1 fallback / 1 NFC) |
| test-evidence.md | ○ | s 档选填,本样板**起草**作为完工流程参考 |

### 1.2 SKIPPED-OPTIONAL 决策

s 档矩阵 test-evidence 为 ○ 选填。本 change 起草是为了:

- 给团队展示完整 s 档完工流程(让 quickstart.md 引用本样板)
- 配合 pre-archive Validator 的 s 档行为(test-evidence 存在则要求非空,本 sample 内容齐全)

如果团队后续偏好 s 档跳过 test-evidence,直接删除即可,不会触发 ERROR。

## 2. 实施过程要点

### 2.1 4 个 TC 全部 pass

详见 test-evidence.md。整体 4/4,准确率 0.945(高于 0.92 门槛),fallback 1.0 全过。

### 2.2 与 PM acceptance 联动

每个 TC 通过 trace.upstream 引用对应 ACC,EV(实测)再通过 related-acc 回引 ACC。
形成完整 ACC ← TC ← EV 三段链路,可被 trace Validator 项目级 ID 兜底校验。

## 3. 评审会议

| 日期 | 主题 | 与会 | 结论 |
| :--- | :--- | :--- | :--- |
| 2026-05-16 | 测试用例 review(合并到开发 review) | 产品.示例 / 开发.示例 / 测试.示例 | 通过 |
| 2026-05-17 | 测试证据 review | 开发.示例 / 测试.示例 | 通过,可归档 |

## 4. 升降档记录

无。

## 5. 归档动作

- [x] 全部 EV verdict=pass
- [x] 实际 CI run-id 留痕(ci-run-3422..3425)
- [x] trace_id 留痕(可追溯回放)
- 状态:ready-to-archive
