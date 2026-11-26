---
name: aiko-pd-package
description: 产品设计起草 PD 包(产品 lane)的角色专用工作流。按 AIKO-SDD v2「流转为中心」标准,产出整体可读的 prd.md(7 节:背景目标 / 用户场景 / 功能需求 / 非功能 / 验收门禁 / 术语 / 上线)+ prototype/(完整前端工程)。按 change-type 决定 lane 启用范围,以流转(trace)闭环替代逐件 entity-yaml。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI
metadata:
  author: aiko-team
  version: "2.0"
---

# PD 包起草协议(v2 / 流转为中心)

本 skill 起草 **产品(PD)lane**。产物是**整体可读的 Markdown 文档**,几乎不写 entity-yaml,仅 frontmatter 保留少量 yaml(状态 / 原型指向 / 流转)。所有制品 ID 用 `### 标题` 或**加粗**承载,正文引上游 ID 不重写上游事实。

其他 lane 用对应 skill:架构(arch)→ `aiko-pd-to-arch`,开发(dev)+ specs → `aiko-pd-to-dev`,测试(test)→ `aiko-pd-to-test`。

## 适用范围(change-type = lane 级开关)

PD lane 是否启用,由分档决定。分档不再是「逐件开关」,而是**整条 lane 的开关**:

| change-type | PD lane | 启用产物 |
| :--- | :--- | :--- |
| **xs** | 否 | 仅 dev.md,无 PD |
| **s** | 是(精简) | prd.md(原型选填)+ dev + spec + test |
| **tech** | 否 | architecture + dev + spec + test(无 PD) |
| **m / l** | 是(完整) | 全 lane:prd.md + prototype/ + arch + dev + spec + test |

- **xs / tech 档不要跑本 skill**:xs 只有 dev.md;tech 从 architecture 起步。
- **s 档**:产出 prd.md(7 节按需精简),prototype/ 选填。
- **m / l 档**:prd.md 全 7 节 + 完整 prototype/ 前端工程。

## 起草前:PD 包 metadata 与命名

PD 包按 lane 命名:`<feat>-pd`(产品)。同 feature 的其他 lane 为 `<feat>-arch` / `<feat>`(dev)/ `<feat>-test`,用 `groupByNaming` 关联,归档时 `--group <feat>` 一起 merge。

PD 包 `.openspec.yaml` 必含:

```yaml
group: <feat>            # 与各 lane 共享,groupByNaming 关联 + 归档 --group 入口
change-type: m           # xs / s / tech / m / l
validation:
  mode: flow             # 关格式类(entity-schema / perf-budget),守流转类(matrix / trace / scenario / coverage / 顺序)
```

下游各 lane 的关联不要手写,统一用 `openspec bundle apply-metadata <feat>`。

## 产物结构

```text
openspec/changes/<feat>-pd/
├── prd.md          ← 整体 PRD(7 节,见下),frontmatter 含 prototype: 指向
└── prototype/      ← 完整前端工程(html / react / vue 之一),可直接跑
```

`prd.md` frontmatter 示例:

```yaml
---
status: draft
prototype: ./prototype           # 指向同包前端工程目录(m/l 必填,s 选填)
trace:
  upstream: []                   # PD 是源头 lane,通常无上游;若复用既有规约可指向其全路径
---
```

> 流转(trace):**下游 lane** 的 frontmatter 用 `trace.upstream` 以**工作区根相对的全路径**指向上游文件(如 `openspec/changes/<feat>-pd/prd.md`),正文引上游 ID 不重写。PD 作为源头 lane,被 arch / dev / test 指向。

## prd.md:整体 PRD 的 7 节

一篇 `prd.md` 写完整个产品 lane,**不再拆成 vision / stories / requirements / nfr / acceptance / product-design / risks / rollout / glossary / ai-spec 十个 .mdx**。按下列 7 节顺序组织,因果链:上→下,引上游 ID 不复述。

### 第 1 节 · 背景目标(VISION / GOAL)

为什么做、给谁、范围、度量。ID 用 `### VISION-001` / 加粗 `**GOAL-001**` 承载。

