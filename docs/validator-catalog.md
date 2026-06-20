# Aiko Validator 目录

本文档列出 Aiko OpenSpec 扩展层全部已落地的 Validator,包含 ID、规则、错误样例、配置开关与典型修复方法。

> **代码位置**:`tools/openspec-aiko/src/aiko/validators/*.ts`
> **测试位置**:`tools/openspec-aiko/test/aiko/*-validator.test.ts`
> **集成入口**:`tools/openspec-aiko/src/aiko/registry.ts` 的 `VALIDATORS` 数组。
> **编排关系**:[atomic-capabilities.md](atomic-capabilities.md) §2.1 — profile 只编排「何时跑 validate」，不可编排 L0/L1 子 Validator。

## 硬检验分层

与 [atomic-capabilities.md](atomic-capabilities.md) §2.1 对齐。下表 **L 列** = 硬检验层级；**profile** = 能否用 workflow profile 关掉。

| Validator | L | profile 可关? | 启用条件 |
| :--- | :---: | :---: | :--- |
| *(OpenSpec 原校验)* | L0 | ❌ | 每次 `openspec validate` |
| *(metadata gate)* | L0 | ❌ | `aiko.enabled: true` |
| `matrix` | L0 | ❌ | 总是 |
| `trace` | L0 | ❌ | 总是 |
| `language` | L0 | ❌ | 总是（NFC=ERROR；比例/空格=INFO） |
| `id-uniqueness` | L0 | ❌ | 总是 |
| `scenario-quality` | L0 | ❌ | 有 `specs/` 目录 |
| `ssot` | L1 | ❌ | pd-driven / spec-driven |
| `perf-budget` | L1 | ❌ | pd-driven / spec-driven |
| `ai-constraints` | L1 | ❌ | 含 AI 能力声明 |
| `nfr-acceptance-coverage` | L1 | ❌ | pd-driven |
| `dev-coverage` | L1 | ❌ | spec-driven 且 `pd-package` ≠ none |
| `bundle-references` | L1 | ❌ | 有 `group:` 字段 |
| `glossary-usage` | L1 | ⚠️ | pd-driven + m/l（INFO，软） |
| `entity-schema` | L0 | ❌ | 制品配置了 `entitySchema` 时 |
| `template-entity-schema` | L0 | ✅ | `AIKO_TEMPLATE_LINT=0` 可关 |
| `pipeline-gate` | L1 | ✅ | 关 `ATOM-PIPELINE` 即不跑 |
| `pre-archive` | L2 | ✅ | `AIKO_PRE_ARCHIVE=1` 或 `status: ready-to-archive` |

**`AIKO_VALIDATORS=…`** 仅本地调试子集，**不是** workflow profile 能力。

## 目录

