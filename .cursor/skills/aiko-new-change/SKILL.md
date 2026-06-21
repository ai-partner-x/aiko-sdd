---
name: aiko-new-change
description: 起草一个新的 OpenSpec change,按 Aiko 5 档(xs/s/tech/m/l)决策树选 change-type,创建合规的 .openspec.yaml 与 4 lane 制品骨架。当用户说"我想加新功能 / 修 bug / 重构 / 新立项"时使用。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI(./tools/openspec-aiko/bin/openspec.js)
metadata:
  author: aiko-team
  version: "2.0"
---

# 新 change 起草协议(Aiko 5 档 · v2 流转为中心)

本 skill 是 Aiko 项目里**所有新 change 的入口**。v2 标准以**流转(trace)为中心**:制品整体是可读 Markdown,几乎不写 entity-yaml(仅 frontmatter 放少量 yaml),ID 用 `###` 标题或加粗承载;校验从"格式类"转向"流转类"(`aiko.validation.mode: flow`)。

任何 OpenSpec change 起草前必须按本协议:

1. **判断 change-type**(决定开哪几条 lane)
2. **判断要开的 lane**(每条 lane = 一个独立包)
3. **逐包写 .openspec.yaml**(schema / change-type / workflowProfile)
4. **创建合规 4 lane 目录骨架**
5. **flow 校验骨架**

## 制品模型:4 条 lane(v2)

v2 制品分 4 条 lane,每条 lane 对应一个独立 change 包。**整体是可读 Markdown**,ID 用标题/加粗承载,只有 frontmatter 写少量 yaml。下游正文**引用上游 ID,不重写**;下游用 frontmatter `trace.upstream` 指回上游文件。

| lane | 包名 | 核心文件 | 内容要点(ID 前缀) |
| :--- | :--- | :--- | :--- |
| **产品 (PD)** | `<feat>-pd` | `prd.md` + `prototype/` | 背景目标 `VISION`/`GOAL` · 用户场景 `PERSONA`/`SCEN` · 功能需求 `REQ-FN`/`REQ-SEC`(带优先级 + 验收→`ACC`)· 非功能表格 `REQ-NFR` · 验收门禁 `ACC`(←REQ,可断言判据 + 例)· 术语 `GLOSS` · 上线 `ROLL`/`ALERT`/`SOP`。`prototype/` 是完整前端工程(html/react/vue),`prd.md` frontmatter `prototype:` 指向它。 |
| **架构 (arch)** | `<feat>-arch` | `architecture.md` | 系统分层 mermaid / 集成拓扑 / 边界 / `ADR`(Context-Options-Decision-Consequences)/ 降级 / 安全 / 可观测;ID 前缀 `ARCH-`/`ADR-`;引上游 `REQ`/`ACC` **不重写**。 |
| **开发 (dev)** | `<feat>` | `dev.md` + `specs/<capability>/spec.md` | `dev.md`:方案 / 内部设计 mermaid + 决策(引 `ARCH`/`ADR`)/ 任务 `- [ ]`。`spec.md`:`## ADDED Requirements` + `### Requirement:` + `#### Scenario:` GIVEN/WHEN/THEN,每条 trace `REQ`/`ACC`,含 happy + fallback。 |
| **测试 (test)** | `<feat>-test` | `test.md` | 测试用例 `### TC-*` 引 `ACC`/scenario + 证据 `ACC↔TC` 对账表(pass / 实测值)。 |

**包命名约定**:`<feat>-pd` / `<feat>-arch` / `<feat>`(dev)/ `<feat>-test`,通过 `groupByNaming` 关联(group id = `<feat>`)。

## 第 1 步:判断 change-type(必须按顺序自检)

按 [docs/agile-tiers.md](../../../../docs/agile-tiers.md) 决策树:

```text
1. 改动是否影响外部行为?       否 → tech(工程主导,跳过 PD lane)
2. 是否跨多业务线 / 战略级?     是 → l
3. 是否跨子模块 / 调 NFR / 引入新能力? 是 → m
4. 是否能在 1 天内完成且不改 spec?     是 → xs
5. 默认 → s
```

