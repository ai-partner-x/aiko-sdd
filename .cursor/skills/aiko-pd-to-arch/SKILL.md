---
name: aiko-pd-to-arch
description: 从产品包(<feat>-pd / prd.md)创建架构包(<feat>-arch / architecture.md)。读 prd.md 的 REQ/ACC,产出系统分层、集成拓扑、边界、ADR、降级、安全、可观测,只引上游 ID 不重写。当 PD 包就绪、需要 tech/m/l 档架构层制品时使用。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI + 配套的 PD 包(<feat>-pd/prd.md)已存在
metadata:
  author: aiko-team
  version: "2.0"
---

# 从产品包创建架构包(Aiko 协议 v2)

本 skill 补齐 **arch lane** 角色:读产品包 `<feat>-pd/prd.md`,创建 `<feat>-arch`,产出**整体可读的 `architecture.md`**(系统分层 + 集成拓扑 + 边界 + ADR + 降级 + 安全 + 可观测),正文只引上游 `REQ-*` / `ACC-*` ID,不重写需求与验收。

> 制品模型 v2:四条 lane(产品 / 架构 / 开发 / 测试)整体是**可读 Markdown**,几乎不写 entity-yaml;仅 frontmatter 写少量 yaml(`group` / `trace.upstream`),ID 用 `###` 标题或**加粗**承载。本 lane 不再产出 `architecture.mdx` / `adr.mdx` / `quality-attributes.mdx` 三件套,而是单一 `architecture.md`。

## 适用场景

- change-type 为 `tech` / `m` / `l`,分档矩阵要求 arch lane 制品
  - `tech`:architecture + dev + spec + test(无 PD,架构主导;此时上游可为既有 specs 而非 prd.md)
  - `m` / `l`:全 lane,architecture 引上游 prd.md
  - `xs`(仅 dev.md)/ `s`(prd+dev+spec+test)**不**走本 skill
- 产品包 `<feat>-pd/prd.md` 已存在,frontmatter 含 `group: <feat>`(`tech` 档无 PD 时除外)
- 开发包尚未开始,或需要架构决策先于开发落地

## 工作流程

### Step 1:确认产品包与 group

```bash
cat openspec/changes/<feat>-pd/prd.md           # 看 frontmatter group / prototype
node tools/openspec-aiko/bin/openspec.js bundle resolve <feat>
```

读 `prd.md`,抽取本 lane 要承接的上游 ID:

- **REQ-FN-\* / REQ-SEC-\***:功能 / 安全需求(架构据此分层与定边界)
- **REQ-NFR-\***:非功能表格(架构据此选可用性 / 性能 / 可观测策略,目标值不重写)
- **ACC-\***:验收门禁判据(架构的降级 / 安全 / 可观测设计要可被这些 ACC 检验)
- **GLOSS-\***:术语(架构沿用,不另立别名)

若 PD 包 frontmatter 缺 `group`,补上(= feature 短名,与开发包 slug 相同):

```yaml
group: <feat>
```

### Step 2:创建架构包骨架

```bash
node tools/openspec-aiko/bin/openspec.js new change "<feat>-arch" --schema arch
```

编辑 `.openspec.yaml`,`change-type` / `scale` 与 PD 包一致。

### Step 3:写 architecture.md 的 frontmatter 流转

下游用 frontmatter `trace.upstream` 指向上游文件,**用工作区根相对全路径**(不是手写 references 块):

```yaml
---
group: <feat>
trace:
  upstream:
    - openspec/changes/<feat>-pd/prd.md
---
```

`tech` 档无 PD 时,upstream 指向被改动的既有 spec(如 `openspec/specs/<capability>/spec.md`)。

### Step 4:起草 architecture.md(单一可读 Markdown)

按下表组织章节;每节用 `### ARCH-*` / `### ADR-*` 标题或**加粗**承载 ID。正文引 `REQ-*` / `ACC-*` 时只写 ID,不复述其内容。

| 章节 | ID 前缀 | 要点 |
| :--- | :--- | :--- |
| 系统分层 | `ARCH-LAYER-*` | mermaid 分层图;每层职责;承接哪些 `REQ-FN-*` |
| 集成拓扑 | `ARCH-INTEG-*` | mermaid 拓扑;内部组件 + 集成点;**数据不出企业内网**的边界标注 |
| 边界与契约 | `ARCH-BND-*` | 模块 / 服务边界、对外接口契约;引 `REQ-SEC-*` |
| 架构决策 ADR | `ADR-*` | 每条 **Context → Options → Decision → Consequences** 四段;有后悔风险的选型 / 接口 / 存储 / 模型边界 |
| 降级策略 | `ARCH-DEGRADE-*` | **AI 必须可手动降级**;每条降级路径要能被某个 `ACC-*-FALLBACK` 检验 |
| 安全 | `ARCH-SEC-*` | 鉴权 / 数据驻留 / 内网隔离;承接 `REQ-SEC-*` 与 `REQ-NFR-SEC-*` |
| 可观测 | `ARCH-OBS-*` | 指标 / 日志 / 告警;对齐 `REQ-NFR-OBS-*` 与 PD 的 `ALERT-*` |