```markdown
## 1. 背景目标

### VISION-001 · 工位申请流程冗长
员工申请工位平均填 8 个字段 / 92 秒,流程冗长,放弃率高。

**目标度量**
- **GOAL-001** seat_apply_completion_rate >= 0.85(4 周持续)
- **GOAL-002** avg_apply_duration <= 30s

**范围** in: 总部 600 人申请流程 / out: 工位推荐(下一期)、多租户
```

### 第 2 节 · 用户场景(PERSONA / SCEN)

用户视角的画像与场景,「作为…我想…以便…」三段式。**不写**「系统 SHALL/MUST」(归功能需求)。

```markdown
## 2. 用户场景

### PERSONA-001 · 普通员工
办公为主,不熟流程,希望一句话发起申请。

### SCEN-001 · 自然语言发起申请
作为普通员工,我想用一句话描述要的工位,以便不必填表单就能快速发起申请。
```

### 第 3 节 · 功能需求(REQ-FN / REQ-SEC)

系统功能能力,每条带**优先级**与**验收指向**(→ ACC)。ID 用 `### REQ-FN-NLP-001`。

```markdown
## 3. 功能需求

### REQ-FN-NLP-001 · 文本指令解析  `P0`
系统解析用户文本输入,返回意图 + 实体 + 置信度结构化结果。
- 输入:text(1..200 字符)
- 输出:intent(enum)/ entities(object)/ confidence(0..1)
- AI 边界:解析失败或置信度 < 0.6 时**自动降级到表单**(见 ACC-NLP-FALLBACK)
- 验收 → ACC-NLP-LATENCY、ACC-NLP-ACCURACY
- 溯源 ← VISION-001、SCEN-001

### REQ-SEC-001 · 数据内网隔离  `P0`
解析与匹配全程数据不出企业内网,不调任何公网 LLM / API / SaaS。
- 验收 → ACC-NET-ISOLATION
```

### 第 4 节 · 非功能(REQ-NFR,表格)

非功能数字目标用**表格**承载,逐条引验收。**项目级硬约束的性能预算必须有对应行**。

```markdown
## 4. 非功能需求

| ID | 指标 metric | 目标 target | 测量 | 验收 |
| :--- | :--- | :--- | :--- | :--- |
| REQ-NFR-PERF-001 | parse_latency_p95_ms | <= 5000 | benchmark / nlp-1000-labeled | ACC-NLP-LATENCY |
| REQ-NFR-PERF-002 | seat_match_latency_p95_ms | <= 3000 | benchmark | ACC-SEAT-LATENCY |
| REQ-NFR-PERF-003 | stat_aggregate_duration_ms | <= 60000 | benchmark | ACC-STAT-LATENCY |
| REQ-NFR-ALG-001 | intent_accuracy | >= 0.90 | eval / nlp-eval-v1 | ACC-NLP-ACCURACY |
| REQ-NFR-ALG-002 | recommend_accuracy | >= 0.95 | eval | ACC-REC-ACCURACY |
```

> 性能预算(解析 ≤5s / 匹配 ≤3s / 汇总 ≤60s / 意图 ≥0.90 / 推荐 ≥0.95)是**硬约束**,5 数字必须在本表或验收门禁中等价覆盖;豁免须在 PR / review 中显式备注理由。

### 第 5 节 · 验收门禁(ACC)

门禁 predicate,**←REQ**,给**可断言的判据 + 例子**。AI 项目必含至少一条 `ACC-*-FALLBACK`。

> **页面效果里能断言的,搬进这里成 ACC**,别只留在原型:空态/错误态文案、必填与格式校验、分页条数、列表排序、关键交互后的可见结果等。这样代码生成有规范可依、测试有判据可验。纯美学(圆角/阴影/微动效)才留给原型 + design tokens,不进 ACC。

