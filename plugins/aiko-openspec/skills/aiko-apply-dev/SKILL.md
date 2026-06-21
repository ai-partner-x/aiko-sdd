---
name: aiko-apply-dev
description: 在 payment 等 Aiko 开发包上实施代码：按 dev.md「任务」段（- [ ]）逐条实现并勾选，全部做完后再实现并执行 PD 级验收 E2E（读 sibling test 包 test.md 的 TC-*），通过后才可验收/归档。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI + 同 group 的 PD 包与 test 包已 validate（aiko.validation.mode: flow）
metadata:
  author: aiko-team
  version: "2.0"
---

# Aiko 开发包代码实施（/opsx:apply 扩展）

在原生 `openspec-apply-change` 之上，为 Aiko **流转为中心（v2）开发包**增加 **PD 级验收门禁**。

> **分层**: §1–2 = 能力实现 + 可选 TDD；**§3–4 = dev.md 任务段全部勾完后**才做的 PD 验收 E2E。
> **任务的唯一来源是 `dev.md` 的「任务」段**（`- [ ]` 复选框）；apply 跟踪 dev.md 的勾选状态，不再有独立 tasks.md。

## 制品模型（v2 / 4 lane，整体可读 Markdown）

apply 跨 4 条 lane 读写，**几乎不写 entity-yaml**，仅 frontmatter 少量 yaml；ID 用 `###` 标题或加粗承载：

| lane | 包命名 | 关键制品 | apply 的关系 |
| :--- | :--- | :--- | :--- |
| 产品 PD | `<feat>-pd` | `prd.md`（含 ACC 验收门禁）+ `prototype/` | 读 ACC 作为验收 predicate |
| 架构 arch | `<feat>-arch` | `architecture.md`（ARCH-/ADR-） | 读边界/降级/安全约束 |
| 开发 dev | `<feat>` | `dev.md`（方案+内部设计+**任务段 - [ ]**）+ `specs/<capability>/spec.md` | **实施对象**：勾选任务、对 Scenario 写代码 |
| 测试 test | `<feat>-test` | `test.md`（TC-* + ACC↔TC 对账表） | 读 TC-* 生成 E2E、回填实测值 |

`groupByNaming` 关联同 group 四个包。**实施对象 = 开发包 `openspec/changes/<feat>/`**（不是 test 包、不是 PD 包、不是 arch 包）。

分档（change-type）= lane 级开关，决定本次有哪些 lane / 是否要做 §3–§4：

- `xs`：仅 `dev.md` → 只跑 §1–§2，无 PD 验收 E2E。
- `s`：prd + dev + spec + test（原型选填）→ §1–§4 全流程。
- `tech`：architecture + dev + spec + test（无 PD）→ §3–§4 的「PD 级验收」改为对 **ACC 表（若 prd 缺省则对 test.md TC 的判据）** 收口。
- `m / l`：全 lane → §1–§5 全做，test-evidence 归档必填。

## 必读上下文

```bash
openspec instructions apply --change <feat> --json
```

除开发包 `proposal / dev.md / specs/` 外，**必须读**（路径为工作区根相对，下游 frontmatter `trace.upstream` 也指向这些全路径）：

| 来源 | 路径 | 用途 |
| :--- | :--- | :--- |
| PD 验收门禁 | `openspec/changes/<feat>-pd/prd.md`（`## 验收门禁` 下的 `### ACC-*`） | 验收 predicate（可断言判据 + 例） |
| 架构约束 | `openspec/changes/<feat>-arch/architecture.md`（`ARCH-* / ADR-*`） | 边界 / 降级 / 安全 / 可观测约束 |
| dev spec | `openspec/changes/<feat>/specs/<capability>/spec.md`（`### Requirement: / #### Scenario:`） | task 级 TDD 对照（GIVEN/WHEN/THEN，含 happy+fallback） |
| 产品 E2E 用例 | `openspec/changes/<feat>-test/test.md`（`### TC-*`，引 ACC/scenario） | TC-* automation / verification 字段 |
| 测试对账表 | `openspec/changes/<feat>-test/test.md`（`证据 ACC↔TC 对账表`） | 跑通后回填 pass / 实测值 |

