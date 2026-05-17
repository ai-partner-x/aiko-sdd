---
id: nlp-command-intake
schema: spec-driven-m
artifact: tasks
version: 1
status: draft
owner: 开发.赵六
reviewers:
  - 架构.王五
  - 测试.孙七
last-reviewed: 2026-05-17
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake/proposal.md
    - openspec/changes/nlp-command-intake/specs/nlp-command-intake/spec.md
    - openspec/changes/nlp-command-intake/design.md
---

# 实施任务清单:NLP 指令入口

按主流程依赖排序。每个 task 含验收检查项,跑通才能勾 `- [x]`。

## 1. 项目骨架与脚手架

- [x] 1.1 新建 spring-boot 服务 `nlp-command-intake-svc`
  - 验收:`./gradlew bootRun` 启动 + `/actuator/health` 200
- [x] 1.2 引入 OpenTelemetry SDK + 日志框架
  - 验收:`/actuator/health` 调用产出 OTel span
- [x] 1.3 配置 K8s NetworkPolicy 出向白名单(infra/NetworkPolicy.yaml)
  - 验收:测试环境部署后 curl public.url 应被拒
- [x] 1.4 引入 PII mask 中间件 + 默认开启
  - 验收:写测试覆盖手机号 / 邮箱 / 工号三类

## 2. LLM 适配器(ADR-001)

- [x] 2.1 实现 `LlmClient.parse()` 调 Dify Workflow
  - 验收:本地 mock + 集成测试,响应解析为 NlpParseResponse
- [x] 2.2 加 timeout 8s + 0 重试 + 熔断 5 失败 / 30s 半开
  - 验收:用 Toxiproxy 注入超时,触发熔断
- [x] 2.3 实现 `PromptTemplates`(Few-shot 中文示例)
  - 验收:对 100 条 dev 集运行,准确率 ≥ 0.88

## 3. ASR 适配器(ADR-003)

- [x] 3.1 实现 `AsrClient.transcribe()` 调内网 FunASR
  - 验收:30s wav 输入 P95 ≤ 3000 ms
- [x] 3.2 加 timeout 8s + 1 次重试
  - 验收:超时 + 重试日志可见
- [x] 3.3 实现 confidence < 0.7 的低质提示
  - 验收:噪声样本返回 transcriptQuality=low

## 4. 字典回查(ADR-004)

- [x] 4.1 实现 `DictRpc` 客户端,timeout 2s,retry 1
  - 验收:连通字典服务 + 别名映射测试
- [x] 4.2 实现 `DictCache`(本地 LRU 2000 条 + 5 min TTL)
  - 验收:命中率统计 + 缓存失效广播订阅

## 5. 多轮会话(ADR-002)

- [x] 5.1 实现 `MultiTurnStateMachine`(3 轮 / 90s)
  - 验收:覆盖 `spec.md` 的 4 个 multi-turn Scenario
- [x] 5.2 实现 `RedisSessionStore`
  - 验收:跨副本读写 + TTL 自动清理
- [x] 5.3 实现"用户主动取消"释放会话
  - 验收:取消后 Redis 内 key 立即删除

## 6. 编排与降级(GUARD-001)

- [x] 6.1 实现 `IntakeOrchestrator.parseSingleTurn()`
  - 验收:端到端 P95 ≤ 5000 ms(本地压测 100 并发)
- [x] 6.2 实现 `GuardChecker`(置信度三档 + 安全检查)
  - 验收:覆盖 GUARD-001 的全部 5 类失败模式
- [x] 6.3 实现 `FallbackDispatcher`(5 类 fallback 路径)
  - 验收:覆盖 ACC-NLP-FALLBACK chaos-test 全部场景

## 7. HTTP 控制器

- [x] 7.1 实现 `NlpController` POST /api/ai/nlp/parse
  - 验收:OpenAPI / 集成测试 + 错误码全覆盖
- [x] 7.2 实现 `SpeechController` POST /api/ai/speech/transcribe
  - 验收:OpenAPI / 多种 audio 格式

## 8. 可观测性

- [x] 8.1 实现 `TraceEmitter`(X-Trace-Id 注入与透传)
  - 验收:trace_id 全链路透传,sampling 1.0
- [x] 8.2 实现 `MetricEmitter`(METRIC-001/002/003)
  - 验收:仪表盘 3 类 metric 实时可见
- [x] 8.3 实现 `AuditLogger`(PII mask + 90d 保留)
  - 验收:含 trace_id / model-version / decision-path

## 9. 性能与可靠性测试

- [x] 9.1 100 并发压测,验证 P95 ≤ 5000 ms
  - 验收:test-cases.md TC-NLP-PERF-001
- [x] 9.2 chaos-test 注入 5 类故障,fallback_path_pass_rate == 1.0
  - 验收:test-cases.md TC-NLP-FALLBACK-* 全过
- [x] 9.3 网络审计 7 天 external_llm_call_count == 0
  - 验收:test-cases.md TC-SEC-NETWORK-001
- [x] 9.4 trace 覆盖率 1.0
  - 验收:test-cases.md TC-OBS-TRACE-001

## 10. 上线准备

- [x] 10.1 写发布文档(部署清单 / 配置项 / 回滚步骤)
  - 验收:运维 review 通过
- [x] 10.2 配置 ALERT-001/002/003(rollout.md 的告警)
  - 验收:模拟阈值触发 + 通知到 oncall
- [x] 10.3 灰度内部 5%(stage 1)
  - 验收:rollout.md ROLL-001 stage 1 gate 通过

## 关联 ACC 完整 checklist

完工时这些 ACC 必须全过(纸面验收 → 实测证据):

| ACC | 待 test-evidence.md 标记 |
| :--- | :--- |
| ACC-NLP-LATENCY | 1000 样本 P95 ≤ 5000 ms |
| ACC-NLP-ACCURACY | nlp-eval-v1 整体 ≥ 0.90,类别级达标 |
| ACC-NLP-FALLBACK | 5 类故障 100% 降级 |
| ACC-NLP-MULTI-TURN | scenario-suite ≥ 0.80 |
| ACC-SEC-NETWORK | 7d 审计 = 0 |
| ACC-OBS-TRACE | trace 1.0 / metric 1.0 |

## 禁止

- 不引入新需求(归上游 PM 包)
- 不新增 ACC(归 acceptance.md)
- 不改 ADR 结论(改了开 ADR-XXX-v2)
