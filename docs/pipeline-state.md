# Dev 包执行流水线（流程状态）

本文定义 **任务状态**（`tasks.mdx` 勾选）与 **流程状态**（`aiko.pipeline`）的分工，以及防 AI 绕过的 gate 机制。

## 为什么需要流程状态

仅依赖 `tasks.mdx` 勾选时，AI 可能：

- 跳过 validate 直接写代码
- 在 §2 未完成时勾 §4
- 未跑 E2E 就勾验收 task

流程状态由 **gate 脚本唯一写入**；`pipeline-gate` Validator 校验与 tasks 一致。

## 状态存储

开发包 `openspec/changes/<feature>/.openspec.yaml`：

```yaml
schema: spec-driven
change-type: s
group: shop-checkout
aiko:
  pipeline:
    node: dor          # 当前节点
    demo: shop-checkout-demo   # 可选：映射 E2E 脚本
    e2e-gate: scripts/ci/shop-checkout-e2e.sh  # 可选：显式 gate
    history:            # 只追加，禁止手改
      - node: impl
        at: "2026-05-23T10:00:00.000Z"
        by: scripts/pipeline/advance-node.sh
        gate: scripts/aiko-validate.sh
        exit: 0
```

### 节点枚举

| node | 含义 | 进入条件 |
| :--- | :--- | :--- |
| `dor` | Definition of Ready | `init-pipeline.sh` |
| `impl` | §1 实现中 | validate gate 通过 |
| `tdd` | §2 TDD 中 | §1 全 `[x]` |
| `e2e_gen` | §3 写 E2E 脚本 | §2 全 `[x]` |
| `e2e_run` | §4 跑 E2E | §3 全 `[x]` + E2E gate 绿 |
| `evidence` | §5 回填 | §4 全 `[x]` + history 含 e2e_run gate |
| `ready` | 可归档 | §5 全 `[x]` |

## 命令

| 脚本 | 作用 |
| :--- | :--- |
| [`scripts/pipeline/init-pipeline.sh`](../scripts/pipeline/init-pipeline.sh) | 初始化 `node=dor` |
| [`scripts/pipeline/advance-node.sh`](../scripts/pipeline/advance-node.sh) | **唯一**推进 node + 写 history |
| [`scripts/pipeline/pipeline-status.sh`](../scripts/pipeline/pipeline-status.sh) | 查看 node 与 § 进度 |
| [`scripts/pipeline/check-pipeline-gate.sh`](../scripts/pipeline/check-pipeline-gate.sh) | CI：`--min-node e2e_run` |

底层 CLI：[`scripts/pipeline/pipeline.mjs`](../scripts/pipeline/pipeline.mjs)

### demo → E2E 映射

**单源**：[`openspec/config.yaml`](../openspec/config.yaml) 的 `aiko.demos`；[`scripts/pipeline/pipeline.mjs`](../scripts/pipeline/pipeline.mjs) 与 [`scripts/lib/workflow-gate-runner.mjs`](../scripts/lib/workflow-gate-runner.mjs) 通过 [`scripts/lib/demo-e2e-registry.mjs`](../scripts/lib/demo-e2e-registry.mjs) 解析。

| `demo` 字段 | 默认 gate |
| :--- | :--- |
| `payment-demo` | `scripts/ci/payment-demo-e2e.sh` |
| `shop-checkout-demo` | `scripts/ci/shop-checkout-e2e.sh` |
| `store-admin-demo` | `scripts/ci/store-admin-e2e.sh` |
| `e2e-mall-flow-demo` | `scripts/ci/e2e-mall-flow-demo-e2e.sh` |

## Validator

- **ID**：`pipeline-gate`
- **启用**：dev 包且存在 `aiko.pipeline`
- **代码**：`tools/openspec-aiko/src/aiko/validators/pipeline-gate.ts`
- **目录**：[`docs/validator-catalog.md`](validator-catalog.md) §13

## Skill

编排入口：[`.cursor/skills/aiko-dev-pipeline/`](../.cursor/skills/aiko-dev-pipeline/SKILL.md)

## 与 CI 衔接

```yaml
# .gitlab-ci.yml feature MR 示例
script:
  - ./scripts/pipeline/check-pipeline-gate.sh --change shop-checkout --min-node e2e_run
  - ./scripts/aiko-validate.sh
  - ./scripts/ci/shop-checkout-e2e.sh
```

## 典型会话

```bash
./scripts/pipeline/init-pipeline.sh --change shop-checkout --demo shop-checkout-demo
./scripts/pipeline/advance-node.sh --change shop-checkout --to impl
# … apply §1 …
./scripts/pipeline/advance-node.sh --change shop-checkout --to tdd
# … apply §2 + pytest …
./scripts/pipeline/advance-node.sh --change shop-checkout --to e2e_gen
# … 生成 e2e 脚本 §3 …
./scripts/pipeline/advance-node.sh --change shop-checkout --to e2e_run
# … 勾 §4 …
./scripts/pipeline/advance-node.sh --change shop-checkout --to evidence
./scripts/pipeline/advance-node.sh --change shop-checkout --to ready
```
