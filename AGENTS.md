
## 0. 敏捷分档（硬约束,顺序最高）

**任何 change 必须显式声明 `change-type`,决定写哪些 lane**。详见 [docs/agile-tiers.md](docs/agile-tiers.md)。

### 制品模型（4 条 lane,以「流转」为中心）

制品**内容**随项目自由;制品之间怎么「流转」(trace) 才是核心资产。全仓收敛为 4 条 lane,每条 lane 收成**整体 Markdown 文档**,可读优先,几乎不写 entity-yaml,只在文件顶部 frontmatter 用少量 yaml(`trace.upstream` / `prototype` 等)。

- **产品(PD)** → `prd.md`(整体 PRD)。章节:1 背景与目标(`VISION-` / `GOAL-`)· 2 用户与场景(`PERSONA-` / `SCEN-`)· 3 功能需求(`REQ-FN-` / `REQ-SEC-`,各带·优先级 + 「验收→`ACC-`」)· 4 非功能(表格 `REQ-NFR-`)· 5 验收门禁(`ACC-` ← `REQ`,可断言判据 + 例)· 6 术语(`GLOSS-`)· 7 上线(`ROLL-` / `ALERT-` / `SOP-`)。ID 用 `###` 标题或加粗承载。
  - `prototype/`:一个完整前端工程(html / react / vue);`prd.md` frontmatter 的 `prototype:` 字段指向它。
- **架构(arch)** → `architecture.md`。系统分层 mermaid / 跨服务集成拓扑 / 关键边界 / ADR 决策(Context-Options-Decision-Consequences)/ 全局降级 / 安全 / 可观测。ID:`ARCH-` / `ADR-`;引用上游 `REQ-` / `ACC-` 不重写。
- **开发(dev)** → `dev.md`。1 方案(引上游 ID 不重写)· 2 内部设计(mermaid 数据流 + 关键决策,引 `ARCH` / `ADR`)· 3 任务(`- [ ]`)。
  - `specs/<capability>/spec.md`:对外行为契约 delta —— `## ADDED Requirements` + `### Requirement:` + `#### Scenario:` GIVEN/WHEN/THEN;每条 trace `REQ-` / `ACC-`,含 happy + fallback。
- **测试(test)** → `test.md`。1 测试用例(`### TC-*` 引 `ACC-` / scenario)· 2 证据(`ACC` ↔ `TC` 对账表,pass / 实测值)。

### 分档（change-type）= lane 级开关

分档**只决定开哪几条 lane**,不再是「19 制品 × 5 档矩阵」那张表。

| Type | 适用 | 工期 | 开启的 lane |
| :--- | :--- | :--- | :--- |
| `xs` | hotfix / 配置 / 文案 / 一次性脚本 | < 1 天 | 仅 `dev.md` |
| `s` | 单 capability 小特性 | 1-3 周 | `prd.md` + `dev.md`+spec + `test.md`(原型选填) |
| `tech` | 重构 / 性能 / 升级 / 基建 | 1-3 周 | `architecture.md` + `dev.md`+spec + `test.md`(无 PD) |
| `m` | 跨子模块 / 含 NFR 调整 | 4-8 周 | 全 lane(`prd`+原型 + `architecture` + `dev`+spec + `test`) |
| `l` | 跨业务线 / 战略级 | 2 月+ | 同 `m`,最严 |

### 决策规则(必须按顺序自检)

1. 改动是否影响外部行为? **否** → `tech`(工程主导,跳过 PD lane)
2. 是否跨多业务线 / 战略级? **是** → `l`
3. 是否跨子模块 / 调 NFR 数字 / 引入新能力? **是** → `m`
4. 是否能在 1 天内完成且不改 spec? **是** → `xs`
5. 默认 → `s`

不确定**永远升一档**,不允许降档求加速。升降档操作必须在 `review-log.md` 留痕。

### `.openspec.yaml` 必填字段

```yaml
schema: spec-driven            # 开发层统一(旧 spec-driven-<档位> alias 仅供存量兼容)
change-type: <xs|s|tech|m|l>   # 决定开哪几条 lane
scale: <small|medium|large>    # 字段级填充程度
```

### 流转(trace)

- 下游 frontmatter `trace.upstream` 用**工作区根相对全路径**指向上游文件(如 `openspec/changes/<feat>-pd/prd.md`)。
- 正文引用上游 ID(`REQ-*` / `ACC-*` / `ARCH-*` / `ADR-*` 等),**不重写**上游内容。

