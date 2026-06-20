# 文档导航

5 秒找到你要看的内容。

## 新人从哪开始

| 顺序 | 文档 | 看什么 |
| :--- | :--- | :--- |
| 1 | [architecture-overview.md](architecture-overview.md) | **开发主流程 × 分支 × 门禁** 一图读懂 |
| 2 | [atomic-capabilities.md](atomic-capabilities.md) | **编排原子** + **五种需求类型 workflowProfile 配置**（§5/§7） |
| 3 | [master-design.md](master-design.md) | **总纲 + 全集术语表**。四角色 19 制品全貌 |
| 4 | [quickstart.md](quickstart.md) | 从 0 到第一个 change 的 30 分钟上手 |
| 5 | [agile-tiers.md](agile-tiers.md) | 5 档决策树 + 19×5 矩阵(Validator 规则源) |
| 6 | [single-source-of-truth.md](single-source-of-truth.md) | SSoT 准则 + 禁止重复清单(Validator 规则源) |
| 7 | [validator-catalog.md](validator-catalog.md) | Validator 完整规则(报错时查表) |
| 7a | [entity-schema.md](entity-schema.md) | **制品实体字段定义**（type / layout / 19 制品清单） |
| 8 | [pipeline-state.md](pipeline-state.md) | dev 包执行流水线 aiko.pipeline |
| 9 | [openspec-ci.md](openspec-ci.md) | 本地 pre-commit + CI 集成 |
| 10 | [end-to-end-walkthrough.md](end-to-end-walkthrough.md) | 真实场景端到端流程(想深入时看) |
| 11 | [artifact-ci-branch-integration.md](artifact-ci-branch-integration.md) | 四角色制品 × CI × 企业分支衔接 |
| 12 | [trace-graph.md](trace-graph.md) | 跨 change 引用图(自动生成) |

## 按角色阅读

| 角色 | 必读 |
| :--- | :--- |
| **全员** | architecture-overview.md + atomic-capabilities.md + quickstart.md |
| **PD** | agile-tiers.md(决策树 + 矩阵) + single-source-of-truth.md(什么放在哪里) |
| **架构师** | 同 PD + validator-catalog.md(报错修) |
| **开发** | atomic-capabilities.md + architecture-overview.md + quickstart.md + pipeline-state.md + openspec-ci.md |
| **测试** | quickstart.md + artifact-ci-branch-integration.md + validator-catalog.md(pre-archive 校验) |

## 全部文档

```text
docs/
├── README.md                     本导航
├── architecture-overview.md      开发主流程 × 分支 × 门禁（一图总览）
├── atomic-capabilities.md        原子能力清单 + 需求类型编排配方
├── master-design.md              总纲 + 全集术语表
├── agile-tiers.md                5 档 change-type 守门
├── single-source-of-truth.md     SSoT 准则
├── validator-catalog.md          Validator 完整规则
├── entity-schema.md              制品 Entity Schema 实现定义（19 制品字段类型）
├── pipeline-state.md             aiko.pipeline 执行流水线
├── quickstart.md                 30 分钟上手
├── openspec-ci.md                pre-commit + CI
├── end-to-end-walkthrough.md     端到端真实场景日志
├── artifact-ci-branch-integration.md  四角色 × CI × 分支
├── walkthroughs/                 各 demo 流转实例
└── trace-graph.md                (自动生成)跨 change 引用图
```

## 相关入口

- 项目宪法:[../AGENTS.md](../AGENTS.md)
- AI Skill:[../.cursor/skills/aiko-*/](../.cursor/skills/)
- Validator 源码:[../tools/openspec-aiko/src/aiko/README.md](../tools/openspec-aiko/src/aiko/README.md)
- 样板 change:[../openspec/changes/](../openspec/changes/)
- 真实代码 demo:[payment-demo](../examples/payment-demo/) · [shop-checkout-demo](../examples/shop-checkout-demo/)
- 流转 walkthrough:[shop-checkout-lifecycle.md](walkthroughs/shop-checkout-lifecycle.md)
