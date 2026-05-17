---
id: nlp-command-intake
schema: spec-driven-m
artifact: proposal
version: 1
status: draft
owner: 开发.赵六
reviewers:
  - 产品.李四
  - 架构.王五
  - 测试.孙七
last-reviewed: 2026-05-17
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pm/requirements.md
    - openspec/changes/nlp-command-intake-arch/architecture.md
    - openspec/changes/nlp-command-intake-arch/adr.md
  downstream:
    - openspec/changes/nlp-command-intake/specs/nlp-command-intake/spec.md
    - openspec/changes/nlp-command-intake/design.md
    - openspec/changes/nlp-command-intake/tasks.md
---

# 工程提案:NLP 指令入口

## 目标

实现 [nlp-command-intake-pm/requirements.md](../nlp-command-intake-pm/requirements.md) 定义的 NLP 指令入口能力,按 [nlp-command-intake-arch/](../nlp-command-intake-arch/) 给定的架构 + ADR 落地。

## 范围

### 包含

- HTTP 接口 `/api/ai/nlp/parse` 与 `/api/ai/speech/transcribe` 实现
- intake-orchestrator 主流程编排(单轮 + 多轮 + 降级)
- llm-client / asr-client / dict-rpc 三个适配器
- 多轮会话状态(Redis 实现)
- guard-checker 的置信度判定与安全检查
- 全链路 trace + metric 上报

### 不包含

- 推荐能力(独立 capability,后续 change)
- 表单 fallback 自身改造(已有,保留)
- 模型微调(本期使用 Qwen-2.5-14B 直接推理,不微调)

## 影响面

| 维度 | 影响 |
| :--- | :--- |
| 服务 | 新增独立服务 `nlp-command-intake-svc`(K8s deployment) |
| 存储 | Redis 短会话(已有集群,新增 key 前缀)|
| 数据 | 训练 / 评估数据集已在 PM 包 DATA-001 定义 |
| 外部依赖 | 内网 Dify + vLLM(算法平台已就绪)、内网 FunASR、seat-dictionary-service |
| 前端 | 企业微信 H5 工位申请页加 NLP 输入入口(独立 PR) |
| 接入方 | 行政管理控制台需要消费 metric / trace,看板独立 PR |

## 实施风险(工程视角)

> 产品视角风险归 [risks.md](../nlp-command-intake-pm/risks.md);本节只写工程实施风险。

- **GPU 资源争用**:与其他 AI 任务共用 GPU 集群,峰值时段可能延迟波动
  - 缓解:K8s ResourceQuota 预留 30%,触发预警立即扩容
- **多轮会话状态丢失**:Redis 副本切换时极小概率丢会话
  - 缓解:90s 短会话窗口,丢失后用户最多重输一次
- **字典更新延迟**:本地缓存 5 min TTL
  - 缓解:字典服务方主动 broadcast 失效;期间由 multi-turn 兜底
- **vLLM 平台升级窗口**:平台升级期间 NLP 不可用
  - 缓解:升级窗口前提前公告,降级路径全面验证

## 与上游契合检查

| 上游 ID | 落地策略 |
| :--- | :--- |
| REQ-FN-NLP-001..004 | specs/ 下 EARS + Scenario 完整契约 |
| REQ-NFR-PERF-001/002 | design.md 子调用预算 + 监控仪表盘 |
| REQ-NFR-SEC-001/002 | NetworkPolicy + PII mask + 审计日志 |
| ACC-NLP-FALLBACK | 多级降级链(architecture.md ARCH-004) |
| GUARD-001 | guard-checker 组件实现完整 fallback-chain |
| ADR-001(LLM 选型) | llm-client 集成 Dify Workflow + Qwen-2.5-14B |
| ADR-002(Redis 状态) | multi-turn-state-store 用 Redis |
| ADR-003(FunASR) | asr-client 调内网 FunASR |
| ADR-004(字典缓存) | dict-cache LRU + 5 min TTL + RPC 兜底 |

## 工期估算

- 单轮文本解析 + dict 回查:5 工作日
- 多轮补全状态机 + Redis 集成:4 工作日
- 语音转写集成:3 工作日
- guard-checker + 降级链:3 工作日
- 全链路 trace / metric / log:2 工作日
- 联调 + 自测 + 性能压测:5 工作日
- E2E + chaos test 配合 test 包:5 工作日
- 灰度准备 + 文档:3 工作日

合计约 **30 工作日**(单人 6 周;含一名后端 + 半 FTE 算法 + 半 FTE 前端联调)。

## 验收挂钩

完工 = 全部 ACC-* 通过 + test-evidence.md 已落 + tasks 全勾完。

## 禁止

- 不复述需求事实(只引 ID)
- 不重写架构正文(只引 ARCH-* / ADR-*)
- 不写代码细节(归 design.md / tasks.md)
