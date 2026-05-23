---
name: aiko-apply-dev
description: 在 payment 等 Aiko 开发包上实施代码：先完成 capability tasks（可选 TDD），全部做完后再实现并执行 PD 级验收 E2E（读 sibling test 包 test-cases），通过后才可验收/归档。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI + 同 group 的 PD 包与 test 包已 validate
metadata:
  author: aiko-team
  version: "1.0"
---

# Aiko 开发包代码实施（/opsx:apply 扩展）

在原生 `openspec-apply-change` 之上，为 Aiko **spec-driven 开发包**增加 **PD 级验收门禁**。

> **分层**: §1–2 = 能力实现 + 可选 TDD；**§3–4 = 全部 capability task 完成后**才做的 PD 验收 E2E。

## 前置条件

```text
✓ aiko-pd-package      → <feature>-pd   validate 通过
✓ aiko-pd-to-test      → <feature>-test validate 通过
✓ aiko-pd-to-dev       → <feature>      validate 通过
✓ openspec bundle resolve <group> 成员齐全
```

实施对象：**开发包** `openspec/changes/<feature>/`（不是 test 包、不是 PD 包）。

## 必读上下文

```bash
openspec instructions apply --change <feature> --json
```

除开发包 `proposal / specs / tasks` 外，**必须读**：

| 来源 | 路径 | 用途 |
| :--- | :--- | :--- |
| PD ACC | `openspec/changes/<feature>-pd/acceptance.mdx` | 验收 predicate |
| 产品 E2E 设计 | `openspec/changes/<feature>-test/test-cases.mdx` | TC-* / flow / verification 字段 |
| 测试证据 | `openspec/changes/<feature>-test/test-evidence.mdx` | 跑通后回填 |

**不要**把 test-cases 的 E2E 脚本混进 task 级 TDD。

## 三阶段实施

### 阶段 A：capability tasks（与原生 apply 相同）

按 `tasks.md` **§1 实现**、**§2 能力验证** 顺序：

- 逐条 `- [ ]` → `- [x]`
- 可选 TDD：单 task 可 AskUserQuestion「本 task 是否 TDD？」→ 写代码仓 `*Test.*`，对 **dev spec Scenario**
- 单点断言（400、幂等单元测等）**只在本阶段**

**门禁**: 阶段 A 未全部 `[x]` 前，**禁止**进入阶段 B。

### 阶段 B：生成 PD 级验收测试代码（非 task 级）

**触发条件**: `tasks.md` §1 + §2 全部勾选完成。

动作：

1. 逐条读 `<feature>-test/test-cases.mdx` 的 TC-*（`automation: api | browser`）
2. 在**代码仓**生成/更新可执行脚本（与 TC 中 `verification` 路径一致），例如：
   - `tests/e2e/api/test_payment_create_flow.py`
   - `tests/e2e/browser/test_checkout_pending.spec.ts`
3. 脚本 **只 trace PD ACC**（注释里写 `ACC-PAY-*` / `TC-PAY-*`），**不**复制 dev spec Scenario 作为 SSOT
4. 勾选 `tasks.md` **§3 生成验收测试脚本** 各项

本阶段只**生成/补齐脚本**，不要求全绿（全绿在阶段 C）。

### 阶段 C：执行验收 E2E + 回填证据

1. 跑 API E2E 套件 + Browser E2E 套件（CI 或本地命令写进 tasks）
2. **全部通过** → 勾选 `tasks.md` **§4 执行验收测试**
3. 更新 `<feature>-test/test-evidence.mdx`（每条 ACC 至少一条 evidence，m/l 归档必填）
4. 开发包 `review-log.mdx` 记录：验收命令、commit/build、ACC 实测值

**门禁**: §4 未全绿 → **不可**宣称「可验收 / ready-to-archive」。

## tasks.md 推荐章节（s 档最小）

```markdown
## 1. 实现
## 2. 能力验证（可选 TDD，spec Scenario 级）
## 3. 产品验收测试脚本（PD 级 — 仅当 §1+§2 全 [x] 后开始）
  - [ ] 3.1 按 payment-test TC-* 生成 API E2E 脚本
  - [ ] 3.2 按 payment-test TC-* 生成 Browser E2E 脚本
## 4. 执行验收 E2E（§3 完成后）
  - [ ] 4.1 API E2E 全绿（ACC-*）
  - [ ] 4.2 Browser E2E 全绿（ACC-*）
## 5. 回填 test-evidence + 宣布可验收
```

m/l 档在 §2 后仍可保留性能/降级/灰度章节；**§3–§5 顺序不变**。

## 与原生 openspec-apply-change 的关系

| 原生 apply | Aiko aiko-apply-dev |
| :--- | :--- |
| 读完 tasks 循环实现 | 阶段 A = 原生循环（限 §1–§2） |
| all_done → 建议 archive | all_done **且** §4 E2E 绿 → 才建议 archive |
| 不读 test 包 | 阶段 B/C **必须**读 test 包 |

Aiko 项目：`openspec-apply-change` 跑开发包时 **默认叠加** [aiko-apply-dev](SKILL.md) 与 [aiko-dev-pipeline](../aiko-dev-pipeline/SKILL.md)（流程状态 gate）。

## 流程状态（aiko.pipeline）

- 初始化：`./scripts/pipeline/init-pipeline.sh --change <feature> --demo <demo>`
- 推进：**仅** `./scripts/pipeline/advance-node.sh --change <feature> --to <node>`
- 禁止手改 `aiko.pipeline.node` / `history`（见 `pipeline-gate` Validator）

## 输出模板（阶段 C 完成后）

```text
## 实施完成（含 PD 验收）

开发包: <feature>
Capability tasks: N/N ✓
验收 E2E: API M/M ✓ | Browser K/K ✓
test-evidence: 已回填 ACC-*

可进入: ready-to-archive / 产品签收
```

## 反例

❌ 在 §1 里写 E2E「下单到 pending」  
❌ capability 未做完就跑 E2E  
❌ E2E 脚本 trace dev spec 而非 ACC/TC  
❌ E2E 红了仍勾 §4 或改 ACC predicate  

## 相关 skill

- `aiko-dev-pipeline` — 流程编排与 advance gate
- `openspec-apply-change` — 原生 task 循环
- `aiko-pd-to-dev` / `aiko-pd-to-test` / `aiko-pd-package`
- `aiko-validate-and-fix`
