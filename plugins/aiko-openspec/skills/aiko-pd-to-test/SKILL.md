---
name: aiko-pd-to-test
description: 从 PD 包(<feat>-pd)推导测试包(<feat>-test)。只读 PD 的验收门禁 ACC，产出 test.md（### TC-* 引 ACC + ACC↔TC 证据对账）。验收整条业务流程（API 自动化 + 浏览器自动化），不 trace dev spec；能力单点测/TDD 归开发实施阶段。
license: MIT
compatibility: 需要 AIKO-SDD v2 (流转为中心 + flow 校验) + 已存在的 PD 包 changes/<feat>-pd/prd.md
metadata:
  author: aiko-team
  version: "3.0"
---

# 从 PD 包推导测试包(AIKO-SDD v2)

本 skill 负责 **test lane**：**验收整条业务流程**，不是 capability 单点。
产出对象是 **test.md**（整体可读 Markdown，几乎不写 entity-yaml，ID 用 `### 标题` 承载）。

## 制品模型（v2，4 lane 中的 test lane）

| lane | 包名 | 主文件 | 本 skill 是否产出 |
| :--- | :--- | :--- | :--- |
| 产品 PD | `<feat>-pd` | `prd.md`（+ `prototype/`） | 否（只读上游 ACC） |
| 架构 arch | `<feat>-arch` | `architecture.md` | 否 |
| 开发 dev | `<feat>` | `dev.md`（+ `specs/<capability>/spec.md`） | 否 |
| **测试 test** | **`<feat>-test`** | **`test.md`** | **是** |

**本 skill 只写 `test.md`。** 测试用例 trace 的是 **PD 的 ACC**（验收门禁，流程级判据），
**禁止** trace `changes/<feat>/specs/**`（dev spec 的 `#### Scenario:` 是开发契约 + 可选 TDD，不是产品测试 SSOT）。

## 测试分层（硬约束）

| 层 | 依据 | 粒度 | 放哪 |
| :--- | :--- | :--- | :--- |
| **产品验收（本 skill）** | PD `prd.md` 的 **ACC-*** | 端到端业务场景 | `test.md` 的 `### TC-*` |
| **能力 / TDD（不是本 skill）** | dev `spec.md` 的 `#### Scenario:` + `dev.md` 任务 | 单 API / 单模块 / 单 task | 代码仓 `*Test.*`（实施阶段，可选） |

## 两类产品自动化（每个 ACC 至少覆盖一种，建议两种都有）

| 自动化方式 | 层级 | 说明 |
| :--- | :--- | :--- |
| `api` | `e2e` | 跨服务 / 多步骤 HTTP 链路自动化（无 UI） |
| `browser` | `e2e` | 浏览器 UI 走完整用户路径（原型来自 PD 的 `prototype/`） |

## 适用场景（分档 = lane 级开关）

- `s` / `m` / `l` 档：有 PD lane，本 skill 适用（`s` 原型选填，`m/l` 全 lane）。
- `tech` 档：无 PD（只有 architecture+dev+spec+test），**ACC 来源缺失** → 本 skill **不适用**（测试改由 dev spec 的 scenario 驱动，归实施阶段）。
- `xs` 档：仅 `dev.md`，**不适用**。

**调用方式**：测试主笔独立起草 / 修订；或在 PD 就绪后由编排流程调用（**仍只读 PD，不读 dev spec**），可与 arch lane 并行。

## 输入

- "用 PD 包 payment-pd 生成测试包"
- "按 ACC 写 API + 浏览器 E2E 用例"

未指明 PD 包 → 列出 `changes/*-pd/` 让用户选。

## 工作流程

### Step 0:创建 test 包 + frontmatter 流转

在工作区根创建 `changes/<feat>-test/test.md`，frontmatter 用 **工作区根相对全路径** 指向上游 PD 文件（trace 流转的唯一硬载体）：

```yaml
---
change: <feat>-test
lane: test
change_type: s          # s | m | l（与 PD 同档；tech/xs 不进本 skill）
groupByNaming: <feat>    # 4 lane 靠命名关联：<feat>-pd / <feat>-arch / <feat> / <feat>-test
trace:
  upstream:
    - changes/<feat>-pd/prd.md      # 只指 PD；不指 dev spec
---
```

> 正文只「引用上游 ID」（如 `ACC-LOGIN-01`），**不重写** ACC 全文。

### Step 1:读懂 PD 包（唯一必读输入）

只读 `changes/<feat>-pd/prd.md`，从中读出：

| prd.md 章节 | 读出什么 |
| :--- | :--- |
| 验收门禁 `ACC-*` | 全部 ACC（流程级、可断言判据 + 例），是 TC 的唯一 trace 目标 |
| 功能需求 `REQ-FN` / `REQ-SEC` | 理解业务上下文与对应的 ACC（`ACC ← REQ`） |
| 用户场景 `PERSONA` / `SCEN`（m/l） | 用户路径，帮助写 browser E2E |
| 上线 `ROLL` / `ALERT` / `SOP`（m/l） | 灰度 / 降级 / 告警是否要纳入 E2E |

列出 ACC 清单，确认每条 ACC 的 **端到端场景**（不是单接口）。

### Step 2:测试策略（AskUserQuestion）

