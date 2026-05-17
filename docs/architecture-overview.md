# 架构总览

本文只讲当前主流程：**产品经理、架构师、开发、测试都在 OpenSpec 中编写标准制品**。暂不包含外部文档蒸馏、历史文档导入、兼容迁移。

## 核心定位

OpenSpec 在本项目中不是单纯的开发 spec 工具，而是四角色协作平台：

```text
PM 需求层（10 制品）→ 架构设计层（3 制品）→ 开发实现层（4 制品）→ 测试验证层（2 制品）
```

19 个制品是**全集**，但**任何 change 都不应一次性写齐 19 件**。本项目按 [docs/agile-tiers.md](agile-tiers.md) 定义的 5 档 `change-type`（xs / s / tech / m / l）决定每个 change 实际写哪些。

四条硬规则：

1. 每个角色只主笔自己阶段的制品。
2. 每个制品只回答一个核心问题。
3. 下游只引用上游 ID，不复制上游内容。
4. AI 只做起草、校验、索引和守门，定稿必须由主笔人 review approved。
5. **任何 change 必须在 `.openspec.yaml` 显式声明 `change-type`**，AI 按档位矩阵决定写哪些制品。

## 主流程 DAG

```mermaid
flowchart LR
    subgraph PM["PM：需求层 (pm-driven)"]
        VIS["vision.md<br/>VISION/GOAL/PERSONA/SCOPE/MILE"]
        STO["stories.md<br/>SCEN/STORY"]
        REQ["requirements.md<br/>REQ-FN/ALG/SEC/DOC"]
        NFR["nfr.md<br/>REQ-NFR-*"]
        ACC["acceptance.md<br/>ACC-*"]
        PD["product-design.md<br/>DESIGN/IA/INTERACT/INTEG"]
        RIS["risks.md<br/>ASSUM/DEP/RISK"]
        ROL["rollout.md<br/>ROLL/METRIC/ALERT/SOP"]
        GLO["glossary.md<br/>GLOSS-*"]
        AI["ai-spec.md<br/>AI-FRAME/MODEL/DATA/EVAL/GUARD"]
    end

    subgraph ARCH["架构师：设计层 (arch-driven)"]
        ARC["architecture.md<br/>ARCH-*"]
        ADR["adr.md<br/>ADR-*"]
        QA["quality-attributes.md<br/>QA-*"]
    end

    subgraph DEV["开发：实现层 (spec-driven)"]
        PRO["proposal.md"]
        SPE["specs/**/*.md"]
        DES["design.md"]
        TAS["tasks.md"]
    end

    subgraph TEST["测试：验证层 (test-driven)"]
        TC["test-cases.md<br/>TC-*"]
        EV["test-evidence.md<br/>EV-*"]
    end

    VIS --> STO
    STO --> REQ
    REQ --> NFR
    REQ --> AI
    REQ --> PD
    REQ --> RIS
    REQ --> ROL
    NFR --> ACC
    AI --> ACC
    ACC --> ARC
    NFR --> ARC
    PD --> ARC
    ARC --> ADR
    ARC --> QA
    ADR --> PRO
    QA --> PRO
    ACC --> SPE
    PRO --> SPE
    SPE --> DES
    DES --> TAS
    ACC --> TC
    SPE --> TC
    TC --> EV
```

读法：

- `vision.md` 是 PM 包的根，回答"为什么 / 给谁 / 做什么范围 / 什么时候发"。
- `requirements.md` 引用 `stories.md` 的 `SCEN-* / STORY-*` 把需求拆出来。
- `acceptance.md` 是下游唯一信任的门禁；架构 / 开发 / 测试都引用 `ACC-*`。
- `ai-spec.md` 仅 AI 项目必填，承载"为什么用 AI / 模型 / 数据 / 评估 / 失败模式"。
- 架构层只引用 PM ID，不重写需求。
- 开发层 / 测试层引用 PM + 架构 ID，产出 OpenSpec 原生制品。

## 标准制品定义表

### PM：需求层（10 制品，pm-driven）

