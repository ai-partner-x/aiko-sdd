---
name: aiko-draft-artifact
description: 按 lane 起草整体制品文档(prd.md / architecture.md / dev.md + specs / test.md)。使用前必须知道目标 change 的 change-type,本 skill 按「4 条 lane × change-type 开关」+ 流转(trace)守则告诉你该写哪条 lane、整体文档长什么样、怎么按 flow 校验。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI
metadata:
  author: aiko-team
  version: "2.0"
---

# lane 文档起草协议(Aiko v2 · 流转为中心)

Aiko 最新标准以**流转(trace)为中心**:制品是 **4 条 lane**、每条 lane 一份**整体可读 Markdown**(几乎不写 entity-yaml,只在 frontmatter 放少量 yaml;ID 用 `###` 标题或加粗承载)。本 skill 负责起草「某一条 lane 的整体文档」。

| lane | 整体文档 | schema | 主笔 |
| :--- | :--- | :--- | :--- |
| 产品 PD | `prd.md`(+ `prototype/` 前端工程) | `pd-driven` | 产品 |
| 架构 arch | `architecture.md` | `arch-driven` | 架构 |
| 开发 dev | `dev.md`(+ `specs/<capability>/spec.md`) | `spec-driven` | 开发 |
| 测试 test | `test.md` | `test-driven` | 测试 |

起草任何一条 lane 前必须:

1. **读 change-type**:决定本 lane 启用 / 跳过(lane 级开关)
2. **从模板起草**:`openspec/schemas/<schema>/templates/<lane 文档>`,markdown 可读为主
3. **守流转**:下游 frontmatter `trace.upstream` 指上游文件,正文**引上游 ID 不重写**
4. **按 flow 校验**:守流转类(matrix / trace / scenario-quality / coverage / 顺序)

## 第 1 步:读 change-type 决定本 lane 是否启用

**必做两件事**:

1. 读当前 change 的 `change-type`:`cat openspec/changes/<change>/.openspec.yaml | grep change-type`
2. 按下表(lane 级开关)决定写哪几条 lane:

| change-type | 启用的 lane | 含义 |
| :--- | :--- | :--- |
| `xs` | 仅 **dev**(`dev.md`) | 极小变更,只写开发任务 |
| `s` | **prd + dev + spec + test**(原型选填) | 小特性最小集 |
| `tech` | **architecture + dev + spec + test**(无 PD) | 工程主导,不写产品需求 |
| `m` / `l` | **全 lane**(prd / architecture / dev+spec / test) | 中型 / 战略级,4 lane 齐全 |

**规则**:

- 本 lane **在启用列表内** → 从模板起草整体文档。
- 本 lane **不在列表内** → 不生成;若用户强制要求,提示「档位不匹配,建议升档(参 `aiko-new-change` 决策树)」。
- 不确定**永远升一档**,不降档求加速。

> 注:细粒度(某段是否必填)由 `openspec/schemas/<schema>/schema.yaml` 各 artifact 的 `changeTypes` 字段表达,但 lane 的「写 / 不写」以上表为准。`docs/agile-tiers.md` 仍可作人读叙事参考。

## 第 2 步:从对应模板起草整体文档

每条 lane 都有一份模板,**从模板复制起草**,按本 change 的实际内容填充。markdown 整体可读为主,ID 用 `###` 标题或加粗承载,几乎不写裸 entity-yaml。

```bash
# 模板就在 schema 目录下,直接看 / 复制
cat openspec/schemas/pd-driven/templates/prd.md            # 产品 lane
cat openspec/schemas/arch-driven/templates/architecture.md # 架构 lane
cat openspec/schemas/spec-driven/templates/dev.md          # 开发 lane(行为契约另起 spec.md)
cat openspec/schemas/test-driven/templates/test.md         # 测试 lane
```

### 2.1 产品 lane → `prd.md`(+ `prototype/`)

一份整体 PRD,frontmatter 用 `prototype:` 指向同包前端工程。章节:

| 章节 | ID / 内容 | 说明 |
| :--- | :--- | :--- |
| 背景与目标 | `VISION-*` `GOAL-*`(北极星,可量化 + KPI/Guardrail/失败标准) | 为什么做 |
| 用户与场景 | `PERSONA-*` `SCEN-*`(主路径 + 异常/降级) | 给谁、怎么用 |
| 功能需求 | `REQ-FN-*` `REQ-SEC-*`(各带 `· P0` 优先级 + 验收 → `ACC-*`) | 系统做什么 |
| 非功能需求 | 表格 `REQ-NFR-*`(类别 / 目标 / 验收) | 数字目标 |
| 验收门禁 | `ACC-*`(← REQ,可断言判据 + 例) | 下游唯一信任源 |
| 术语 | `GLOSS-*`(中文 + English + 别名 + 反例) | 口径统一 |
| 上线 | `ROLL-*` `ALERT-*` `SOP-*`(回滚必填) | 灰度 / 告警 / 回滚 |

