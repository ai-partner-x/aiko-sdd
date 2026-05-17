# 制品生命周期：编写、生成、归档

本文定义标准制品从启动到归档的主流程。**任何 change 按 [docs/agile-tiers.md](agile-tiers.md) 的 5 档 `change-type` 决定写哪些制品**：

- `xs`：仅 tasks（1 件）
- `s`：PM 3-5 + 开发 3 + 测试 1-2（6 件最小集）
- `tech`：架构 1-3 + 开发 3 + 测试 1-2（4 件最小集）
- `m`：全套精简（15 件，跨子模块标准档）
- `l`：全套严格（19 件，跨业务线战略档）

19 个标准制品（PM 10 + 架构 3 + 开发 4 + 测试 2）只在 `l` 档全启用。

## 总览（m / l 档完整路径）

```mermaid
flowchart TB
    start(["新业务诉求"]) --> tier{"判定 change-type<br/>(docs/agile-tiers.md)"}
    tier -->|xs| xs["开发直接写 tasks.md<br/>(spec-driven-xs)"]
    tier -->|s| s["合并 review 路径<br/>(PM 3 件 + 开发 3 件 + 测试 1 件)"]
    tier -->|tech| tech["架构 + 开发 review 路径<br/>(架构 1-3 + 开发 3 + 测试 1-2)"]
    tier -->|m| pm["PM 启动 pm-driven<br/>7-10 个 PM 制品"]
    tier -->|l| pm

    pm --> rev1{"需求 Review"}
    rev1 -->|不通过| pm
    rev1 -->|通过| arch["架构师启动 arch-driven<br/>architecture / adr / quality-attributes"]

    arch --> rev2{"设计 Review"}
    rev2 -->|不通过| arch
    rev2 -->|通过| dev["开发启动 spec-driven-m/l<br/>proposal / specs / design / tasks"]

    dev --> rev3{"开发 Review"}
    rev3 -->|不通过| dev
    rev3 -->|通过| test["测试启动 test-driven<br/>test-cases / test-evidence"]

    test --> rev4{"测试 Review"}
    rev4 -->|不通过| test
    rev4 -->|通过| apply["/opsx:apply 实施"]

    xs --> apply
    s --> apply
    tech --> apply

    apply --> verify["/opsx:verify 校验"]
    verify --> archive["/opsx:archive 归档"]
```

各档位的 Review Gate 数量见下文 §「Review Gate 弹性」。

## Part 1：启动与工作区（按档位）

### 启动命令（按档位）

| 档位 | PM | 架构 | 开发 | 测试 |
| :--- | :--- | :--- | :--- | :--- |
| `xs` | ─ | ─ | `/opsx:new <name> --schema spec-driven-xs --change-type xs` | ─ |
| `s` | `/opsx:new <name>-pm --schema pm-driven --change-type s --scale small` | ─ | `/opsx:new <name> --schema spec-driven-s --change-type s` | `/opsx:new <name>-test --schema test-driven --change-type s` |
| `tech` | ─ | `/opsx:new <name>-arch --schema arch-driven --change-type tech`（仅 ADR）| `/opsx:new <name> --schema spec-driven-tech --change-type tech` | `/opsx:new <name>-test --schema test-driven --change-type tech` |
| `m` | `/opsx:new <name>-pm --schema pm-driven --change-type m --scale medium` | `/opsx:new <name>-arch --schema arch-driven --change-type m` | `/opsx:new <name> --schema spec-driven-m --change-type m` | `/opsx:new <name>-test --schema test-driven --change-type m` |
| `l` | `/opsx:new <name>-pm --schema pm-driven --change-type l --scale large` | `/opsx:new <name>-arch --schema arch-driven --change-type l` | `/opsx:new <name> --schema spec-driven-l --change-type l` | `/opsx:new <name>-test --schema test-driven --change-type l` |

每个 change 的 `.openspec.yaml` 必填三字段：

```yaml
schema: spec-driven-<档位>     # 对应开发层
change-type: <xs|s|tech|m|l>   # 必须与 schema 后缀一致
scale: <small|medium|large>    # 字段级填充程度
```