| 制品 | 主笔 | 唯一定位 | 写什么 | 不写什么 | 上游 | 下游消费 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `vision.md` | PM | 产品愿景与决策上下文 | 问题陈述 / 目标指标 / Personas / 范围 / 里程碑 | 功能能力 / NFR / AI 方案 | 业务输入、调研 | 全部下游 PM 制品 |
| `stories.md` | PM | 用户视角场景与故事 | 触发条件 / 主路径 / 异常路径 / STORY-* | 系统视角规则 | `vision.md` | `requirements.md` |
| `requirements.md` | PM | 系统功能能力总表 | REQ-FN/ALG/SEC/DOC、优先级、AI-Boundary、Non-Goals | 行为契约、技术选型、AI 详细方案 | `stories.md` | `acceptance.md` / `architecture.md` / `specs/**/*.md` |
| `nfr.md` | PM | 非功能数字目标 | 7 大类 REQ-NFR-*、五字段 | 实现策略 | `requirements.md` / AGENTS.md | `acceptance.md` / `quality-attributes.md` |
| `acceptance.md` | PM | 下游唯一验收门禁 | ACC-*、predicate、五字段、样例 | 需求叙述、测试步骤 | `requirements.md` / `nfr.md` | `specs/**/*.md` / `test-cases.md` |
| `product-design.md` | PM | 产品层设计约束 | 原型 / 信息架构 / 交互逻辑 / 集成点 / 已知约束 | 技术架构、表结构 | `requirements.md` | `architecture.md` / `design.md` |
| `risks.md` | PM | 假设、依赖、风险 | ASSUM/DEP/RISK、4 类风险、缓解措施 | 工程实施风险 | `requirements.md` | `architecture.md` / `proposal.md` |
| `rollout.md` | PM | 上线与运营手册 | 灰度 / 监控 / 告警 / 回滚 SOP / 客服 | 工程部署细节、代码级监控 | `requirements.md` / `acceptance.md` | `design.md` / `tasks.md` |
| `glossary.md` | PM | 术语唯一事实源 | GLOSS-*、中英别名、定义、示例、反例 | 流程 / 需求 / 实现 | 业务词汇 | 全部制品 |
| `ai-spec.md` | PM | AI 类需求专属规约 | 问题框架 / 模型需求 / 数据需求 / 评估 / 护栏 | 具体模型品牌、Prompt 话术 | `requirements.md` / `acceptance.md` | `adr.md` / `architecture.md` / `design.md` |

### 架构师：设计层（3 制品，arch-driven）

| 制品 | 主笔 | 唯一定位 | 写什么 | 上游 | 下游消费 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `architecture.md` | 架构师 | 系统级架构边界 | ARCH-*、分层、跨 capability 调用、全局降级、安全与可观测体系 | 全部 PM 制品 | `adr.md` / `quality-attributes.md` / `proposal.md` |
| `adr.md` | 架构师 | 关键技术决策记录 | ADR-*、Context / Options / Decision / Consequences | `ARCH-*` / `REQ-*` / `ai-spec.md MODEL-*` | `design.md` / `tasks.md` |
| `quality-attributes.md` | 架构师 | NFR → 架构策略对账表 | QA-*、关联 REQ-NFR-*、实现策略、风险缓解 | `nfr.md` / `architecture.md` | `design.md` / `test-cases.md` |

### 开发：实现层（4 制品，spec-driven）

| 制品 | 主笔 | 唯一定位 | 写什么 | 上游 | 下游消费 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `proposal.md` | 开发 | 本次工程 change 启动说明 | 工程触发、spec delta、影响、风险、里程碑、上游 ID 引用 | PM + 架构全套 approved | `specs/**/*.md` / Review |
| `specs/**/*.md` | 开发 | capability 行为契约 | OpenSpec Requirement、EARS、Scenario、fallback path、`trace.requirement` | `REQ-*` / `ACC-*` / `proposal.md` | `design.md` / `test-cases.md` |
| `design.md` | 开发 | capability 内部实现设计 | 内部 API、数据模型、状态流、错误处理、降级实现 | `ARCH-*` / `ADR-*` / `specs/**/*.md` | `tasks.md` / 代码 |
| `tasks.md` | 开发 | 可执行实施清单 | checkbox 任务、文件改动、测试命令、回滚步骤 | `specs/**/*.md` / `design.md` | `/opsx:apply` / 实现 |

### 测试：验证层（2 制品，test-driven）

| 制品 | 主笔 | 唯一定位 | 写什么 | 上游 | 下游消费 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `test-cases.md` | 测试 | 测试设计总表 | TC-*、关联 ACC / spec scenario、测试类型、步骤、数据、预期 | `acceptance.md` / `specs/**/*.md` / `design.md` | `test-evidence.md` |
| `test-evidence.md` | 测试 | 测试执行证据账本 | EV-*、关联 TC / ACC、实测值、通过状态、commit/build、证据文件 | `test-cases.md` | archive 门禁 |

