---
schema: spec-driven-s
change-type: s
artifact: tasks
status: draft
owner: 开发.<姓名>
language: zh-CN
trace:
  upstream:
    - specs/<capability>/spec.md
    - openspec/changes/<pm-change>-pm/acceptance.md
---

## 1. 实现

<!-- 引用 spec scenario 名;实现注释不超过 5 行,超过则升 m 写 design.md -->

- [ ] 1.1 <!-- 任务描述 -->
- [ ] 1.2 <!-- 任务描述 -->

## 2. 验证

- [ ] 2.1 单元测试覆盖 happy path scenario
- [ ] 2.2 集成测试覆盖 fallback / error scenario
- [ ] 2.3 引用 ACC-<指标>:<期望断言>

## 3. 性能 / 准确率验证

<!-- 若 spec 含性能 / 准确率 scenario;引用 PM acceptance 的 ACC- -->

- [ ] 3.1 <!-- benchmark 命令 + 期望阈值 -->

## 4. 降级验证

<!-- AI 项目必填,对应 ACC--FALLBACK + ai-spec GUARD- -->

- [ ] 4.1 <!-- 触发降级条件,验证 fallback 路径可用 -->

## 5. 回滚步骤

- [ ] 5.1 <!-- 一行 git revert 或 ops 命令 -->
