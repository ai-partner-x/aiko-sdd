# 角色与制品流转契约

本文定义四类角色在 OpenSpec 中如何协作。当前只覆盖标准制品主流程，不覆盖外部文档蒸馏。

## 核心定位

```text
OpenSpec = 四角色制品协作平台（19 个标准制品）

PM 写需求层（10 制品）   → vision / stories / requirements / nfr / acceptance
                          / product-design / risks / rollout / glossary / ai-spec
架构师写设计层（3 制品） → architecture / adr / quality-attributes
开发写实现层（4 制品）   → proposal / specs / design / tasks
测试写验证层（2 制品）   → test-cases / test-evidence
```

四条立场：

1. 每个角色都在 OpenSpec 内工作。
2. 每个角色只主笔自己阶段的制品。
3. 制品只通过稳定 ID 流转。
4. AI 可以起草和校验，但不能替代主笔人的 review。

## 角色定位

| 角色 | 主笔阶段 | 主笔制品 | 读取上游 | 关键交付 |
| :--- | :--- | :--- | :--- | :--- |
| PM | 需求 | 10 个 PM 制品（含 `ai-spec.md`） | 业务输入、用户调研、项目硬约束 | `ACC-*` 全部可验证，所有 PM 制品 approved |
| 架构师 | 设计 | `architecture.md` / `adr.md` / `quality-attributes.md` | PM 需求层全套 approved 制品 | 系统边界、关键决策、NFR 实现策略 approved |
| 开发 | 实现 | `proposal.md` / `specs/**/*.md` / `design.md` / `tasks.md` | PM + 架构层 approved 制品 | spec scenario 可追溯，tasks 可实施 |
| 测试 | 验证 | `test-cases.md` / `test-evidence.md` | `acceptance.md` + `specs/**/*.md` + `design.md` | `ACC-*` 覆盖完整，证据可审计 |

## 角色 × 制品矩阵

`W` = 主笔写入；`R` = 只读消费；`R+W` = 可在 review 中反馈或补充，但不改变主笔归属。

### PM 需求层

| 制品 | PM | 架构师 | 开发 | 测试 | 设计 |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `vision.md` | **W** | R | R | R | R |
| `stories.md` | **W** | R | R | R+W | R+W |
| `requirements.md` | **W** | R | R | R | R |
| `nfr.md` | **W** | R+W | R | R | — |
| `acceptance.md` | **W** | R | R | R+W | — |
| `product-design.md` | **W** | R+W | R+W | R | R+W |
| `risks.md` | **W** | R+W | R+W | R+W | — |
| `rollout.md` | **W** | R | R+W | R+W | — |
| `glossary.md` | **W** | R+W | R+W | R | R |
| `ai-spec.md` | **W** | R+W | R+W | R+W | — |

### 架构设计层

| 制品 | PM | 架构师 | 开发 | 测试 |
| :--- | :---: | :---: | :---: | :---: |
| `architecture.md` | R | **W** | R | R |
| `adr.md` | R | **W** | R+W | R |
| `quality-attributes.md` | R | **W** | R | R |

### 开发实现层

| 制品 | PM | 架构师 | 开发 | 测试 |
| :--- | :---: | :---: | :---: | :---: |
| `proposal.md` | R | R | **W** | R |
| `specs/**/*.md` | R | R | **W** | R+W |
| `design.md` | R | R | **W** | R |
| `tasks.md` | R | R | **W** | R |

### 测试验证层

| 制品 | PM | 架构师 | 开发 | 测试 |
| :--- | :---: | :---: | :---: | :---: |
| `test-cases.md` | R | R | R+W | **W** |
| `test-evidence.md` | R | R | R | **W** |

## 流转契约

任何制品在被下游消费前必须满足以下契约：

