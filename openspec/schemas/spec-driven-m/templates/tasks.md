---
schema: spec-driven-m
change-type: m
artifact: tasks
status: draft
owner: 开发.<姓名>
language: zh-CN
trace:
  upstream:
    - proposal.md
    - specs/<capability>/spec.md
    - design.md
---

## 1. 准备

- [ ] 1.1 依赖安装 / 环境配置
- [ ] 1.2 mock 数据 / 测试 fixture
- [ ] 1.3 灰度配置 / feature flag

## 2. 实现

<!-- 按 design.md 数据流顺序 -->

- [ ] 2.1 <模块 1>
- [ ] 2.2 <模块 2>

## 3. 单元 / 集成测试

- [ ] 3.1 happy path scenario 单元测试
- [ ] 3.2 fallback scenario 单元测试
- [ ] 3.3 跨服务集成测试

## 4. 性能 / 准确率验证

<!-- 引用 PM acceptance ACC-* 阈值 -->

- [ ] 4.1 benchmark 命令 + 阈值断言
- [ ] 4.2 数据集 + baseline 对比

## 5. 降级验证

<!-- 引用 ACC-*-FALLBACK + ai-spec GUARD-*(若 AI) -->

- [ ] 5.1 触发降级条件,验证 fallback 路径
- [ ] 5.2 用户感知正确(错误码 / 提示文案)

## 6. 兼容性 / 回归测试

- [ ] 6.1 引用 PM nfr.md REQ-NFR-COMPAT-*
- [ ] 6.2 浏览器 / 设备 / 第三方版本矩阵

## 7. 灰度与监控

<!-- 引用 PM rollout.md -->

- [ ] 7.1 灰度配置 + ROLL-* 阶段切换
- [ ] 7.2 监控埋点 METRIC-* 校验
- [ ] 7.3 告警 ALERT-* 阈值与接收人校验

## 8. 回滚演练

- [ ] 8.1 stage 真实回滚一次
- [ ] 8.2 引用 design.md 回滚步骤,验证标准全过