工作区示例：

```text
openspec/changes/nlp-command-intake-pm/
├── .openspec.yaml            # scale: medium
├── vision.md
├── stories.md
├── requirements.md
├── nfr.md
├── acceptance.md
├── product-design.md
├── risks.md
├── rollout.md
├── glossary.md
└── ai-spec.md                # 仅 AI 项目

openspec/changes/nlp-command-intake-arch/
├── .openspec.yaml
├── architecture.md
├── adr.md
└── quality-attributes.md

openspec/changes/nlp-command-intake/
├── .openspec.yaml
├── proposal.md
├── specs/nlp-command-intake/spec.md
├── design.md
└── tasks.md

openspec/changes/nlp-command-intake-test/
├── .openspec.yaml
├── test-cases.md
└── test-evidence.md
```

跨 change 协作规则：

- 下游 front-matter 的 `trace.upstream` 必须引用上游 change 路径和稳定 ID。
- ID 一经 approved 不重命名，废弃时保留旧 ID 并标记 `deprecated`。
- 中小项目可以串行推进四个 change；大项目可以分阶段 archive 后再启动下游。

## Part 2：按角色编写（按档位）

### Review Gate 弹性

| 档位 | 需求 Review | 设计 Review | 开发 Review | 测试 Review | 合计 |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `xs` | ─ | ─ | PR review（同事 1 人）| 自测 | **0** 正式 gate |
| `s` | 合并 | 合并 | **合并 review**（产品 + 开发 + 测试）| 合并 | **1** |
| `tech` | ─ | **架构 review** | **开发 review** | 自测 + 复测 | **1**（含架构）|
| `m` | **需求 review** | 合并到开发 | **开发 review**（含架构同步）| **测试 review** | **2** |
| `l` | **需求 review** | **设计 review** | **开发 review** | **测试 review** | **4** |

「合并 review」= 一次开会一次过，所有相关角色到场，不分阶段。

### PM 工作流（按档位）

| 档位 | PM 写哪些 | 编写顺序 |
| :--- | :--- | :--- |
| `xs` | ─ | 全跳 |
| `s` | requirements + acceptance + glossary（选填）+ nfr/ai-spec/adr（触发）| glossary → requirements → acceptance |
| `tech` | acceptance（触发: 改外部行为）| 仅在改外部行为时补 |
| `m` | vision + stories + requirements + nfr + acceptance + rollout + glossary（必填）+ product-design / risks / ai-spec（选填或触发）| 见下方完整顺序 |
| `l` | 全 10 件（非 AI 项目省 ai-spec）| 见下方完整顺序 |

`m` 与 `l` 档完整顺序：

```text
 1. 创建 pm-driven change,在 .openspec.yaml 声明 change-type + scale。
 2. 编写 glossary.md         (术语先行,谁都可以先建)。
 3. 编写 vision.md           (产品根: Why / Goals / Personas / Scope / Milestones)。
 4. 编写 stories.md          (用户视角场景与故事,引用 vision)。
 5. 编写 requirements.md     (功能拆解,引用 stories)。
 6. 并行编写 nfr.md + ai-spec.md (依赖 requirements; ai-spec 仅 AI 项目)。
 7. 编写 product-design.md   (产品设计约束;m 档选填,l 档必填)。
 8. 编写 risks.md            (假设 / 依赖 / 风险;m 档选填,l 档必填)。
 9. 编写 rollout.md          (灰度 / 监控 / 回滚)。
10. 最后编写 acceptance.md   (把所有可验证项汇总为门禁)。
11. 触发需求 Review。
12. 通过后标记所有启用的 PM 制品 status: approved;跳过的留 SKIPPED-*。
```

PM 阶段不写架构选型、不写代码实现、不写测试步骤。
AI 项目硬约束（任何档位）：`GUARD-*.fallback-chain` 与 `ACC-*-FALLBACK` 一一对应，数据集 isolation: strict，network: enterprise-internal-only。

