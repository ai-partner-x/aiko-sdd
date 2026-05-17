---
name: aiko-new-change
description: 起草一个新的 OpenSpec change,按 Aiko 5 档(xs/s/tech/m/l)决策树选 change-type,创建合规的 .openspec.yaml 与制品骨架。当用户说"我想加新功能 / 修 bug / 重构 / 新立项"时使用。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI(./tools/openspec-aiko/bin/openspec.js)
metadata:
  author: aiko-team
  version: "1.0"
---

# 新 change 起草协议(Aiko 5 档)

本 skill 是 Aiko 项目里**所有新 change 的入口**。任何 OpenSpec change 起草前必须按本协议:

1. **判断 change-type**(决定文件容器)
2. **判断 schema**(决定主笔角色)
3. **写 .openspec.yaml**(三字段:schema / change-type / scale)
4. **创建合规目录骨架**

## 第 1 步:判断 change-type(必须按顺序自检)

按 [docs/agile-tiers.md](../../../docs/agile-tiers.md) 决策树:

```text
1. 改动是否影响外部行为?       否 → tech(工程主导,跳过 PM 包)
2. 是否跨多业务线 / 战略级?     是 → l
3. 是否跨子模块 / 调 NFR / 引入新能力? 是 → m
4. 是否能在 1 天内完成且不改 spec?     是 → xs
5. 默认 → s
```

**5 档定义**:

| Type | 适用 | 工期 | 制品总数 | 典型例 |
| :--- | :--- | :--- | :---: | :--- |
| `xs` | hotfix / 配置 / 文案 | < 1 天 | 1 | 改阈值、修文案 |
| `s` | 单 capability 小特性 | 1-3 周 | 6-9 | 加一个意图槽位 |
| `tech` | 重构 / 升级 / 基建 | 1-3 周 | 4-7 | Spring Boot 升级 |
| `m` | 跨子模块 / 含 NFR 调整 | 4-8 周 | 15-18 | 多轮补全完整能力 |
| `l` | 跨业务线 / 战略级 | 2 月+ | 19 | 工位推荐从 0 到 1 |

**铁律**:不确定**永远升一档**,不允许降档求加速。

### 与用户确认

明确告诉用户你判断的档位 + 理由,引用决策树第几条命中。例:

> 我判断这是 `m` 档:本次涉及跨 NLP 与工位查询两个子模块(决策树第 3 条命中)。如果你认为只在 NLP 内部不动工位,可以降到 `s`,告诉我即可。

如果用户没回应,默认按你判断的档位走。

## 第 2 步:判断 schema(主笔角色)

| schema | 主笔角色 | 制品 | 何时用 |
| :--- | :--- | :--- | :--- |
| `pm-driven` | 产品经理 | PM 10 件套 | m / l 档需求包 |
| `arch-driven` | 架构师 | architecture / adr / quality-attributes | tech / m / l 档架构包 |
| `spec-driven-xs` | 开发 | tasks 1 件 | xs 档 |
| `spec-driven-s` | 开发 | proposal / specs / tasks | s 档 |
| `spec-driven-tech` | 开发 | proposal / design / tasks | tech 档 |
| `spec-driven-m` | 开发 | proposal / specs / design / tasks | m 档开发包 |
| `spec-driven-l` | 开发 | 同上 | l 档开发包 |
| `test-driven` | 测试 | test-cases / test-evidence | s+ 档测试包 |

**典型组合**(按 change-type):

- `xs`:1 个 change(spec-driven-xs)
- `s`:3 个 change(pm-driven + spec-driven-s + test-driven)
- `tech`:2 个 change(arch-driven + spec-driven-tech)
- `m / l`:4 个 change(pm-driven + arch-driven + spec-driven-* + test-driven)

每个角色 1 个 change,通过 trace 互引用。命名约定:`<feature>-pm` / `<feature>-arch` / `<feature>` / `<feature>-test`。

## 第 3 步:确定 scale(字段填充程度)

| scale | 填什么 |
| :--- | :--- |
| `small` | 仅 core 字段(默认 xs / s / tech) |
| `medium` | core + extended(默认 m) |
| `large` | core + extended + full(默认 l) |

xs/s/tech 默认 `small`,m 默认 `medium`,l 默认 `large`。可按需上调。

