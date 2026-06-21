# Dev 包执行流水线（流程状态）

本文定义 **任务状态**（`tasks.mdx` 勾选）与 **流程状态**（`aiko.pipeline`）的分工，以及防 AI 绕过的 gate 机制。

> 制品模型遵循 AIKO-SDD 最新标准（v2 / 流转为中心 + flow 校验）：4 条 lane（产品 PD / 架构 arch / 开发 dev / 测试 test），整体以可读 Markdown lane 文档承载，几乎不写 entity-yaml。本流水线只负责 **dev lane** 内的执行节点推进。

## 为什么需要流程状态

仅依赖 `tasks.mdx` 勾选时，AI 可能：

- 跳过 validate 直接写代码
- 在 §2 未完成时勾 §4
- 未跑 E2E 就勾验收 task

流程状态由 **gate 脚本唯一写入**；`pipeline-gate` Validator 校验与 tasks 一致。

## 制品模型与 dev lane 定位

dev lane 的制品为 `dev.md`（方案 / 设计 / 任务）+ `specs/<cap>/spec.md`（行为契约 delta，Scenario GIVEN/WHEN/THEN，`trace` 回引 REQ/ACC）。其余 lane 由各自文档承载，本流水线通过 frontmatter `trace.upstream` 全路径指向上游、正文引上游 ID 不重写：

| lane | 主制品 | 关系 |
| :--- | :--- | :--- |
| 产品 PD | `prd.md`（VISION/GOAL/PERSONA/SCEN/REQ-FN/REQ-SEC/REQ-NFR/ACC/GLOSS/ROLL/ALERT/SOP）+ `prototype/` | dev `trace.upstream` 上游 |
| 架构 arch | `architecture.md`（分层/集成/边界/ARCH-/ADR-/降级/安全/可观测） | dev `trace.upstream` 上游 |
| **开发 dev** | **`dev.md` + `specs/<cap>/spec.md`** | **本流水线的执行对象** |
| 测试 test | `test.md`（TC-* 引 ACC + ACC↔TC 证据对账） | dev 的下游，e2e_run/evidence 节点对账 |

## 分档（change-type）= lane 级开关

`change-type` 决定本次变更点亮哪些 lane，从而决定 dev 流水线对上游引用的完整度要求：

| change-type | 点亮 lane | dev 上游引用 |
| :--- | :--- | :--- |
| `xs` | 仅 dev | 无上游强约束（无 PD/arch/test） |
| `s` | prd + dev + spec + test | `trace.upstream` 指向 `prd.md`；spec trace REQ/ACC；产出 test |
| `tech` | arch + dev + spec + test（无 PD） | `trace.upstream` 指向 `architecture.md`；spec + test |
| `m` / `l` | 全 lane | `trace.upstream` 指向 `prd.md` + `architecture.md`；全闭环 |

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

## 校验（flow 模式）

config 设 `aiko.validation.mode: flow`：**关**格式类校验（entity-schema / perf-budget），**守**流转类校验。pipeline 节点推进所依赖的 gate 均属流转类：

```yaml
# openspec/config.yaml
aiko:
  validation:
    mode: flow   # 关 entity-schema / perf-budget，守 matrix / trace / scenario-quality / coverage / 顺序
```

| 流转类校验 | 对 dev 流水线的作用 |
| :--- | :--- |
| matrix / trace 闭环 | dev `trace.upstream` 全路径可达上游；spec trace REQ/ACC 不悬空 |
| scenario-quality | `spec.md` 的 Scenario GIVEN/WHEN/THEN 完整 |
| coverage | test lane 的 ACC↔TC 证据对账（evidence 节点回填依据） |
| 顺序 | 节点不可跳跃，由 `pipeline-gate` 守 |

> flow 模式下 entity-schema、perf-budget 等格式类校验默认关闭；性能预算等硬约束改由 ACC / NFR 文本与 test 对账承载，不再以 yaml schema 校验。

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
  - ./scripts/aiko-validate.sh   # validation.mode: flow，守流转类校验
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

## 归档

到达 `ready` 后，按 feature group 归档，制品按 lane merge 进 `specs/`：

```bash
openspec archive --group shop-checkout
```

| 来源 lane | merge 目标 |
| :--- | :--- |
| 架构 arch | `specs/architecture` |
| 开发 dev（spec） | `specs/capabilities` |
| 产品 PD | `specs/requirements` |
| 测试 test | `specs/test-baseline` |

归档后变更包移入 `changes/archive/`。

## 硬约束（勿删）

中文优先 / AI 手动降级（不自动调公网 SaaS）/ 数据不出内网 / 性能预算 / 中文 NFC 归一化。这些约束跨全部 lane 生效，flow 校验关闭格式类 schema 后仍须在 PD 的 ACC/NFR 与 test 的 TC 对账中守住。
