# 文档导航

5 秒找到你要看的内容。

## 新人从哪开始

| 顺序 | 文档 | 看什么 |
| :--- | :--- | :--- |
| 1 | [master-design.md](master-design.md) | **🏠 总纲 + 全集术语表**。一份读懂全貌 |
| 2 | [quickstart.md](quickstart.md) | 从 0 到第一个 change 的 30 分钟上手 |
| 3 | [agile-tiers.md](agile-tiers.md) | 5 档决策树 + 19×5 矩阵(Validator 规则源) |
| 4 | [single-source-of-truth.md](single-source-of-truth.md) | SSoT 准则 + 禁止重复清单(Validator 规则源) |
| 5 | [validator-catalog.md](validator-catalog.md) | 12 个 Validator 完整规则(报错时查表) |
| 6 | [openspec-ci.md](openspec-ci.md) | 本地 hook + CI 集成 |
| 7 | [end-to-end-walkthrough.md](end-to-end-walkthrough.md) | 真实场景端到端流程(想深入时看) |
| 8 | [artifact-ci-branch-integration.md](artifact-ci-branch-integration.md) | 四角色制品 × CI × 企业分支衔接(payment 演示) |
| 9 | [trace-graph.md](trace-graph.md) | 跨 change 引用图(自动生成) |

## 按角色阅读

| 角色 | 必读 |
| :--- | :--- |
| **全员** | master-design.md + quickstart.md |
| **PD** | agile-tiers.md(决策树 + 矩阵) + single-source-of-truth.md(什么放在哪里) |
| **架构师** | 同 PD + validator-catalog.md(报错修) |
| **开发** | quickstart.md + end-to-end-walkthrough.md + artifact-ci-branch-integration.md + openspec-ci.md |
| **测试** | quickstart.md + artifact-ci-branch-integration.md + validator-catalog.md(pre-archive 校验) |

## 全部文档(9 份 + 1 自动生成)

```text
docs/
├── README.md                     本导航
├── master-design.md              总纲 + 全集术语表(512 行)
├── agile-tiers.md                5 档 change-type 守门(Validator 规则源)
├── single-source-of-truth.md     SSoT 准则(Validator 规则源)
├── validator-catalog.md          12 个 Validator 完整规则
├── quickstart.md                 30 分钟上手
├── openspec-ci.md                本地 + CI 集成
├── end-to-end-walkthrough.md     端到端真实场景日志
├── artifact-ci-branch-integration.md  四角色制品 × CI × 企业分支衔接
└── trace-graph.md                (自动生成)跨 change 引用 mermaid 图
```

## 相关入口

- 项目宪法:[../AGENTS.md](../AGENTS.md)
- AI Skill:[../.cursor/skills/aiko-*/](../.cursor/skills/)
- Validator 源码:[../tools/openspec-aiko/src/aiko/README.md](../tools/openspec-aiko/src/aiko/README.md)
- 样板 change:[../openspec/changes/](../openspec/changes/)
- 真实代码 demo:[payment-demo](../examples/payment-demo/) · [shop-checkout-demo](../examples/shop-checkout-demo/)
- 流转 walkthrough:[shop-checkout-lifecycle.md](walkthroughs/shop-checkout-lifecycle.md)
