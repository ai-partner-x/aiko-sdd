---
schema: spec-driven-xs
change-type: xs
artifact: tasks
status: draft
owner: 开发.<姓名>
language: zh-CN
trace:
  upstream: []
---

## 改动摘要

<!-- 1-3 句话:改了哪个文件 / 哪个配置 / 哪行代码 -->

## 触发原因

<!-- 引用 issue / 告警 / 日志链接,说明为什么必须改 -->

## 影响范围

- [ ] 是否引入新依赖? <!-- 是 → 升档到 s -->
- [ ] 是否改动外部行为契约? <!-- 是 → 升档到 s -->
- [ ] 是否改动接口签名? <!-- 是 → 升档到 s -->
- [ ] 是否触及 AI / NFR 数字? <!-- 是 → 升档到 s 或 m -->

任一项命中,**作废本 change,改用 spec-driven-s 或更高档位**。

## AGENTS.md 硬约束自检

- [ ] 不引入公网 LLM / API / SaaS 调用
- [ ] 不破坏 AI 降级路径
- [ ] 不引入 enterprise-internal-only 之外的网络边界
- [ ] 中文匹配仍走 UTF-8 NFC

## 1. 改动

- [ ] 1.1 <!-- 具体改动描述 -->

## 2. 验证

- [ ] 2.1 <!-- 自测步骤 -->
- [ ] 2.2 <!-- AI 项目: fallback / 降级路径仍可用 -->

## 3. 回滚

- [ ] 3.1 <!-- 一行可执行命令 -->