### 架构师工作流（按档位）

| 档位 | 架构写哪些 | 触发 |
| :--- | :--- | :--- |
| `xs` / `s` 默认 | 全跳 | s 档引入新依赖时补 ADR |
| `tech` | adr 必填，architecture 选填，quality-attributes 跳过 | adr 承担「为什么改 + 选了哪个方案」双重职能 |
| `m` | architecture + adr 必填，quality-attributes 选填 | scale: large 时 quality-attributes 必填 |
| `l` | 全 3 件必填 | 必含跨业务线协作图 |

`m` 与 `l` 档完整顺序：

```text
1. 读取已 approved 的 PM 制品（重点: vision / requirements / nfr / ai-spec / product-design）。
2. 编写 architecture.md     定义 ARCH-* 系统边界。
3. 编写 adr.md              记录 ADR-* 关键决策（含具体模型品牌选型）。
4. 编写 quality-attributes  把 REQ-NFR-* 映射为 QA-* 实现策略（仅 l 必填）。
5. 触发设计 Review。
6. 通过后标记启用的制品 status: approved。
```

`tech` 档独立顺序：

```text
1. 读取现有 architecture.md（已 approved 的主档）。
2. 编写 adr.md              记录本次改动的 Context / Options / Decision / Consequences。
3. 不写 architecture / quality-attributes，直接进入开发层 spec-driven-tech。
```

ADR ID 在 arch-driven 主档与 spec-driven-tech 共享空间，按时间顺序衔接，不重复。
架构层不复述需求，不写 capability 内部类、表、缓存 key。

### 开发工作流（按档位）

| 档位 | 开发 schema | 写哪些 |
| :--- | :--- | :--- |
| `xs` | spec-driven-xs | tasks 单件 |
| `s` | spec-driven-s | proposal + specs + tasks（无 design）|
| `tech` | spec-driven-tech | adr + design + tasks（无 proposal/specs）|
| `m` | spec-driven-m | proposal + specs + design + tasks |
| `l` | spec-driven-l | 同 m，instruction 更严 |

`m` 与 `l` 档完整顺序：

```text
1. 读取已 approved 的 PM + 架构层制品。
2. 编写 proposal.md         说明工程 change、delta、影响和风险。
3. 编写 specs/**/*.md       定义 capability 行为契约与 scenario。
4. 编写 design.md           定义 capability 内部实现。
5. 编写 tasks.md            拆成可执行任务和验证步骤。
6. 触发开发 Review。
7. 通过后执行 /opsx:apply（l 档必须按灰度阶段分次执行）。
```

`s` 档：跳过 design.md，关键实现思路用注释挂在 tasks.md 任务下方（≤ 5 行）。超过 5 行说明应升档到 m。

`tech` 档：无 proposal / specs，adr 承担「为什么改」，design 承担「怎么改」。tasks 必含演练 + 灰度 + 回滚演练。

`xs` 档：tasks 单件即可，但必须含影响范围自检 + 升档触发自检 + 回滚步骤。

开发层只引用 `REQ-* / ACC-* / ARCH-* / ADR-* / QA-* / GUARD-*` 等上游 ID，不复制上游内容。

### 测试工作流（按档位）

| 档位 | 测试写哪些 |
| :--- | :--- |
| `xs` | 全跳（自测 + PR review）|
| `s` | test-cases 必填（最小集 happy + fallback），test-evidence 选填 |
| `tech` | test-cases 必填（含回滚演练 + 兼容性矩阵），test-evidence 选填 |
| `m` | test-cases + test-evidence 必填 |
| `l` | test-cases + test-evidence 必填，test-evidence 必含 7 天观察窗证据 |

`s` / `m` / `l` 档完整顺序：

```text
1. 读取已 approved 的 acceptance.md、specs/**/*.md、design.md、ai-spec.md (如 AI 项目)。
2. 编写 test-cases.md       每条 TC-* trace 到 ACC-* 或 spec scenario; AI 项目必含 fallback 用例。
3. 执行测试。
4. 编写 test-evidence.md    记录 EV-*、实测值、commit/build、证据文件（s 档可省 evidence）。
5. 触发测试 Review。
6. 全部通过后允许 verify/archive。
```

