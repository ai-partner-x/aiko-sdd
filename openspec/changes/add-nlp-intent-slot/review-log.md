---
schema: spec-driven-s
change-type: s
artifact: review-log
status: ready-to-archive
owner: 开发.示例
language: zh-CN
trace:
  upstream:
    - openspec/changes/add-nlp-intent-slot/.openspec.yaml
---

# 评审日志:楼栋槽位识别(开发包)

## 1. 起草决策

### 1.1 制品选择(按 s 档 spec-driven-s schema)

| 制品 | 规则 | 落地 |
| :--- | :--- | :--- |
| proposal.md | ● | 已起草(why / what / impact / 硬约束自检) |
| specs/nlp-command-intake/spec.md | ● | 已起草 1 个 Requirement + 3 个 Scenario |
| tasks.md | ● | 已起草 5 大类 14 个任务 |
| design.md | ─ | s 档不生成,实现思路用 tasks 内联注释承载(已落) |

### 1.2 SSoT 自检

- [x] proposal 不重复 PM 需求事实,只引上游 ID
- [x] specs 不写业务背景,只写行为契约(EARS + Gherkin)
- [x] tasks 不引入新需求,只引现有 ACC 验收

## 2. 实施过程要点

### 2.1 GIVEN 段补齐(由 Aiko scenario-quality Validator 抓到)

- 现状:首版 spec.md 中 3 个 Scenario 缺 GIVEN 段(只写了 WHEN/THEN)。
- 触发:`scenario-quality` Validator 报 ERROR。
- 修复:逐个 Scenario 补 GIVEN 前置条件(如"工位字典已加载主楼"等)。
- 经验:**Gherkin 三段缺一不可**,Scenario 没有 GIVEN 等于没有可复现的前置条件。

### 2.2 NFC 编码硬约束落地

- 来源:AGENTS.md §Hard Constraints "中文实体名 UTF-8 NFC"
- 实现:`unicodedata.normalize('NFC', x)` 在所有楼栋名匹配前调用
- 测试:TC-NLP-104 验证 NFD 输入也能匹配 NFC 字典

## 3. 评审会议

| 日期 | 主题 | 与会 | 结论 |
| :--- | :--- | :--- | :--- |
| 2026-05-16 | 设计 + 实现合并 review | 产品.示例 / 开发.示例 / 测试.示例 | 通过 |

## 4. 升降档记录

无。

## 5. 归档动作

- [x] 全部 tasks 勾完
- [x] specs Scenario 三段完整
- [x] 关联 ACC 全部实测 pass(EV-NLP-101..103 + 准确率 / fallback 聚合)
- 状态:ready-to-archive