**原型**:`prototype/` 是完整前端工程(html / react / vue),`prd.md` frontmatter 写 `prototype: ./prototype` 指向;交互细节放原型,prd.md 正文只引「交互见 `./prototype`」。

### 2.2 架构 lane → `architecture.md`

引上游 `REQ-*` / `ACC-*` / `GOAL-*`(只引 ID,不重写)。章节:

- `ARCH-*` 系统分层(mermaid `graph TD`)/ 集成拓扑(mermaid `sequenceDiagram`)/ 边界(哪些本架构定义、哪些是 capability 内部)
- `ADR-*` 决策四段式:**Context / Options / Decision / Consequences**
- 降级 / 安全 / 可观测策略(AI capability 必含降级路径)

### 2.3 开发 lane → `dev.md` + `specs/<capability>/spec.md`

**`dev.md`**(方案 / 内部设计 / 任务):

- 方案:引 `REQ-*` / `ACC-*` / `ARCH-*` / `ADR-*`(不重写),说明本次工程改动 + 影响
- 内部设计:mermaid 数据流 + 关键决策(表结构 / 接口 / 并发,仅 capability 内部)
- 任务:`- [ ]` 勾选清单(实现 / 测试引 spec Scenario 名 / 性能引 ACC / 降级引 `ACC-*-FALLBACK` / 灰度回滚引 `ROLL-*`/`SOP-*`)

**`specs/<capability>/spec.md`**(对外行为契约 delta):

```markdown
## ADDED Requirements

### Requirement: 发起异步导出
The system SHALL 受理异步导出并立即返回任务 ID。(trace: REQ-FN-EXPORT-001, ACC-EXPORT-001)

#### Scenario: 受理成功
- GIVEN 用户已登录且选定报表
- WHEN 用户 POST /api/exports 提交报表与格式 xlsx
- THEN 返回 202 且含 taskId,状态 queued

#### Scenario: 导出服务不可用降级
- GIVEN 导出服务或队列不可用
- WHEN 用户提交导出
- THEN 返回 503 且主业务 API 保持可用 (trace: ACC-EXPORT-FALLBACK)
```

每条 `### Requirement:` 必须 `trace` 到上游 `REQ-*` / `ACC-*`,且至少 1 条 happy + 1 条 fallback/error `#### Scenario:`(GIVEN/WHEN/THEN)。

### 2.4 测试 lane → `test.md`

- 测试用例:`### TC-*`,每条 `trace: ACC-*`(或 spec Scenario 名)+ 类型 / 前置 / 步骤 / 脚本
- 证据对账表:`ACC ↔ TC` 表格,列 结果(pass/fail)/ 实测值 / 证据链接

## 第 3 步:流转(trace)——下游指上游,引 ID 不重写

这是 v2 的核心。下游 lane 文档的 frontmatter 用 `trace.upstream` 指向上游**文件**(工作区根相对全路径),正文里引用上游 **ID** 但**绝不重写**上游事实。

```yaml
# dev.md / test.md / spec.md frontmatter
trace:
  upstream:
    - openspec/changes/<feature>-pd/prd.md
    - openspec/changes/<feature>-arch/architecture.md
    - openspec/changes/<feature>/specs/<capability>/spec.md   # test 指 spec
```

精确到 ID 时可写 `prd.md#REQ-FN-EXPORT-001`(见标杆 `report-export-v2/specs/report-export/spec.md`)。

**lane 间引用方向**:

```text
prd.md(REQ-*/ACC-*/GOAL-*)
   ├─→ architecture.md   引 REQ-*/ACC-*/GOAL-*
   ├─→ dev.md + spec.md  引 REQ-*/ACC-*/ARCH-*/ADR-*
   └─→ test.md           引 ACC-* / spec Scenario 名
```

**严禁**在下游 lane 复写上游正文(架构不重写需求、dev 不重写需求 / 架构、test 不重写 ACC 判据),只引 ID。

## 第 4 步:硬约束就近落地(任何档位不可省)

以下硬约束**永不删**,无论哪条 lane 启用都要就近落到合适文档:

| 硬约束 | 落点 lane / 段 |
| :--- | :--- |
| 中文优先(简体,中英 / 数字间半角空格,实体名 UTF-8 NFC) | 所有 lane 文档正文 |
| AI 不可用必须**手动降级** | prd 验收门禁 `ACC-*-FALLBACK` + spec fallback Scenario + dev 降级任务 |
| 不调公网 LLM / API / SaaS | prd `REQ-NFR-SEC-*` 显式声明 + architecture 安全段 |
| 数据不出企业内网 | prd `REQ-NFR-SEC-*` + architecture 边界/部署段 |
| 性能预算(可量化 metric + target) | prd 非功能表 `REQ-NFR-PERF-*` ← 对应 `ACC-*` 可断言判据 |

`xs` / `tech` 档没有 PD lane 时,上述产品侧字段就近塞到 `dev.md`(方案 / 任务)或 `architecture.md` 的 ADR / 注释里,**不能省**。

## 第 5 步:中文与格式规范