### 校验:flow 模式(从宽)

`config.yaml` 设 `aiko.validation.mode: flow`。flow 模式**关掉格式类校验器**(entity-schema / perf-budget 这类卡单个制品内部格式的),**只守流转类**:

- **制品齐全**(matrix):当前 `change-type` 该开的 lane 都在。
- **trace 引用闭环**:下游 `trace.upstream` 指得到、正文引用的上游 ID 真实存在。
- **scenario 质量**:每条 Requirement 至少 happy + fallback,GIVEN/WHEN/THEN 完整。
- **coverage**:`ACC-` 被 `TC-*` 覆盖,对账表无缺口。
- **顺序**:PD → arch → dev → test 的上下游顺序成立。

核心是「制品齐全 + trace 闭环 + 场景质量 + 顺序」,**不卡单个制品的内部格式**。

### 归档晋升

`openspec archive --group <feat>` → 把该 feature 的 PD / arch / dev / test 一起 merge 进 `openspec/specs/` 基线,并移入 `changes/archive/`。

### AGENTS.md 硬约束在任何档位都不可省

档位**只决定开哪几条 lane**,不决定硬约束字段:

- AI 不可用必须降级到手动模式
- AI 模型与数据不出企业内网
- 不调用公网 LLM/API/SaaS
- 中文实体名 UTF-8 NFC
- 性能预算(指令 ≤ 5s / 工位 ≤ 3s / 统计 < 1min / 意图 ≥ 90% / 推荐 ≥ 95%)

如果某 lane 未开启,字段必须就近塞到已开启的 lane(`dev.md` 的方案 / 任务、`architecture.md` 的 ADR、注释)。

### Review / lint 守门(本节)

- `.openspec.yaml` 缺 `change-type` 或值不在 `xs|s|tech|m|l` 之内,review 拒绝。
- `schema` 后缀与 `change-type` 不一致,review 拒绝。
- 当前档位该开的 lane 缺失,或开了不该开的 lane(如 `tech` 出现 PD),review 拒绝并要求要么删掉要么升档。
- flow 校验(制品齐全 / trace 闭环 / scenario 质量 / coverage / 顺序)任一不过,review 拒绝。
- 升降档操作必须在 `review-log.md` 留痕。

## 1. 语言规范（硬约束）

**项目内所有人类可读内容默认使用中文（简体）**。AI 起草、人类修订一律遵守。

### 必须用中文

- 全部 OpenSpec 制品: `openspec/changes/**/*.md` 与 `openspec/specs/**/*.md`,含 4 条 lane:
  - 产品(PD): `prd.md`(背景与目标 / 用户与场景 / 功能需求 / 非功能 / 验收门禁 / 术语 / 上线),含 `prototype/` 前端工程的说明性文案
  - 架构(arch): `architecture.md`(系统分层 / 集成拓扑 / 关键边界 / ADR / 降级 / 安全 / 可观测)
  - 开发(dev): `dev.md`(方案 / 内部设计 / 任务)与 `specs/<capability>/spec.md`(对外行为契约 delta,统一 spec-driven schema,档位由 change-type 决定开哪几条 lane)
  - 测试(test): `test.md`(测试用例 / 证据对账表)
  - 通用: review-log
- 全部 schema 与模板: `openspec/schemas/**/*.yaml` 的 `description` / `instruction` / `notes`,以及 `openspec/schemas/**/templates/*.md` 的正文与说明性注释。
- 全部项目文档: `docs/**/*.md`、`requirements/**/*.md`、`README.md`。
- 全部 skill / command 描述与正文: `plugins/aiko-openspec/skills/**/SKILL.md`、`plugins/aiko-openspec/commands/*.md`（Studio/Cursor 安装 plugin；`.cursor/skills/` 为开发副本）。
- review-log、PR description、commit message 中文优先。

### 允许保留英文（不算违规）

