---
id: nlp-command-intake-arch
schema: arch-driven
artifact: review-log
version: 1
status: draft
owner: 架构.王五
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-arch/.openspec.yaml
---

# 评审日志:NLP 指令入口(架构包)

## 1. 起草决策

### 1.1 quality-attributes.md(矩阵 m 档 ○ 选填)

- 决策:**起草**。本 change 作为 m 档全链路样板,虽然矩阵 m 档为 ○ 选填,
  仍补一份完整 QA-PERF/AVAIL/SEC/OBS 清单作为团队学习参考。
- 决策时间:2026-05-17
- 决策人:架构.王五

## 2. 4 个 ADR 决策摘要

| ADR | 决策 | 取舍 |
| :--- | :--- | :--- |
| ADR-001 | NLP 解析:内网 LLM(Qwen-2.5-14B + Dify) | 接受推理成本高;先快速上线,4 周后视情况评估方案 B 微调 |
| ADR-002 | 多轮会话状态:Redis | 选企业现有集群,无新依赖;90s 短会话压力可忽略 |
| ADR-003 | 语音转写:内网 FunASR | 中文 CER 优于 Whisper;现有 GPU 集群足够 |
| ADR-004 | 字典访问:本地 LRU + RPC 兜底 | 接受 5 min 一致性窗口;字典更新主动 broadcast 缓解 |

## 3. 上游契合检查

| 上游 | 落地点 |
| :--- | :--- |
| nlp-command-intake-pm/requirements.md REQ-FN-NLP-001..004 | architecture.md ARCH-001..006 |
| nlp-command-intake-pm/nfr.md REQ-NFR-PERF-* / SEC-* / OBS-* | quality-attributes.md QA-* |
| nlp-command-intake-pm/ai-spec.md MODEL-001/002 / GUARD-001 | adr.md ADR-001/003,architecture.md ARCH-004 |

## 4. 升降档记录

无。本 change 自始为 m 档,未发生升降。

## 5. 后续行动

- [ ] 同步给开发包 nlp-command-intake/design.md(已落地)
- [ ] ADR-001 上线 4 周后 revisit:评估推理成本 / 延迟,决定是否启动 ADR-001-v2 方案 B 微调
