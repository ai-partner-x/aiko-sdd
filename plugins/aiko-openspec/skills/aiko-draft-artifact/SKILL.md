---
name: aiko-draft-artifact
description: 起草任意一个 OpenSpec 制品(vision/stories/requirements/nfr/acceptance/ai-spec/architecture/adr/specs/design/tasks/test-cases 等)。使用前必须知道目标 change 的 change-type,本 skill 会按 19×5 矩阵 + SSoT 守则告诉你该不该写、写什么。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI
metadata:
  author: aiko-team
  version: "1.0"
---

# 制品起草协议(Aiko 矩阵驱动)

任何制品起草前必须按本协议:

1. **读 change-type**:决定本制品启用 / 触发 / 选填 / 跳过
2. **读 SSoT**:决定本制品**只能**写什么、**不能**写什么
3. **读硬约束**:AI 项目的 5 类硬字段必须就近落到合适制品
4. **起草 + 自校验**

## 第 1 步:读 change-type 决定启用规则

**必做两件事**:

1. 读当前 change 的 `change-type`:`cat openspec/changes/<change>/.openspec.yaml | grep change-type`
2. 读当前 schema 的对应 artifact 的 `changeTypes` 字段:
   `cat openspec/schemas/<schema>/schema.yaml`,找到目标 artifact,看它的:
   - `changeTypes` (SSoT,每档启用规则)
   - `conditionalWhen` (触发条件描述,若 changeTypes 中是 `conditional`)

按规则决定行为:

| 规则 | 行为 |
| :--- | :--- |
| `required` | 直接起草完整内容 |
| `conditional` | 询问触发条件(见 artifact 自带的 `conditionalWhen`)是否成立;成立则起草,不成立则在 `review-log.md` 留 `SKIPPED-CONDITIONAL` |
| `optional` | 询问主笔人是否需要;不需要则在 `review-log.md` 留 `SKIPPED-OPTIONAL` |
| `skip` | **不生成**;如果用户强制要求,提示「档位不匹配,建议升档」 |

### `conditional` 触发条件来源

不要自己背触发条件清单,**直接读 schema.yaml 里 artifact 的 `conditionalWhen` 字段**。例:

```yaml
- id: nfr
  changeTypes: { xs: skip, s: conditional, tech: skip, m: required, l: required }
  conditionalWhen:
    s: 本次改动改变性能 / 可用性 / 安全 / 兼容性目标值
```

询问用户触发条件是否成立,**不要默认为成立**。`docs/agile-tiers.md` 仍可作为人读叙事参考,但矩阵的单一真相源**已迁到 schema.yaml**。

## 第 2 步:读 SSoT 决定写什么

### 2.1 必读 Entity Schema（字段规则真相源）

起草带 `## ID + yaml` 的制品前，**必须**读取对应 entity schema:

```bash
# 1. 从 change frontmatter 或 schema.yaml 确定 schema 名与 artifact id
# 2. 读取 entity 定义
cat openspec/schemas/<schema>/entities/<artifact>.yaml
# 或 schema.yaml 中 artifacts[].entitySchema 指向的路径
```

起草时按 schema 决定:

| schema 内容 | 起草用途 |
| :--- | :--- |
| `entityTypes.*.idPattern` / `idGenerator` | 新实体 ID 格式；可用 `suggestNextEntityId` API 建议下一编号 |
| `fields.*.type` / `values` / `tier` | 字段类型、enum 候选、scale 下必填范围 |
| `entityTypes.*.detailLayout` | 章节顺序与应填字段（含 `extends` 继承） |
| `fields` 中 `plantuml` / `mermaid` / `prototype` / `table` | 图表与原型字段写法 |

**ID 生成辅助**（openspec-aiko 导出）:

```javascript
import {
  loadEntityArtifactSchemaFile,
  suggestNextEntityId,
  collectEntityIdsFromChangeDir,
} from './tools/openspec-aiko/dist/aiko/index.js';

const schema = loadEntityArtifactSchemaFile(schemaDir, 'entities/requirements.yaml');
const existing = collectEntityIdsFromChangeDir('openspec/changes/my-change');
const nextId = suggestNextEntityId(schema, 'REQ-FN', { vars: { module: 'NLP' }, existingIds: existing });
```

### 2.2 PlantUML / Mermaid 生成后必 lint

写入 `plantuml` / `mermaid` 字段或 fenced 块后**立即**跑 diagram lint:

```bash
node scripts/lint-diagram-fields.mjs openspec/changes/<change>/<file>.mdx
```

或在 Cursor 中启用项目 hook（`.cursor/hooks.json` → `postToolUse`），编辑 `.mdx` 后会自动注入纠正上下文。

常见错误与修复:

