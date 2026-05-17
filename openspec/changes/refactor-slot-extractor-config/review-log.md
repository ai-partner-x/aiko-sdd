---
schema: spec-driven-tech
change-type: tech
artifact: review-log
status: ready-to-archive
owner: 开发.赵六
language: zh-CN
trace:
  upstream:
    - openspec/changes/refactor-slot-extractor-config/.openspec.yaml
---

# 评审日志:slot_extractor 配置抽取(开发包,tech 档)

## 1. 起草决策

按 spec-driven-tech schema:proposal ● + design ● + tasks ●。**无 specs**(tech 档矩阵不要求 specs,因为不改外部行为契约)。

## 2. 实施过程要点

### 2.1 测试用例选择踩过的坑(实测发现)

首版 `test_custom_config_can_lower_threshold` 用了"帮我看那个楼"作为输入,期望模糊命中。但**实际没命中**——"楼"字与字典任何标准名都无字符重合,走到 fallback 路径返回 `confidence=0.0`。

**修复**:改用"北京大"(与"北京大厦"重合 3 字 → fuzzy 高重合 0.65)和"北京"(重合 2 字 → fuzzy 低重合 0.4)作为测试输入。

**经验**:重构期写"行为不变性测试"时,要选**真实有匹配路径**的输入,否则验证不到目标行为。

### 2.2 tech 档铁律的执行

每改一处代码,立即跑 `benchmark` + 全套测试。重构期间发现:

- 18/18 测试全过
- benchmark 1.0 = 1.0(行为完全不变)
- seat_apply / 别名 / fallback 三类准确率全保持 100%

如果 benchmark 数字漂了哪怕 0.001,本 change 就要降级到 m 档(因为改了外部行为)。

### 2.3 与上游 ADR 对齐

- ADR-001(frozen dataclass)→ design.md §1 落地
- ADR-002(模块级单例)→ design.md §1 + DEFAULT_MATCH_CONFIG 落地
- ADR-003(常量保留)→ MatchConfig 默认值引用旧常量,见 design.md §1

## 3. 评审会议

| 日期 | 主题 | 与会 | 结论 |
| :--- | :--- | :--- | :--- |
| 2026-05-17 | 架构 review(走 ADR-001..003) | 架构.王五 / 开发.赵六 | 通过 |
| 2026-05-17 | 开发 review(实现 + 行为不变性) | 开发.赵六 / 测试.孙七 | 通过 |

合并 review,符合 tech 档 review gate(arch + 开发,无需 PM)。

## 4. 升降档

无。tech 档自始确定。

## 5. 归档动作

- [x] 真实代码已改动(MatchConfig + DEFAULT_MATCH_CONFIG + 函数参数)
- [x] 真实测试 18/18 全过(含 4 个 tech 档守门)
- [x] benchmark 行为不变性确认(1.0 → 1.0)
- [x] design / tasks 全起草(tech 档矩阵无 proposal / specs)
- [x] review-log 留痕(本文)
- 状态:ready-to-archive

## 6. 已知 INFO 豁免

- `tasks.md 中文字符比例约 24%`:tech 档 tasks 含大量代码片段 / 命令行 / 类名 / 字段名,英文占比自然偏高。AGENTS.md §1 §「允许保留英文」明确包含代码块、字段名、类名等。**接受 INFO**,不强制中文化。