```markdown
## 5. 验收门禁

### ACC-NLP-LATENCY  ← REQ-NFR-PERF-001、REQ-FN-NLP-001
判据:P95 <= 5000 ms over 1000 samples(nlp-1000-labeled)
例:1000 条样本基准跑,P95 实测 4200ms → pass

### ACC-NLP-FALLBACK  ← REQ-FN-NLP-001
判据:fallback_path_pass_rate == 1.0(fallback-scenario-suite,模拟 AI 不可用 5 类场景)
例:断网 / 超时 / 低置信度 / 空输出 / 异常 → 100% 成功降级到表单,不丢用户输入

### ACC-NET-ISOLATION  ← REQ-SEC-001
判据:运行期出网连接数(公网 LLM/SaaS 域名)== 0
例:抓包确认无 openai.com / 任意公网推理域名出站
```

### 第 6 节 · 术语(GLOSS)

全局术语,定义 + 别名 + 示例。**不写** mermaid 图(归 architecture)。

```markdown
## 6. 术语

### GLOSS-001 · 工位(seat)
定义:可被单人占用的固定办公位。别名:座位 / 工位号。示例:A-3-021。
```

### 第 7 节 · 上线(ROLL / ALERT / SOP)

灰度 + 监控 + 告警 + SOP。**SOP-rollback 任何规模必填**(硬约束)。

```markdown
## 7. 上线运营

### ROLL-001 · 灰度
2026-07-01 内部灰度 → 2026-08-12 全员开放,按部门分批。

### ALERT-001 · 解析延迟告警
parse_latency_p95_ms > 5000 持续 5 分钟 → 企业内网告警通道。

### SOP-001 · rollback(必填)
触发条件 / 一键回退步骤 / 责任人 / 回退后数据补偿。
```

## prototype/:前端原型(引用共享基座或包内自带)

m / l 档必出,s 档选填。**可直接运行的前端工程**(html / react / vue 三选一),构建成**自包含 html**(react/vue 用 vite + vite-plugin-singlefile 把 JS/CSS 全内联、离线可渲染),覆盖关键场景(SCEN-*)的交互、loading / 空 / 错三态。

> **定位:原型 = 视觉参考(效果图),不是契约、不是生产代码。** 它表达「页面长什么样 / 怎么交互」,供架构/开发/测试**看图理解**,**不被代码生成复用为源码**(PM 产出、不达生产标准)。spec 本就描述不了页面效果——别让它描述;"页面效果"分三层、各归各位:
> - **① 行为(做什么)** → §5 ACC / 下游 Scenario(**规范契约**,代码读它定对错)。凡**可断言**的页面规则——空态文案、错误态、必填/格式校验、分页条数、列表排序、关键交互后的可见结果——都**升级成 ACC**,别只躺在原型里。
> - **② 视觉参考(长什么样)** → 本节原型 `@kit/<page>.html`(**non-normative**):布局、交互观感、页面结构。给人/AI 看,不抄。
> - **③ 视觉规范(用什么样式)** → design-system / tokens(**持久视觉 SSOT**,原型与生产**共用同一份**):间距/色板/字阶/组件语义。原型与生产对齐视觉靠共用 tokens,不靠复用原型实现——这才是"原型与代码同一份"的正确粒度。

**两种组织方式(SSOT 优先)**:
- **引用共享基座(推荐)**:原型工程放在**工作区根** `prototype-kit/`,各 change **引用**不复制。`prd.md` frontmatter 写 `prototype: prototype-kit/dist` + `prototype-kit-version: <ver>`(钉版本),正文用 `<PrototypeFrame src="@kit/<page>.html" height="440" />`(`@kit/` = 工作区根 `prototype-kit/dist/`)。design-system / 页面是单一事实源,迭代在 kit 里用 git 演进,change 之间不再各存一份副本。**归档时引擎自动定格**:把引用的 html 快照进归档包 `prototype/`、`@kit/` 与 frontmatter 改写成 `./prototype/<page>.html`,归档包自包含、可独立查阅(`group-archive` 的 freeze 步)。
- **包内自带副本**:小项目 / 无共享基座时,直接在 PD 包内建 `prototype/`,frontmatter `prototype: ./prototype`,src 用 `./prototype/<page>.html`。

