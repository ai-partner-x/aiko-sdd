---
schema: spec-driven-l
change-type: l
artifact: tasks
status: draft
owner: 开发.<姓名>
language: zh-CN
trace:
  upstream:
    - proposal.md
    - specs/<capability>/spec.md
    - design.md
change-control:
  ticket-id: <变更单 ID>
  approval-status: pending | approved
---

## 0. 变更单批准

- [ ] 0.1 变更单 <ID> 已 approved
- [ ] 0.2 灰度计划经业务负责人确认

## 1. 准备

- [ ] 1.1 依赖安装 / 环境配置
- [ ] 1.2 mock 数据 / 测试 fixture
- [ ] 1.3 灰度配置 / feature flag
- [ ] 1.4 跨团队协作 kickoff(责任团队齐全)

## 2. 实现

<!-- 按 design.md 数据流顺序;跨 capability 任务必须有责任团队字段 -->

- [ ] 2.1 (团队 A)<模块 1>
- [ ] 2.2 (团队 B)<模块 2>

## 3. 单元 / 集成测试

- [ ] 3.1 happy path scenario
- [ ] 3.2 fallback scenario
- [ ] 3.3 边界条件 scenario
- [ ] 3.4 失败模式枚举 scenario(AI 必含)
- [ ] 3.5 跨 capability 协作 scenario
- [ ] 3.6 多触发条件组合 scenario

## 4. 性能 / 准确率验证

- [ ] 4.1 benchmark 命令 + 阈值断言(引用 ACC-*)
- [ ] 4.2 数据集 + baseline 对比

## 5. 降级验证

- [ ] 5.1 触发降级条件,验证 fallback 路径
- [ ] 5.2 用户感知正确(错误码 / 提示文案)
- [ ] 5.3 GUARD-*.fallback-chain 全部链路验证

## 6. 兼容性 / 回归 / 安全测试

- [ ] 6.1 浏览器 / 设备 / 第三方版本矩阵(REQ-NFR-COMPAT-*)
- [ ] 6.2 安全扫描(REQ-NFR-SEC-*)
- [ ] 6.3 I18N(REQ-NFR-I18N-*,L 档必填)
- [ ] 6.4 A11Y(REQ-NFR-A11Y-*,L 档必填)

## 7. 灰度阶段执行

### 阶段 1(ROLL-001)

- [ ] 7.1.1 灰度切换 + 监控观察
- [ ] 7.1.2 通过判定标准 + 进入阶段 2

### 阶段 2(ROLL-002)

- [ ] 7.2.1 灰度切换 + 监控观察
- [ ] 7.2.2 通过判定标准 + 进入阶段 3

### 阶段 3(ROLL-003)

- [ ] 7.3.1 全量切换 + 监控观察
- [ ] 7.3.2 通过判定标准

## 8. 跨业务线协作验证

- [ ] 8.1 跨 capability 接口冒烟
- [ ] 8.2 错误传播验证
- [ ] 8.3 数据一致性校验

## 9. 回滚演练

- [ ] 9.1 单 capability 回滚演练
- [ ] 9.2 全量回滚演练
- [ ] 9.3 部分回滚演练(灰度阶段 X → Y)

## 10. 上线后监控窗(7 天)

- [ ] 10.1 ALERT-* 阈值未触发
- [ ] 10.2 关键 METRIC-* 在预期范围
- [ ] 10.3 用户反馈通道无重大投诉
- [ ] 10.4 7 天观察窗结束 + 关闭变更单
