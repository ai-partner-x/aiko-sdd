---
id: refactor-slot-extractor-config-arch
schema: arch-driven
artifact: review-log
status: ready-to-archive
owner: 架构.王五
language: zh-CN
trace:
  upstream:
    - openspec/changes/refactor-slot-extractor-config-arch/.openspec.yaml
---

# 评审日志:slot_extractor 配置抽取(arch 包,tech 档)

## 1. 起草决策

### 1.1 档位选择:tech

按 docs/agile-tiers.md 决策树:

| 步骤 | 自检 | 结论 |
| :--- | :--- | :--- |
| 1. 改外部行为? | **否**(默认配置完全等于重构前硬编码) | → tech |
| (其他步骤略,tech 档已确定) | | |

**铁律自检**:tech 档不改外部行为。本档的 MatchConfig 默认值与重构前 4 个常量完全相等,benchmark 行为不变(0.945 → 0.945,test 18/18 全过,seat 类回归通过)。

### 1.2 制品选择(tech 档矩阵)

| 制品 | 矩阵规则 | 落地 |
| :--- | :--- | :--- |
| adr.md | ● | 已起草 ADR-001/002/003(3 个决策有 options + tradeoffs) |
| architecture.md | ○ | 跳过(本重构仅改单文件内部结构,无系统级架构变化)。SKIPPED-OPTIONAL |
| quality-attributes.md | ─ | tech 档不要求,跳过 |

PM 件全跳(tech 档矩阵全 ─),配套 PM 包不存在,符合"工程主导"。

## 2. 评审会议

| 日期 | 主题 | 与会 | 结论 |
| :--- | :--- | :--- | :--- |
| 2026-05-17 | 架构 review(决策 ADR-001..003) | 架构.王五 / 开发.赵六 | 通过 |

## 3. 升降档

无。tech 档自始确定。

## 4. AI 硬约束自检(任何档位都不可省)

- [x] 不调公网 LLM:本重构不引入任何网络调用
- [x] AI 降级路径不变:should_fallback() 接口扩展但默认行为不变,既有调用方零改动
- [x] 不出企业内网:纯本地代码重构
- [x] 中文 NFC:不涉及

## 5. 归档动作

- [x] adr.md 已起草
- [x] 配套 dev 包 refactor-slot-extractor-config 已起草并真实落代码
- [x] benchmark 行为不变(1.0 = 1.0)
- [x] 18/18 测试全过(其中 4 个新测试守住"行为不变 + 配置可注入")
- 状态:ready-to-archive