**5 档 = lane 级开关**(change-type 决定开哪几条 lane):

| Type | 适用 | 工期 | 开的 lane | 典型例 |
| :--- | :--- | :--- | :--- | :--- |
| `xs` | hotfix / 配置 / 文案 | < 1 天 | 仅 **dev**(`dev.md`) | 改阈值、修文案 |
| `s` | 单 capability 小特性 | 1-3 周 | **pd + dev(spec) + test**(原型选填) | 加一个意图槽位 |
| `tech` | 重构 / 升级 / 基建 | 1-3 周 | **arch + dev(spec) + test**(无 PD) | Spring Boot 升级 |
| `m` | 跨子模块 / 含 NFR 调整 | 4-8 周 | **全 4 lane**(pd + arch + dev + test) | 多轮补全完整能力 |
| `l` | 跨业务线 / 战略级 | 2 月+ | **全 4 lane**(pd + arch + dev + test) | 工位推荐从 0 到 1 |

**铁律**:不确定**永远升一档**,不允许降档求加速。

### 与用户确认

明确告诉用户你判断的档位 + 理由,引用决策树第几条命中。例:

> 我判断这是 `m` 档:本次涉及跨 NLP 与工位查询两个子模块(决策树第 3 条命中),开全 4 lane(pd / arch / dev / test)。如果你认为只在 NLP 内部不动工位,可以降到 `s`(只开 pd / dev / test),告诉我即可。

如果用户没回应,默认按你判断的档位走。

## 第 2 步:确定要开的 lane

change-type 直接决定开哪几条 lane(见上表)。每条 lane 是一个独立包,主笔角色与 schema 一一对应:

| lane | schema | 主笔角色 | 何时开 |
| :--- | :--- | :--- | :--- |
| 产品 (PD) | `pd-driven` | 产品设计 | `s` / `m` / `l` |
| 架构 (arch) | `arch-driven` | 架构师 | `tech` / `m` / `l` |
| 开发 (dev) | `spec-driven` | 开发 | **所有档位**(xs 仅 `dev.md`,s+ 含 `specs/<cap>/spec.md`) |
| 测试 (test) | `test-driven` | 测试 | `s` / `tech` / `m` / `l`(xs 跳过) |

**典型组合**(按 change-type):

- `xs`:1 个包 — `<feat>`(`spec-driven`,只写 `dev.md` 的任务清单)
- `s`:3 个包 — `<feat>-pd`(pd-driven)+ `<feat>`(spec-driven)+ `<feat>-test`(test-driven);`prototype/` 选填
- `tech`:3 个包 — `<feat>-arch`(arch-driven)+ `<feat>`(spec-driven)+ `<feat>-test`(test-driven);**无 PD**
- `m` / `l`:4 个包 — `<feat>-pd` + `<feat>-arch` + `<feat>` + `<feat>-test`,同 change-type

**铁约束**:`tech` 档**不开 PD lane**(工程主导,无产品需求),不能配 `pd-driven`。

## 第 3 步:确定 workflowProfile

`.openspec.yaml` 用 `workflowProfile` 表达字段填充程度(替代旧 `scale`):

| workflowProfile | 填什么 | 默认档位 |
| :--- | :--- | :--- |
| `lite` | 仅 core 字段 | xs / s / tech |
| `standard` | core + extended | m |
| `full` | core + extended + full | l |

xs/s/tech 默认 `lite`,m 默认 `standard`,l 默认 `full`。可按需上调。

## 第 4 步:创建目录与 .openspec.yaml

确定 change-type / 要开的 lane / workflowProfile 后,**逐个 lane 包**生成。

### 4.1 定 group(L1 SSoT)

多包交付(s 三包、tech 三包、m/l 四包)必须先定 **group id**(归档 `--group` 与流转关联共用):