- 人类可读内容默认中文(简体);中英文 / 数字间留半角空格:`P95 ≤ 2s`(不是 `P95<=2s`)。
- 中文实体名 UTF-8 NFC。
- frontmatter yaml value 含中文冒号 / 空格时用引号包裹。
- 验收判据用可断言表达式:`x_p95_ms <= 2000` / `>= 0.90` / `== 403`,禁止「快 / 准 / 高」等形容词。
- `### Requirement:` 与 `#### Scenario:`(GIVEN/WHEN/THEN)**只出现在** `specs/**/spec.md`;prd 用 `REQ-*` + `ACC-*`,不写完整 GIVEN/WHEN/THEN。

## 第 6 步:起草后按 flow 校验

本仓库 `openspec/config.yaml` 设 `aiko.validation.mode: flow`——**关格式类**(entity-schema / perf-budget 等不卡),**守流转类**(matrix 制品齐全 / trace 闭环 / scenario-quality / coverage / 顺序)。

```bash
./scripts/aiko-validate.sh
# 或针对单个 change:
openspec validate <change> --strict
```

flow 模式下常见错误与修复:

| 错误 | 修复 |
| :--- | :--- |
| `档位 X 缺少 lane 文档 Y` | 按第 1 步表补齐该 lane 的整体文档 |
| `trace.upstream 指向的文件不存在` | 检查 frontmatter 全路径拼写 |
| `引用上游 ID 未在上游文件定义` | 检查 `REQ-*` / `ACC-*` 拼写,或在上游补定义 |
| `spec Requirement 缺 trace / 缺 fallback Scenario` | 每条 Requirement 补 `trace:` + 至少 1 条 fallback/error Scenario |
| `ACC 无对应 TC(coverage 未闭环)` | test.md 补对账行 / 补 `### TC-*` |
| `lane 顺序 / 引用方向错` | 下游引上游,不反向、不复写 |
| `AI 类缺降级(ACC-*-FALLBACK)` | prd 补 `ACC-*-FALLBACK` + spec 补降级 Scenario |

期望:`is valid`(0 ERROR)。flow 模式的 INFO 级提示按需记录,不阻塞。

## 起草顺序建议(同 feature 内,跨 lane)

按流转因果链,上游先、下游后:

```text
prd.md(产品)→ architecture.md(架构)→ dev.md + specs/<cap>/spec.md(开发)→ test.md(测试)
```

- `prd` 提供 `REQ-*` / `ACC-*` / `GOAL-*`;`architecture` 引它给跨 capability 边界 / ADR;`dev`+`spec` 引上游给方案 / 行为契约;`test` 引 `ACC-*` / Scenario 给用例 + 对账。
- 单 lane 内顺序见各模板章节序(prd:背景→场景→功能→非功能→验收→术语→上线)。

## 包命名与归档(流转关联)

- 包命名:`<feat>-pd` / `<feat>-arch` / `<feat>`(dev) / `<feat>-test`;`config.yaml` 的 `groupByNaming: true` 按命名自动识别关联包。
- 归档:`openspec archive --group <feat>` → 4 lane 一起 merge 进 `openspec/specs/`,并把 change 移入 `changes/archive/`。

## 反例(AI 必须避免)

❌ **跳过 change-type 直接起草整条 lane**
✅ 先读 `.openspec.yaml`,按第 1 步 lane 开关决定写哪几条 lane

❌ **写 19 个零碎 entity-yaml / `.mdx` 制品**
✅ 一条 lane 一份整体 Markdown,ID 用 `###` 标题或加粗承载,只 frontmatter 少量 yaml

❌ **下游 lane 复写上游正文**(architecture 重抄需求、dev 重抄架构、test 重述 ACC 判据)
✅ frontmatter `trace.upstream` 指上游文件,正文引上游 ID 不重写

❌ **在 prd.md 写完整 GIVEN/WHEN/THEN**
✅ GIVEN/WHEN/THEN 只在 `specs/**/spec.md`;prd 写 `REQ-*` + 可断言 `ACC-*`

❌ **验收判据写「快 / 准 / 高」形容词**
✅ 写 `<= 2000` / `>= 0.90` / `== 403` 等可断言表达式

❌ **AI 项目缺手动降级 / 公网 SaaS 未排除 / 数据出内网**
✅ 5 类硬约束就近落到合适 lane,不能省

## 相关 skill

- `aiko-new-change`:建新 change(决策树选 change-type + 4 lane 骨架)
- `aiko-pd-package`:产品 lane(`prd.md` + `prototype/`)专用起草工作流
- `aiko-pd-to-arch` / `aiko-pd-to-dev` / `aiko-pd-to-test`:PD 就绪后建下游 lane 包
- `aiko-validate-and-fix`:跑 flow 校验 + 自动修常见流转错误

## 相关文档

- [敏捷分档矩阵](../../../../docs/agile-tiers.md)
- [架构总览](../../../../docs/architecture-overview.md)
- lane 模板:`openspec/schemas/<schema>/templates/`
- 标杆样板:`openspec/changes/report-export-v2*`(4 lane 全示例)
- [项目宪法 AGENTS.md](../../../../AGENTS.md)