**约定**：正文只**引用上游 ID 不重写**（dev 引 ARCH/ADR，spec 每条 trace REQ/ACC，E2E trace ACC/TC）。**不要**把 test.md 的 E2E 脚本混进 task 级 TDD。

## 三阶段实施

### 阶段 A：dev 任务（与原生 apply 相同）

任务来源 = **`dev.md` 的「任务」段**（不再是 tasks.md）。按段内顺序（实现 → 能力验证）：

- 逐条 `- [ ]` → `- [x]`，**直接改 `dev.md`**
- 可选 TDD：单 task 可 AskUserQuestion「本 task 是否 TDD？」→ 写代码仓 `*Test.*`，对 **dev spec `#### Scenario:`**（`specs/<capability>/spec.md`，含 happy + fallback）
- 单点断言（400、幂等单元测等）**只在本阶段**

**门禁**: 阶段 A 的实现 / 能力验证类任务未全部 `[x]` 前，**禁止**进入阶段 B。

### 阶段 B：生成 PD 级验收测试代码（非 task 级）

**触发条件**: `dev.md` 任务段的「实现 + 能力验证」复选框全部勾完。

动作：

1. 逐条读 `<feat>-test/test.md` 的 `### TC-*`（automation: `api | browser`）
2. 在**代码仓**生成 / 更新可执行脚本（与 TC 中 `verification` 路径一致），例如：
   - `tests/e2e/api/test_payment_create_flow.py`
   - `tests/e2e/browser/test_checkout_pending.spec.ts`
3. 脚本 **只 trace PD ACC**（注释里写 `ACC-PAY-*` / `TC-PAY-*`），**不**复制 dev spec Scenario 作为 SSOT
4. 在 `dev.md` 任务段勾选「生成验收测试脚本」各项

本阶段只**生成 / 补齐脚本**，不要求全绿（全绿在阶段 C）。

### 阶段 C：执行验收 E2E + 回填证据

1. 跑 API E2E 套件 + Browser E2E 套件（CI 或本地命令写进 dev.md 任务段）
2. **全部通过** → 在 `dev.md` 任务段勾选「执行验收测试」
3. 回填 `<feat>-test/test.md` 的 **`证据 ACC↔TC 对账表`**：每行 `pass` + 实测值（每条 ACC 至少一条证据，m/l 归档必填）
4. 开发包 `dev.md` 的方案 / 内部设计末尾或 review 段记录：验收命令、commit/build、ACC 实测值

**门禁**: 验收对账表未全 `pass` → **不可**宣称「可验收 / ready-to-archive」。

## dev.md「任务」段推荐结构（s 档最小）

> 任务直接写在 `dev.md` 的 `## 任务` 段内，`- [ ]` 复选框；apply 勾选的是这里。

```markdown
## 任务

### 实现
- [ ] 落地 <capability> 主流程（对 specs/<capability>/spec.md Scenario）

### 能力验证（可选 TDD，spec Scenario 级）
- [ ] 单元/契约测对 happy + fallback Scenario

### 产品验收测试脚本（PD 级 — 仅当上面两段全 [x] 后开始）
- [ ] 按 payment-test TC-* 生成 API E2E 脚本（trace ACC-*）
- [ ] 按 payment-test TC-* 生成 Browser E2E 脚本（trace ACC-*）

### 执行验收 E2E（脚本段完成后）
- [ ] API E2E 全绿（ACC-*）
- [ ] Browser E2E 全绿（ACC-*）

### 回填证据 + 宣布可验收
- [ ] 回填 <feat>-test/test.md ACC↔TC 对账表（pass+实测值）
```