- group id = 功能短名 `<feat>`,与开发包 slug 相同(例:`purchase-order`,不是 `purchase-order-pd`)
- 各 lane 包靠 **`groupByNaming`** 自动关联:`<feat>-pd` / `<feat>-arch` / `<feat>` / `<feat>-test` 共享同一 group `<feat>`
- 命名规范一致即可,无需手写交叉 `references`

```bash
# group id 即功能短名 <feat>
FEAT=purchase-order
```

### 4.2 创建各 lane 包目录

```bash
node tools/openspec-aiko/bin/openspec.js new change "<change-name>" \
  --schema <schema-name>
```

如 CLI 不能选自定义 schema(版本兼容),手工创建。**每个 lane 包**写 `.openspec.yaml`(三字段:schema / change-type / workflowProfile):

```bash
mkdir -p openspec/changes/<change-name>
cat > openspec/changes/<change-name>/.openspec.yaml <<EOF
schema: <pd-driven|arch-driven|spec-driven|test-driven>
change-type: <xs|s|tech|m|l>
workflowProfile: <lite|standard|full>
EOF
```

各 lane 还要落下骨架文件(空骨架,正文留待 draft skill 填):

- **PD 包**:`prd.md`(frontmatter 含 `prototype:`)+ 可选 `prototype/`
- **arch 包**:`architecture.md`
- **dev 包**:`dev.md`(+ s+ 档 `specs/<capability>/spec.md`)
- **test 包**:`test.md`

### 4.3 流转(trace)写法

下游包在各自核心文件的 frontmatter 写 **`trace.upstream`**,用**工作区根相对全路径**指向上游文件;正文只引上游 ID(`REQ-FN-*`/`ACC-*`/`ARCH-*`/`ADR-*`),**不重写内容**。例(dev 包 `spec.md` frontmatter):

```yaml
trace:
  upstream:
    - openspec/changes/purchase-order-pd/prd.md
    - openspec/changes/purchase-order-arch/architecture.md
```

**lane 间典型流转**:`prd.md`(REQ/ACC)→ `architecture.md`(引 REQ/ACC,产出 ARCH/ADR)→ `dev.md` + `spec.md`(引 ARCH/ADR + REQ/ACC,Scenario trace 到 ACC)→ `test.md`(TC 引 ACC/scenario,ACC↔TC 对账)。

## 第 5 步:flow 校验骨架

v2 校验模式为 **flow**(`aiko.validation.mode: flow`):**关掉格式类**(entity-schema / perf-budget),**守住流转类**(matrix 齐全 / trace 闭环 / scenario-quality / coverage / 顺序)。完成后跑:

```bash
./scripts/aiko-validate.sh
# 或针对单个 change:
node tools/openspec-aiko/bin/openspec.js validate <change> --strict
```

期望输出:`Change '<name>' is valid` 或仅 INFO 级提示(流转触发条件式提醒,不是错误)。骨架阶段 trace.upstream 可能尚未闭环,INFO 级提示属正常。

## 第 6 步:停下,告诉用户下一步

完成骨架后**不要继续起草制品正文**。改为输出:

```text
✓ <feat> change 骨架已就位(开 <lane 列表> · change-type=<档> · workflowProfile=<profile>)
✓ 已创建包: openspec/changes/<feat>-pd/ 等(按开的 lane)
✓ flow 校验通过(仅 INFO 级提示)

下一步建议:
  - 按 4 lane 制品模型起草各 lane 核心文件(prd.md / architecture.md / dev.md+spec.md / test.md)
  - 先 PD lane(prd.md 定 REQ/ACC),下游 lane 用 trace.upstream 指回并引 ID 不重写
  - 用 aiko-draft-artifact 起草单个制品时调用相应规则
```

## 完整示例

**用户**:加一个 NLP 意图槽位 `seat_apply`

**AI 内部判断**:

- 决策树:不影响外部行为? 否(用户能用新意图)→ 跨子模块? 否 → 1 天内? 否 → **s 档**
- s 档开 3 lane:pd(pd-driven)+ dev(spec-driven)+ test(test-driven),原型选填

**与用户确认**:

> 我判断为 `s` 档:单 capability 小特性,1-3 周,开 3 lane(pd / dev / test)。建议建 3 个包:
> - `add-nlp-intent-slot-pd`(pd-driven · s)— 产品 lane,产出 `prd.md`
> - `add-nlp-intent-slot`(spec-driven · s)— 开发 lane,产出 `dev.md` + `specs/<cap>/spec.md`
> - `add-nlp-intent-slot-test`(test-driven · s)— 测试 lane,产出 `test.md`
> group = `add-nlp-intent-slot`,靠命名自动关联。确认这样建吗?

**用户确认后,执行**:

```bash
FEAT=add-nlp-intent-slot

# 产品 lane
mkdir -p openspec/changes/$FEAT-pd
cat > openspec/changes/$FEAT-pd/.openspec.yaml <<EOF
schema: pd-driven
change-type: s
workflowProfile: lite
EOF

# 开发 lane(group = $FEAT,靠命名关联)
mkdir -p openspec/changes/$FEAT/specs
cat > openspec/changes/$FEAT/.openspec.yaml <<EOF
schema: spec-driven
change-type: s
workflowProfile: lite
EOF

# 测试 lane
mkdir -p openspec/changes/$FEAT-test
cat > openspec/changes/$FEAT-test/.openspec.yaml <<EOF
schema: test-driven
change-type: s
workflowProfile: lite
EOF

./scripts/aiko-validate.sh
```

## 归档(交付后)

4 lane 一起归档:`openspec archive --group <feat>` —— 把 4 lane 一起 merge 进 `openspec/specs/`,并将各包移入 `changes/archive/`。

```bash
node tools/openspec-aiko/bin/openspec.js archive --group <feat>
```

## 反例(AI 必须避免)

❌ **没问 change-type 直接建 change**
✅ 先按决策树判断,告诉用户档位与开哪几条 lane 及理由

❌ **xs / s 档建 arch lane,或 tech 档建 PD lane**
✅ xs 仅 dev lane;s 不开 arch;tech 不开 PD(工程主导)

❌ **下游 lane 重写上游 REQ/ACC 内容**
✅ 下游只引上游 ID,用 frontmatter `trace.upstream` 指回上游文件

❌ **把制品写成 entity-yaml / 大段结构化 yaml**
✅ 整体可读 Markdown,ID 用 `###` 标题或加粗承载,仅 frontmatter 放少量 yaml

❌ **降档以求加速**(本应 m 改 s)
✅ 不确定永远升一档,降档需在 review-log 显式记录

❌ **AI 起草前自己跳过 change-type 判断**
✅ 任何 OpenSpec 制品起草前必须读 `.openspec.yaml` 的 change-type

## 硬约束(不变,勿删)

- **中文优先**:制品正文、ID 描述、提示一律中文优先
- **AI 必须手动降级**:不自动升档/降档,档位变更须人确认或显式记录
- **不调公网 LLM / API / SaaS**:不在制品或工具链中引入公网模型与外部服务调用
- **数据不出企业内网**:所有数据、样例、证据保持在企业内网
- **性能预算**:NFR 表格须含性能预算(flow 模式下 perf-budget 不再硬校验,但人必须填)
- **中文 NFC**:所有中文文本用 NFC 规范化

## 相关 skill

- `aiko-draft-artifact`:起草单个 lane 制品时使用(按 4 lane 制品模型 + trace)
- `aiko-pd-to-arch`:PD 就绪后建架构 lane(tech/m/l)
- `aiko-pd-to-test`:PD 就绪后建测试 lane(s+;可与 arch 并行)
- `aiko-pd-to-dev`:PD(+arch)就绪后建开发 lane;可选编排测试
- `aiko-apply-dev`:多 lane validate 后实施代码 + PD 验收 E2E 门禁
- `aiko-validate-and-fix`:跑 flow validate + 自动修常见流转错误

## 相关文档

- [敏捷分档](../../../../docs/agile-tiers.md)(决策树 + lane × 档矩阵)
- [架构总览](../../../../docs/architecture-overview.md)
- [项目宪法 AGENTS.md](../../../../AGENTS.md)