## Schema 对应关系

| Schema | 角色 | 制品 | 数量 | 档位适配 |
| :--- | :--- | :--- | :---: | :--- |
| `pm-driven` | PM | vision / stories / requirements / nfr / acceptance / product-design / risks / rollout / glossary / ai-spec | 10 | 制品 instruction 内置 5 档矩阵 |
| `arch-driven` | 架构师 | architecture / adr / quality-attributes | 3 | 制品 instruction 内置 5 档矩阵 |
| `spec-driven-xs` | 开发 | tasks | 1 | 仅 xs 档 |
| `spec-driven-s` | 开发 | proposal / specs / tasks | 3 | 仅 s 档 |
| `spec-driven-tech` | 开发 | adr / design / tasks | 3 | 仅 tech 档 |
| `spec-driven-m` | 开发 | proposal / specs / design / tasks | 4 | 仅 m 档（默认）|
| `spec-driven-l` | 开发 | proposal / specs / design / tasks | 4 | 仅 l 档（更严 instruction）|
| `test-driven` | 测试 | test-cases / test-evidence | 2 | 制品 instruction 内置 5 档矩阵 |

**总计 19 个标准制品**（开发层 5 套变体共享 4 个制品 ID 空间）。

## 5 档分档视图

按 [docs/agile-tiers.md](agile-tiers.md) 的 `change-type` 决定每个 change 实际写哪些：

| Type | PM | 架构 | 开发 | 测试 | 制品总数 |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `xs` | 0 | 0 | 1 | 0-1 | **1** |
| `s` | 3-5 | 0-1 | 3 | 1-2 | **6**（可触发 9）|
| `tech` | 0-1 | 1-3 | 3 | 1-2 | **4**（可触发 7）|
| `m` | 7-10 | 2 | 4 | 2 | **15**（可触发 18）|
| `l` | 10 | 3 | 4 | 2 | **19** |

具体矩阵（含 ⚡ 触发条件）见 [docs/agile-tiers.md §「19 制品 × 5 档矩阵」](agile-tiers.md)。

## 双层灵活度：change-type × scale

两个开关正交工作：

| 维度 | 决定什么 | 字段 | 取值 |
| :--- | :--- | :--- | :--- |
| `change-type` | **写哪些制品文件** | `.openspec.yaml: change-type` | xs / s / tech / m / l |
| `scale`（字段三档）| 每个制品**内部填多少字段** | `.openspec.yaml: scale` | small / medium / large |

字段三档定义：

- **core**：所有项目必填（任何 AGENTS.md 硬约束相关字段都属 core）
- **extended**：中型 + 大型项目必填，小项目可省
- **full**：仅大型项目必填，中小项目可省

schema 不强制校验，项目自报，review 流程按 change-type + scale 检查。

## AI 项目硬性核心（任何规模不可省，AGENTS.md §Hard Constraints）

- 验收 ACC 五字段（metric/target/measurement/dataset/baseline）
- AI fallback 链路（与 `ACC-*-FALLBACK` 一一对应）
- 回滚 SOP 可执行步骤
- 监控埋点覆盖核心业务路径
- AI 上线门禁评估指标
- 失败模式枚举 + 置信度三档行为
- 数据隐私 / 合规显式声明
- "不调用公网 LLM/API/SaaS"声明

## 最小心智模型

1. PM 定义"为什么 / 给谁 / 要什么 / 怎样算通过 / 怎么发 / 怎么兜底"。
2. 架构师定义"系统层面怎么组织和取舍"。
3. 开发定义"这个 capability 怎么工作以及怎么实现"。
4. 测试定义"怎样验证以及实际结果是什么"。
5. 下游永远引用上游 ID，不复制上游文字。
6. **每个 change 按 `change-type` 选择制品最小集，不强行写齐 19 件**。

## 相关文档

- [敏捷分档（change-type）](agile-tiers.md) — 5 档定义、决策树、19 制品 × 5 档矩阵
- [角色与制品流转契约](roles-and-handoff.md)
- [单一事实源](single-source-of-truth.md)
- [制品生命周期](lifecycle.md)
- [需求包设计原则](requirements-package-principles.md)
- [需求包内容清单](requirements-package-contents.md)
