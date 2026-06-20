---
name: aiko-dev-pipeline
description: 编排 Aiko dev 包执行流水线（DoR validate → §1 实现 → §2 TDD → §3 E2E 脚本 → §4 跑 E2E → §5 evidence）。流程状态仅存于 aiko.pipeline，仅 gate 脚本可推进；禁止 AI 手改 node/history 或越级勾 task。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI、scripts/pipeline/*、同 group 三包已 validate
metadata:
  author: aiko-team
  version: "1.0"
---

# Aiko 开发执行流水线（流程编排）

在 **tasks 勾选（任务状态）** 之上，用 **`aiko.pipeline`（流程状态）** 防止 AI 跳过 validate / TDD / E2E。

> **硬规则**：禁止手改 `.openspec.yaml` 的 `aiko.pipeline.node` / `history`。只允许调用 `scripts/pipeline/advance-node.sh`。

## 两层状态

| 层 | 存储 | 含义 |
| :--- | :--- | :--- |
| 任务状态 | `tasks.mdx` `- [ ]` / `- [x]` | 每条 task 是否完成 |
| 流程状态 | `.openspec.yaml` → `aiko.pipeline` | 当前允许处于哪一阶段 |

`pipeline-gate` Validator 会校验两者一致（例如 §4 已勾但 node 未到 `e2e_run` → ERROR）。

## 节点顺序

```text
dor → impl → tdd → e2e_gen → e2e_run → evidence → ready
 │     │      │       │          │          │         │
DoR   §1     §2      §3         §4         §5      可归档
```

## 首次启用（新 dev 包）

```bash
./scripts/pipeline/init-pipeline.sh --change <feature> --demo <demo-dir-name>
# 例: --demo shop-checkout-demo  → 读取 openspec/config.yaml#aiko.demos 映射 E2E 脚本
```

写入：

```yaml
aiko:
  pipeline:
    node: dor
    history: []
    demo: shop-checkout-demo   # 可选
    # e2e-gate: scripts/ci/custom-e2e.sh  # 可选，优先于 demo 映射
```

## 编排循环（本 skill 主路径）

每次会话：

```bash
./scripts/pipeline/pipeline-status.sh --change <feature>
openspec instructions apply --change <feature> --json
```

按 **当前 node** 决定动作：

| node | 允许动作 | 完成后 advance |
| :--- | :--- | :--- |
| `dor` | 三包 validate 已通过 | `--to impl`（自动跑 `aiko-validate.sh`） |
| `impl` | `openspec-apply-change` / `aiko-apply-dev` 阶段 A：仅 §1 | §1 全 `[x]` → `--to tdd` |
| `tdd` | 阶段 A：§2 + 跑对应 `tests/test_*.py` | §2 全 `[x]` → `--to e2e_gen` |
| `e2e_gen` | 阶段 B：读 test-cases，生成 `tests/e2e/*`，勾 §3 | §3 全 `[x]` → `--to e2e_run` |
| `e2e_run` | 阶段 C：跑 E2E（gate）+ 勾 §4 | §4 全 `[x]` → `--to evidence` |
| `evidence` | 回填 test-evidence + §5 | §5 全 `[x]` → `--to ready` |
| `ready` | 建议 `AIKO_PRE_ARCHIVE=1` validate → archive | — |

### advance 命令（唯一推进入口）

```bash
# DoR → 开始实现（内置 gate: ./scripts/aiko-validate.sh）
./scripts/pipeline/advance-node.sh --change <feature> --to impl

# §1 完成 → TDD 阶段
./scripts/pipeline/advance-node.sh --change <feature> --to tdd

# §3 完成 → 跑 E2E（内置 demo 映射或 e2e-gate）
./scripts/pipeline/advance-node.sh --change <feature> --to e2e_run

# 自定义 gate
./scripts/pipeline/advance-node.sh --change <feature> --to e2e_run --gate -- ./scripts/ci/foo-e2e.sh
```

**门禁**：

- advance 失败 → **不得**勾下一阶段的 task、不得手改 pipeline
- gate exit ≠ 0 → node 不变
- 仅当 prerequisites（§ 完成度）满足才允许 `--to`

## CI / MR 集成

feature MR 在 E2E job 前可加：

```bash
./scripts/pipeline/check-pipeline-gate.sh --change <feature> --min-node e2e_run
```

## 与现有 skill 关系

| Skill | 职责 |
| :--- | :--- |
| **aiko-dev-pipeline（本 skill）** | 读 node → 选步骤 → 调 advance / apply / pytest |
| `aiko-apply-dev` | §1–§5 语义与反例 |
| `openspec-apply-change` | 逐 task 实现 + 勾 `[x]` |
| `aiko-validate-and-fix` | DoR 制品修复 |

Aiko dev 包实施时：**先读本 skill 确定 node，再叠加 aiko-apply-dev**。

## 禁止（防绕过）

- ❌ 手改 `aiko.pipeline.node` / `history`
- ❌ node `< e2e_run` 时勾 §4 / §5
- ❌ 未跑 E2E gate 就宣称 §4 完成
- ❌ 跳过 `advance-node.sh` 直接 `ready-to-archive`

## 相关文档

- [docs/pipeline-state.md](../../docs/pipeline-state.md)
- [docs/validator-catalog.md](../../docs/validator-catalog.md) § pipeline-gate
- [docs/artifact-ci-branch-integration.md](../../docs/artifact-ci-branch-integration.md)
