---
id: nlp-command-intake-pm
schema: pm-driven
artifact: review-log
version: 1
status: draft
owner: 产品.李四
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pm/.openspec.yaml
---

# 评审日志：NLP 指令入口

本文件记录本 change 的评审决策、触发条件确认、豁免理由与升降档操作。
任何 `SKIPPED-CONDITIONAL` / `SKIPPED-OPTIONAL` / 升降档动作都必须在此留痕。

---

## 1. 触发条件确认

### 1.1 ai-spec.md(矩阵 m 档 ⚡ 触发条件式必填)

- 触发条件:本 change 引入或修改 AI / ML / LLM / RAG 能力。
- 实际状态:**触发成立**。本 change 通过 NLP 引擎(意图识别 + 实体抽取)解析自然语言指令,属于 AI 能力,因此 ai-spec.md 已起草。
- 决策:**保留 ai-spec.md**,Aiko Validator 报的 INFO 已确认是预期行为。
- 决策时间:2026-05-16
- 决策人:产品.李四

### 1.2 nfr.md(矩阵 m 档 ● 必填)

- 决策:**已起草**,含 5 类 11 项 NFR(性能 5 / 可用性 1 / 安全 2 / 可观测性 2 / 兼容性 1)。
- 项目级硬约束覆盖情况(AGENTS.md §0 §Hard Constraints):
  - 指令解析延迟 P95 ≤ 5 s → REQ-NFR-PERF-001 ✅
  - 工位查询/匹配延迟 P95 ≤ 3 s → REQ-NFR-PERF-003 ✅
  - 统计汇总耗时 < 1 min → REQ-NFR-PERF-004 ✅
  - 意图识别准确率 ≥ 90% → 本 change 不直接给定 metric,通过 ACC-NLP-ACCURACY 间接覆盖(详见 §2.2 豁免)
  - 推荐准确率 ≥ 95% → REQ-NFR-PERF-005 ✅(本 change 仅承诺 SLA,实际推荐 capability 由后续 change 实现)

---

## 2. 豁免与备注

### 2.1 stories.md / rollout.md 中文字符比例豁免

- Aiko language Validator 提示:
  - stories.md 中文字符比例约 28%
  - rollout.md 中文字符比例约 29%
- 豁免理由:
  - 两份制品大量使用 yaml block 装载结构化字段(metric / threshold / scope / receivers / 命名 ID 等)。
  - 字段名(`parse_latency_p95_ms` / `seat_apply.nlp_parse_invoked` / `oncall@aiko-sdd` 等)按 AGENTS.md §1 §「允许保留英文(不算违规)」清单,不应中文化。
  - Markdown 表格头(`ID / 类型 / 标题 / 等级 / 状态` 等)虽是中文,但占比小;表体多为 ID 引用与状态枚举,英文占比自然偏高。
- 处理方式:**接受 INFO 提示**,不做强制中文化。该 INFO 仅为提醒,不是违规。
- 决策时间:2026-05-16
- 决策人:产品.李四

### 2.2 意图识别准确率 metric 落点

- 项目级硬约束 "意图识别准确率 ≥ 0.90" 在本 change 的 nfr.md 未直接写为 `intent_accuracy >= 0.90` metric。
- 落点:已在 acceptance.md 的 ACC-NLP-ACCURACY 中以验收门禁形式覆盖(测试时按 nlp-eval-v1 数据集运行,门槛 ≥ 0.90)。
- 豁免理由:意图识别属于"质量"而非"性能",更适合在验收门禁中体现,而非 NFR 性能字段。
- 后续:Aiko perf-budget Validator 当前对此 metric 报 WARNING(项目级硬约束未机器化),已在 §2.2 解释。如团队希望 Validator 静默,可在后续批次扩展 perf-budget 让其识别 acceptance.md 中的等价覆盖。

### 2.3 REQ-NFR-COMPAT-001 浏览器兼容性 acceptance 关联

- 历史:Aiko nfr-acceptance-coverage Validator 提示 REQ-NFR-COMPAT-001 缺非空 acceptance 关联。
- 处理:已新建 `ACC-COMPAT-BROWSERS`(在 acceptance.md 中),metric=`e2e_cross_browser_pass_rate`,target=`= 1.0`,数据集 `e2e-suite-v1`(Chrome ≥ 90 AND Edge ≥ 90 全过)。
- 决策时间:2026-05-17
- 决策人:产品.李四 + 测试.孙七

### 2.4 glossary.md 部分术语本 change 内未引用(GLOSS-002..007)

- Aiko glossary-usage Validator 提示:
  - GLOSS-002(工位申请) / 003(意图) / 004(实体) / 005(多轮补全) / 006(降级) / 007(申请状态)在本 change 内未被引用(INFO)。
- 豁免理由:
  - 术语表是项目级共享 SSoT,主要被下游 change 引用(arch / dev / test / 后续 capability change)。
  - 在 PM 包内,这些术语作为"团队语言基线"预定义,即使本 change 文本没用也是合理的。
  - 例如 GLOSS-007(申请状态)是状态机定义,会被未来工位申请 capability change 引用。
- 处理方式:**接受 INFO**,不删除。
- 决策时间:2026-05-17
- 决策人:产品.李四

---

## 3. 升降档记录

无。本 change 自始为 m 档,未发生升降。

---

## 4. 评审会议记录

| 日期 | 主题 | 参与角色 | 结论 |
| :--- | :--- | :--- | :--- |
| 2026-05-16 | 需求初评 | 产品.李四 / 架构.王五 / 开发.赵六 / 测试.孙七 | 通过,进入设计阶段 |

---

## 5. 后续行动

- [ ] 启动子 change `add-nlp-intent-slot`(s 档),实现 seat_apply 单意图槽位(已建)。
- [ ] 启动子 change `add-nlp-intent-slot-pm` / `-test`,完成需求 + 测试包(已建)。
- [ ] 待开发完成,补 test-evidence.md(归档前必填)。
