---
id: <change-name>-test
schema: test-driven
change-type: <s|tech|m|l>
status: draft
owner: 测试.<姓名>
trace:
  upstream:
    - openspec/changes/<feature>-pd/prd.md
    - openspec/changes/<feature>/specs/<capability>/spec.md
---

# 测试 · <名称>

## 1 测试用例
### TC-<MOD>-001 <名>
- trace: ACC-<…>（或 spec Scenario 名）
- 类型/执行方式：e2e / api / 手动
- 前置：<…>
- 步骤：操作 → 预期
- 脚本：tests/...

## 2 测试证据
| ACC | TC | 结果 | 实测值 | 证据 |
| :-- | :-- | :-- | :-- | :-- |
| ACC-<…> | TC-<…> | pass | <实测> | <链接> |