`m / l` 档可在「能力验证」后保留性能预算 / 降级 / 灰度子段；**「脚本 → 执行 → 回填」三段顺序不变**。`xs` 档只保留「实现 / 能力验证」两段。

## 校验（aiko.validation.mode: flow）

flow 模式**关格式类**（entity-schema / perf-budget），**守流转类**（matrix 齐全 / trace 闭环 / scenario-quality / coverage / 顺序）。apply 推进前后跑：

```bash
./scripts/aiko-validate.sh            # 整 group 流转校验
openspec validate <change> --strict   # 单包严格校验
```

apply 关心的 flow 守门点：

- **trace 闭环**：dev frontmatter `trace.upstream` 指向 arch/prd 全路径；E2E 脚本 trace 到的 ACC 在 prd.md 存在。
- **coverage**：每条 ACC 至少有一条 TC，且阶段 C 后对账表有 `pass`。
- **scenario-quality**：被 TDD 对照的 `#### Scenario:` 必须 GIVEN/WHEN/THEN 完整、含 fallback。
- **顺序**：dev.md 任务段「实现/验证 → 脚本 → 执行 → 回填」顺序不可乱勾。

## 与原生 openspec-apply-change 的关系

| 原生 apply | Aiko aiko-apply-dev |
| :--- | :--- |
| 读完 tasks.md 循环实现 | 阶段 A = 循环实现，但**任务来源是 dev.md 任务段** |
| all_done → 建议 archive | dev.md 任务全 [x] **且** 验收对账表全 pass → 才建议 archive |
| 不读 test 包 | 阶段 B/C **必须**读 test 包 test.md |

Aiko 项目：`openspec-apply-change` 跑开发包时 **默认叠加** [aiko-apply-dev](SKILL.md) 与 [aiko-dev-pipeline](../aiko-dev-pipeline/SKILL.md)（流程状态 gate）。

## 流程状态（aiko.pipeline）

- 初始化：`./scripts/pipeline/init-pipeline.sh --change <feat> --demo <demo>`
- 推进：**仅** `./scripts/pipeline/advance-node.sh --change <feat> --to <node>`
- 禁止手改 `aiko.pipeline.node` / `history`（见 `pipeline-gate` Validator）

## 归档（验收通过后）

四条 lane 一起归档，不单独 merge 开发包：

```bash
openspec archive --group <feat>   # 4 lane 一起 merge 进 openspec/specs/ + 移 changes/archive/
```

## 输出模板（阶段 C 完成后）

```text
## 实施完成（含 PD 验收）

开发包: <feat>（group: <feat>-pd / <feat>-arch / <feat> / <feat>-test）
分档: s/tech/m/l
dev.md 任务: N/N ✓
验收 E2E: API M/M ✓ | Browser K/K ✓
ACC↔TC 对账表: 全 pass，实测值已回填
flow 校验: ./scripts/aiko-validate.sh 通过

可进入: openspec archive --group <feat> / 产品签收
```

## 硬约束（不变、勿删）

中文优先 / AI 必须手动降级 / 不调公网 LLM·API·SaaS / 数据不出企业内网 / 性能预算 / 中文 NFC。

## 反例

❌ 任务还放在独立 tasks.md（v2 任务唯一来源是 dev.md 任务段）
❌ 在「实现」段里写 E2E「下单到 pending」
❌ capability 未做完就跑 E2E
❌ E2E 脚本 trace dev spec 而非 ACC/TC
❌ E2E 红了仍勾「执行验收」或改 ACC 判据
❌ 单独 `openspec archive <feat>`（应 `--group <feat>` 4 lane 一起）

## 相关 skill

- `aiko-dev-pipeline` — 流程编排与 advance gate
- `openspec-apply-change` — 原生 task 循环
- `aiko-pd-to-dev` / `aiko-pd-to-test` / `aiko-pd-package`
- `aiko-validate-and-fix`