测试层不修改验收标准；发现标准不可测时，退回 PM 或开发重 review。

## Part 3：AI 起草协议

AI 起草任何制品前必须检查：

| 检查 | 规则 |
| :--- | :--- |
| **change-type** | **必须先读 `.openspec.yaml` 的 `change-type`，按 [docs/agile-tiers.md](agile-tiers.md) 矩阵决定该制品是否启用** |
| 上游状态 | 下游制品的上游必须 `status: approved` |
| trace | 新制品必须填 `trace.upstream` |
| ID | 新 ID 必须符合对应制品命名规范 |
| SSoT | 不复制上游段落，只引用上游 ID |
| 字段三档 | 按 `.openspec.yaml` 中的 scale 检查字段填写要求 |
| AI 降级 | AI 能力必须含可测试的非 AI / 手动降级路径（`ACC-*-FALLBACK` + `GUARD-*.fallback-chain`）|
| AI 数据隔离 | AI 项目 `DATA-*.isolation: strict` |
| AI 网络边界 | AI 项目 `deployment-boundary.network: enterprise-internal-only` |
| 语言 | 人类可读内容必须使用中文 |

档位决策：

- 制品在矩阵中是 ●（必填）→ 直接起草
- 制品在矩阵中是 ⚡（触发条件）→ 询问触发条件是否成立，成立才起草，不成立留 `SKIPPED-CONDITIONAL`
- 制品在矩阵中是 ○（选填）→ 询问主笔人是否需要，不需要留 `SKIPPED-OPTIONAL`
- 制品在矩阵中是 ─（跳过）→ 不生成；如用户强制要求，提示「档位不匹配，建议升档而非补该制品」

## Part 4：归档

OpenSpec 原生 archive 会处理开发层 spec delta：

```text
/opsx:archive
1. 校验 tasks.md。
2. 合并 specs/ delta 到 openspec/specs/<capability>/spec.md。
3. 将 change 移入 openspec/changes/archive/。
```

扩展制品的归档策略：

- 短期：PM / 架构 / 测试 change 跟随各自 change 进入 archive。
- 下游引用 archive 路径时，必须带上稳定 ID。
- 若归档后发现错误，必须新建 fix change，不直接改 archive。

archive 前硬门禁（按档位调整）：

```text
[ ] .openspec.yaml change-type 与 schema 一致
[ ] 矩阵中标记 ● 的制品全部 approved
[ ] 矩阵中标记 ⚡ 的制品按触发条件正确处理（approved 或 SKIPPED-CONDITIONAL）
[ ] 矩阵中标记 ─ 的制品不存在
[ ] tasks.md 全部勾选
[ ] test-evidence.md 无阻塞失败（m / l 档必查；s / tech 选查）
[ ] OpenSpec 原生校验通过
[ ] AI 项目: fallback 路径有测试证据
[ ] AI 项目: GUARD-*.fallback-chain 与 ACC-*-FALLBACK 一一对应,证据齐全
[ ] AI 项目: rollout SOP-* type: rollback 经过演练
[ ] l 档: 7 天观察窗证据齐全 + 变更单 closed
[ ] tech 档: 兼容性矩阵全过 + 回滚演练记录
```

## Part 5：命令速查

| 命令 | 用途 | 谁用 | 时机 |
| :--- | :--- | :--- | :--- |
| `/opsx:new <name>-pm --schema pm-driven --scale <small/medium/large>` | 创建需求层 change | PM | 新业务启动 |
| `/opsx:new <name>-arch --schema arch-driven` | 创建架构层 change | 架构师 | 需求 approved 后 |
| `/opsx:new <name>` | 创建开发层 change | 开发 | 设计 approved 后 |
| `/opsx:new <name>-test --schema test-driven` | 创建测试层 change | 测试 | 开发制品 approved 后 |
| `/opsx:continue` | 生成下一个制品 | 任意主笔人 | 阶段内推进 |
| `/opsx:ff` | 一次生成当前 schema 全部制品 | 熟手 | 范围清晰时 |
| `/opsx:apply` | 按 tasks 实施 | 开发 | 开发 Review 后 |
| `/opsx:verify` | 验证实现满足 spec | 开发 / 测试 | 实施完成 |
| `/opsx:archive` | 归档 change | 主笔人 | 全部门禁通过后 |
| `/opsx:bulk-archive` | 批量归档多个 change | 任意 | 多阶段批量收口 |