1. [matrix](#1-matrix)
2. [trace](#2-trace)
3. [ai-constraints](#3-ai-constraints)
4. [perf-budget](#4-perf-budget)
5. [ssot](#5-ssot)
6. [language](#6-language)
7. [nfr-acceptance-coverage](#7-nfr-acceptance-coverage)
8. [glossary-usage](#8-glossary-usage)
9. [scenario-quality](#9-scenario-quality)
10. [id-uniqueness](#10-id-uniqueness)
11. [dev-coverage](#11-dev-coverage)
12. [pre-archive](#12-pre-archive)
13. [pipeline-gate](#13-pipeline-gate)
14. [bundle-references](#14-bundle-references)
15. [entity-schema](#15-entity-schema)
16. [template-entity-schema](#16-template-entity-schema)

## 全局开关

| 开关 | 作用 | 默认值 | profile? |
| :--- | :--- | :--- | :---: |
| `openspec/config.yaml: aiko.enabled` | 项目级总开关 | `false`(向后兼容) | 项目级 |
| `AIKO_OPENSPEC_ENABLED=1` / `0` | 环境级总开关(优先于 config) | 未设置 | 否 |
| `AIKO_VALIDATORS=matrix,trace` | 仅启用指定 Validator | 全部启用 | **否（仅调试）** |
| `AIKO_PRE_ARCHIVE=1` | 启用 pre-archive(默认关闭) | `false` | 是（L2 门禁） |

启用后,`openspec validate <change> --type change` 会在 OpenSpec 原校验完成后追加 Aiko 校验。

---

## 1. matrix

**ID**:`matrix`
**职责**:按 change-type(xs/s/tech/m/l)校验制品集合是否符合 19×5 矩阵。
**代码**:`src/aiko/validators/matrix.ts` + `src/aiko/matrix-validator.ts`
**测试**:14 用例
**enabled**:总是启用。

### 规则

按 schema 限定校验范围:

- `pd-driven` → 仅校验 layer = pd 的 10 件
- `arch-driven` → 仅校验 layer = arch 的 3 件
- `spec-driven-*` → 仅校验 layer = dev 的 4 件
- `test-driven` → 仅校验 layer = test 的 2 件
- 其他 / 未知 schema → 校验全部 19 件

对每个制品按矩阵规则:

| 矩阵规则 | 文件存在 | 文件不存在 |
| :--- | :--- | :--- |
| `required` | 通过 | **ERROR** |
| `skip` | **ERROR**(提示升档) | 通过 |
| `conditional` | INFO(提醒确认触发条件) | 通过 |
| `optional` | 通过 | 通过 |

### 错误消息

- `MATRIX_REQUIRED_MISSING`:档位 X 必填制品 "Y" 缺失
- `MATRIX_SKIP_PRESENT`:档位 X 不应包含制品 "Y",请升档
- `MATRIX_CONDITIONAL_INFO`:档位 X 的 "Y" 为触发条件式必填,请确认触发条件

### 典型修复

- ERROR 缺失:补齐文件,字段按 [docs/agile-tiers.md](agile-tiers.md) 「19 制品 × 5 档矩阵」说明
- ERROR 不应存在:升档到目标档位,而非删除文件
- INFO 触发条件:在 `review-log.md` 显式记录"触发成立 / 不成立(SKIPPED-CONDITIONAL)+ 决策人 + 时间"

---

## 2. trace

**ID**:`trace`
**职责**:校验制品 trace 字段引用的真实性。
**代码**:`src/aiko/validators/trace.ts`
**测试**:27 用例
**enabled**:总是启用。

### 规则

扫描 change 内所有 .md 文件的 front-matter 与正文 ```yaml block,提取 `trace` / `upstream` / `downstream` / `requirement` / `glossary` 等键下的字符串值,逐条校验:

1. **路径引用**(含 `/` 或以 `.md` 结尾):
   - 目标文件必须存在
   - 含锚点(`#xxx`)时锚点必须在目标文件中作为整词出现
2. **裸 ID 引用**(VISION-001 / REQ-FN-NLP-001 / ACC-NLP-FALLBACK 等):
   - 必须在本 change 内任意 .md 文件中定义(YAML `id:` 字段或 Markdown 标题)
3. **外部引用**:含 `AGENTS.md` / `docs/` / `§` / `业务输入` / `<` / `客户合同` 等关键词,跳过

### 错误消息

- `TRACE_FILE_NOT_FOUND`:引用的上游文件不存在
- `TRACE_ANCHOR_NOT_FOUND`:引用的锚点在目标文件中找不到
- `TRACE_LOCAL_ID_NOT_DEFINED`:本地 ID 在本 change 内未定义

### 典型修复

- 路径错误:确认相对路径正确(从项目根算,`openspec/changes/<name>/file.md`)
- 锚点错误:在目标文件加 `id: <锚点>` 字段或在标题里写明 ID
- 裸 ID 未定义:在本 change 内某个 .md 文件添加 ID 定义,或改为路径引用上游 change

---

## 3. ai-constraints

**ID**:`ai-constraints`
**职责**:校验 AGENTS.md §0 §Hard Constraints 中的 AI 硬约束散布到对应制品。
**代码**:`src/aiko/validators/ai-constraints.ts`
**测试**:32 用例
**enabled**:仅当 change 含 AI 能力声明时启用(检测 ai-spec.md / requirements 中的 AI 类需求)。

### 规则

5 类 AI 硬约束:

1. **AI fallback 必填**:含 AI 能力的 requirement 必须有 `ai-boundary.fallback` 字段
2. **acceptance 含 *-FALLBACK**:AI 项目至少有一条 ACC-*-FALLBACK 验收门禁
3. **不调用公网 LLM/SaaS**:禁止出现 `openai.com` / `anthropic.com` / `gpt-4` / `chatgpt` / `claude-3-opus` 等公网关键词
4. **企业内网部署**:`deployment-boundary.network` 必须是 `enterprise-internal-only`
5. **DATA 隔离**:`DATA-*.isolation` 必须是 `strict`(训练集与评估集严格隔离)

### 错误消息

- `AI_FALLBACK_REQUIRED`:requirement X 缺 ai-boundary.fallback
- `AI_ACCEPTANCE_FALLBACK_MISSING`:AI 项目未定义 ACC-*-FALLBACK
- `AI_PUBLIC_LLM_DETECTED`:出现公网 LLM/SaaS 关键词 X
- `AI_DEPLOYMENT_BOUNDARY_MISSING`:缺 deployment-boundary 或 network 不是 enterprise-internal-only
- `AI_DATA_ISOLATION_MISSING`:缺 DATA-*.isolation: strict

### 典型修复

- 加 fallback:`ai-boundary: { fallback: 切换到表单手动输入 }`
- 加 ACC-*-FALLBACK:在 acceptance.md 起草 ACC-NLP-FALLBACK 等门禁
- 替换公网 LLM:统一用内网部署的 vLLM / FunASR / Qwen-Local
- 加部署边界:`deployment-boundary: { network: enterprise-internal-only }`
- 加数据隔离:`DATA-001: { isolation: strict, train-eval-overlap: 0 }`

---

## 4. perf-budget

**ID**:`perf-budget`
**职责**:校验 nfr.md / acceptance.md 性能字段规范 + 项目级硬约束 5 数字软提示。
**代码**:`src/aiko/validators/perf-budget.ts`
**测试**:32 用例
**enabled**:仅 `pd-driven` 与 `spec-driven-*` 启用。

### 规则

仅扫 `nfr.md` 与 `acceptance.md`,逐 yaml block 检查 metric 条目:

#### A. 5 字段必填(ERROR)

`metric / target / unit / measurement / dataset / baseline` 五字段必填。
unit 对 ratio / coverage / count / accuracy / precision / recall / rate 类指标可省。

#### B. target 必须是 predicate(ERROR)

target 必须形如 `<= N` / `>= 0.NN` / `= 0` / `= 1.0`,不接受裸数字或形容词("快"/"准")。

#### C. 延迟 metric 命名 + 方向(ERROR)

含 `latency` / `duration` / `elapsed` / `response_time` 关键字的 metric:
- 命名应含 `_ms` 或 `_seconds` / `_us` / `_ns` 后缀
- target 必须 `<= N`(不能 `>=`)

#### D. 准确率 metric 方向(ERROR)

含 `accuracy` / `satisfaction` / `recall` / `precision` / `pass_rate` / `success_rate` 的 metric:
- target 必须 `>= N` 或 `= 1.0`

#### E. 项目级硬约束 5 数字(INFO/WARNING)

AGENTS.md §0 列举的 5 个项目硬约束(指令解析延迟 ≤ 5 s、工位匹配 ≤ 3 s、统计汇总 < 1 min、意图识别 ≥ 0.90、推荐 ≥ 0.95),按 change-type 决定严重度:
- `xs / s / tech` → INFO(提示)
- `m / l` → WARNING(中大档需明确覆盖)

未命中时按对应严重度报。

### 错误消息

- `PERF_FIVE_FIELDS_INCOMPLETE`:metric X 缺字段:[target, unit, ...]
- `PERF_TARGET_INVALID`:target 不是可断言 predicate
- `PERF_LATENCY_NAMING`:延迟类 metric 命名不规范
- `PERF_ACCURACY_NAMING`:准确率类 metric target 应形如 ">= 0.NN" 或 "= 1.0"
- `PERF_PROJECT_BUDGET_MISSING`:项目级硬约束未机器化

### 典型修复

- 补 5 字段:`measurement: benchmark / dataset: nlp-1000-labeled / baseline: 92000`
- 改 predicate:`target: 5000` → `target: "<= 5000"`
- 改延迟命名:`parse_latency` → `parse_latency_p95_ms`,target 改 `<=`
- 改准确率方向:`<= 0.90` → `>= 0.90`
- 项目级硬约束未覆盖:补对应 metric,或在 review-log 备注豁免理由(参 [nlp-command-intake-pd/review-log.md](../openspec/changes/nlp-command-intake-pd/review-log.mdx))

---

## 5. ssot

**ID**:`ssot`
**职责**:防止同一事实在多个制品中重复定义(单一事实源原则)。
**代码**:`src/aiko/validators/ssot.ts`
**测试**:51 用例
**enabled**:仅 `pd-driven` 与 `spec-driven-*` 启用。

### 规则(参 [docs/single-source-of-truth.md](single-source-of-truth.md))

按文件类型禁止下列出现:

| 禁止内容 | 限制于哪些文件外不应出现 | 应在哪里 |
| :--- | :--- | :--- |
| 完整 EARS 句式(SHALL / MUST) | requirements.md / stories.md / acceptance.md | 仅 specs/**/*.md |
| `#### Scenario:` 4 级标题 | 任何非 specs 文件 | 仅 specs/**/*.md |
| "系统 SHALL/MUST" 系统视角 | stories.md | requirements.md / specs |
| 具体模型品牌(GPT-4 / Qwen / Claude) | ai-spec.md | adr.md |
| ` ```mermaid ` 图块 | glossary.md | architecture.md / product-design.md |

行级豁免:fence、blockquote、HTML 注释、含否定词(反例 / 禁止 / forbidden 等)的行。

### 错误消息

- `SSOT_FORBIDDEN_EARS`:出现完整 EARS 句式,EARS 行为契约只在 X 中定义
- `SSOT_FORBIDDEN_SCENARIO_HEADER`:出现 4 级标题 "#### Scenario:",场景只在 specs 中
- `SSOT_FORBIDDEN_SYSTEM_VOICE`:出现"系统 SHALL/MUST"句式,stories 必须用户视角
- `SSOT_FORBIDDEN_MODEL_BRAND`:出现具体模型品牌,模型选型归 adr.md
- `SSOT_FORBIDDEN_MERMAID`:glossary 出现 mermaid 图块,术语表只装定义

### 典型修复

- 删除 EARS / Scenario 复述,改为 ACC-* 引用
- stories 改用户视角("作为...我想...以便...")
- ai-spec 中删除模型品牌,改写"任务定义 + IO + 评估 + 护栏",品牌挪到 adr.md
- glossary mermaid 图挪到 architecture.md / product-design.md

---

## 6. language

**ID**:`language`
**职责**:校验 AGENTS.md §1 中文规范。
**代码**:`src/aiko/validators/language.ts`
**测试**:23 用例
**enabled**:总是启用(全 schema)。

### 规则

#### A. UTF-8 NFC(ERROR)

中文字符必须 NFC 归一化(`'地'.normalize('NFC') === '地'`)。常见问题:macOS 输入法或 Mojibake 文件可能产生 NFD 形式。

#### B. 中文比例 ≥ 30%(INFO)

文档中文字符比例低于 30% 视为可疑。AGENTS.md §1 建议 ≥ 40%,本工具阈值 30%。

豁免场景(在 review-log 备注即可):
- 大量 yaml metadata 与字段名
- 大量 ID 引用与表格
- 第三方原文引用

#### C. 中英文 / 数字间空格(INFO)

中文与英文 / 数字 / 符号之间应留半角空格。例:`P95 ≤ 5s` 而不是 `P95<=5s`。

### 错误消息

- `LANG_NOT_NFC`:含未 UTF-8 NFC 归一化的中文字符
- `LANG_RATIO_TOO_LOW`:中文字符比例约 N%
- `LANG_MISSING_CJK_SPACE`:中英文 / 数字间应留半角空格

### 典型修复

- NFC 修复:`text.normalize('NFC')`,或编辑器另存为 UTF-8 NFC
- 中文比例:补充中文叙述,或在 review-log 显式豁免
- 空格:中英文之间补半角空格

---

## 7. nfr-acceptance-coverage

**ID**:`nfr-acceptance-coverage`
**职责**:校验 NFR ↔ ACC 双向互覆盖,防止 SSoT 链断裂。
**代码**:`src/aiko/validators/nfr-acceptance-coverage.ts`
**测试**:17 用例
**enabled**:仅 `pd-driven` 启用。

### 规则

#### A. 每个 NFR 必有 acceptance 关联(WARNING)

`nfr.md` 内每个 yaml block 含 `id: REQ-NFR-*` 时,必须含非空 `acceptance:` 数组(或 `trace.requirement: [...#ACC-*]` 路径锚点)。

收集策略(任一形式都算合法引用):

- 顶层 `acceptance: [ACC-*]`(标准 SSoT 写法)
- yaml 树中任意位置的字符串,形如 `ACC-*`(整串)或路径锚点 `*.md#ACC-*`
- yaml 字符串中嵌入的 `ACC-*` 子串

如确无对应验收(基础工程要求等),需在 `review-log.md` 显式备注豁免。

#### B. NFR 引用的 ACC 必须存在(ERROR)

`nfr.md` 内 `acceptance: [ACC-*]` 数组中的每个 ACC 必须在 `acceptance.md` 中真实定义。避免 SSoT 链断裂。

#### C. 每个 ACC 必有 requirements 关联(WARNING)

`acceptance.md` 内每个 yaml block 含 `id: ACC-*` 时,必须含非空 `requirements: [REQ-*]`(或 trace 路径锚点)。ACC 不应是孤立的"魔法数字"。

### 错误消息

- `NFR_NO_ACCEPTANCE_LINK`:NFR X 缺非空 acceptance 字段
- `NFR_REFS_MISSING_ACC`:NFR X 引用 ACC ... 在 acceptance.md 中未定义
- `ACC_NO_REQUIREMENT_LINK`:ACC X 缺非空 requirements 字段

### 典型修复

- WARNING-A:NFR 加 `acceptance: [ACC-*]`,或确实无门禁则在 review-log 备注
- ERROR-B:检查 ACC 拼写;在 acceptance.md 起草对应门禁
- WARNING-C:ACC 加 `requirements: [REQ-*]` 或 `trace.requirement: [path#REQ-*]`

---

## 8. glossary-usage

**ID**:`glossary-usage`
**职责**:校验 glossary.md 中定义的 GLOSS-* 至少被引用一次,避免死代码。
**代码**:`src/aiko/validators/glossary-usage.ts`
**测试**:14 用例
**enabled**:仅 `pd-driven` + m / l 档启用(s 档术语少不必校验)。

### 规则

#### glossary.md 中每个 GLOSS-* 必须在本 change 内被引用至少一次(INFO)

- 排除 glossary.md 自身(自我引用不算)
- 引用形式不限(yaml 字段 / 正文链接 / front-matter trace 都算)
- 收集 GLOSS-* ID 来源:yaml `id: GLOSS-*` 字段 + Markdown 标题 `## GLOSS-*`
- INFO 级:不强制,可在 review-log 备注"通用术语预定义"豁免

注:本 Validator 不报"引了未定义的 GLOSS-*"——那是 trace Validator 项目级 ID 兜底的职责。

### 错误消息

- `GLOSSARY_UNUSED`:术语 X 在本 change 内任何制品都未被引用

### 典型修复

- 在某制品(如 stories / requirements)中至少引用一次 GLOSS-*
- 或在 review-log 备注"通用术语,预定义供下游 change 引用"
- 或删除该术语避免死代码

---

## 9. scenario-quality

**ID**:`scenario-quality`
**职责**:校验 specs 子树中 Requirement / Scenario 的质量。
**代码**:`src/aiko/validators/scenario-quality.ts`
**测试**:14 用例
**enabled**:任何 schema(凡有 specs/ 目录就跑)。

### 规则

#### A. 每个 Requirement 至少 1 个 Scenario(ERROR)

`### Requirement: <name>` 标题下必须至少含一条 `#### Scenario:`。OpenSpec 原 deltas 校验也要求,本 Validator 提前检测以更精确报告位置。

#### B. 每个 Scenario 必须含 GIVEN + WHEN + THEN 三段(ERROR)

Gherkin 完整性。允许:

- 任意大小写(GIVEN / given / Given)
- 加粗 `**GIVEN**` 或纯文本
- 任意 `AND` 子句(不重复检查)
- 三关键词都必须出现至少一次

#### C. 同文件内 Scenario 名不重复(ERROR)

#### D. 同文件内 Requirement 名不重复(ERROR)

### 错误消息

- `SCENARIO_REQUIREMENT_NO_SCENARIO`:Requirement X 没有任何 #### Scenario 子块
- `SCENARIO_MISSING_GIVEN_WHEN_THEN`:Scenario X 缺 [GIVEN / WHEN / THEN]
- `SCENARIO_DUPLICATE_NAME`:Scenario 名称 X 在本文件出现多次
- `REQUIREMENT_DUPLICATE_NAME`:Requirement 名称 X 在本文件出现多次

### 典型修复

- 给 Requirement 补 Scenario(至少 1 条)
- Scenario 缺 GIVEN/WHEN/THEN → 加对应段(可加粗 `**GIVEN**`)
- 同名 → 改名以体现差异(如"成功"vs"失败"vs"边界")

---

## 10. id-uniqueness

**ID**:`id-uniqueness`
**职责**:校验同 change 内 ID 不重复定义,防止 SSoT 双源歧义。
**代码**:`src/aiko/validators/id-uniqueness.ts`
**测试**:11 用例
**enabled**:任何 schema(全档位)。

### 规则

#### 同 change 内 ID 唯一(ERROR)

ID 定义来源:**仅 YAML 顶层 / 1-2 列缩进的 `id: <ID>` 字段**。

设计取舍:Markdown 标题中的 ID(如 `### TC-NLP-INPUT-001: 空输入拒绝`)通常只是"自描述标题",不算定义 — 权威定义在 yaml block。这避免了"标题 + 紧跟 yaml id 同 ID"模式的大量误报。

跳过 `specs/` 目录下的所有文件(允许 spec 中再次出现 PD 层 ID)。

ID 前缀清单:VISION / GOAL / PERSONA / SCOPE / MILE / SCEN / STORY / REQ-FN / REQ-ALG / REQ-SEC / REQ-DOC / REQ-NFR-* / ACC / DESIGN / IA / INTERACT / INTEG / CONSTR / ASSUM / DEP / RISK / ROLL / METRIC / ALERT / SOP / GLOSS / AI-FRAME / MODEL / DATA / EVAL / GUARD / ARCH / ADR / QA-* / TC / EV。

不在前缀清单的(自定义 ID)跳过校验。

### 错误消息

- `ID_DUPLICATE_DEFINITION`:ID X 在本 change 内被定义多次:[file:line, ...]

### 典型修复

- 删除其中一处 yaml `id:` 字段
- 如确需两处条目,改名(如 `REQ-FN-NLP-001A` / `-001B`)
- 检查是否复制粘贴出错

---

## 11. dev-coverage

**ID**:`dev-coverage`
**职责**:校验开发包(spec-driven-*)是否覆盖配套 PD 包的全部 REQ-FN-* / ACC-*。
**代码**:`src/aiko/validators/dev-coverage.ts`
**测试**:17 用例
**enabled**:仅 `spec-driven-*` 启用,且 `aiko.pd-package != none`。

### 命名约定

开发包 `<feature>` 与 PD 包 `<feature>-pd` 配对。

例:`add-meeting-room-apply` ↔ `add-meeting-room-apply-pd`

### 规则

#### A. PD REQ-FN-* 必须在开发 specs 中被引用(ERROR)

PD 包 `requirements.md` 中每个 `REQ-FN-*` ID,必须在开发包 `specs/**/*.md` 中作为字符串至少出现 1 次(通常在 `<!-- trace: ... -->` HTML 注释 / EARS 描述中)。

防止从 PD 包推导开发包时漏功能。

#### B. PD ACC-* 必须在开发包中被引用(ERROR)

PD 包 `acceptance.md` 中每个 `ACC-*` ID,必须在开发包 `tasks.md` / `specs/**/*.md` / `proposal.md` / `design.md` / `review-log.md` 中至少出现 1 次。

通常在 tasks.md 的 ACC checklist 中。

#### C. PD 包含 ai-boundary.fallback 的 REQ → 开发包应有 fallback Scenario / 任务(WARNING)

软提示。检查开发包 specs / tasks 中是否含 "fallback" / "降级" / "兜底" 任一关键词。

### 错误消息

- `DEV_COVERAGE_NO_PD_PACKAGE`:找不到配套 PD 包(INFO,不阻塞)
- `DEV_COVERAGE_REQ_NOT_COVERED`:PD 包 REQ-FN-X 没在开发 specs 中被引用(ERROR)
- `DEV_COVERAGE_ACC_NOT_COVERED`:PD 包 ACC-X 没在开发包中被引用(ERROR)
- `DEV_COVERAGE_AI_FALLBACK_NOT_COVERED`:PD 包含 fallback,开发包无对应(WARNING)

### 显式声明无 PD 包

某些工程改动(纯重构 / 配置变更)没有 PD 包,在 `.openspec.yaml` 加:

```yaml
schema: spec-driven-tech
change-type: tech
scale: small
aiko:
  pd-package: none
```

Validator 直接跳过,不报错。

### 配套 skill

[`.cursor/skills/aiko-pd-to-dev/`](../.cursor/skills/aiko-pd-to-dev/SKILL.md) — AI 用本 Validator 作为推导覆盖率兜底。

### 典型修复

- ERROR PD REQ 未覆盖:在开发 spec 中加对应 Requirement,可在 `## ADDED Requirements` 后加 `<!-- trace.upstream: openspec/changes/<x>-pd/requirements.md#REQ-FN-X -->` 注释引用
- ERROR PD ACC 未覆盖:在 tasks.md 的 ACC checklist 加该 ACC 验证步骤
- WARNING fallback 缺失:在 spec 加一个 `#### Scenario: fallback path`
- 实在不覆盖:在 review-log 显式 SKIPPED-CONDITIONAL 备注,Validator 仍报错(覆盖是硬约束),但人工 review 可决定接受

---

## 12. pre-archive

**ID**:`pre-archive`
**职责**:归档前完整性检查(opt-in,默认关闭)。
**代码**:`src/aiko/validators/pre-archive.ts`
**测试**:27 用例
**enabled**:仅在 `AIKO_PRE_ARCHIVE=1` 或 `metadata.status: ready-to-archive` / `archived` / `archiving` 时启用。

### 规则

#### A. tasks.md 任务勾选完成度(WARNING)

统计行首列表标记后的 `- [ ]` 数量,> 0 即报警。归档前应将所有任务勾为 `- [x]`,如保留未完成项请在 review-log 显式标注 SKIPPED-CONDITIONAL。

#### B. test-evidence.md 必填(ERROR / WARNING)

按档位决定:
- `m / l` → 文件必须存在且非空(ERROR);存在但为空也是 ERROR
- `s / tech` → 文件存在则要求非空(WARNING);不存在不报错
- `xs` → 不要求(完全跳过)

"为空" 判定:去掉所有空白后字符数 < 20。

#### C. review-log.md 建议存在(WARNING)

`s / tech / m / l` 档归档前建议保留 review-log。`xs` 档跳过。

### 错误消息

- `PRE_ARCHIVE_TASKS_INCOMPLETE`:还有 N 个未完成任务
- `PRE_ARCHIVE_TEST_EVIDENCE_MISSING`:档位 X 必须提供 test-evidence.md
- `PRE_ARCHIVE_TEST_EVIDENCE_EMPTY`:test-evidence.md 内容为空 / 仅占位
- `PRE_ARCHIVE_REVIEW_LOG_MISSING`:档位 X 建议保留 review-log.md

### 启用方式

```bash
# 临时启用
AIKO_PRE_ARCHIVE=1 ./scripts/aiko-validate.sh

# 在 .openspec.yaml 中标记 change 状态
# status: ready-to-archive
```

### 典型修复

- 任务未完成:勾完所有 `- [x]`,或在 review-log 备注 SKIPPED-CONDITIONAL
- test-evidence 缺:补充测试用例 ID、运行日志、覆盖率等实际执行结果
- review-log 缺:起草 review-log.md(参考 [nlp-command-intake-pd/review-log.md](../openspec/changes/nlp-command-intake-pd/review-log.mdx))

---

## 13. pipeline-gate

**ID**:`pipeline-gate`
**职责**:校验 dev 包 `aiko.pipeline` 流程状态与 `tasks.md` §1–§5 勾选一致,防止跳过 validate/TDD/E2E 直接勾 task。
**代码**:`src/aiko/validators/pipeline-gate.ts` + `src/aiko/pipeline-state.ts`
**测试**:`test/aiko/pipeline-gate-validator.test.ts`
**enabled**:仅 `spec-driven` 且 `.openspec.yaml` 含 `aiko.pipeline` 时启用。

### 规则

- §N 已有 `[x]` 但 `pipeline.node` 低于该节最低节点 → **ERROR**
- §N 全部 `[x]` 但 `pipeline.node` 低于该节完成后最低节点 → **ERROR**
- §4 全 `[x]` 但 `history` 无 `e2e_run` 成功 gate → **ERROR**
- `node` 与 `history` 最后一条不一致 → **WARNING**

流程状态**只允许** [`scripts/pipeline/advance-node.sh`](../scripts/pipeline/advance-node.sh) 写入。详见 [docs/pipeline-state.md](pipeline-state.md)。

### 典型修复

- 虚勾 task:撤销 `[x]`,按节点跑完 gate 后再勾
- 缺 e2e gate: `./scripts/pipeline/advance-node.sh --change <feature> --to e2e_run`
- 未 init: `./scripts/pipeline/init-pipeline.sh --change <feature> --demo <demo>`

---

## 14. bundle-references

**ID**:`bundle-references`
**职责**:校验 `.openspec.yaml` 的 `group` + `references` 是否符合 feature-bundle 模板(SSoT)。
**代码**:`src/aiko/validators/bundle-references.ts` + `src/aiko/feature-bundle.ts`
**enabled**:仅当 metadata 含 `group:` 且 schema 为 pd/arch/dev/test 之一。
**层级**:L1 硬检验(profile 不可关);属于 Group 交付单元(见 [atomic-capabilities.md](atomic-capabilities.md) §3.1)。

### 规则

- 各角色(pd/arch/dev/test)的 `references` 必须与 `openspec/config.yaml` → `aiko.bundle.referenceTemplates`(或内置默认)推导结果一致
- 期望的上游 change 目录不存在 → **WARNING**(`BUNDLE_UPSTREAM_MISSING`)
- references 与模板不一致 → **ERROR**(`BUNDLE_REFERENCES_MISMATCH`)

### 典型修复

- DoR 前跑成对 bundle:`openspec bundle resolve` + `openspec bundle apply-metadata`
- 手工改 references 后仍 ERROR → 以 apply-metadata 输出为准,勿只 resolve 不 apply

---

## 15. entity-schema

**ID**:`entity-schema`
**职责**:按制品 `entities/*.yaml` 校验 change 内 `## ID + ```yaml` 实体块的字段类型与 enum。
**代码**:`src/aiko/validators/entity-schema.ts` + `src/aiko/entity-schema/*`
**测试**:`test/aiko/entity-schema-validator.test.ts`
**enabled**:制品在 `schema.yaml` 中配置了 `entitySchema` 时；`specs` 扫描 `specs/**/spec.mdx`。
**层级**:L0 硬检验(profile 不可关)。

### 规则

- 字段必须在 entity schema 的 `fields` 中声明,否则 ERROR
- `enum` / `plantuml` / `mermaid` / `prototype` / `table` 等按 type 分支校验(详见 [entity-schema.md](entity-schema.md))
- **diagram lint**：`plantuml` / `mermaid` 字段额外跑语法规则（缺 `@enduml`、语言混用、Mermaid 首行非法等）
- `scale !== small` 时 enforce `tier: core` 字段非空

### 典型修复

- 查 [entity-schema.md §5–§6](entity-schema.md#5-四-lane-制品--entity-清单) 确认该制品允许的字段名与 type
- PlantUML 字段补上 `@startuml` … `@enduml`；Mermaid 以 `flowchart TB` / `sequenceDiagram` 等开头
- 生成后跑 `node scripts/lint-diagram-fields.mjs <file>` 或依赖 Cursor diagram lint hook 自动提示
- 删除 schema 未定义的字段,或升 schema 版本新增字段

---

## 16. template-entity-schema

**ID**:`template-entity-schema`
**层级**:L0（schema 包 template 与 entity 定义对齐）
**代码**:`src/aiko/validators/template-entity-schema.ts`
**开关**:`AIKO_TEMPLATE_LINT=0` 可关闭

**检查什么**:

- `openspec/schemas/<lane>/templates/*.mdx` 中 `## ID + yaml` 块是否符合 `entities/*.yaml`
- template 缺失或无 yaml 块时 INFO

**怎么修**:

- 按 entity schema 改 template 示例字段
- arch/dev/test 模板未迁移时可能 WARNING，可临时关 lint

---

## 加新 Validator 的步骤

参 `tools/openspec-aiko/src/aiko/README.md`「加新硬约束的步骤(5 步)」:

1. 新建 `src/aiko/validators/<topic>.ts`,导出实现 `AikoValidator` 接口的对象
2. 在 `src/aiko/registry.ts` 加 import + 注册
3. (可选)在 `src/aiko/messages.ts` 加错误消息常量
4. 写单元测试 `test/aiko/<topic>-validator.test.ts`,覆盖 happy / error / 边界 / 豁免
5. `npm run build && npm run test:aiko`

调用入口 `applyAikoChangeDirRules` 不需要改。registry 自动遍历。

---

## 一致性约定

- 每个 Validator 的 ID 用 kebab-case
- 每条错误消息常量定义在 `src/aiko/messages.ts`,中文优先
- ERROR / WARNING / INFO 三档:
  - **ERROR**:违反硬约束,blocking,必须修
  - **WARNING**:违反软约束,review 看,在 review-log 决策放过即可
  - **INFO**:提示性信息,无需必修
- 单文件 Validator 不超过 300 行,超出请拆 helper

## 相关文档

- [敏捷分档](agile-tiers.md):19×5 矩阵与档位决策
- [Entity Schema 实现定义](entity-schema.md):制品实体字段 type / layout / 19 制品清单
- [单一事实源](single-source-of-truth.md):SSoT 准则与禁止重复清单
- [本地 / CI 集成](openspec-ci.md):scripts/ 与 GitHub Actions
- 项目宪法:[../AGENTS.md](../AGENTS.md)