形态示例(片段):

```markdown
## 系统分层

### ARCH-LAYER-001 接入层 → 应用层 → 领域层 → 基础设施层

承接 REQ-FN-NLP-001、REQ-FN-SEAT-002;鉴权边界见 REQ-SEC-003。

​```mermaid
flowchart TB
  GW[接入网关] --> APP[应用编排]
  APP --> DOM[领域服务]
  DOM --> INFRA[(内网存储/缓存)]
​```

## 架构决策

### ADR-001 NLP 解析的部署边界

**Context** REQ-FN-NLP-001 要求文本指令解析,REQ-NFR-PERF-001 限定 P95 延迟;硬约束:数据不出企业内网、不调公网 LLM。
**Options** A 公网 LLM API(违约,排除)/ B 内网自托管小模型 / C 规则 + 内网模型混合。
**Decision** 选 C,确保 ACC-NLP-LATENCY 与 ACC-NLP-FALLBACK 可达。
**Consequences** 需内网 GPU 资源;离线评估闭环;降级见 ARCH-DEGRADE-001。

## 降级策略

### ARCH-DEGRADE-001 AI 不可用时手动降级到表单

触发 ACC-NLP-FALLBACK;不丢用户输入。
```

**硬约束(不变、勿删,起草时逐条自检):**

- 中文优先;术语沿用 PD 的 `GLOSS-*`,中文 NFC 归一
- **AI 必须可手动降级**:每个 AI 能力至少一条 `ARCH-DEGRADE-*`,对应某 `ACC-*-FALLBACK`
- **不调公网 LLM / API / SaaS**;架构图与 ADR 中**不得出现** openai.com / chatgpt / anthropic 等公网关键词
- **数据不出企业内网**:集成拓扑 / 安全节标注数据驻留与内网边界
- **性能预算**:可观测 / 降级设计需对齐 PD 的 `REQ-NFR-PERF-*` 目标值(引用不重写)

### Step 5:校验(flow 模式)

config `aiko.validation.mode: flow` —— **关格式类**(entity-schema / perf-budget),**守流转类**(matrix 齐全 / trace 闭环 / scenario-quality / coverage / 顺序)。

```bash
./scripts/aiko-validate.sh
# 或对单个 change:
openspec validate <feat>-arch --strict
```

本 lane 关注:

- **trace 闭环**:`architecture.md` frontmatter `trace.upstream` 指向 prd.md(或既有 spec),路径解析得到
- **matrix 齐全**:tech/m/l 档要求的 architecture 章节(分层 / 拓扑 / 边界 / ADR / 降级 / 安全 / 可观测)不缺
- **coverage**:prd.md 的关键 `REQ-*` / `ACC-*` 在 architecture 正文被引用承接(尤其 `ACC-*-FALLBACK` 必须有对应 `ARCH-DEGRADE-*`)

### Step 6:报告

```text
架构包: openspec/changes/<feat>-arch/
  group: <feat>
  trace.upstream: openspec/changes/<feat>-pd/prd.md
  制品: architecture.md(分层/拓扑/边界/ADR/降级/安全/可观测)
下一步:
  - 与 aiko-pd-to-test 并行(test 直引 PD 的 ACC)
  - 二者就绪后 aiko-pd-to-dev(dev.md 引 ARCH-*/ADR-* + specs/<capability>/spec.md)
归档:
  - openspec archive --group <feat> 时 4 lane 一起 merge 进 openspec/specs/ + 移 changes/archive/
```

## 反例

❌ 在 `architecture.md` 复述 `REQ-*` 的需求叙述 / `ACC-*` 的判据
✅ 只引 `REQ-* / ACC-*` ID,事实留在 prd.md

❌ 退回写 `architecture.mdx` / `adr.mdx` / `quality-attributes.mdx` 三件套或 entity-yaml
✅ 单一可读 `architecture.md`,ID 用 `### 标题` 或 **加粗** 承载,仅 frontmatter 写 yaml

❌ ADR 只写结论
✅ 每条 ADR 写全 Context / Options / Decision / Consequences 四段

❌ 架构里出现公网 LLM / SaaS,或漏写 AI 降级路径
✅ 数据不出内网;每个 AI 能力配 `ARCH-DEGRADE-*` ↔ `ACC-*-FALLBACK`

❌ 手写 references 块或用绝对盘符路径做 trace
✅ frontmatter `trace.upstream` 用工作区根相对全路径

## 相关 skill

- `aiko-pd-package` — PD lane 写 `prd.md`(+ prototype/)
- `aiko-pd-to-test` — 测试包 `test.md`(可与本 skill 并行,直引 PD 的 ACC)
- `aiko-pd-to-dev` — 开发包 `dev.md` + `specs/<capability>/spec.md`(读 PD + arch)
- `aiko-apply-dev` — 四 lane validate 后:代码 + PD 验收 E2E
- `aiko-validate-and-fix` — flow 校验失败的修复指引
