# Aiko SDD 总体设计 + 全集术语表

> **一份文档读懂 Aiko**:四角色 4 条 lane(整体文档制品)+ change-type lane 级开关 + trace 流转 + flow 校验 + 统一归档晋升,产品 / 架构 / 开发 / 测试用词一致。
> 配套深入文档见末尾「相关专题」。

## 目录

- [一、产品定位](#一产品定位)
- [二、四角色 + 4 条 lane(整体文档制品)](#二四角色--4-条-lane整体文档制品)
- [三、change-type lane 级开关(决定写哪些 lane)](#三change-type-lane-级开关决定写哪些-lane)
- [四、trace 流转(下游引上游,不重写)](#四trace-流转下游引上游不重写)
- [五、flow 校验守门体系](#五flow-校验守门体系)
- [六、AI Skill 协议(让 AI 起草)](#六ai-skill-协议让-ai-起草)
- [七、典型工作流](#七典型工作流)
- [八、全集术语表](#八全集术语表)
- [九、相关专题](#九相关专题)

---

## 一、产品定位

Aiko SDD(Spec-Driven Development)是基于 OpenSpec 1.3.x 扩展的**软件研发生命周期标准化工具链**:

- **产品 / 架构 / 开发 / 测试 4 个角色,共 4 条 lane(整体文档制品)**统一交付格式 — 每条 lane 收成一份「整体 Markdown 文档」,可读优先,几乎不写 entity-yaml
- **核心资产是「流转」(trace)** — 制品内容随项目自由,制品之间怎么流转才是核心资产
- **change-type(xs / s / tech / m / l)作为 lane 级开关** 让敏捷与文档化同时成立 — 大改全 lane,小改单 lane,**按风险匹配文档量**,不让流程吃掉敏捷
- **flow 模式校验从宽守门** — 只守「制品齐全 + trace 闭环 + 场景质量 + 顺序」,不卡单个制品的内部格式

适用场景:**AI-native 开发团队**(用 Cursor / Kiro / Claude Code 等 AI coding agent),需要把"业务到代码"的整个 SDLC 标准化、机器化、可追溯。

不适用:纯瀑布团队 / 不写文档的初创 / 没有 AI 工具的团队。

> **从旧模型(19 制品 × 5 档矩阵)到新模型的精神延续**:依旧「按风险匹配文档量」——大改写全部、小改只写一两份;只是把「19 个细粒度制品 + 那张 19×5 矩阵」收敛成「4 条整体文档 lane + lane 级开关」,把「格式硬校验」换成「流转闭环校验」。术语与制品清单全部换新,理念不变。

---

## 二、四角色 + 4 条 lane(整体文档制品)

### 2.1 角色 / lane 矩阵

| 角色 | 主笔 lane | 整体文档 | 关注 |
| :--- | :--- | :--- | :--- |
| **PD(产品设计)** | 产品(PD) | `prd.md`(+ `prototype/`) | 业务价值 / 用户场景 / 功能与非功能 / 验收门禁 |
| **架构师** | 架构(arch) | `architecture.md` | 系统分层 / 集成拓扑 / 关键边界 / ADR / 降级 / 安全 / 可观测 |
| **开发** | 开发(dev) | `dev.md`(+ `specs/<capability>/spec.md`) | 方案 / 内部设计 / 任务 / 对外行为契约 delta |
| **测试** | 测试(test) | `test.md` | 测试用例 / ACC↔TC 证据对账 |

**核心变化**:不再是「19 个独立小制品」,而是**每条 lane 一份整体 Markdown 文档**,用 `###` 标题或加粗承载 ID。只在文件顶部 frontmatter 用少量 yaml(声明 schema / change-type / trace 等),正文几乎不写 entity-yaml,**可读优先**。

### 2.2 4 条 lane 详解

#### 产品 lane(PD):`prd.md`

一份整体 PRD,按以下 7 节组织(ID 用 `###` 标题或加粗承载):

| 节 | 内容 | 承载 ID |
| :--- | :--- | :--- |
| 1 背景与目标 | vision / 业务目标 | `VISION-* / GOAL-*` |
| 2 用户与场景 | 用户画像 / 用户场景 | `PERSONA-* / SCEN-*` |
| 3 功能需求 | 功能 / 安全需求,各带「· 优先级」+「验收→ACC-」 | `REQ-FN-* / REQ-SEC-*` |
| 4 非功能 | 表格形式的 NFR | `REQ-NFR-*` |
| 5 验收门禁 | 由 REQ 反向引出,含可断言判据 + 示例 | `ACC-*`(← REQ) |
| 6 术语 | 项目术语 | `GLOSS-*` |
| 7 上线 | 灰度 / 告警 / 标准操作 | `ROLL-* / ALERT-* / SOP-*` |

> **附 `prototype/`**:一个完整前端工程(html / react / vue 任选)。`prd.md` 的 frontmatter 用 `prototype:` 字段指向它。

#### 架构 lane(arch):`architecture.md`

一份整体架构文档,内容含:系统分层(mermaid)/ 跨服务集成拓扑 / 关键边界 / ADR 决策(Context-Options-Decision-Consequences)/ 全局降级 / 安全 / 可观测。

- ID:`ARCH-* / ADR-*`
- **引用上游 `REQ-* / ACC-` 不重写**(只引 ID,事实留在 PD lane)

#### 开发 lane(dev):`dev.md` + `specs/<capability>/spec.md`

`dev.md` 一份整体开发文档,3 节:

1. **方案** — 引上游 ID 不重写
2. **内部设计** — mermaid 数据流 + 关键决策,引 `ARCH-* / ADR-*`
3. **任务** — `- [ ]` checklist

`specs/<capability>/spec.md`(对外行为契约 delta):

- `## ADDED Requirements`
- `### Requirement:` + `#### Scenario:` 用 GIVEN/WHEN/THEN
- 每条 trace 到 `REQ-* / ACC-*`
- 必须含 happy path + fallback 两类场景

#### 测试 lane(test):`test.md`

一份整体测试文档,2 节:

1. **测试用例** — `### TC-*`,引 `ACC-* / scenario`
2. **证据** — ACC↔TC 对账表,记 pass / 实测值

---

## 三、change-type lane 级开关(决定写哪些 lane)

**新模型用 change-type 作为 lane 级开关**:不再是「19 制品 × 5 档」那张大矩阵,而是「档位 → 开哪几条 lane」的简单映射。

### 3.1 决策树(必按顺序自检)

```text
1. 改外部行为? ─── 否 ──► tech(工程主导,跳过 PD lane)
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

### 3.2 lane 级开关矩阵

图例:●开启 / ○选填 / ─跳过

| change-type | 中文 | 产品(prd) | 原型(prototype) | 架构(architecture) | 开发(dev+spec) | 测试(test) | 例 |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `xs` | 极小 | ─ | ─ | ─ | ●(仅 dev.md) | ─ | 改阈值、修文案、扩词典 |
| `s` | 小 | ● | ○ | ─ | ● | ● | 加 NLP 新意图槽位 |
| `tech` | 工程 | ─ | ─ | ● | ● | ● | Spring Boot 升级、抽配置、性能优化 |
| `m` | 中 | ● | ● | ● | ● | ● | NLP 多轮补全完整能力 |
| `l` | 大 | ● | ● | ● | ● | ● | 工位推荐系统从 0 到 1(同 m,校验最严) |

逐档说明:

- **xs**:仅 `dev.md`(连 spec 都不强制,1 天内、不改外部行为的小改)。
- **s**:`prd.md` + `dev.md`(含 spec)+ `test.md`;原型选填。
- **tech**:`architecture.md` + `dev.md`(含 spec)+ `test.md`,**无 PD lane**(工程主导,不改外部行为)。
- **m**:全 lane(`prd.md` + 原型 + `architecture.md` + `dev.md` 含 spec + `test.md`)。
- **l**:同 m,最严校验。

分档决策树(是否改外部行为 / 跨业务线 / 跨子模块 / 1 天内…)与升降档规则**保留**。

详见:[agile-tiers.md](agile-tiers.md)

---

## 四、trace 流转(下游引上游,不重写)

> **制品内容随项目自由,制品之间怎么「流转」(trace) 才是核心资产。**

### 4.1 流转规则

1. **下游 frontmatter 声明上游** — `trace.upstream` 用**工作区根相对全路径**指向上游文件(如 `openspec/changes/<feat>-pd/prd.md`)。
2. **正文引用上游 ID** — `REQ-* / ACC-* / ARCH-* / ADR-*` 等,**不重写上游内容**。
3. **延伸不重复** — 下游可增加新事实(如 dev 的内部设计决策),不复述上游已定义的事实。
4. **职责单一** — 每条 lane 只回答自己那层的核心问题。

### 4.2 典型流转链

```text
prd.md (REQ-* / ACC- / VISION- / GLOSS-)
  │  trace.upstream → prd.md
  ├──────────► architecture.md (ARCH- / ADR-,引 REQ-/ACC- 不重写)
  │
  ├──────────► dev.md + specs/<cap>/spec.md
  │            (方案引 REQ-/ACC-,内部设计引 ARCH-/ADR-,
  │             spec 每条 Scenario trace REQ-/ACC-)
  │
  └──────────► test.md (TC-* 引 ACC-/scenario,证据表对账 ACC↔TC)
```

**核心铁律不变**:每个事实只有一个主笔位置(上游),下游一律引 ID,绝不复述正文。新模型把这条铁律从「19 制品两两禁重复清单」简化为「沿 trace 链只引不写」。

详见:[single-source-of-truth.md](single-source-of-truth.md) / [trace-graph.md](trace-graph.md)

---

## 五、flow 校验守门体系

### 5.1 flow 模式:校验从宽

新模型默认 **flow 模式**:**只守流转,不卡格式**。在 `openspec/config.yaml` 配置:

```yaml
# openspec/config.yaml
aiko:
  enabled: true
  validation:
    mode: flow          # flow=只守流转类校验,关掉格式类校验
```

- **关掉**格式类校验器(如 `entity-schema` / `perf-budget`)——制品内部格式随项目自由。
- **保留**流转类校验器——守住制品齐全、trace 闭环、场景质量、覆盖、顺序。

### 5.2 严重度

- **ERROR** — 违反硬约束,blocking,必须修
- **WARNING** — 违反软约束,strict 模式 blocking;可在评审记录里显式豁免
- **INFO** — 提示性,无需必修

### 5.3 flow 模式保留的校验器

| Validator | 职责 | 严重度 |
| :--- | :--- | :--- |
| **matrix(制品齐全)** | 按 change-type 应开的 lane 文档存在 / 应跳过的不存在 | ERROR / INFO |
| **trace(引用闭环)** | `trace.upstream` 路径真实 + 正文引用的 ID 在上游真实存在(闭环) | ERROR |
| **scenario-quality(场景质量)** | 每个 Requirement 至少 1 个 Scenario / Gherkin 三段(GIVEN+WHEN+THEN)/ 名称不重复 / 含 happy+fallback | ERROR |
| **coverage(覆盖)** | 开发与测试覆盖上游全部 `REQ-FN-* / ACC-*`(防漏功能) | ERROR / WARNING |
| **顺序(order)** | lane 间生成 / 归档顺序合规(PD → arch → dev → test) | ERROR / WARNING |

> **被关闭的格式类校验器**(flow 模式下不跑):`entity-schema`(实体 yaml 字段格式)、`perf-budget`(性能预算字段格式)等。如需回到严格格式校验,可把 `validation.mode` 切回 `strict`。

### 5.4 全局开关

```bash
AIKO_OPENSPEC_ENABLED=1        # 环境级开关
AIKO_VALIDATION_MODE=flow      # 环境级指定校验模式
AIKO_VALIDATORS=matrix,trace   # 仅启用指定校验器
```

详见:[validator-catalog.md](validator-catalog.md)

---

## 六、AI Skill 协议(让 AI 起草)

### 6.1 Aiko Skill

| Skill | 作用 | 何时用 |
| :--- | :--- | :--- |
| **aiko-new-change** | 建新 change(决策树 + lane 开关推导 + 骨架) | 任何新 change 起步 |
| **aiko-draft-lane** | 起草任意单条 lane 整体文档(按 lane 模板 + trace 守则) | 单 lane 起草 |
| **aiko-pd-package** | 产品 lane 专用 `prd.md` + `prototype/` 工作流 | m / l 档 PD 起草 |
| **aiko-pd-to-dev** | 从产品 lane 推导开发 lane + 测试 lane(本工具链核心) | PD lane 就绪后开发起步 |
| **aiko-validate-and-fix** | 跑 flow 校验 + 按错误码自动修 | 任何起草后 |

### 6.2 aiko-pd-to-dev 7 步流程(可控、高质量、不漏功能)

```text
1. 读产品 lane prd.md(列全部 REQ / ACC 给用户确认无遗漏)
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
4. 推导命名 + lane 开关(<x>-pd → <x> + <x>-test)
   ↓
5. 生成开发 lane dev.md + specs/<cap>/spec.md
   - dev.md 1 方案:引 REQ-/ACC- 不重写
   - dev.md 2 内部设计:mermaid 数据流 + 关键决策,引 ARCH-/ADR-
   - specs:每个 PD REQ → 一个 Requirement(GIVEN/WHEN/THEN)
     每条 Scenario trace REQ-/ACC-,含 happy+fallback
   - dev.md 3 任务:每个 PD ACC → 一行 checklist + 任务步骤
   ↓
6. 同流程生成测试 lane test.md(每个 ACC → 1 个 TC + 对账表)
   ↓
7. 跑 flow 校验,coverage 必须全过
   - 漏 REQ → 必修
   - 漏 ACC → 必修
   - 漏 fallback → WARNING(可在评审记录备注)
```

详见:`.cursor/skills/aiko-pd-to-dev/SKILL.md`

---

## 七、典型工作流

### 7.1 PD 端(产品仓库)

```text
PD 用 aiko-new-change skill 建 <feature>-pd change
   ↓
按 m/l 档起草产品 lane prd.md(7 节)+ prototype/(用 aiko-pd-package skill 引导)
   ↓
跑 flow 校验 → matrix / trace / scenario-quality 全过(0 ERROR / 0 WARNING)
   ↓
产品 lane 标 status: ready-to-archive,git push
   ↓
prd.md(+ prototype/)以 zip / git / 任意方式送达开发仓库
```

### 7.2 开发端(开发仓库)

```text
产品 lane 送达 → 放入 openspec/changes/<feature>-pd/
   ↓
开发用 aiko-pd-to-dev skill,AI 探讨工程视角
   ↓
生成 <feature>(开发 lane:dev.md + spec)+ <feature>-test(测试 lane:test.md)
   ↓
coverage 校验强制覆盖上游全部 REQ / ACC
   ↓
真实编码 + 跑测试 → 任务全勾 + 证据表全 pass
   ↓
status: ready-to-archive → 归档前检查通过 → 统一归档
```

### 7.3 三层守门

| 层 | 触发时机 | 守门工具 |
| :--- | :--- | :--- |
| **本地 hook** | git commit 时 | `.git/hooks/pre-commit` 跑 aiko-validate.sh(flow 模式) |
| **本地 IDE** | AI 起草时 | aiko-* skill 在生成前自检 |
| **CI** | PR / push 时 | GitHub Actions 跑 aiko-validate.sh(flow 模式) |

详见:[end-to-end-walkthrough.md](end-to-end-walkthrough.md) / [openspec-ci.md](openspec-ci.md)

### 7.4 lane 包协作与统一归档

#### 7.4.1 lane 包依赖模型

一个功能交付由 **1 PD lane : 1 Test lane : N Dev lane**(可选 1 arch lane)组成:

```text
产品 lane (1 个,prd.md + prototype/)
    │
    ├──────────► 架构 lane (0-1 个,architecture.md,引 REQ-/ACC-)
    │
    ├──────────► 测试 lane (1 个,test.md)
    │            基于 prd.md 验收门禁 ACC- 生成验收/功能/E2E 测试用例
    │
    └──────┬───► 开发 lane A (dev.md + specs/<cap>/spec.md)
           │     按 capability 拆分,各自引用同一产品 lane + 测试 lane
           ├───► 开发 lane B
           └───► 开发 lane C
```

关联声明在 `.openspec.yaml`:

```yaml
# 开发 lane .openspec.yaml
change-type: s
status: draft
group: extract-meeting-action-items       # 统一归档组 ID
trace:
  upstream:
    - openspec/changes/extract-meeting-action-items-pd/prd.md
references:
  - type: pd
    change: extract-meeting-action-items-pd
  - type: test
    change: extract-meeting-action-items-test
```

#### 7.4.2 lane 包状态机

每个 lane 包(change)有独立的 `status` 字段,流转全在本地执行:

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

状态变更支持两种模式,**可并存,可配置**:

**本地模式(默认)**

```yaml
# .openspec.yaml
status: approved
status-source: local    # 本地手动变更
```

- 开发者本地修改 `status` 字段
- 适用场景:个人项目、小团队、快速迭代

**远端模式(aiko-ide 集成)**

```yaml
# .openspec.yaml
status: approved
status-source: remote
status-endpoint: https://aiko-ide.internal/api/v1/changes/status
last-synced: 2026-05-18T06:00:00Z
```

- 状态由 aiko-ide 各角色面板操作后推送
- 本地执行 `sync-status` 从远端拉取最新状态写入本地 `status`
- **所有流转逻辑只看本地 `status` 字段**(不管来源)

两种模式的核心原则:**本地是执行引擎,远端是数据源之一。**

#### 7.4.4 角色分工与 lane 归属

| 角色 | 主笔 lane | 整体文档 | 所在位置 | review 者 |
| :--- | :--- | :--- | :--- | :--- |
| PD | 产品(PD) | `prd.md` + `prototype/` | `<feature>-pd/` | 架构 + 开发 |
| 测试 | 测试(test) | `test.md` | `<feature>-test/` | 开发 + PD |
| 开发 | 开发(dev) | `dev.md` + `specs/<cap>/spec.md` + 单测/集成测试 | `<feature>/` | PD + 测试 |
| 架构 | 架构(arch) | `architecture.md` | `<feature>-arch/` | 开发 + PD |

各角色在各自的 change 目录独立推进,互不干扰,通过 `trace.upstream` / `references` 声明依赖关系。

#### 7.4.5 跨仓库协作流

lane 包可能分布在不同仓库(PD 仓库、开发仓库、测试仓库):

```text
┌─────────────────────┐     ┌─────────────────────────────────────────┐
│  PD 仓库 / 远端     │     │  开发仓库(本地)                        │
│                     │     │                                         │
│  <feature>-pd/      │────►│  openspec/changes/<feature>-pd/  (拉取) │
│    prd.md           │ pull│    prd.md / prototype/                   │
│    prototype/       │     │                                         │
│    ...              │     │  用 aiko-pd-to-dev 推导                 │
│                     │     │    ↓                                    │
│  状态: approved     │     │  openspec/changes/<feature>/     (生成) │
│                     │     │  openspec/changes/<feature>-test/(生成) │
│  review 面板        │────►│  sync-status 拉取状态                   │
│  (aiko-ide)         │ sync│    → 写入本地 .openspec.yaml status     │
└─────────────────────┘     └─────────────────────────────────────────┘
```

原则:
- 远端提供产品 lane 原文 + review 状态
- 本地执行所有生成、校验、流转、归档
- 归档结果可推回远端(后续 aiko-ide 集成)

#### 7.4.6 统一归档晋升流程

归档时把同 `group` 的 PD + arch + Dev(N个) + Test 包**一起 merge 进基线 + 移 archive/**:

```bash
openspec archive --group extract-meeting-action-items
```

执行步骤:

1. **识别关联包** — 按 `group` 字段或命名约定(`*-pd` / `*-arch` / 主体 / `*-test`)找到所有 lane 包
2. **状态检查**(可配置):
   - 严格模式(`archive.requireReview: true`):所有包 status 必须 == `approved` 或 `ready-to-archive`
   - 宽松模式(`archive.requireReview: false`):跳过检查直接归档
   - 如果 `status-source: remote`:先 sync 远端最新状态再判断
3. **PD / arch / dev / test 一起 merge 进 `openspec/specs/` 基线**:
   - `specs/<capability>/spec.md` — delta merge(ADDED/MODIFIED/REMOVED)
   - `specs/architecture/` — append(按 `ARCH-* / ADR-*` ID 去重)
   - `specs/requirements/` — append(按 `GLOSS-* / REQ-NFR-*` ID 去重)
   - `specs/test-baseline/` — append(按 `ACC-*` ID 去重)
4. **移到 archive/** — 所有关联 lane 包打包移到同一个日期目录:

```
archive/
└── 2026-05-18-extract-meeting-action-items/
    ├── pd/                           # 产品 lane 快照
    │   ├── .openspec.yaml
    │   ├── prd.md
    │   └── prototype/
    ├── dev-meeting-extraction/       # 开发 lane A 快照
    │   ├── .openspec.yaml
    │   ├── dev.md
    │   └── specs/meeting-action-extraction/spec.md
    ├── dev-notification-push/        # 开发 lane B 快照(如有)
    │   └── ...
    └── test/                         # 测试 lane 快照
        ├── .openspec.yaml
        └── test.md
```

5. **更新 specs/** 最终状态

归档后 `openspec/specs/` 结构:

```
openspec/specs/
├── capabilities/                # 行为契约(delta merge 累积)
│   ├── nlp-command-intake/spec.md
│   ├── meeting-action-extraction/spec.md
│   └── ...
├── architecture/                # 架构活文档(append 累积,ARCH-/ADR- 去重)
│   └── architecture.md
├── requirements/                # 需求基线(append 累积)
│   ├── glossary.md              # 全局术语 GLOSS-*
│   └── nfr-baseline.md          # 全局 NFR REQ-NFR-*
└── test-baseline/               # 验收基线(append 累积)
    └── acceptance-registry.md   # 全部 ACC 条目索引
```

#### 7.4.7 配置

```yaml
# openspec/config.yaml
aiko:
  enabled: true
  validation:
    mode: flow                   # flow=只守流转 / strict=含格式校验
  archive:
    requireReview: true          # true=强制状态检查 / false=跳过
    groupByNaming: true          # 按 *-pd/*-arch/*-test 命名自动识别关联包
    merge:
      - source: specs
        target: capabilities
        strategy: delta
      - source: architecture
        target: architecture
        strategy: append
        matchBy: id              # ARCH-* / ADR-* 去重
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
| 功能测试用例(基于 prd.md 验收门禁 ACC-) | 测试人员 | `<feature>-test/test.md` § 测试用例 | s+ 档必需 |
| 单元测试 | 开发 | 代码仓库 `tests/unit/` | 开发本地规范,必须 |
| 集成测试 | 开发 | 代码仓库 `tests/integration/` | 开发本地规范,必须 |
| E2E / 自动化测试 | 测试人员 | 取决于测试 lane 要求 | 测试 lane 定义 |
| 证据对账表 | 测试 + 开发各贡献 | `<feature>-test/test.md` § 证据 | m/l 档必须 |

---

## 八、全集术语表

> **本表是产品 / 架构 / 开发 / 测试用词的唯一权威**。任何制品里出现这些术语都按本表的定义,不允许私自重新定义。

### 8.1 角色与流程

| 术语 | 英文 | 定义 | 出处 |
| :--- | :--- | :--- | :--- |
| **角色** | role | Aiko 4 个角色:产品 / 架构 / 开发 / 测试 | master-design.md §2 |
| **lane** | lane | 一条 lane = 一个角色为某功能产出的「整体文档制品」,4 条:产品(PD)/ 架构(arch)/ 开发(dev)/ 测试(test) | master-design.md §2 |
| **整体文档制品** | whole-doc artifact | 每条 lane 收成一份整体 Markdown 文档,ID 用 `###` 标题或加粗承载,可读优先 | master-design.md §2 |
| **PD(产品设计)** | product design | 主笔产品 lane(`prd.md` + `prototype/`)的角色 | 同上 |
| **架构师** | architect | 主笔架构 lane(`architecture.md`)的角色 | 同上 |
| **开发** | developer | 主笔开发 lane(`dev.md` + `specs/<cap>/spec.md`)的角色 | 同上 |
| **测试** | tester / QA | 主笔测试 lane(`test.md`)的角色 | 同上 |
| **change** | change | 一次工程改动的容器,对应 `openspec/changes/<name>/` 目录,含某角色的 lane 文档 | OpenSpec 原生 |
| **change-type** | change-type | 5 档分档之一(xs/s/tech/m/l),作为 **lane 级开关**,决定开哪几条 lane | agile-tiers.md |
| **lane 级开关** | lane toggle | change-type → 应开哪几条 lane 的映射(取代旧 19×5 制品矩阵) | master-design.md §3 |
| **flow 模式** | flow validation mode | 校验从宽:只守流转类校验,关掉格式类校验 | config.yaml `aiko.validation.mode` |
| **评审记录** | review log | 记录升降档决策、SKIPPED 留痕、争议结论(写在 lane frontmatter 或独立小节) | AGENTS.md §0 |
| **archive(归档晋升)** | archive | 同 group 的 PD/arch/dev/test lane 一起 merge 进 `openspec/specs/` 基线 + 移 `changes/archive/` | OpenSpec 原生 + 扩展 |

### 8.2 产品 lane 术语(业务视角,主笔 `prd.md`)

| 术语 | 英文 | 定义 | 承载 ID |
| :--- | :--- | :--- | :--- |
| **vision** | vision | 业务决策:为什么做、给谁、做哪些范围 | prd.md §1 `VISION-*` |
| **goal** | goal | 业务目标(可度量) | prd.md §1 `GOAL-*` |
| **persona** | persona | 用户画像 | prd.md §2 `PERSONA-*` |
| **scenario(用户场景)** | user scenario | 用户视角的场景 | prd.md §2 `SCEN-*` |
| **requirement(功能需求)** | requirement | 系统应做哪些功能能力,各带优先级 + 验收→ACC- | prd.md §3 `REQ-FN-* / REQ-SEC-*` |
| **NFR(非功能需求)** | non-functional requirement | 系统属性的目标值(表格形式) | prd.md §4 `REQ-NFR-*` |
| **acceptance(验收门禁)** | acceptance criteria | 上线前必过的客观判据(可断言)+ 示例,由 REQ 反向引出 | prd.md §5 `ACC-*`(← REQ) |
| **glossary(术语)** | glossary | 项目术语唯一事实源,其他 lane 只引 `GLOSS-*` | prd.md §6 `GLOSS-*` |
| **rollout(上线)** | rollout | 灰度 / 告警 / 标准操作 | prd.md §7 `ROLL-* / ALERT-* / SOP-*` |
| **prototype(原型)** | prototype | 一个完整前端工程(html/react/vue),`prd.md` frontmatter `prototype:` 字段指向 | `prototype/` 目录 |

### 8.3 架构 lane 术语(主笔 `architecture.md`)

| 术语 | 英文 | 定义 | 承载 ID |
| :--- | :--- | :--- | :--- |
| **architecture** | architecture | 系统分层 / 跨服务集成拓扑 / 关键边界 / 全局降级 / 安全 / 可观测 | architecture.md `ARCH-*` |
| **ADR(架构决策记录)** | architecture decision record | 关键决策,四段式 Context-Options-Decision-Consequences | architecture.md `ADR-*` |
| **deployment-boundary** | deployment boundary | 部署边界(企业内网 / 数据驻留 / mTLS) | architecture.md 关键边界 |

### 8.4 开发 lane 术语(主笔 `dev.md` + `specs/<cap>/spec.md`)

| 术语 | 英文 | 定义 | 承载位置 |
| :--- | :--- | :--- | :--- |
| **dev(开发文档)** | dev doc | 整体开发文档,3 节:方案 / 内部设计 / 任务 | dev.md |
| **capability** | capability | 一组对外行为契约(Requirement + Scenario) | specs/<capability>/spec.md |
| **Requirement(行为契约)** | requirement | spec.md 中 `### Requirement: <name>` 段 | specs/<cap>/spec.md |
| **Scenario(场景)** | scenario | `#### Scenario: <name>` 段,必含 GIVEN+WHEN+THEN,含 happy+fallback | specs/<cap>/spec.md |
| **delta** | delta | spec 改动类型:`## ADDED / MODIFIED / REMOVED Requirements` | specs/<cap>/spec.md |
| **task** | task | 实施步骤(checkbox `- [ ]` / `- [x]`) | dev.md §3 任务 |
| **trace.upstream** | trace upstream | 下游 frontmatter 指向上游文件的**工作区根相对全路径** | 各 lane frontmatter |
| **正文 ID 引用** | inline ID reference | 正文里引上游 `REQ-* / ACC-* / ARCH-* / ADR-*`,不重写上游内容 | 各 lane 正文 |

### 8.5 测试 lane 术语(主笔 `test.md`)

| 术语 | 英文 | 定义 | 承载位置 |
| :--- | :--- | :--- | :--- |
| **test case(测试用例)** | test case | `### TC-*`,引 ACC- / scenario,含输入 / 预期 / 验证方法 | test.md §1 测试用例 |
| **证据对账表** | evidence reconciliation | ACC↔TC 对账表,记 pass / 实测值 | test.md §2 证据 |
| **fallback(降级)** | fallback | AI 不可用时切换到手动 / 表单 / 简化路径 | spec Scenario(fallback)+ ACC-*-FALLBACK |
| **chaos test** | chaos test | 注入故障(超时 / 5xx / 熔断 / 数据缺失)验证 fallback | test.md / 实施 |
| **regression(回归)** | regression test | 验证既有功能不被破坏 | test.md |
| **benchmark** | benchmark | 准确率 / 性能压测,产出 metric | dev.md / test.md |

### 8.6 流转 / 守门术语

| 术语 | 英文 | 定义 | 主笔 |
| :--- | :--- | :--- | :--- |
| **trace(流转)** | trace | 制品之间的引用关系,**核心资产**:下游引上游,不重写 | master-design.md §4 |
| **ID** | identifier | lane 内条目的稳定标识符,大写 + 横杠(`REQ-FN-NLP-001`) | 各 lane |
| **路径全路径引用** | path reference | `trace.upstream` 用工作区根相对全路径指向上游文件 | 跨 change 引用 |
| **External ref** | external reference | 引项目外文件(AGENTS.md / docs/),校验器跳过 | 用法 |
| **Validator** | validator | Aiko 校验器之一;flow 模式只跑流转类(matrix/trace/scenario-quality/coverage/顺序) | tools/openspec-aiko/src/aiko/validators/ |
| **strict 模式** | strict mode | `validation.mode: strict`,含格式类校验 + WARNING 也算失败 | config.yaml / OpenSpec CLI |
| **SKIPPED-CONDITIONAL** | conditionally skipped | 某 lane 因 change-type 不开而跳过,需在评审记录留痕 | review log |
| **trace 闭环** | trace closure | 正文引用的 ID 在上游真实存在,形成闭环(trace 校验) | 流程 |
| **coverage(覆盖)** | coverage check | 开发 / 测试 lane 对上游 `REQ-FN-* / ACC-*` 的覆盖率检查 | 流程 |

### 8.7 AI 与硬约束术语(AGENTS.md §Hard Constraints,任何标准都保留、勿删)

| 术语 | 英文 | 定义 | 数字硬指标 |
| :--- | :--- | :--- | :--- |
| **中文优先** | Chinese-first | 制品中文优先 | — |
| **AI fallback 必填** | AI fallback required | 任何 AI 能力必须有可测试的手动降级路径 | — |
| **企业内网部署** | enterprise-internal-only | AI 模型与数据不出企业内网,数据不出企业内网 | `network: enterprise-internal-only` |
| **公网 LLM/API/SaaS 禁用** | no public LLM/API/SaaS | 严禁调用 openai.com / anthropic.com / claude.ai 等公网 LLM / API / SaaS | `external_llm_call_count: = 0` |
| **DATA isolation strict** | strict data isolation | 训练集与评估集严格隔离 | `train-eval-overlap: 0` |
| **PII mask** | PII masking | 手机号 / 邮箱 / 工号在写日志前脱敏 | `pii_in_log_count: = 0` |
| **NFC 归一化** | NFC normalization | 中文实体名 UTF-8 NFC | `unicodedata.normalize('NFC', x)` |
| **性能预算** | performance budget | 各路径性能预算(P95 延迟等),不卡格式但保留为硬约束 | 如 `parse_latency_p95_ms <= 5000` |

### 8.8 工具链术语

| 术语 | 定义 | 命令 / 路径 |
| :--- | :--- | :--- |
| **bootstrap** | 初始化本地 OpenSpec Aiko 副本(npm ci + build) | `./scripts/bootstrap-openspec.sh` |
| **aiko-validate** | 跑全部 change 的 Aiko 校验(默认 flow 模式) | `./scripts/aiko-validate.sh` |
| **trace-graph** | 跨 lane 互引用 mermaid 图 | `./scripts/build-trace-graph.sh` |
| **pre-commit hook** | git commit 时自动跑 aiko-validate | `.git/hooks/pre-commit` |
| **openspec CLI** | OpenSpec 命令行工具 | `tools/openspec-aiko/bin/openspec.js` |
| **vendored** | 仓库内 vendored OpenSpec 副本 | `tools/openspec-aiko/` |
| **AIKO-PATCH** | OpenSpec 原文件改动标记(git rebase 时定位) | `// AIKO-PATCH:` 注释 |
| **Aiko Validator Registry** | flow 模式校验器注册表 | `src/aiko/registry.ts` |
| **AikoValidator** | 单个 Validator 接口 | `src/aiko/validator-types.ts` |
| **LANE_TOGGLE** | change-type → lane 开关的代码定义(取代旧 TIER_MATRIX) | `src/aiko/lane-toggle.ts` |
| **AikoChangeMetadata** | 扩展的 .openspec.yaml zod schema(含 trace.upstream / validation.mode) | `src/aiko/change-metadata.aiko.ts` |

### 8.9 流程术语

| 术语 | 定义 | 文档 |
| :--- | :--- | :--- |
| **Aiko 决策树** | 5 步自检判 change-type | agile-tiers.md |
| **升档** | 改动期间发现复杂度超预期,升到下一档 | agile-tiers.md |
| **降档(禁止)** | 简化文档加速,违反铁律 | agile-tiers.md |
| **跨角色协作** | 产品 lane → 架构 lane → 开发 lane → 测试 lane,沿 trace 互引用 | trace-graph.md |
| **配套包** | 同 feature 的 lane 包(`<x>-pd` / `<x>-arch` / `<x>` / `<x>-test`) | 命名约定 |
| **lane 包(lane package)** | 一个 change 目录,含某角色为某功能产出的整体 lane 文档 | master-design.md §7.4 |
| **group** | 统一归档组 ID,把 PD/arch/Dev/Test lane 关联为一个交付单元 | .openspec.yaml `group` 字段 |
| **统一归档晋升** | 把同 group 的所有 lane 包一次性 merge 进基线 + archive | `openspec archive --group` |
| **status-source** | 状态变更来源:local(手动) 或 remote(aiko-ide 推送) | .openspec.yaml `status-source` 字段 |
| **sync-status** | 从远端拉取最新 review 状态写入本地 | aiko-ide 集成接口 |
| **merge strategy: delta** | ADDED/MODIFIED/REMOVED 精确合并(用于 spec.md) | specs-apply.ts |
| **merge strategy: append** | 按 ID 去重追加(用于 glossary/ARCH/ADR/ACC) | 待实现 |

---

## 九、相关专题

读完本总纲后,按需深入:

| 主题 | 文档 | 何时看 |
| :--- | :--- | :--- |
| **30 分钟上手** | [quickstart.md](quickstart.md) | 新成员 day 1 |
| **决策树 + lane 级开关详细版** | [agile-tiers.md](agile-tiers.md) | 建新 change 时 |
| **trace 流转准则 + 不重写规则** | [single-source-of-truth.md](single-source-of-truth.md) | 起草任意 lane 时 |
| **flow 模式校验器完整规则** | [validator-catalog.md](validator-catalog.md) | 校验报错时 |
| **本地 + CI 集成** | [openspec-ci.md](openspec-ci.md) | 配置 hook / CI |
| **端到端真实日志** | [end-to-end-walkthrough.md](end-to-end-walkthrough.md) | 想看完整流程 demo |
| **跨 lane 引用图** | [trace-graph.md](trace-graph.md) | 自动生成,看流转网络 |
| **开发 × 分支 × 门禁总览** | [architecture-overview.md](architecture-overview.md) | 一图读懂主流程 |
| **原子能力与编排配方** | [atomic-capabilities.md](atomic-capabilities.md) | 需求类型如何组合原子 |
| **Validator 源码 README** | [../tools/openspec-aiko/src/aiko/README.md](../tools/openspec-aiko/src/aiko/README.md) | 加新 Validator 时 |
| **项目宪法** | [../AGENTS.md](../AGENTS.md) | **必读** |

---

## 维护说明

- 本文档**不是细节文档**,只回答"是什么 / 怎么协作"。具体细节看相关专题。
- 加新 lane / Validator / skill 时,必须同步更新本文档 + 全集术语表。
- 全集术语表是用词权威,任何制品出现新术语必须先入本表再用。
- **硬约束不可删**:中文优先、AI 必须有手动降级、不调公网 LLM/API/SaaS、数据不出企业内网、性能预算、中文实体 UTF-8 NFC —— 这些与校验模式无关,任何标准下都保留(见 [../AGENTS.md](../AGENTS.md))。