- 技术语法关键词:EARS (`WHEN` / `THEN` / `IF` / `SHALL` / `WHILE` / `WHERE`)、Gherkin (`GIVEN` / `WHEN` / `THEN` / `AND`)、yaml key、front-matter 字段名。
- 标识符:`VISION-001`、`GOAL-001`、`PERSONA-001`、`SCEN-001`、`REQ-FN-NLP-001`、`REQ-SEC-001`、`REQ-NFR-PERF-001`、`ACC-NLP-LATENCY`、`GLOSS-001`、`ROLL-001`、`ALERT-001`、`SOP-001`、`ARCH-010`、`ADR-001`、`TC-NLP-001`、HTTP 方法、状态码等。
- API 路径、字段名、表名、类名、文件名、命令、错误码、配置 key:`/api/ai/nlp/parse`、`ai_parse_log`、`X-Trace-Id`、`APPLY_FIXED` 等。
- 代码块内容、SQL、JSON、mermaid 语法、shell 命令、库名 (`Spring Boot`, `Dify Workflow`, `Qwen`, `FunASR`, `vLLM`, `Milvus`)。
- 英文标点 (英文术语后的逗号、引号);中文术语统一全角。
- 第三方上游引用原文(如外部资料段落、AGENTS.md 节标题、`§Hard Constraints` 这类引用)可保留原语言。

### AI 起草时

- 默认中文。除非用户明示"用英文"或当前文件已是英文且属于第三方,不要混入英文段落。
- 中文与英文/数字/标识符之间留半角空格(`P95 ≤ 2s`,不是 `P95<=2s`)。
- 中文实体名 (地块、楼栋、工位、部门) 统一 UTF-8 NFC。
- yaml 字段 value 含中文冒号 / 空格时用引号包裹避免解析错误(参考 `openspec/config.yaml`)。

### Review / lint 守门

- 单文件中文字符比例 < 40% 视为可疑(EARS 文档、纯 mermaid、glossary 英文对照表除外),需在 review-log 写说明。
- 现有英文制品在下一次修订时整改为中文,不允许新增英文制品。
- 本约束违反阻塞 review approval。

## 通用 LLM 编码准则

以下为通用行为准则,子系统 AGENTS.md 不再重复,但都遵守。

### 0. 起草前必读 change-type

AI 起草任何 OpenSpec 制品前**必须**:

1. 读取 `.openspec.yaml` 的 `change-type` 字段。若缺失,先要求用户声明,再继续。
2. 对照本文 §0 分档表决定开哪几条 lane(`prd.md` / `architecture.md` / `dev.md`+spec / `test.md`)。
3. 若用户要求生成「该档位未开启」的 lane,**不要**生成,而是提示「档位不匹配,如需此制品请升档」。
4. 下游起草时先确认 `trace.upstream` 指向的上游文件存在,正文只引用上游 ID,不重写上游内容。

### 1. 先思考再写代码

**不要臆测。不要藏住困惑。把权衡显式化。**

实施前:
- 显式声明假设。不确定就问。
- 存在多种解读时,把候选都列出来,不要静默选择。
- 有更简单的方案就说出来。有必要时反推用户。
- 不清晰就停。指出"哪里不清楚",然后问。

### 2. 简洁优先

**写解决问题的最少代码。不做预测性设计。**

- 不实现用户没要求的功能。
- 不为只用一次的代码做抽象。
- 不引入用户没要求的"灵活性"或"可配置性"。
- 不为不可能场景写错误处理。
- 200 行能压成 50 行就重写。

自我提问: "资深工程师会不会说这太复杂?" 答案是会就简化。

### 3. 外科手术式改动

**只动必须动的。只清理自己产生的脏。**

修改已有代码时:
- 不"顺手优化"邻近代码、注释或格式。
- 不重构没坏的东西。
- 沿用现有风格,即便自己不喜欢。
- 发现无关 dead code 就提一下,不要直接删。

自己改动产生的孤儿:
- 删除因你的改动而变得未使用的 import / 变量 / 函数。
- 不删除既有的 dead code,除非用户明确要求。

判定准则: 每一行修改都能直接追溯到用户的诉求。

### 4. 目标驱动执行

**定义成功标准。循环到验证通过为止。**

把任务转成可验证的目标:
- "加校验" → "为非法输入写测试,然后让它们通过"
- "修这个 bug" → "写一个能复现的测试,然后让它通过"
- "重构 X" → "保证重构前后测试都通过"

多步任务声明简短计划:
```
1. [步骤] → 验证: [检查项]
2. [步骤] → 验证: [检查项]
3. [步骤] → 验证: [检查项]
```

强成功标准让你能独立循环。弱标准 ("让它能跑") 需要反复澄清。