## Part 6：常见问题

**Q1：上游 approved 后，下游发现缺口怎么办？**

不能直接改上游。先在 `review-log.md` 记录缺口，再由上游主笔人把相关制品退回 `draft` 或 `blocked`，修正后重新 review。

**Q2：proposal 和 PM 需求有什么区别？**

PM 需求定义"为什么做 / 给谁 / 要什么 / 怎么算通过 / 怎么发 / 怎么兜底"。proposal 只说明本次工程 change 的触发、delta、影响与风险。proposal 只能引用 PM 上游 ID，不能复述 PM 内容。

**Q3：vision 和 requirements 有什么区别？**

vision 装"为什么做、给谁、做哪些"（业务决策视角，一个版本 / 业务线一份）。requirements 装"要实现哪些功能"（系统视角，单条功能能力）。requirements 引用 vision 的 `VISION-* / GOAL-* / PERSONA-* / SCOPE-*`。

**Q4：ai-spec 和 requirements 重叠吗？**

不重叠。requirements 装"用户能用 AI 做什么"（功能描述 + AI-Boundary 概要）。ai-spec 装"为什么用 AI、用什么数据训、达到什么评估指标、失败怎么办"（详细方案）。AI 类需求在 requirements 的 `ai-boundary.detailed-spec` 字段引用 ai-spec 的 `AI-FRAME-* / MODEL-* / GUARD-*`。

**Q5：product-design 和 architecture / design 有什么区别？**

product-design 是**产品层**的设计（原型 / 信息架构 / 交互逻辑 / 集成点），主笔人是 PM / 设计师。architecture 是**系统级**架构（分层 / 共享接口 / 全局降级），主笔人是架构师。design 是**单 capability 内部**实现（API / 数据结构 / 状态流），主笔人是开发。

**Q6：测试能不能改 acceptance？**

不能直接改。测试可以标记用例 blocked 并退回 PM Review，由 PM 修改 acceptance。

**Q7：小项目要不要写完 10 个 PM 制品？**

不要。**只有 `l` 档（跨业务线 / 战略级）才写齐 10 件**。其他档位：

- `xs`：PM 全跳
- `s`：PM 仅写 requirements + acceptance（+ glossary 选填，+ nfr/ai-spec/adr 触发）
- `tech`：PM 默认全跳，仅 acceptance 触发
- `m`：PM 写 7-10 件（必填 7 + 选填 3）

字段三档（`scale: small/medium/large`）是另一维度，决定每个制品**内部填多少字段**，与 `change-type` 正交。

**Q8：什么时候选哪个档位？**

按 [docs/agile-tiers.md](agile-tiers.md) 决策树自检：

1. 改动是否影响外部行为? **否** → `tech`
2. 是否跨多业务线 / 战略级? **是** → `l`
3. 是否跨子模块 / 调 NFR / 引入新能力? **是** → `m`
4. 1 天内能完成且不改 spec? **是** → `xs`
5. 默认 → `s`

不确定**永远升一档**。

## 相关文档

- [敏捷分档（change-type）](agile-tiers.md)
- [架构总览](architecture-overview.md)
- [角色与制品流转契约](roles-and-handoff.md)
- [单一事实源](single-source-of-truth.md)
- [需求包设计原则](requirements-package-principles.md)
- [需求包内容清单](requirements-package-contents.md)
- [PRD 内容参考清单](prd-content-reference.md)
- [架构内容参考清单](arch-content-reference.md)