| 问题 | 修复 |
| :--- | :--- |
| PlantUML 缺 `@enduml` | 补结束标记 |
| yaml 字段内包了 ` ``` ` | 只写裸源码，不要 markdown 围栏 |
| plantuml 字段写了 `flowchart` | 改到 mermaid 字段 |
| mermaid 首行不是 diagram 类型 | 以 `flowchart TB` / `sequenceDiagram` 等开头 |
| `subgraph` / `end` 不配对 | 每个 subgraph 补 `end` |

可选: 安装 `plantuml` CLI 或设 `AIKO_PLANTUML_JAR`，并 `AIKO_DIAGRAM_LINT_RENDER=1` 做渲染级校验。

每个制品**只回答自己的核心问题**,严禁写别人的事实(参 [docs/single-source-of-truth.md](../../../../docs/single-source-of-truth.md))。

| 制品 | 唯一回答 | **严禁写** |
| :--- | :--- | :--- |
| `vision.mdx` | 为什么做、给谁、做什么范围、什么时候发 | 功能能力、NFR 数字、AI 方案、技术架构 |
| `stories.mdx` | 用户视角的场景与故事 | "系统 SHALL/MUST" 系统视角句式、业务规则细节 |
| `requirements.mdx` | 系统应做哪些功能 | 完整 EARS / GIVEN-WHEN-THEN、表名、API 字段、AI 模型方案 |
| `nfr.mdx` | 系统属性的目标值是多少 | 功能行为、实现策略 |
| `acceptance.mdx` | 怎样算达标 | 需求叙述、测试执行步骤、实现方案 |
| `product-design.mdx` | 产品层设计约束(原型 / IA / 交互) | 表结构、API 字段、技术架构 |
| `risks.mdx` | 产品视角风险 | 工程实施风险细节(归 proposal) |
| `rollout.mdx` | 怎么发布、监控、回滚、客服 | 工程部署细节、代码级监控 |
| `glossary.mdx` | 术语是什么意思 | mermaid 图块(归 architecture) |
| `ai-spec.mdx` | 为什么用 AI、怎么用、怎么评、怎么兜底 | 具体模型品牌(归 adr.md)、Prompt 话术 |
| `architecture.md` | 系统级边界和共享机制 | capability 内部实现 |
| `adr.md` | 关键决策被选择,为什么 | 业务规则、普通任务 |
| `quality-attributes.md` | NFR 通过架构策略保障 | 重新定义目标值 |
| `proposal.md` | 本次工程 change 启动原因 | PD 需求事实(只引 ID)、架构正文 |
| `specs/**/*.md` | capability 对外行为契约(EARS / GIVEN-WHEN-THEN) | 业务背景、架构选型 |
| `design.md` | capability 内部怎么实现 | 系统级架构、需求目标 |
| `tasks.md` | 怎么实施、怎么验证 | 新方案、新需求 |
| `test-cases.md` | 怎么测 | 验收标准重述、实测结果 |
| `test-evidence.md` | 实际跑了什么、结果如何 | 用例步骤重述、标准改写 |

### SSoT 自检清单(起草后必跑)

```text
[ ] 本文件没有出现别人的事实(只引 ID,不复写正文)
[ ] vision 不写功能能力 / NFR 数字 / AI 模型方案
[ ] stories 不写"系统 SHALL/MUST",只写用户视角
[ ] requirements 不写完整 EARS / GIVEN-WHEN-THEN
[ ] acceptance 不复述需求,只写 predicate + 数据集 + 验证方法
[ ] ai-spec 不写具体模型品牌(GPT-4 / Claude / 通义千问 X.X.X)
[ ] glossary 不写 mermaid 图块
```

## 第 3 步:AGENTS.md 硬约束就近落地

任何档位、任何 AI 类 change 都必须有以下 5 类字段(就近塞到合适制品,不能省):

| 硬约束 | 主笔制品 | 字段 |
| :--- | :--- | :--- |
| AI 不可用必须降级到手动模式 | `acceptance.mdx` | `ACC-*-FALLBACK` 门禁 |
| AI 模型与数据不出企业内网 | `ai-spec.mdx` 或 `adr.md` | `deployment-boundary: { network: enterprise-internal-only }` |
| 不调用公网 LLM/API/SaaS | `nfr.mdx REQ-NFR-SEC-*` | `external_llm_call_count: = 0` |
| 训练集与评估集严格隔离 | `ai-spec.mdx` | `DATA-*: { isolation: strict }` |
| 性能预算 5 数字(5s 解析 / 3s 加载 / 1min 统计 / 90% 意图 / 95% 推荐) | `nfr.mdx REQ-NFR-PERF-*` | metric + target 形如 "<= N" 或 ">= 0.NN" |

xs/s/tech 档没有 PD 包时,这些字段必须就近塞到 `tasks` / `adr` / 注释中,**不能省**。

## 第 4 步:格式规范

### EARS 句式(仅在 specs/**/*.md 中写)

```markdown
### Requirement: 系统应该接受文本指令

The system SHALL accept text commands of length 1..200 chars.

#### Scenario: 文本指令成功解析

- **GIVEN** 用户在 NLP 输入页输入"申请明天会议工位"
- **WHEN** 系统调用 NLP 解析服务
- **THEN** 返回结构化 JSON,intent=seat_apply,latency ≤ 5000 ms
```

⚠ EARS 与 #### Scenario 标题**只能**出现在 `specs/**/*.md`。requirements / stories / acceptance 中出现 = SSoT 违规。

### YAML block 装结构化字段

每个制品的核心字段用 ```yaml block 装,统一用本格式:

```yaml
id: REQ-FN-NLP-001
status: draft
priority: P0
owner: 产品.李四
acceptance:
  - ACC-NLP-LATENCY
trace:
  upstream:
    - VISION-001
    - PERSONA-001
ai-boundary:
  enabled: true
  fallback: AI 不可用时切换到表单输入
```

### 中文规范(AGENTS.md §1)

- 所有人类可读内容默认中文(简体)
- 中英文 / 数字间留半角空格:`P95 ≤ 5s`(不是 `P95<=5s`)
- 中文实体名 UTF-8 NFC
- yaml value 含中文冒号 / 空格时用引号包裹

### Trace 引用格式

front-matter 顶部:

```yaml
trace:
  upstream:
    - openspec/changes/<change>/<file>.md#<ID>
    - AGENTS.md §Hard Constraints
  downstream:
    - openspec/changes/<change>/<file>.md
```

裸 ID 引用(REQ-FN-001 / ACC-NLP-LATENCY)必须在本 change 内有定义,Validator 会校验。

## 第 5 步:起草后自校验

```bash
./scripts/aiko-validate.sh
```

期望:`is valid`(strict 模式 0 ERROR、0 WARNING)。

INFO 级提示按需在 `review-log.md` 备注。如果出 ERROR,按错误关键词修复:

| 错误 | 修复 |
| :--- | :--- |
| `档位 X 必填制品 Y 缺失` | 补齐文件 |
| `档位 X 不应包含制品 Y` | 删文件或升档 |
| `引用上游文件不存在` | 检查路径拼写 |
| `本地 ID 未定义` | 检查 ID 拼写 / 在本 change 加定义 |
| `AI 类需求缺 ai-boundary.fallback` | 加 fallback 字段 |
| `acceptance 未定义 ACC-*-FALLBACK` | 加降级验收门禁 |
| `性能 metric 缺字段` | 5 字段必填:metric / target / unit / measurement / dataset / baseline |
| `target 不是 predicate` | 改成 `<= N` / `>= 0.NN` / `= 0` 等可断言形式 |
| `ai-spec 出现具体模型品牌` | 删品牌,挪到 adr.md |
| `实体 ... 未在 entity schema 中定义的字段` | 删字段或改 openspec/schemas/.../entities/*.yaml |
| `PlantUML 字段应含 @startuml` | swimlane-diagram / plantuml 字段写完整 @startuml…@enduml |
| `PlantUML 缺少 @enduml` / `Mermaid 首行必须是` | 跑 `node scripts/lint-diagram-fields.mjs <file>` 按 hint 修正 |
| `template 实体 ... 字段不一致` | 对齐 templates/*.mdx 与 entities/*.yaml（WARNING，见 template-entity-schema） |

## 反例(AI 必须避免)

❌ **跳过 change-type 检查直接起草**
✅ 任何起草前先读 `.openspec.yaml`,按矩阵决定

❌ **在 stories 写"系统应该..."**
✅ stories 用"作为...我想...以便...",系统视角归 requirements

❌ **在 requirements 写完整 GIVEN-WHEN-THEN**
✅ requirements 写"系统应做什么",场景归 specs

❌ **acceptance 写"参见前面需求"**
✅ acceptance 写 predicate + 数据集 + 验证方法,引用 REQ-* ID

❌ **ai-spec 锁定具体模型(Qwen-2.5 / GPT-4)**
✅ ai-spec 描述"任务定义、IO、评估、护栏",品牌选型归 adr.md

❌ **target 写"快"/"准"/"高"等形容词**
✅ 形如 `<= 5000` / `>= 0.90` / `= 0` / `= 1.0`

❌ **AI 项目没有 fallback / ACC-*-FALLBACK / 内网部署声明**
✅ 5 类硬约束就近落到合适制品,不能省

## 起草顺序建议(同 change 内)

PD 包(pd-driven · m/l 档):

```text
vision → stories → requirements → nfr → acceptance → product-design → risks → rollout → glossary → ai-spec
```

理由:vision 提供范围,stories 提供用户视角,requirements 提供能力,nfr 提供数字,acceptance 提供门禁(基于 nfr),其他 PD 件并列。

开发包(spec-driven-s/m/l):

```text
proposal → specs → design → tasks
```

测试包(test-driven):

```text
test-cases → (开发完成后) test-evidence
```

## 相关 skill

- `aiko-new-change`:建新 change(决策树 + 骨架)
- `aiko-validate-and-fix`:跑 validate + 自动修常见错误
- `aiko-pd-package`:PD 包专用起草工作流(stories/requirements/nfr/acceptance 逐件)

## 相关文档

- [敏捷分档矩阵](../../../../docs/agile-tiers.md)
- [单一事实源 SSoT](../../../../docs/single-source-of-truth.md)
- [架构总览](../../../../docs/architecture-overview.md)
- [Validator 目录](../../../../docs/validator-catalog.md)
- [项目宪法 AGENTS.md](../../../../AGENTS.md)