**单页 vs 多页(配置开关)**:
- **单页**:整套原型一个 `index.html`(页内导航),frontmatter `prototype:` 指整套即可,正文可不写 `<PrototypeFrame>`。
- **多页**(推荐用于多功能):每个功能页构建成一个 `<page>.html`(如 `list.html` / `edit.html`),复用同一套 design-system 组件。`prd.md` 的**每个功能节内**用内联 `<PrototypeFrame>` 嵌该功能对应页面 —— 对应「每功能 = 业务逻辑 + 交互逻辑 + 原型页」。

- 中文优先;界面文案、占位、错误提示用中文(NFC 规范化)。
- 原型只演示**产品交互**,不实现真实后端 / 不连公网服务。
- AI 相关交互必须演示**手动降级路径**(AI 不可用 → 表单兜底)。
- react/vue 原型按「离线沙盒」写:不连 CDN/API、数据 mock、**不用 `BrowserRouter`**(srcdoc 无真实 URL,用 state 或 `MemoryRouter`/`HashRouter`)、不做代码分割(singlefile 不支持懒加载 chunk);改完 `npm run build` 才看得到预览更新。

## design-system / 组件晋升(promote)

**组件不预建,从原型里"长出来"。** tokens 第 0 步先行(唯一硬视觉 SSOT,禁裸值、强制引 `--ds-*`);组件按「用一次就建、用两次留意、第三次才抽」演进 —— 这条演进轨道叫 **promote(晋升)**:把原型里临时手搓、被验证过的 UI 模式,提炼成 `design-system` 里的正式组件。

**registry.json = 晋升状态的 SSOT。** 放 `prototype-kit/design-system/registry.json`(或 `prototype-kit/src/design-system/registry.json`),登记每个组件/UI 模式的状态。aiko IDE 扩展读它,在「设计系统」树视图按三态分组、`pending`/`candidate` 节点显示 🚀 一键 promote。

```jsonc
{
  "version": "0.1.0",
  "components": [
    // file 相对 prototype-kit/;usedBy 为复用它的原型页名
    { "name": "Button", "status": "promoted", "file": "src/design-system/Button.tsx", "usedBy": ["list","edit"], "promotedAt": "2026-06-01" },
    { "name": "ArticleCard", "status": "pending",   "usedBy": ["list","edit"], "note": "复用 2 次,命中 Rule of Three,够格抽取" },
    { "name": "TagFilterBar", "status": "candidate", "usedBy": ["list"], "note": "暂用 1 次,先观察" }
  ]
}
```

**三态与判定(Rule of Three):**
- **`candidate`(候选)**:刚手搓出来的临时 UI 块,先登记、等复用。手搓时也**必须引 `--ds-*` token**(留干净接口,日后好抽)。
- **`pending`(待 promote)**:命中**任一**扳机即够格,系统/人翻成此态 —— ① 同一模式被 **≥2** 个原型页 / change 复用;② 其结构被 **≥1** 条 ACC 依赖;③ 视觉连续两个 change 未改(已稳定)。
- **`promoted`(已 promote)**:已抽进 `design-system`,成正式组件。之后所有页面(含 code-gen)**引用它**,不再各自手搓。

**晋升 = 发起一次 AI 提取(不是只改标记)。** IDE 里点 🚀 → 扩展组装结构化 prompt + 把原型页/tokens/registry 当上下文,交给 **aiko agent** 真抽取,执行四步:① 从原型页扒出重复 JSX,抽到 `design-system/components/<Name>.tsx`;② 样式全绑 `--ds-*` token(禁裸值);③ bump `prototype-kit-version`;④ 各原型页改成 `import` 正式组件;⑤ **最后**由 agent 把 registry 该组件标 `promoted`。**产出当 PR 一样 review**(AI 可能抽错边界);registry 被写回后「设计系统」树自动刷新。

> 最致命的风险是 **promote 永不发生**(评审过了没人回头抽 → 组件库停滞、视觉漂移)。所以把 `pending` 标在 IDE 眼前、一键可发起;并设 design-system owner 负责定期审计候选清单。

## 校验(validation.mode: flow)

