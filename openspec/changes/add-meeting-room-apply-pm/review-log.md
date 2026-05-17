---
id: add-meeting-room-apply-pm
schema: pm-driven
artifact: review-log
version: 1
status: ready-to-archive
owner: 产品.李四
language: zh-CN
trace:
  upstream:
    - openspec/changes/add-meeting-room-apply-pm/.openspec.yaml
---

# 评审日志:会议室预订意图(PM 包)

## 1. 起草决策

### 1.1 档位选择:s

按 docs/agile-tiers.md 决策树自检:

| 步骤 | 自检 | 结论 |
| :--- | :--- | :--- |
| 1. 改外部行为? | 是(用户能用新意图) | 不是 tech |
| 2. 跨业务线 / 战略级? | 否(NLP 单业务线) | 不是 l |
| 3. 跨子模块 / 调 NFR / 新能力? | 否(沿用 nlp-command-intake 已有 NFR / AI 模型) | 不是 m |
| 4. 1 天内完成且不改 spec? | 否(需新 REQ + ACC + 测试) | 不是 xs |
| 5. 默认 | s |

档位 **s** 确认。

### 1.2 制品选择(s 档矩阵)

| 制品 | 矩阵规则 | 落地 |
| :--- | :--- | :--- |
| requirements.md | ● | 已起草 REQ-FN-NLP-020 |
| acceptance.md | ● | 已起草 ACC-NLP-MEETING-ROOM / -FALLBACK |
| glossary.md | ○ | 沿用 nlp-command-intake-pm/glossary.md(无新术语) |
| nfr.md | ⚡ | **未触发**(沿用上游 nlp-command-intake-pm/nfr.md) |
| ai-spec.md | ⚡ | **未触发**(复用 nlp-command-intake-pm/ai-spec.md MODEL-001) |
| adr.md | ⚡ | **未触发**(无新选型) |
| stories / vision / rollout / risks / product-design | ─ | s 档不生成 |

### 1.3 SKIPPED-CONDITIONAL 决策

- nfr.md:本次不修改延迟 / 准确率目标值,沿用 nlp-command-intake-pm 已有 REQ-NFR-PERF-001(P95 ≤ 5s)与 REQ-NFR-AVAIL-001(fallback)。SKIPPED-CONDITIONAL。
- ai-spec.md:本次不引入新 AI 模型 / 数据集,只增加新意图 + 实体作为现有 MODEL-001 的输出字段。SKIPPED-CONDITIONAL。
- adr.md:不引入新依赖、新选型、新协议。SKIPPED-CONDITIONAL。
- glossary.md:无新术语(room / time / duration 都是已有词汇)。SKIPPED-OPTIONAL。

## 2. 评审会议

| 日期 | 主题 | 与会 | 结论 |
| :--- | :--- | :--- | :--- |
| 2026-05-17 | 需求初评 | 产品.李四 / 架构.王五 / 开发.赵六 / 测试.孙七 | 通过,进入开发 |

## 3. 升降档记录

无。

## 4. AI 硬约束自检

- [x] AI 不可用降级:ACC-NLP-MEETING-ROOM-FALLBACK 已定义
- [x] 不调用公网 LLM:requirements.md non-goals 显式声明
- [x] 不出企业内网:沿用 nlp-command-intake-pm 已有 REQ-NFR-SEC-001 + ai-spec.md MODEL-001 deployment-boundary
- [x] DATA isolation strict:沿用 ai-spec.md DATA-001 nlp-meeting-room-eval-v1 与训练集隔离
- [x] 中文 NFC:沿用 add-nlp-intent-slot 已建立的 NFC 归一化机制

## 5. 归档动作

- [x] requirements / acceptance / review-log 起草完成
- [x] tasks 全勾完(开发包 add-meeting-room-apply/tasks.md)
- [x] test-evidence 全 EV pass(测试包 add-meeting-room-apply-test)
- [x] Aiko 校验 strict 全过
- 状态:ready-to-archive

## 6. Level 2 测试记录

- 2026-05-17 hook 测试通过(本条由 pre-commit hook 校验后入库)