## 第 4 步:创建目录与 .openspec.yaml

确定 change-type / schema / scale 后,**逐个 change** 生成:

```bash
node tools/openspec-aiko/bin/openspec.js new change "<change-name>" \
  --schema <schema-name>
```

如 CLI 不能选自定义 schema(版本兼容问题),手工创建:

```bash
mkdir -p openspec/changes/<change-name>
cat > openspec/changes/<change-name>/.openspec.yaml <<EOF
schema: <schema-name>
change-type: <xs|s|tech|m|l>
scale: <small|medium|large>
EOF
```

**铁律**:`schema` 后缀(spec-driven-* 系列)必须等于 `change-type`,Validator 会拒绝不一致。

## 第 5 步:校验骨架

完成后跑一次 Aiko 校验确认 .openspec.yaml 合法:

```bash
./scripts/aiko-validate.sh
```

期望输出:`Change '<name>' is valid` 或仅 INFO 级提示(矩阵触发条件式提醒,不是错误)。

## 第 6 步:停下,告诉用户下一步

完成骨架后**不要继续起草制品内容**。改为输出:

```text
✓ change <name> 骨架已就位(<schema> · <change-type> · scale=<scale>)
✓ 已创建目录: openspec/changes/<name>/
✓ Aiko 校验通过(仅 INFO 级提示)

下一步建议:
  - 按 docs/agile-tiers.md 「19 制品 × 5 档矩阵」起草必填(●)制品
  - 触发条件式(⚡)制品先确认条件是否成立,再决定起草还是 SKIPPED-CONDITIONAL
  - 用 .cursor/skills/aiko-draft-artifact 起草单个制品时调用相应规则
```

## 完整示例

**用户**:加一个 NLP 意图槽位 `seat_apply`

**AI 内部判断**:

- 决策树:不影响外部行为? 否(用户能用新意图)→ 跨子模块? 否 → 1 天内? 否 → **s 档**
- s 档典型 3 包:pm-driven + spec-driven-s + test-driven

**与用户确认**:

> 我判断为 `s` 档:单 capability 小特性,1-3 周。建议建 3 个 change:
> - `add-nlp-intent-slot-pm` (pm-driven · s) — 需求包
> - `add-nlp-intent-slot` (spec-driven-s · s) — 开发包
> - `add-nlp-intent-slot-test` (test-driven · s) — 测试包
> 确认这样建吗?

**用户确认后,执行**:

```bash
mkdir -p openspec/changes/add-nlp-intent-slot-pm
cat > openspec/changes/add-nlp-intent-slot-pm/.openspec.yaml <<EOF
schema: pm-driven
change-type: s
scale: small
EOF

mkdir -p openspec/changes/add-nlp-intent-slot
cat > openspec/changes/add-nlp-intent-slot/.openspec.yaml <<EOF
schema: spec-driven-s
change-type: s
scale: small
EOF

mkdir -p openspec/changes/add-nlp-intent-slot-test
cat > openspec/changes/add-nlp-intent-slot-test/.openspec.yaml <<EOF
schema: test-driven
change-type: s
scale: small
EOF

./scripts/aiko-validate.sh
```

## 反例(AI 必须避免)

❌ **没问 change-type 直接建 change**
✅ 先按决策树判断,告诉用户档位与理由

❌ **xs / s 档建 PM 包**
✅ xs 不建任何 PM 包;s 档按矩阵 conditional 决定

❌ **schema 与 change-type 不一致**(如 spec-driven-m + change-type: s)
✅ Validator 会拒,起草前自检后缀一致

❌ **降档以求加速**(本应 m 改 s)
✅ 不确定永远升一档,降档需在 review-log 显式记录

❌ **AI 起草前自己跳过 change-type 判断**
✅ 任何 OpenSpec 制品起草前必须读 .openspec.yaml 的 change-type

## 相关 skill

- `aiko-draft-artifact`:起草单个制品时使用(按矩阵 + SSoT)
- `aiko-validate-and-fix`:跑 validate + 自动修常见错误

## 相关文档

- [敏捷分档](../../../docs/agile-tiers.md)(决策树 + 19×5 矩阵)
- [架构总览](../../../docs/architecture-overview.md)
- [项目宪法 AGENTS.md](../../../AGENTS.md)