| # | 契约 | 校验方式 |
| :--- | :--- | :--- |
| C1 | 元数据齐全 | front-matter 含 `id`、`owner`、`status`、`version`、`last-reviewed`、`scale` |
| C2 | 上游 trace 可达 | `trace.upstream` 指向已 approved 的上游 ID 或制品 |
| C3 | review 通过 | 对应阶段 `status: approved` |
| C4 | ID 稳定 | approved 后不可重命名，废弃用 `deprecated` |
| C5 | 职责单一 | 只写本制品负责的事实 |
| C6 | 不复制上游 | 下游只引用 ID，不复制段落 |
| C7 | 修改可追溯 | approved 后修改必须重新 review 并评估下游影响 |
| C8 | 可生成索引 | 工具能从 ID 生成上游到下游 trace 图 |
| C9 | AI 硬约束 | AI 项目 `GUARD-*` 与 `ACC-*-FALLBACK` 一一对应，数据集 isolation: strict，network: enterprise-internal-only |

## Review Gate

| 阶段 | 主持 | 必到角色 | 通过标志 |
| :--- | :--- | :--- | :--- |
| 需求 Review | PM | 架构师 + 开发 + 测试 + 设计（如有） | 10 个 PM 制品 approved（非 AI 项目 9 个，无 `ai-spec.md`）|
| 设计 Review | 架构师 | PM + 开发 + 测试 | 架构层 3 个制品 approved |
| 开发 Review | 开发 | 架构师 + 测试 | 开发层 4 个制品 approved |
| 测试 Review | 测试 | 开发 + PM | 测试用例覆盖完整，测试证据 approved |

review 通过必须更新：

- `status: approved`
- `last-reviewed: YYYY-MM-DD`
- `review-log.md` 中的签字记录

## AI 在协作中的角色

| 能力 | 说明 |
| :--- | :--- |
| 起草 | 按当前 schema / template 生成初稿 |
| Lint | 校验字段、ID、状态、引用和禁用重复 |
| 守门 | 上游未 approved 时拒绝生成下游 |
| 索引 | 生成 `VISION-* → STORY-* → REQ-* → ACC-* → Scenario → TC-* → EV-*` 链路 |
| 解释 | 帮非主笔角色理解上游制品，但不改写上游事实 |
| 硬约束检查 | 自动检查 AI 项目的 fallback / 数据隔离 / 网络边界声明 |

AI 边界：

- PM 未批准需求层时，不能生成架构层。
- 架构师未批准设计层时，不能生成开发层。
- 开发未批准 spec / design / tasks 时，测试不能把用例标为 approved。
- AI 不能把下游发现的问题直接写回上游，必须由上游主笔人处理。
- AI 起草 `ai-spec.md` 时，必须强制填写 `replaceability.fallback-path` 和 `deployment-boundary.network: enterprise-internal-only`。

## 工作区结构

每个 schema 一个 change，制品平铺在 change 根目录：

```text
# PM change (pm-driven)
openspec/changes/<capability>-pm/
├── .openspec.yaml
├── vision.md
├── stories.md
├── requirements.md
├── nfr.md
├── acceptance.md
├── product-design.md
├── risks.md
├── rollout.md
├── glossary.md
└── ai-spec.md              # 仅 AI 项目

# 架构 change (arch-driven)
openspec/changes/<capability>-arch/
├── .openspec.yaml
├── architecture.md
├── adr.md
└── quality-attributes.md

# 开发 change (spec-driven)
openspec/changes/<capability>/
├── .openspec.yaml
├── proposal.md
├── specs/<capability>/spec.md
├── design.md
└── tasks.md

# 测试 change (test-driven)
openspec/changes/<capability>-test/
├── .openspec.yaml
├── test-cases.md
└── test-evidence.md
```

`.openspec.yaml` 至少含：

```yaml
schema: pm-driven           # 或对应 schema
scale: medium               # small | medium | large
```

## 项目规模与字段三档

| 规模 | 适用场景 | PM 制品字段要求 |
| :--- | :--- | :--- |
| small | 内部工具、概念验证、个人项目 | core 字段必填，extended / full 可省 |
| medium | 业务功能、跨团队协作 | core + extended 必填，full 可省 |
| large | 战略级、跨业务线、长周期 | core + extended + full 全部必填 |

AGENTS.md 硬约束相关字段（fallback、数据隔离、网络边界、回滚 SOP）**任何规模都不可省**。

## 相关文档

- [架构总览](architecture-overview.md)
- [单一事实源](single-source-of-truth.md)
- [需求包设计原则](requirements-package-principles.md)
- [需求包内容清单](requirements-package-contents.md)
- [制品生命周期](lifecycle.md)
- [文档导航](README.md)