PD 包配置 `aiko.validation.mode: flow`。flow 模式**关掉格式类**校验(entity-schema / perf-budget 的逐字段强制),**守住流转类**校验:

- **matrix 齐全**:change-type 对应的 lane 产物都在(PD lane 至少有 prd.md;m/l 还要 prototype/)。
- **trace 闭环**:下游 frontmatter `trace.upstream` 全路径可解析;正文引的上游 ID 在上游存在。
- **scenario-quality**:specs lane 的 GIVEN/WHEN/THEN 完整(本 lane 不写 scenario,但提供被引的 REQ/ACC)。
- **coverage**:每条 REQ 有验收(→ACC),每条 ACC 有上游(←REQ)。
- **顺序**:7 节因果链不跳序,下游引上游而非反向。

校验命令(任一):

```bash
./scripts/aiko-validate.sh
# 或
openspec validate <feat>-pd --strict
```

写完一节就跑一次,trace / coverage 错误立即修,不要积累到最后批量修——上游 ID 改名会牵动下游各 lane。

## 起草后

1. 跑 `./scripts/aiko-validate.sh`(或 `openspec validate <feat>-pd --strict`),期望 flow 模式 valid。
2. 确认硬约束覆盖:中文优先 / AI 手动降级 / 不调公网 LLM·API·SaaS / 数据不出内网 / 性能预算 5 数字 / 中文 NFC——逐项命中或显式豁免。
3. 提交 PR(标题中文优先),邀请架构 / 开发 / 测试 review。
4. review 通过后,启动同 feature 的 arch / dev / test lane(`aiko-pd-to-arch` / `aiko-pd-to-dev` / `aiko-pd-to-test`)。
5. 全 lane 定稿后 `openspec archive --group <feat>`,4 lane 一起 merge 进 `openspec/specs/`,change 移入 `changes/archive/`。

## 反例(AI 必须避免)

❌ **逐件起草 10 个 .mdx(vision / stories / requirements / nfr / acceptance / product-design / risks / rollout / glossary / ai-spec)**
✅ 一篇 prd.md 写完 7 节;ID 用 `### 标题` / 加粗承载,不写 entity-yaml

❌ **把功能 / NFR / 验收的事实复制进背景目标节**
✅ 每节只写自己的事实,下游节引上游 ID

❌ **把「系统 SHALL/MUST」写进用户场景节**
✅ 用户场景用「作为…我想…以便…」,系统视角归功能需求节

❌ **验收门禁写测试执行步骤**
✅ 验收写 predicate + 判据 + 例;执行步骤归 test lane

❌ **xs / tech 档跑 PD 包工作流**
✅ 仅 s / m / l 档启用 PD lane;xs 只有 dev.md,tech 从 architecture 起步

❌ **原型 / 文档锁 AI 模型品牌或出现公网 LLM/SaaS 关键词**
✅ PD 只写任务 / IO / 验收 / 护栏与降级;品牌选型归 arch 的 ADR;数据不出内网

❌ **下游 lane 用相对路径 / 反向 trace**
✅ 下游 `trace.upstream` 用工作区根相对全路径指向上游,PD 为源头

## 相关 skill

- `aiko-new-change`:建 PD 包 change(.openspec.yaml + prd.md + prototype/ 骨架)
- `aiko-validate-and-fix`:每节完成后跑 flow 校验并修流转错误
- `aiko-pd-to-arch`:PD 定稿后 → 架构 lane(architecture.md + ADR)
- `aiko-pd-to-test`:PD 定稿后 → 测试 lane(可与 arch 并行)
- `aiko-pd-to-dev`:PD(+arch)就绪 → 开发 lane(dev.md + specs/<capability>/spec.md)
- `aiko-apply-dev`:全 lane 就绪 → 代码实施 + PD 验收 E2E 门禁

## 相关文档

- [敏捷分档矩阵](../../../../docs/agile-tiers.md)
- [流转与单一事实源](../../../../docs/single-source-of-truth.md)
- [架构总览](../../../../docs/architecture-overview.md)
- [项目宪法 AGENTS.md](../../../../AGENTS.md)
