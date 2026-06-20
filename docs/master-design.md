# Aiko SDD 总体设计 + 全集术语表

> **一份文档读懂 Aiko**:四角色 19 制品 × 5 档矩阵 + 12 Validator + 4 skill,产品 / 架构 / 开发 / 测试用词一致。
> 配套深入文档见末尾「相关专题」。

## 目录

- [一、产品定位](#一产品定位)
- [二、四角色 + 19 标准制品](#二四角色--19-标准制品)
- [三、5 档 change-type 矩阵(决定写哪些)](#三5-档-change-type-矩阵决定写哪些)
- [四、单一事实源(SSoT)](#四单一事实源ssot)
- [五、12 Validator 守门体系](#五12-validator-守门体系)
- [六、AI Skill 协议(让 AI 起草)](#六ai-skill-协议让-ai-起草)
- [七、典型工作流](#七典型工作流)
- [八、全集术语表](#八全集术语表)
- [九、相关专题](#九相关专题)

---

## 一、产品定位

Aiko SDD(Spec-Driven Development)是基于 OpenSpec 1.3.x 扩展的**软件研发生命周期标准化工具链**:

- **产品 / 架构 / 开发 / 测试 4 个角色,共 19 个标准制品**统一交付格式
- **5 档 change-type(xs / s / tech / m / l)** 让敏捷与文档化同时成立 — 大改用大档,小改用小档,不让流程吃掉敏捷
- **12 个 Validator 机器化硬约束**守门 — 不需要人工反复 review SSoT / 矩阵 / trace
- **AI Skill 协议**让 AI 起草 / 推导制品高质量、不漏功能

适用场景:**AI-native 开发团队**(用 Cursor / Kiro / Claude Code 等 AI coding agent),需要把"业务到代码"的整个 SDLC 标准化、机器化、可追溯。

不适用:纯瀑布团队 / 不写文档的初创 / 没有 AI 工具的团队。

---

## 二、四角色 + 19 标准制品

### 2.1 角色矩阵

| 角色 | 主笔制品数 | schema | 关注 |
| :--- | :---: | :--- | :--- |
| **PD(产品设计)** | 10 | `pd-driven` | 业务价值 / 用户场景 / 验收标准 |
| **架构师** | 3 | `arch-driven` | 系统边界 / 关键决策 / NFR 实现策略 |
| **开发** | 4(分 5 档变体) | `spec-driven-{xs,s,tech,m,l}` | capability 行为契约 / 内部实现 / 任务 |
| **测试** | 2 | `test-driven` | 测试用例 / 测试证据 |

### 2.2 19 个标准制品

#### PD 层(10 件)

| 制品 | 唯一回答的问题 | 严禁写 | ID 规范 |
| :--- | :--- | :--- | :--- |
| `vision.md` | 为什么做、给谁、范围、何时发 | 功能能力 / NFR 数字 / AI 模型 | `VISION-* / GOAL-* / PERSONA-* / SCOPE-* / MILE-*` |
| `stories.md` | 用户视角的场景与故事 | "系统 SHALL/MUST" 系统视角 | `SCEN-* / STORY-*` |
| `requirements.md` | 系统应做哪些功能 | 完整 EARS / 表名 / API 字段 | `REQ-FN-* / REQ-ALG-* / REQ-SEC-* / REQ-DOC-*` |
| `nfr.md` | 系统属性的目标值是多少 | 功能行为 / 实现策略 | `REQ-NFR-PERF-* / REQ-NFR-AVAIL-* / REQ-NFR-SEC-* / REQ-NFR-OBS-* / REQ-NFR-COMPAT-* / REQ-NFR-I18N-* / REQ-NFR-A11Y-*` |
| `acceptance.md` | 怎样算达标 | 需求叙述 / 测试步骤 / 实现方案 | `ACC-*` |
| `product-design.md` | 产品层设计约束(原型 / IA / 交互) | 表结构 / API 字段 / 视觉规范 | `DESIGN-* / IA-* / INTERACT-* / INTEG-* / CONSTR-*` |
| `risks.md` | 产品视角风险与假设 | 工程实施风险细节 | `ASSUM-* / DEP-* / RISK-*` |
| `rollout.md` | 怎么发布、监控、回滚、客服 | 工程部署细节 / 代码级监控 | `ROLL-* / METRIC-* / ALERT-* / SOP-*` |
| `glossary.md` | 术语是什么意思 | mermaid 图块(归 architecture) | `GLOSS-*` |
| `ai-spec.md` | 为什么用 AI、怎么用、怎么评、怎么兜底 | 具体模型品牌(归 adr.md)/ Prompt 话术 | `AI-FRAME-* / MODEL-* / DATA-* / EVAL-* / GUARD-*` |

#### 架构层(3 件)

| 制品 | 唯一回答 | 严禁写 | ID |
| :--- | :--- | :--- | :--- |
| `architecture.md` | 系统级边界与共享机制 | capability 内部实现 | `ARCH-*` |
| `adr.md` | 关键决策被选择,为什么(含模型品牌选型) | 业务规则 / 普通任务 | `ADR-*` |
| `quality-attributes.md` | NFR 通过架构策略保障 | 重新定义目标值 | `QA-PERF-* / QA-AVAIL-* / QA-SEC-* / QA-OBS-* / QA-COMPAT-*` |

#### 开发层(4 件)

| 制品 | 唯一回答 | 严禁写 | ID |
| :--- | :--- | :--- | :--- |
| `proposal.md` | 本次工程 change 启动原因 | PD 需求事实(只引 ID) | change id |
| `specs/**/*.md` | capability 对外行为契约(EARS + Gherkin) | 业务背景 / 架构选型 | OpenSpec Requirement / Scenario |
| `design.md` | capability 内部怎么实现 | 系统级架构 / 需求目标 | 章节标题 + trace |
| `tasks.md` | 怎么实施、怎么验证 | 新方案 / 新需求 | checkbox / task id |

#### 测试层(2 件)

| 制品 | 唯一回答 | 严禁写 | ID |
| :--- | :--- | :--- | :--- |
| `test-cases.md` | 怎么测 | 验收标准重述 / 实测结果 | `TC-*` |
| `test-evidence.md` | 实际跑了什么、结果如何 | 用例步骤重述 / 标准改写 | `EV-*` |

#### 通用(1 件)

| 制品 | 唯一回答 |
| :--- | :--- |
| `review-log.md` | 评审记录 / 升降档决策 / SKIPPED-CONDITIONAL 留痕 |

详见:[agile-tiers.md](agile-tiers.md) / [single-source-of-truth.md](single-source-of-truth.md)

---

## 三、5 档 change-type 矩阵(决定写哪些)

### 3.1 决策树(必按顺序自检)

```text
1. 改外部行为? ─── 否 ──► tech(工程主导,跳过 PD 包)
                  是
                   ↓
2. 跨多业务线 / 战略级? ── 是 ──► l
                          否
                           ↓
3. 跨子模块 / 调 NFR / 引新能力? ── 是 ──► m
                                   否
                                    ↓
4. 1 天内完成且不改 spec? ── 是 ──► xs
                            否
                             ↓
5. 默认                          ──► s
```

铁律:**不确定永远升一档,降档求加速违规**。

### 3.2 5 档定义

| Type | 中文 | 工期 | 跨团队 | 风险 | 制品总数 | 例 |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| `xs` | 极小 | < 1 天 | 单人 | 极低 | 1 | 改阈值、修文案、扩词典 |
| `s` | 小 | 1-3 周 | 单团队 | 低 | 6-9 | 加 NLP 新意图槽位 |
| `tech` | 工程 | 1-3 周 | 单团队 | 中 | 4-7 | Spring Boot 升级、抽配置、性能优化 |
| `m` | 中 | 4-8 周 | 单业务线 | 中-高 | 15-18 | NLP 多轮补全完整能力 |
| `l` | 大 | 2 月+ | 多团队 | 高 | 19 | 工位推荐系统从 0 到 1 |

### 3.3 19 制品 × 5 档矩阵

图例:●必填 / ⚡触发条件式 / ○选填 / ─跳过

| 层 | 制品 | xs | s | tech | m | l |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **PD** | vision | ─ | ─ | ─ | ● | ● |
| **PD** | stories | ─ | ─ | ─ | ● | ● |
| **PD** | requirements | ─ | ● | ─ | ● | ● |
| **PD** | nfr | ─ | ⚡ | ─ | ● | ● |
| **PD** | acceptance | ─ | ● | ⚡ | ● | ● |
| **PD** | product-design | ─ | ─ | ─ | ○ | ● |
| **PD** | risks | ─ | ─ | ─ | ○ | ● |
| **PD** | rollout | ─ | ○ | ○ | ● | ● |
| **PD** | glossary | ─ | ○ | ─ | ● | ● |
| **PD** | ai-spec | ─ | ⚡ | ─ | ⚡ | ● |
| **架构** | architecture | ─ | ─ | ○ | ● | ● |
| **架构** | adr | ─ | ⚡ | ● | ● | ● |
| **架构** | quality-attributes | ─ | ─ | ─ | ○ | ● |
| **开发** | proposal | ─ | ● | ─ | ● | ● |
| **开发** | specs | ─ | ● | ─ | ● | ● |
| **开发** | design | ─ | ─ | ● | ● | ● |
| **开发** | tasks | ● | ● | ● | ● | ● |
| **测试** | test-cases | ○ | ● | ● | ● | ● |
| **测试** | test-evidence | ─ | ○ | ○ | ● | ● |

⚡ 触发条件:

- `nfr.md` (s 档):本次改动改 NFR 数字时必填
- `acceptance.md` (tech 档):本次改动影响外部可观测行为时必填
- `ai-spec.md` (s/m 档):本次改动引入或修改 AI 能力时必填
- `adr.md` (s 档):本次改动引入新依赖 / 选型 / 协议时必填

详见:[agile-tiers.md](agile-tiers.md)

---

## 四、单一事实源(SSoT)

### 4.1 四条铁律

1. **一处定义** — 每个事实只有一个主笔制品
2. **ID 引用** — 其他制品引用主笔制品的稳定 ID,不复述正文
3. **延伸不重复** — 下游可增加新事实,不能复述上游
4. **职责单一** — 每个制品只回答一个核心问题

### 4.2 禁止重复清单(机器化由 ssot Validator 守门)

```text
[ ] vision.md 不出现功能能力 / NFR 数字 / AI 模型方案
[ ] stories.md 不写"系统 SHALL/MUST",只写用户视角
[ ] requirements.md 不出现完整 GIVEN/WHEN/THEN、表名、接口字段
[ ] nfr.md 是唯一非功能目标值来源
[ ] acceptance.md 不复述需求正文,只写 predicate / 数据集 / 验证方法
[ ] product-design.md 不出现表结构 / API 字段 / 视觉规范
[ ] risks.md 是产品视角风险,工程实施风险归 proposal
[ ] rollout.md 不写代码级监控,只写埋什么 / 阈值
[ ] glossary.md 是术语唯一事实源,其他制品只引用 GLOSS-*
[ ] ai-spec.md 不指定具体模型品牌(归 adr.md)
[ ] architecture.md 不写 capability 内部实现
[ ] design.md 不重写 architecture 全局决策
[ ] proposal.md 不复述需求和架构,只引上游 ID
[ ] specs/**/*.md 不写业务背景,只写行为契约
[ ] test-cases.md 不重写 ACC-* predicate
[ ] test-evidence.md 不修改通过标准
```

详见:[single-source-of-truth.md](single-source-of-truth.md)

---

## 五、12 Validator 守门体系

### 5.1 严重度

- **ERROR** — 违反硬约束,blocking,必须修
- **WARNING** — 违反软约束,strict 模式 blocking;可在 review-log 显式豁免
- **INFO** — 提示性,无需必修

### 5.2 12 Validator 全集

| # | Validator | 职责 | 严重度 | 启用条件 |
| :---: | :--- | :--- | :--- | :--- |
| 1 | **matrix** | 19×5 制品矩阵(必填件存在 / 跳过件不存在) | ERROR / INFO | 所有 schema |
| 2 | **trace** | 引用真实性(路径 / 锚点 / 跨 change ID 兜底) | ERROR | 所有 schema |
| 3 | **ai-constraints** | AI 5 类硬约束(fallback / 内网 / 不调公网 / DATA isolation / acceptance-FALLBACK) | ERROR | 仅 AI 项目 |
| 4 | **perf-budget** | 5 字段必填 / target 是 predicate / 命名方向规范 / 项目级硬约束 | ERROR / INFO / WARNING | pd-driven + spec-driven-* |
| 5 | **ssot** | EARS 仅 spec / Scenario 仅 spec / 系统视角不在 stories / 模型品牌不在 ai-spec / mermaid 不在 glossary | ERROR | pd-driven + spec-driven-* |
| 6 | **language** | UTF-8 NFC + 中文比例 ≥ 30% + 中英文空格 | ERROR / INFO | 所有 schema |
| 7 | **nfr-acceptance-coverage** | NFR 必引 ACC + ACC 必引 REQ + 引用 ACC 真实存在 | ERROR / WARNING | pd-driven |
| 8 | **glossary-usage** | 定义的 GLOSS-* 至少被引一次 | INFO | pd-driven + m/l 档 |
| 9 | **scenario-quality** | Requirement 至少 1 个 Scenario / Gherkin 三段(GIVEN+WHEN+THEN)/ 名称不重复 | ERROR | 所有 schema(凡有 specs/) |
| 10 | **id-uniqueness** | 同 change 内 ID 仅定义一次 | ERROR | 所有 schema |
| 11 | **dev-coverage** | 开发包必须覆盖 PD 包全部 REQ-FN-* / ACC-*(防漏功能) | ERROR / WARNING | spec-driven-* |
| 12 | **pre-archive** | 归档前完整性(tasks 全勾 / m-l test-evidence 必填 / review-log 留痕) | ERROR / WARNING | opt-in(env 或 status: ready-to-archive) |

### 5.3 全局开关

```yaml
# openspec/config.yaml
aiko:
  enabled: true       # 项目级总开关(默认 false 向后兼容)
```

```bash
AIKO_OPENSPEC_ENABLED=1     # 环境级开关
AIKO_VALIDATORS=matrix,trace # 仅启用指定
AIKO_PRE_ARCHIVE=1           # 启用归档前检查
```

详见:[validator-catalog.md](validator-catalog.md)

---

## 六、AI Skill 协议(让 AI 起草)

### 6.1 4 个 Aiko Skill

| Skill | 作用 | 何时用 |
| :--- | :--- | :--- |
| **aiko-new-change** | 建新 change(决策树 + schema 推导 + 骨架) | 任何新 change 起步 |
| **aiko-draft-artifact** | 起草任意单个制品(矩阵 + SSoT 守则) | 单件起草 |
| **aiko-pd-package** | PD 包专用 10 件套工作流 | m / l 档 PD 起草 |
| **aiko-pd-to-dev** | 从 PD 包推导开发包 + 测试包(本工具链核心) | PD 包就绪后开发起步 |
| **aiko-validate-and-fix** | 跑 Validator + 按错误码自动修 | 任何起草后 |

### 6.2 aiko-pd-to-dev 7 步流程(可控、高质量、不漏功能)

```text
1. 读 PD 包(列全部 REQ / ACC 给用户确认无遗漏)
   ↓
2. 工程视角探讨(强制 AskUserQuestion 3-5 个问题)
   - 服务归属:既有还是新建?
   - 数据存储:DB / Redis / 不存?
   - 性能预算分配:子调用怎么切?
   - 模型选型:复用上游 ADR 还是另选?
   - 降级路径:哪几条?
   ↓
3. 沉淀决策摘要,等用户确认
   ↓
4. 推导命名 + schema(<x>-pd → <x> + <x>-test)
   ↓
5. 用 OpenSpec 原生 /opsx:propose 生成开发包
   - proposal:工程视角 Why / What / Impact + 硬约束自检
   - specs:每个 PD REQ → 一个 Requirement(EARS + Gherkin)
     带 trace 注释 <!-- trace: REQ-FN-X -->
   - design:模块结构 + 配置项 + 错误码(s 档可选)
   - tasks:每个 PD ACC → 一行 ACC checklist + 任务步骤
   - review-log:档位决策 / SKIPPED-CONDITIONAL 留痕
   ↓
6. 同流程生成 -test 包(每个 ACC → 1 个 TC)
   ↓
7. 跑 aiko-validate.sh,dev-coverage Validator 必须全过
   - 漏 REQ → 必修
   - 漏 ACC → 必修
   - 漏 fallback → WARNING(可在 review-log 备注)
```

详见:`.cursor/skills/aiko-pd-to-dev/SKILL.md`

---

## 七、典型工作流

### 7.1 PD 端(产品仓库)

```text
PD 用 aiko-new-change skill 建 <feature>-pd change
   ↓
按 m/l 档矩阵起草 PD 10 件套(用 aiko-pd-package skill 引导)
   ↓
跑 aiko-validate.sh → 11 Validator 全过(0 ERROR / 0 WARNING)
   ↓
PD 包标 status: ready-to-archive,git push
   ↓
PD 包以 zip / git / 任意方式送达开发仓库
```

### 7.2 开发端(开发仓库)

```text
PD 包送达 → 放入 openspec/changes/<feature>-pd/
   ↓
开发用 aiko-pd-to-dev skill,AI 探讨工程视角
   ↓
生成 <feature>(开发包)+ <feature>-test(测试包)
   ↓
dev-coverage Validator 强制覆盖 PD 全部 REQ / ACC
   ↓
真实编码 + 跑测试 → tasks 全勾 + test-evidence 全 pass
   ↓
status: ready-to-archive → pre-archive Validator 通过 → 归档
```

### 7.3 三层守门

| 层 | 触发时机 | 守门工具 |
| :--- | :--- | :--- |
| **本地 hook** | git commit 时 | `.git/hooks/pre-commit` 跑 aiko-validate.sh |
| **本地 IDE** | AI 起草时 | aiko-* skill 在生成前自检 |
| **CI** | PR / push 时 | GitHub Actions 跑 aiko-validate.sh |

详见:[end-to-end-walkthrough.md](end-to-end-walkthrough.md) / [openspec-ci.md](openspec-ci.md)

### 7.4 制品包协作与统一归档

#### 7.4.1 制品包依赖模型

一个功能交付由 **1 PD 包 : 1 Test 包 : N Dev 包** 组成：

```text
PD 制品包 (1 个,pd-driven)
    │
    ├──────────► 测试制品包 (1 个,test-driven)
    │            基于 PD acceptance 生成验收/功能/E2E 测试用例
    │
    └──────┬───► 开发制品包 A (spec-driven-<档位>)
           │     按 capability 拆分,各自引用同一 PD 包 + 测试包
           ├───► 开发制品包 B
           └───► 开发制品包 C
```

关联声明在 `.openspec.yaml`：

```yaml
# 开发制品包 .openspec.yaml
schema: spec-driven-s
change-type: s
status: draft
group: extract-meeting-action-items       # 统一归档组 ID
references:
  - type: pd
    change: extract-meeting-action-items-pd
  - type: test
    change: extract-meeting-action-items-test
```

#### 7.4.2 制品状态机

每个制品包（change）有独立的 `status` 字段，流转全在本地执行：

```text
draft ──► in-progress ──► in-review ──► approved ──► ready-to-archive ──► archived
  │                          │              │
  └──────── rejected ◄──────┘              │
             (回退到 in-progress)           │
                                           └──► 归档触发统一归档
```

| 状态 | 含义 | 允许操作 |
| :--- | :--- | :--- |
| `draft` | 刚创建,尚未开始 | 编辑制品 |
| `in-progress` | 正在编写 | 编辑制品 |
| `in-review` | 提交 review | 等待 reviewer 操作 |
| `approved` | review 通过 | 不再修改制品内容 |
| `ready-to-archive` | 准备归档 | 触发归档操作 |
| `archived` | 已归档 | 只读 |
| `rejected` | review 驳回 | 回退修改 |

#### 7.4.3 双模式状态管理

状态变更支持两种模式,**可并存,可配置**：

**本地模式（默认）**

```yaml
# .openspec.yaml
status: approved
status-source: local    # 本地手动变更
```

- 开发者本地修改 `status` 字段
- 适用场景：个人项目、小团队、快速迭代

**远端模式（aiko-ide 集成）**

```yaml
# .openspec.yaml
status: approved
status-source: remote
status-endpoint: https://aiko-ide.internal/api/v1/changes/status
last-synced: 2026-05-18T06:00:00Z
```

- 状态由 aiko-ide 各角色面板操作后推送
- 本地执行 `sync-status` 从远端拉取最新状态写入本地 `status`
- **所有流转逻辑只看本地 `status` 字段**（不管来源）

两种模式的核心原则：**本地是执行引擎,远端是数据源之一。**

#### 7.4.4 角色分工与制品归属

| 角色 | 生成的制品 | 所在位置 | review 者 |
| :--- | :--- | :--- | :--- |
| PD | requirements / acceptance / glossary / ai-spec / vision / stories / nfr / ... | `<feature>-pd/` | 架构 + 开发 |
| 测试 | test-cases / test-evidence | `<feature>-test/` | 开发 + PD |
| 开发 | proposal / specs(delta) / design / tasks + 单测/集成测试 | `<feature>/` | PD + 测试 |
| 架构 | architecture / adr / quality-attributes | `<feature>-arch/` | 开发 + PD |

各角色在各自的 change 目录独立推进,互不干扰,通过 `references` 声明依赖关系。

#### 7.4.5 跨仓库协作流

制品可能分布在不同仓库（PD 仓库、开发仓库、测试仓库）：

```text
┌─────────────────────┐     ┌─────────────────────────────────────────┐
│  PD 仓库 / 远端     │     │  开发仓库（本地）                        │
│                     │     │                                         │
│  <feature>-pd/      │────►│  openspec/changes/<feature>-pd/  (拉取) │
│    requirements.md  │ pull│                                         │
│    acceptance.md    │     │  用 aiko-pd-to-dev 推导                 │
│    ...              │     │    ↓                                    │
│                     │     │  openspec/changes/<feature>/     (生成) │
│  状态: approved     │     │  openspec/changes/<feature>-test/(生成) │
│                     │     │                                         │
│  review 面板        │────►│  sync-status 拉取状态                   │
│  (aiko-ide)         │ sync│    → 写入本地 .openspec.yaml status     │
└─────────────────────┘     └─────────────────────────────────────────┘
```

原则：
- 远端提供 PD 包原文 + review 状态
- 本地执行所有生成、校验、流转、归档
- 归档结果可推回远端（后续 aiko-ide 集成）

#### 7.4.6 统一归档流程

归档时把同 `group` 的 PD + Dev(N个) + Test 包一起归档：

```bash
openspec archive --group extract-meeting-action-items
```

执行步骤：

1. **识别关联包** — 按 `group` 字段或命名约定（`*-pd` / 主体 / `*-test`）找到所有包
2. **状态检查**（可配置）：
   - 严格模式（`archive.requireReview: true`）：所有包 status 必须 == `approved` 或 `ready-to-archive`
   - 宽松模式（`archive.requireReview: false`）：跳过检查直接归档
   - 如果 `status-source: remote`：先 sync 远端最新状态再判断
3. **Merge 到 specs/**：
   - `specs/<capability>/spec.md` — delta merge（ADDED/MODIFIED/REMOVED）
   - `specs/architecture/adr/` — append（按 ADR ID 去重）
   - `specs/requirements/glossary.md` — append（按 GLOSS-* ID 去重）
   - `specs/test-baseline/acceptance-registry.md` — append（按 ACC-* ID 去重）
4. **移到 archive/** — 所有关联包打包移到同一个日期目录：

```
archive/
└── 2026-05-18-extract-meeting-action-items/
    ├── pd/                           # PD 包快照
    │   ├── .openspec.yaml
    │   ├── requirements.md
    │   ├── acceptance.md
    │   └── ...
    ├── dev-meeting-extraction/       # 开发包 A 快照
    │   ├── .openspec.yaml
    │   ├── proposal.md
    │   ├── specs/meeting-action-extraction/spec.md
    │   └── tasks.md
    ├── dev-notification-push/        # 开发包 B 快照(如有)
    │   └── ...
    └── test/                         # 测试包快照
        ├── .openspec.yaml
        ├── test-cases.md
        └── test-evidence.md
```

5. **更新 specs/** 最终状态

归档后 `openspec/specs/` 结构：

```
openspec/specs/
├── capabilities/                # 行为契约（delta merge 累积）
│   ├── nlp-command-intake/spec.md
│   ├── meeting-action-extraction/spec.md
│   └── ...
├── architecture/                # 架构活文档（append 累积）
│   ├── overview.md
│   └── adr/
│       ├── ADR-001-vllm.md
│       └── ...
├── requirements/                # 需求基线（append 累积）
│   ├── glossary.md              # 全局术语
│   └── nfr-baseline.md          # 全局 NFR
└── test-baseline/               # 验收基线（append 累积）
    └── acceptance-registry.md   # 全部 ACC 条目索引
```

#### 7.4.7 配置

```yaml
# openspec/config.yaml
aiko:
  enabled: true
  archive:
    requireReview: true          # true=强制状态检查 / false=跳过
    groupByNaming: true          # 按 *-pd/*-test 命名自动识别关联包
    merge:
      - source: specs
        target: capabilities
        strategy: delta
      - source: architecture
        target: architecture
        strategy: append
        matchBy: id              # ADR-* 去重
      - source: requirements
        target: requirements
        strategy: append
        matchBy: id              # GLOSS-* / REQ-NFR-* 去重
      - source: test-baseline
        target: test-baseline
        strategy: append
        matchBy: id              # ACC-* 去重
  status:
    source: local                # local | remote
    endpoint: null               # remote 时填 aiko-ide API URL
    syncOnArchive: true          # 归档前自动 sync
```

#### 7.4.8 测试分工

| 测试类型 | 谁写 | 放哪里 | 必需? |
| :--- | :--- | :--- | :--- |
| 功能测试用例（基于 acceptance） | 测试人员 | `<feature>-test/test-cases.md` | s+ 档必需 |
| 单元测试 | 开发 | 代码仓库 `tests/unit/` | 开发本地规范,必须 |
| 集成测试 | 开发 | 代码仓库 `tests/integration/` | 开发本地规范,必须 |
| E2E / 自动化测试 | 测试人员 | 取决于测试包要求 | 测试包定义 |
| test-evidence | 测试 + 开发各贡献 | `<feature>-test/test-evidence.md` | m/l 档必须 |

---

## 八、全集术语表

> **本表是产品 / 架构 / 开发 / 测试用词的唯一权威**。任何制品里出现这些术语都按本表的定义,不允许私自重新定义。

### 8.1 角色与流程

| 术语 | 英文 | 定义 | 出处 |
| :--- | :--- | :--- | :--- |
| **角色** | role | Aiko 4 个角色:产品 / 架构 / 开发 / 测试 | master-design.md §2 |
| **PD(产品设计)** | product design | 主笔 PD 10 件套(vision/stories/requirements/nfr/acceptance/...)的角色 | 同上 |
| **架构师** | architect | 主笔架构 3 件套(architecture/adr/quality-attributes)的角色 | 同上 |
| **开发** | developer | 主笔开发 4 件套(proposal/specs/design/tasks)的角色 | 同上 |
| **测试** | tester / QA | 主笔测试 2 件套(test-cases/test-evidence)的角色 | 同上 |
| **change** | change | 一次工程改动的容器,对应 `openspec/changes/<name>/` 目录,含若干制品 | OpenSpec 原生 |
| **change-type** | change-type | 5 档分档之一(xs/s/tech/m/l),决定写哪些制品 | agile-tiers.md |
| **schema** | schema | 制品集合模板,7 种:pd-driven / arch-driven / test-driven / spec-driven-{xs,s,tech,m,l} | OpenSpec 原生 |
| **scale** | scale | 字段填充程度,3 档:small / medium / large | OpenSpec 原生 |
| **review-log** | review log | 评审日志,记录升降档决策、SKIPPED-CONDITIONAL、争议结论 | AGENTS.md §0 |
| **archive** | archive | change 归档(从 `openspec/changes/` 移到 `openspec/changes/archive/`)| OpenSpec 原生 |

### 8.2 PD 层术语(业务视角)

| 术语 | 英文 | 定义 | 主笔制品 |
| :--- | :--- | :--- | :--- |
| **vision** | vision | 业务决策:为什么做、给谁、做哪些范围、何时发 | vision.md |
| **goal** | goal | 业务目标(可度量) | vision.md `GOAL-*` |
| **persona** | persona | 用户画像 | vision.md `PERSONA-*` |
| **scope** | scope | 范围与非范围 | vision.md `SCOPE-*` |
| **milestone** | milestone | 里程碑 | vision.md `MILE-*` |
| **scenario(用户场景)** | user scenario | 用户视角的场景,用 narrative 形式 | stories.md `SCEN-*` |
| **story(用户故事)** | user story | "作为...我想...以便..." 三段式 | stories.md `STORY-*` |
| **requirement(功能需求)** | requirement | 系统应做哪些功能能力 | requirements.md `REQ-FN-* / REQ-ALG-* / REQ-SEC-* / REQ-DOC-*` |
| **NFR(非功能需求)** | non-functional requirement | 系统属性的目标值(性能 / 可用性 / 安全 / 观测 / 兼容 / 国际化 / 无障碍) | nfr.md `REQ-NFR-PERF-*` 等 |
| **acceptance(验收门禁)** | acceptance criteria | 上线前必过的客观指标 + 数据集 + 测量方法 | acceptance.md `ACC-*` |
| **product-design** | product design | 产品层设计:原型 / 信息架构 / 交互三态 | product-design.md `DESIGN-* / IA-* / INTERACT-*` |
| **risk** | risk | 产品视角风险(价值 / 可用性 / 可行性 / 商业可行性 4 类) | risks.md `RISK-*` |
| **assumption** | assumption | 假设 | risks.md `ASSUM-*` |
| **dependency(依赖)** | dependency | 外部依赖 | risks.md `DEP-*` |
| **rollout(灰度发布)** | rollout | 灰度策略 / 阶段门槛 | rollout.md `ROLL-*` |
| **metric(运营埋点)** | metric | 运营指标埋点 | rollout.md `METRIC-*` |
| **alert(告警)** | alert | 告警阈值与处置 | rollout.md `ALERT-*` |
| **SOP(标准操作)** | standard operating procedure | 回滚 / 客服 / 用户文档等 | rollout.md `SOP-*` |
| **glossary(术语)** | glossary | 项目术语 + 别名 + 反例 | glossary.md `GLOSS-*` |
| **AI 问题框架** | AI problem framing | 为什么用 AI / 替代不了 / 改进预期 | ai-spec.md `AI-FRAME-*` |
| **MODEL** | model spec | AI 模型需求(任务定义 / IO / 延迟 / 部署边界) | ai-spec.md `MODEL-*` |
| **DATA** | data spec | 训练 / 评估数据集规范(隔离 / 隐私 / 流水线) | ai-spec.md `DATA-*` |
| **EVAL** | evaluation | 上线门禁评估 + 持续运营评估 | ai-spec.md `EVAL-*` |
| **GUARD(护栏)** | guardrail | 失败模式 / fallback chain / 置信度档位 / human-in-the-loop | ai-spec.md `GUARD-*` |
| **ai-boundary** | AI boundary | 一个 REQ 的 AI 能力边界(allowed / forbidden / fallback) | requirements.md REQ yaml block 字段 |

### 8.3 架构层术语

| 术语 | 英文 | 定义 | 主笔制品 |
| :--- | :--- | :--- | :--- |
| **architecture** | architecture | 系统级边界、分层、组件、数据流 | architecture.md `ARCH-*` |
| **ADR(架构决策记录)** | architecture decision record | 关键决策 + 候选方案 + 取舍 + 撤销条件 | adr.md `ADR-*` |
| **quality attribute(质量属性)** | quality attribute | NFR 通过架构策略保障的具体方法 | quality-attributes.md `QA-*` |
| **deployment-boundary** | deployment boundary | 部署边界(企业内网 / 数据驻留 / mTLS) | architecture.md / ai-spec.md MODEL |

### 8.4 开发层术语

| 术语 | 英文 | 定义 | 主笔制品 |
| :--- | :--- | :--- | :--- |
| **proposal(工程提案)** | proposal | 本次 change 的 Why / What / Impact + 硬约束自检 | proposal.md |
| **capability** | capability | 一组对外行为契约(EARS Requirement + Scenario)| specs/<capability>/spec.md |
| **EARS** | EARS | Easy Approach to Requirements Syntax,关键词 WHEN/THEN/IF/SHALL/WHILE/WHERE | specs/ Requirement |
| **Gherkin** | Gherkin | GIVEN/WHEN/THEN/AND 三段场景描述 | specs/ Scenario |
| **Requirement(行为契约)** | requirement | spec.md 中 `### Requirement: <name>` 段 | specs/<cap>/spec.md |
| **Scenario(场景)** | scenario | spec.md 中 `#### Scenario: <name>` 段,必含 GIVEN+WHEN+THEN | specs/<cap>/spec.md |
| **delta** | delta | spec 改动类型:`## ADDED / MODIFIED / REMOVED / RENAMED Requirements` | OpenSpec 原生 |
| **design(内部设计)** | design | capability 内部实现:模块 / 数据结构 / API 契约 / 错误码 / 配置 | design.md |
| **task** | task | 实施步骤(checkbox `- [ ]` / `- [x]`)| tasks.md |
| **trace.upstream** | trace upstream | 引上游事实的 ID(路径锚点 / 裸 ID)| 任意 yaml front-matter / yaml block |
| **trace.downstream** | trace downstream | 被下游引用 | 同上 |

### 8.5 测试层术语

| 术语 | 英文 | 定义 | 主笔制品 |
| :--- | :--- | :--- | :--- |
| **test case(测试用例)** | test case | TC-* 编号、对应 ACC、输入 / 预期 / 验证方法 / 测试脚本 | test-cases.md `TC-*` |
| **test evidence(测试证据)** | test evidence | 实测结果:输入 / 实际输出 / verdict / ci-run-id / trace_id | test-evidence.md `EV-*` |
| **fallback(降级)** | fallback | AI 不可用时切换到手动 / 表单 / 简化路径 | requirements ai-boundary + acceptance ACC-*-FALLBACK |
| **chaos test** | chaos test | 注入故障(超时 / 5xx / 熔断 / 数据缺失)验证 fallback | test-cases.md / 实施 |
| **regression(回归)** | regression test | 验证既有功能不被破坏 | test-cases.md / test-evidence.md |
| **benchmark** | benchmark | 准确率 / 性能压测,产出 metric | tasks.md / test-evidence.md |

### 8.6 SSoT / 守门术语

| 术语 | 英文 | 定义 | 主笔 |
| :--- | :--- | :--- | :--- |
| **SSoT(单一事实源)** | single source of truth | 每个事实只在一处定义,其他制品引 ID | single-source-of-truth.md |
| **ID** | identifier | 制品 / 条目的稳定标识符,大写 + 横杠(REQ-FN-NLP-001) | 各制品 |
| **裸 ID 引用** | bare ID reference | 不带路径的 ID(REQ-FN-001)| 用法 |
| **路径锚点引用** | path anchor reference | `<path>.md#<ID>` 形式 | 跨 change 引用首选 |
| **External ref** | external reference | 引项目外文件(AGENTS.md / docs/),Validator 跳过校验 | 用法 |
| **Validator** | validator | Aiko 12 个机器化校验器之一 | tools/openspec-aiko/src/aiko/validators/ |
| **strict 模式** | strict mode | `--strict` 时 WARNING 也算失败 | OpenSpec CLI |
| **SKIPPED-CONDITIONAL** | conditionally skipped | 触发条件式制品因条件不成立而跳过,需在 review-log 留痕 | review-log.md |
| **SKIPPED-OPTIONAL** | optionally skipped | 选填制品因主笔决定不写,可在 review-log 备注 | review-log.md |
| **pre-archive** | pre-archive check | 归档前完整性检查(opt-in,Validator 12) | 流程 |
| **dev-coverage** | dev coverage check | 开发包对 PD 包 REQ-FN / ACC 的覆盖率检查(Validator 11) | 流程 |

### 8.7 AI 与硬约束术语(AGENTS.md §Hard Constraints)

| 术语 | 英文 | 定义 | 数字硬指标 |
| :--- | :--- | :--- | :--- |
| **AI fallback 必填** | AI fallback required | 任何 AI 能力必须有可测试降级路径 | — |
| **企业内网部署** | enterprise-internal-only | AI 模型与数据不出企业内网 | `network: enterprise-internal-only` |
| **公网 LLM 禁用** | no public LLM | 严禁调用 openai.com / anthropic.com / claude.ai 等 | `external_llm_call_count: = 0` |
| **DATA isolation strict** | strict data isolation | 训练集与评估集严格隔离 | `train-eval-overlap: 0` |
| **PII mask** | PII masking | 手机号 / 邮箱 / 工号在写日志前脱敏 | `pii_in_log_count: = 0` |
| **NFC 归一化** | NFC normalization | 中文实体名 UTF-8 NFC | `unicodedata.normalize('NFC', x)` |
| **指令解析延迟** | command parse latency | NLP 入口端到端 P95 | `parse_latency_p95_ms <= 5000` |
| **工位匹配延迟** | seat match latency | 工位查询 / 匹配 P95 | `seat_match_latency_p95_ms <= 3000` |
| **统计汇总耗时** | stat aggregate duration | 离线统计 / 报表 | `stat_aggregate_duration_ms <= 60000` |
| **意图识别准确率** | intent accuracy | 意图分类 | `intent_accuracy >= 0.90` |
| **推荐准确率** | recommend accuracy | 推荐 hit_rate | `recommend_accuracy >= 0.95` |

### 8.8 工具链术语

| 术语 | 定义 | 命令 / 路径 |
| :--- | :--- | :--- |
| **bootstrap** | 初始化本地 OpenSpec Aiko 副本(npm ci + build) | `./scripts/bootstrap-openspec.sh` |
| **aiko-validate** | 跑全部 change 的 Aiko 校验 | `./scripts/aiko-validate.sh` |
| **trace-graph** | 跨 change 互引用 mermaid 图 | `./scripts/build-trace-graph.sh` |
| **pre-commit hook** | git commit 时自动跑 aiko-validate | `.git/hooks/pre-commit` |
| **openspec CLI** | OpenSpec 命令行工具 | `tools/openspec-aiko/bin/openspec.js` |
| **vendored** | 仓库内 vendored OpenSpec 副本 | `tools/openspec-aiko/` |
| **AIKO-PATCH** | OpenSpec 原文件改动标记(git rebase 时定位)| `// AIKO-PATCH:` 注释 |
| **Aiko Validator Registry** | 12 个 Validator 注册表 | `src/aiko/registry.ts` |
| **AikoValidator** | 单个 Validator 接口 | `src/aiko/validator-types.ts` |
| **TIER_MATRIX** | 19×5 矩阵的代码定义 | `src/aiko/tier-matrix.ts` |
| **AikoChangeMetadata** | 扩展的 .openspec.yaml zod schema | `src/aiko/change-metadata.aiko.ts` |

### 8.9 流程术语

| 术语 | 定义 | 文档 |
| :--- | :--- | :--- |
| **Aiko 决策树** | 5 步自检判 change-type | agile-tiers.md |
| **升档** | 改动期间发现复杂度超预期,升到下一档 | agile-tiers.md |
| **降档(禁止)** | 简化文档加速,违反铁律 | agile-tiers.md |
| **跨角色协作** | PD 包 → 架构包 → 开发包 → 测试包 trace 互引用 | trace-graph.md |
| **配套包** | 同 feature 的 4 包(`<x>-pd` / `<x>-arch` / `<x>` / `<x>-test`) | 命名约定 |
| **制品包(artifact package)** | 一个 change 目录,含某角色为某功能产出的全部制品 | master-design.md §7.4 |
| **group** | 统一归档组 ID,把 PD/Dev/Test 包关联为一个交付单元 | .openspec.yaml `group` 字段 |
| **统一归档** | 把同 group 的所有制品包一次性归档(merge + archive) | `openspec archive --group` |
| **status-source** | 状态变更来源:local(手动) 或 remote(aiko-ide 推送) | .openspec.yaml `status-source` 字段 |
| **sync-status** | 从远端拉取最新 review 状态写入本地 | aiko-ide 集成接口 |
| **merge strategy: delta** | ADDED/MODIFIED/REMOVED 精确合并(用于 spec.md) | specs-apply.ts |
| **merge strategy: append** | 按 ID 去重追加(用于 glossary/ADR/ACC) | 待实现 |

---

## 九、相关专题

读完本总纲后,按需深入:

| 主题 | 文档 | 何时看 |
| :--- | :--- | :--- |
| **30 分钟上手** | [quickstart.md](quickstart.md) | 新成员 day 1 |
| **决策树 + 19×5 矩阵详细版** | [agile-tiers.md](agile-tiers.md) | 建新 change 时 |
| **SSoT 准则 + 禁止重复清单** | [single-source-of-truth.md](single-source-of-truth.md) | 起草任意制品时 |
| **12 个 Validator 完整规则** | [validator-catalog.md](validator-catalog.md) | Validator 报错时 |
| **Entity Schema 实现定义** | [entity-schema.md](entity-schema.md) | 起草 / 校验 / 渲染实体字段时 |
| **本地 + CI 集成** | [openspec-ci.md](openspec-ci.md) | 配置 hook / CI |
| **端到端真实日志** | [end-to-end-walkthrough.md](end-to-end-walkthrough.md) | 想看完整流程 demo |
| **跨 change 引用图** | [trace-graph.md](trace-graph.md) | 自动生成,看依赖网络 |
| **开发 × 分支 × 门禁总览** | [architecture-overview.md](architecture-overview.md) | 一图读懂主流程 |
| **原子能力与编排配方** | [atomic-capabilities.md](atomic-capabilities.md) | 需求类型如何组合原子 |
| **Validator 源码 README** | [../tools/openspec-aiko/src/aiko/README.md](../tools/openspec-aiko/src/aiko/README.md) | 加新 Validator 时 |
| **项目宪法** | [../AGENTS.md](../AGENTS.md) | **必读** |

---

## 维护说明

- 本文档**不是细节文档**,只回答"是什么 / 怎么协作"。具体细节看相关专题。
- 加新制品 / Validator / skill / schema 时,必须同步更新本文档 + 全集术语表。
- 全集术语表是用词权威,任何制品出现新术语必须先入本表再用。
