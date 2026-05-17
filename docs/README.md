# 文档导航

5 秒找到你要看的内容。

## 新人从哪开始

| 顺序 | 文档 | 看什么 |
| :--- | :--- | :--- |
| 0 | [master-design.md](master-design.md) | **🏠 总纲 + 全集术语表**。一份读懂 4 角色 19 制品 / 5 档矩阵 / 12 Validator / 4 skill / SSoT / 工作流 |
| 0+ | [quickstart.md](quickstart.md) | 从 0 到第一个 change 的 30 分钟上手 |
| 0+ | [end-to-end-walkthrough.md](end-to-end-walkthrough.md) | **真实使用日志**。完整端到端流程从 0 到归档,含 Validator 实测发现(配套 add-meeting-room-apply 三件套) |
| 1 | [agile-tiers.md](agile-tiers.md) | **必读**。5 档 change-type 决策树 + 19 制品矩阵（敏捷守门）|
| 2 | [architecture-overview.md](architecture-overview.md) | 四角色 19 个标准制品总览 + 分档视图 |
| 3 | [roles-and-handoff.md](roles-and-handoff.md) | 谁写什么、谁读什么、如何交接 |
| 4 | [single-source-of-truth.md](single-source-of-truth.md) | 哪个事实归哪个制品，如何避免重复 |
| 5 | [lifecycle.md](lifecycle.md) | 从创建 change 到归档的操作流程（按档位区分）|
| 6 | [prd-content-reference.md](prd-content-reference.md) | 业界专业 PRD 21 章内容参考与映射 |
| 7 | [arch-content-reference.md](arch-content-reference.md) | 业界专业架构文档 12+5 章内容参考(arc42 / C4 / Well-Architected / MLOps)|
| 8 | [openspec-aiko-extension.md](openspec-aiko-extension.md) | OpenSpec 扩展硬约束(change-type 必填、19×5 矩阵、CLI 自动校验) |
| 9 | [openspec-ci.md](openspec-ci.md) | 本地 + CI 集成(aiko-validate.sh / pre-commit hook / GitHub Actions) |
| 10 | [validator-catalog.md](validator-catalog.md) | 7 个 Validator 完整规则、错误码、配置开关、修复方法 |
| 11 | [trace-graph.md](trace-graph.md) | 跨 change 互引用图(自动生成,可视化 trace 网络) |

## 按角色阅读

| 角色 | 必读 |
| :--- | :--- |
| 全员 | [agile-tiers.md](agile-tiers.md) — 任何 change 都从选档开始 |
| PM | [prd-content-reference.md](prd-content-reference.md)、[requirements-package-principles.md](requirements-package-principles.md)、[requirements-package-contents.md](requirements-package-contents.md)、[lifecycle.md#pm-工作流按档位](lifecycle.md) |
| 架构师 | [arch-content-reference.md](arch-content-reference.md)、[roles-and-handoff.md](roles-and-handoff.md)、[single-source-of-truth.md](single-source-of-truth.md)、[lifecycle.md#架构师工作流按档位](lifecycle.md) |
| 开发 | [architecture-overview.md](architecture-overview.md)、[single-source-of-truth.md](single-source-of-truth.md)、[lifecycle.md#开发工作流按档位](lifecycle.md) |
| 测试 | [architecture-overview.md](architecture-overview.md)、[single-source-of-truth.md](single-source-of-truth.md)、[lifecycle.md#测试工作流按档位](lifecycle.md) |

## 全部文档

```text
docs/
├── README.md
├── agile-tiers.md                    # 5 档 change-type 守门
├── architecture-overview.md
├── roles-and-handoff.md
├── single-source-of-truth.md
├── lifecycle.md
├── requirements-package-principles.md
├── requirements-package-contents.md
├── prd-content-reference.md
└── arch-content-reference.md
```

| 文档 | 主要内容 |
| :--- | :--- |
| `agile-tiers.md` | 5 档 change-type（xs/s/tech/m/l）、决策树、19 制品 × 5 档矩阵、Review Gate 弹性、升降档规则 |
| `architecture-overview.md` | 四角色协作平台、主流程 DAG、19 个标准制品定义表、5 档分档视图 |
| `roles-and-handoff.md` | 角色定位、制品矩阵、流转契约、Review Gate |
| `single-source-of-truth.md` | 事实归属表、制品职责表、禁止重复清单 |
| `lifecycle.md` | 启动、编写、review、apply、verify、archive 操作流程（按档位）|
| `requirements-package-principles.md` | PM 需求层 14 条原则（含字段三档、AI 数据隔离、敏捷分级 P14）|
| `requirements-package-contents.md` | PM 需求层 10 个制品的字段、ID 规范、依赖图、change-type 矩阵 |
| `prd-content-reference.md` | 业界专业 PRD 21 章参考清单与到 PM 10 制品的映射表 |
| `arch-content-reference.md` | 业界专业架构文档 12+5 章参考清单（arc42 / C4 / Well-Architected / MLOps）|

## 制品分布速查（全集，含分档）

```text
PM (10)         vision / stories / requirements / nfr / acceptance
                / product-design / risks / rollout / glossary / ai-spec

架构 (3)        architecture / adr / quality-attributes

开发 (4)        proposal / specs / design / tasks
                (开发层 5 档变体: spec-driven-xs / -s / -tech / -m / -l)

测试 (2)        test-cases / test-evidence
```

按 change-type 实际启用：

| 档位 | 总数 | 说明 |
| :--- | :---: | :--- |
| `xs` | 1 | hotfix / 配置 |
| `s` | 6 | 单 capability 小特性 |
| `tech` | 4 | 重构 / 升级 / 基建 |
| `m` | 15 | 跨子模块标准档 |
| `l` | 19 | 战略级 / 跨业务线 |

## 相关入口

- 项目宪法：[../AGENTS.md](../AGENTS.md)
- OpenSpec schemas：[../openspec/schemas/](../openspec/schemas/)
- PM 模板：[../openspec/schemas/pm-driven/templates/](../openspec/schemas/pm-driven/templates/)
- 架构模板：[../openspec/schemas/arch-driven/templates/](../openspec/schemas/arch-driven/templates/)
- 开发模板：`../openspec/schemas/spec-driven-{xs,s,tech,m,l}/templates/`
- 测试模板：[../openspec/schemas/test-driven/templates/](../openspec/schemas/test-driven/templates/)
