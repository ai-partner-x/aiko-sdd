---
id: add-nlp-intent-slot-pm
schema: pm-driven
artifact: review-log
version: 1
status: ready-to-archive
owner: 产品.示例
language: zh-CN
trace:
  upstream:
    - openspec/changes/add-nlp-intent-slot-pm/.openspec.yaml
---

# 评审日志:楼栋槽位识别(PM 包)

## 1. 起草决策

### 1.1 档位选择:s

按 `docs/agile-tiers.md` 决策树:

- 改动影响外部行为(用户能用新槽位)→ 不是 tech
- 单 capability(nlp-command-intake)→ 不是 m/l
- 不改 NFR 数字(沿用旧延迟与准确率目标)
- 1-2 周完成 → **s 档**

### 1.2 制品选择(按 s 档矩阵)

按 19×5 矩阵 s 档启用规则:

| 制品 | 规则 | 落地 |
| :--- | :--- | :--- |
| requirements.md | ● | 已起草 REQ-FN-NLP-010 |
| acceptance.md | ● | 已起草 ACC-NLP-SLOT-BUILDING / FALLBACK |
| glossary.md | ○ | 已起草 GLOSS-001/002(楼栋别名词典基础) |
| nfr.md | ⚡ 改 NFR 数字时必填 | **未触发**(沿用上游 nfr-command-intake-pm) |
| ai-spec.md | ⚡ 改 AI 能力时必填 | **未触发**(模型不变,只加输入特征) |
| adr.md | ⚡ 引入新依赖时必填 | **未触发**(无新依赖) |
| stories / vision / rollout / risks / product-design | ─ | 不生成 |

### 1.3 SKIPPED-CONDITIONAL 决策

- nfr.md:本次不修改延迟 / 准确率目标值,沿用 nlp-command-intake-pm 已有 REQ-NFR-PERF-* 与 REQ-NFR-AVAIL-001。**SKIPPED-CONDITIONAL,不起草**。
- ai-spec.md:本次复用现有 NLP 模型(Qwen-2.5-14B,见 ADR-001),只增加 building 槽位作为输出字段,不引入新模型 / 数据集 / 评估 / 护栏。**SKIPPED-CONDITIONAL,不起草**。
- adr.md:不引入新选型 / 新依赖。**SKIPPED-CONDITIONAL,不起草**。

## 2. 评审会议

| 日期 | 主题 | 与会 | 结论 |
| :--- | :--- | :--- | :--- |
| 2026-05-15 | 需求初评 | 产品.示例 / 架构.示例 / 开发.示例 / 测试.示例 | 通过,进入开发 |

## 3. 升降档记录

无。

## 4. 归档动作

- [x] tasks(对应开发包 add-nlp-intent-slot/tasks.md)全部勾完
- [x] test-evidence(add-nlp-intent-slot-test/test-evidence.md)已落地全部 verdict=pass
- [x] PM 包内容固化,不再变更
- 状态:ready-to-archive。等开发包归档后,本 PM 包同步归档。