- 每条 ACC 是否 API + browser 都做？
- 是否有灰度 / 多租户 / **降级路径**要纳入 E2E？（AI 项目：手动降级路径必须有 E2E）
- 数据集与 ACC 里的判据样例是否一致？

### Step 3:起草 test.md 正文 —— `### TC-*`

`test.md` 结构（整体 Markdown，ID 用 `### 标题`）：

```markdown
# <feat> 测试

## 测试用例

### TC-LOGIN-01 邮箱登录主流程(API E2E)

- trace: ACC-LOGIN-01
- 自动化: api / e2e
- 优先级: P0
- flow: 提交凭据 → 校验 → 颁发会话 token → 拉取用户态（端到端 ≥2 步）
- 步骤 / 断言:
  - GIVEN 已注册用户 + 内网测试数据集
  - WHEN POST /login 提交正确凭据
  - THEN 200 且返回会话 token，THEN GET /me 携带 token 返回用户态
- verification: tests/e2e/login_api.spec.ts   # 仅写脚本路径，可执行代码在实施阶段生成

### TC-LOGIN-01-B 登录失败降级(Browser E2E)

- trace: ACC-LOGIN-01-FALLBACK
- 自动化: browser / e2e
- 优先级: P0
- flow: 主路径不可用 → 提示 → 手动降级入口 → 完成兜底
- 步骤 / 断言: GIVEN … WHEN … THEN …（含 fallback）
```

**规则**：

- 每条 TC **只 trace** PD 的 `ACC-*`；**禁止** trace dev spec。
- 用 `flow` / 步骤写多步业务路径（≥ 2 步），覆盖 **happy + fallback**。
- 单点「amount=0 返回 400」类用例 → **不写在本包**（归实施阶段 dev TDD）。
- AI 项目：每个有 fallback 的 ACC（`ACC-*-FALLBACK`）必须有 browser 或 api 的**手动降级**路径 E2E。
- 脚本路径写在 TC 的 `verification` 字段；**可执行代码在实施阶段生成**（非 test skill 阶段）。
- 硬约束体现在用例里：中文优先、不调公网 LLM/API/SaaS、数据不出企业内网、性能预算断言、中文 NFC。

### Step 4:ACC↔TC 证据对账（test.md `## 证据`）

在 `test.md` 末尾写 **ACC↔TC 对账表**：每条 ACC 必须被 TC 覆盖（coverage 闭环），列出实测状态。

```markdown
## 证据(ACC↔TC 对账)

| ACC | 覆盖 TC | 自动化 | 状态 | 实测值 / 证据 |
| :--- | :--- | :--- | :--- | :--- |
| ACC-LOGIN-01 | TC-LOGIN-01 / TC-LOGIN-01-B | api+browser | pass | p95=180ms（预算 200ms） |
| ACC-LOGIN-02 | TC-LOGIN-02 | api | pending | 归档前补实测 |
```

- `s` 档：状态可先 `pending`（模板占位）。
- `m` / `l` 档：归档前 **必填实测值**（pass + 实测数值/证据），否则 coverage 不闭环。

### Step 5:校验（flow 模式）

config `aiko.validation.mode: flow` —— **关**格式类（entity-schema / perf-budget），**守**流转类
（matrix 齐全 / trace 闭环 / scenario-quality / coverage / 顺序）。

```bash
./scripts/aiko-validate.sh changes/<feat>-test
# 或
openspec validate <feat>-test --strict
```

flow 校验对 test lane 关注：

- **trace 闭环**：`test.md` frontmatter `trace.upstream` 指向的 PD 文件存在；每条 TC 的 `trace: ACC-*` 在 PD `prd.md` 里能找到。
- **coverage**：PD 每条 ACC 都有 ≥1 条 TC 覆盖（含 fallback ACC 有降级 E2E）。
- **scenario-quality**：TC 的 flow ≥2 步、有 GIVEN/WHEN/THEN，非单点断言。

### Step 6:报告

```text
测试包: <feat>-test  →  test.md
  ACC 覆盖: M/M（coverage 闭环）
  API E2E: N 条 | Browser E2E: K 条
  trace.upstream: changes/<feat>-pd/prd.md（仅 PD，无 dev spec）
  证据: ACC↔TC 对账表（s 可 pending / m·l 必填实测）

下一步: 4 lane（<feat>-pd / <feat>-arch / <feat> / <feat>-test）一起 flow 校验通过
        → openspec archive --group <feat> 合并进 openspec/specs/
        → 实施阶段按 dev spec 生成可执行测试代码（§verification 脚本路径）
```

## 反例

❌ TC trace dev spec（`changes/<feat>/specs/**`）
❌ 在 test.md 写 unit / 单接口断言（如「缺字段返回 400」）
❌ 重写 ACC 判据全文（应只引 `ACC-*` ID）
❌ frontmatter `trace.upstream` 指向 dev/arch 而非 `<feat>-pd/prd.md`
✅ 端到端 `### TC-*` + flow（≥2 步，happy+fallback）+ trace `ACC-*` + ACC↔TC 对账闭环

## 相关 skill

- `aiko-pd-package` — 产出 `prd.md`，ACC / REQ 来源
- `aiko-pd-to-dev` — 产出 `dev.md` + `specs/<capability>/spec.md`（开发契约 + 可选 TDD，能力层）
- `aiko-pd-to-arch` — 产出 `architecture.md`，可与本 skill 并行
