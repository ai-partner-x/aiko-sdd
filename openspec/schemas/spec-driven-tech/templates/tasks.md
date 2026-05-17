---
schema: spec-driven-tech
change-type: tech
artifact: tasks
status: draft
owner: 开发.<姓名>
language: zh-CN
trace:
  upstream:
    - design.md
    - adr.md#ADR-<NNN>
---

## 1. 演练(必须先于生产)

- [ ] 1.1 stage 环境演练 + 记录链接
- [ ] 1.2 pre-prod 环境演练 + 记录链接
- [ ] 1.3 演练发现问题已回填到 design.md / adr.md

## 2. 实施

<!-- 按灰度顺序排列,引用 design.md 迁移步骤 -->

- [ ] 2.1 <步骤>
- [ ] 2.2 <步骤>

## 3. 验证

- [ ] 3.1 兼容性矩阵全部通过(参 design.md)
- [ ] 3.2 关键 metric 在可接受范围
- [ ] 3.3 关键业务路径冒烟通过

## 4. AI 降级验证

<!-- 若改动涉及 AI 模型 / 服务 -->

- [ ] 4.1 fallback 路径(手动 / 缓存 / 兜底)仍可用
- [ ] 4.2 降级触发条件未变化

## 5. 回滚演练

- [ ] 5.1 在 stage 真实回滚一次
- [ ] 5.2 回滚验证标准全部通过

## 6. 生产回滚预案(待用,不勾选)

- 6.1 <一行 git / ops 命令>
- 6.2 <监控触发回滚的指标阈值>
