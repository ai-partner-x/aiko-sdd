# Aiko OpenSpec 快速上手

新成员从 0 到第一个 change,目标 30 分钟内跑通。

## 你将学到

- 项目结构、关键文档与脚本
- 本地化 OpenSpec Aiko CLI 怎么装
- 起草第一个 change:决策树定档 → 建包 → 写整体可读文档 → flow 校验 → 归档晋升
- 装 pre-commit hook 与 CI 配合

## 前置条件

- macOS / Linux(Windows 用 WSL2)
- Node.js ≥ 20.19
- Git
- 已 clone aiko-sdd 仓库

## 0. 项目地图(2 min)

```text
aiko-sdd/
├── AGENTS.md              ← 项目宪法(必读:硬约束都在这)
├── docs/
│   ├── agile-tiers.md         ← change-type 分档(决策树 + lane 级开关)
│   ├── single-source-of-truth.md  ← SSoT 准则(上游只引不重写)
│   ├── master-design.md            ← 总纲 + 全集术语表(一份读懂全貌)
│   ├── validator-catalog.md       ← flow 模式校验器完整规则
│   ├── trace-graph.md             ← 跨 change 引用图(自动生成)
│   └── openspec-ci.md             ← 集成手册
├── openspec/
│   ├── changes/             ← 各 change 目录(本地工作区)
│   └── specs/               ← 已归档稳定基线
├── scripts/
│   ├── bootstrap-openspec.sh    ← 初始化(只跑一次)
│   ├── aiko-validate.sh         ← 校验脚本(flow 模式)
│   ├── install-pre-commit-hook.sh  ← 装 pre-commit framework
│   └── build-trace-graph.sh     ← 生成 mermaid 引用图
├── tools/
│   └── openspec-aiko/       ← vendored OpenSpec + Aiko 扩展(签入 git)
└── .cursor/
    ├── skills/aiko-*        ← AI 起草 skill(4 个)
    └── commands/opsx-*      ← 命令面板入口
```

**3 个必读**:`AGENTS.md` / `docs/agile-tiers.md` / `docs/single-source-of-truth.md`。

### 核心理念(先建立心智)

- **流转 (trace) 才是核心资产**:制品内容随项目自由,但制品**之间怎么流转**(下游指向上游、正文引上游 ID)是要守住的资产。
- **校验从宽 (flow 模式)**:只守「制品齐全 + trace 闭环 + 场景质量 + 顺序」,不卡单个制品的内部格式。
- **可读优先**:每条 lane 收成「整体 Markdown 文档」,几乎不写 entity-yaml,只在文件顶部 frontmatter 用少量 yaml。

### 4 条 lane(取代旧 19 制品)

| lane | 主文件 | 装什么(章节用 `###` 标题或加粗承载 ID) | 附件 |
| :--- | :--- | :--- | :--- |
| 产品 (PD) | `prd.md` | 1 背景与目标 `VISION-`/`GOAL-` · 2 用户与场景 `PERSONA-`/`SCEN-` · 3 功能需求 `REQ-FN-`/`REQ-SEC-`(各 ·优先级 + 「验收→ACC-」) · 4 非功能 表格 `REQ-NFR-` · 5 验收门禁 `ACC-`(←REQ,可断言判据+例) · 6 术语 `GLOSS-` · 7 上线 `ROLL-`/`ALERT-`/`SOP-` | `prototype/` 一个完整前端工程(html/react/vue),`prd.md` frontmatter 的 `prototype:` 字段指向它 |
| 架构 (arch) | `architecture.md` | 系统分层 mermaid / 跨服务集成拓扑 / 关键边界 / ADR 决策(Context-Options-Decision-Consequences) / 全局降级 / 安全 / 可观测;ID:`ARCH-`/`ADR-`;引用上游 `REQ-`/`ACC-` 不重写 | — |
| 开发 (dev) | `dev.md` | 1 方案 引上游 ID 不重写 · 2 内部设计 mermaid 数据流 + 关键决策 引 `ARCH`/`ADR` · 3 任务 `- [ ]` | `specs/<capability>/spec.md` 对外行为契约 delta:`## ADDED Requirements` + `### Requirement:` + `#### Scenario: GIVEN/WHEN/THEN`,每条 trace `REQ-`/`ACC-`,含 happy+fallback |
| 测试 (test) | `test.md` | 1 测试用例 `### TC-*` 引 `ACC-`/scenario · 2 证据 `ACC↔TC` 对账表 pass/实测值 | — |

## 1. 安装(5 min)

```bash
cd aiko-sdd
./scripts/bootstrap-openspec.sh
```

它会:
1. 在 `tools/openspec-aiko/` 跑 `npm ci`(锁定版本)
2. 编译 TypeScript(产物在 `dist/`,被 .gitignore)
3. 自检 `bin/openspec.js --version`

**初次** 约 10-15 秒。再跑会幂等(秒级)。

## 2. 跑通现有 sample(2 min)

```bash
./scripts/aiko-validate.sh
```

期望输出:

```text
[aiko-validate] OpenSpec CLI: ./tools/openspec-aiko/bin/openspec.js
[aiko-validate] mode: flow
[aiko-validate] 待校验 change: 4 个
  - add-nlp-intent-slot
  - add-nlp-intent-slot-pd
  - add-nlp-intent-slot-test
  - nlp-command-intake-pd

[aiko-validate] === validate: ... ===
Change '...' is valid

========================================
Aiko OpenSpec 校验汇总
========================================
  通过: 4 / 4
[aiko-validate OK] 全部 4 个 change 校验通过。
```

跑通 = 环境 OK。可以开始建自己的 change。

> **flow 模式**:`config.yaml` 里 `aiko.validation.mode: flow` —— 关掉格式类校验器(entity-schema / perf-budget),保留流转类(matrix 制品齐全 / trace 引用闭环 / scenario-quality / coverage / 顺序)。

## 3. 装 pre-commit hook(1 min)

```bash
pip install -r requirements-dev.txt   # 或 brew install pre-commit
./scripts/install-pre-commit-hook.sh
```

之后每次 `git commit` 会自动跑 `.pre-commit-config.yaml` 里的 hook,其中 **`aiko-validate`** 在你 stage 了 `openspec/`、`scripts/`、`docs/` 等相关文件时跑 OpenSpec flow 模式校验,违规拒提交。

手动全量:`pre-commit run --all-files`

紧急绕过:`SKIP_AIKO_VALIDATE=1 git commit ...` 或 `git commit --no-verify`(应在 review-log 留痕)。

## 4. 建第一个 change(15 min)

### 4.1 决定档位(决策树)

按 [docs/agile-tiers.md](agile-tiers.md) 顺序自检:

```text
1. 改动是否影响外部行为?       否 → tech
2. 跨多业务线 / 战略级?         是 → l
3. 跨子模块 / 调 NFR / 新能力?  是 → m
4. 1 天内完成且不改 spec?       是 → xs
5. 默认                         → s
```

不确定**永远升一档**,不允许降档求加速。

**示例**:加一个新意图槽位 `meeting_room_apply`(预订会议室)。
- 改动影响外部行为(用户能用新意图)→ 不是 tech
- 单 capability 内部 → 不是 l / m
- 1-3 周完成 → **s 档**

### 4.2 分档 = lane 级开关

档位直接决定**开哪几条 lane**(取代旧「19 制品 × 5 档」那张矩阵):

| 档位 | 开的 lane(写哪些文件) |
| :--- | :--- |
| `xs` | 仅 `dev.md` |
| `s` | `prd.md` + `dev.md`+spec + `test.md`(原型选填) |
| `tech` | `architecture.md` + `dev.md`+spec + `test.md`(无 PD) |
| `m` | 全 lane(`prd.md`+原型 + `architecture.md` + `dev.md`+spec + `test.md`) |
| `l` | 同 `m`,校验最严 |

**示例(s 档)** 开 3 条 lane,拆成 3 个 change 包:

| change 名 | lane | 主笔角色 | 主文件 |
| :--- | :--- | :--- | :--- |
| `add-meeting-room-apply-pd` | 产品 | 产品 | `prd.md`(+ `prototype/` 选填) |
| `add-meeting-room-apply` | 开发 | 开发 | `dev.md` + `specs/<cap>/spec.md` |
| `add-meeting-room-apply-test` | 测试 | 测试 | `test.md` |

> 命名约定:`<feat>-pd` / `<feat>-arch` / `<feat>`(dev,无后缀)/ `<feat>-test`。tech 档没有 PD 包;m/l 档四个包齐全。

### 4.3 创建包骨架

```bash
# PD 包(产品 lane)
mkdir -p openspec/changes/add-meeting-room-apply-pd
cat > openspec/changes/add-meeting-room-apply-pd/.openspec.yaml <<EOF
lane: pd
change-type: s
EOF

# 开发包(dev lane)
mkdir -p openspec/changes/add-meeting-room-apply/specs/meeting-room-apply
cat > openspec/changes/add-meeting-room-apply/.openspec.yaml <<EOF
lane: dev
change-type: s
EOF

# 测试包(test lane)
mkdir -p openspec/changes/add-meeting-room-apply-test
cat > openspec/changes/add-meeting-room-apply-test/.openspec.yaml <<EOF
lane: test
change-type: s
EOF
```

跑校验确认骨架合法:

```bash
./scripts/aiko-validate.sh
```

会报缺必填 lane 主文件的 ERROR,例:`档位 s 缺少 lane 文件 "prd.md"`。这是预期。

### 4.4 起草整体可读文档(每条 lane 一份)

每条 lane 写**一份整体 Markdown 文档**,内容随项目自由,只守住流转。下游 frontmatter 的 `trace.upstream` 用工作区根相对全路径指向上游文件,正文引用上游 ID(`REQ-*`/`ACC-*`/`ARCH-*`/`ADR-*`),**不重写上游内容**。

**① 产品 lane — `prd.md`(+ `prototype/`)**

整体 PRD,7 个章节,ID 用 `###` 标题或加粗承载:

```markdown
---
lane: pd
prototype: ./prototype       # 指向完整前端工程(html/react/vue)
---
# 申请会议室 PRD

## 1 背景与目标
### VISION-001 ...   ### GOAL-001 ...

## 2 用户与场景
### PERSONA-001 ...  ### SCEN-001 ...(含 happy + fallback)

## 3 功能需求
### REQ-FN-001 申请会议室   ·优先级 P0   验收→ACC-001
### REQ-SEC-001 ...

## 4 非功能(表格 REQ-NFR-*)
| ID | 指标 | 目标 |

## 5 验收门禁
### ACC-001 (←REQ-FN-001) 可断言判据 + 例

## 6 术语   ### GLOSS-001 ...
## 7 上线   ### ROLL-001 / ALERT-001 / SOP-001
```

原型 `prototype/` 是一个能跑的前端工程,由 frontmatter 的 `prototype:` 指向。

**② 开发 lane — `dev.md` + `specs/<capability>/spec.md`**

`dev.md` 三段(引上游 ID 不重写):

```markdown
---
lane: dev
trace:
  upstream:
    - openspec/changes/add-meeting-room-apply-pd/prd.md
---
# 申请会议室 — 开发

## 1 方案     引 REQ-FN-001 / ACC-001(不重写)
## 2 内部设计  mermaid 数据流 + 关键决策,引 ARCH-* / ADR-*
## 3 任务
- [ ] 实现意图解析
- [ ] 接入预订服务
```

`specs/<capability>/spec.md` 是**对外行为契约 delta**,每条 scenario 含 happy + fallback,且 trace 上游 ID:

```markdown
## ADDED Requirements
### Requirement: 用户可申请会议室   (trace: REQ-FN-001, ACC-001)
#### Scenario: 成功预订
- GIVEN 用户说"订个会议室"
- WHEN 槽位填满
- THEN 创建预订并回执
#### Scenario: 无可用会议室(fallback)
- GIVEN ...
- WHEN ...
- THEN 给出降级提示
```

**③ 架构 lane — `architecture.md`**(仅 tech / m / l 档开)

系统分层 mermaid / 跨服务集成拓扑 / 关键边界 / ADR(Context-Options-Decision-Consequences)/ 全局降级 / 安全 / 可观测;ID 用 `ARCH-`/`ADR-`;引用上游 `REQ-`/`ACC-` 不重写。

**④ 测试 lane — `test.md`**

```markdown
---
lane: test
trace:
  upstream:
    - openspec/changes/add-meeting-room-apply-pd/prd.md
    - openspec/changes/add-meeting-room-apply/specs/meeting-room-apply/spec.md
---
# 申请会议室 — 测试

## 1 测试用例
### TC-001  引 ACC-001 / Scenario「成功预订」
### TC-002  引 Scenario「无可用会议室」

## 2 证据(ACC↔TC 对账表)
| ACC | TC | 状态 | 实测值 |
| :-- | :- | :--- | :--- |
| ACC-001 | TC-001 | pass | ... |
```

**起草顺序**:`prd.md(+原型) → architecture.md(若开) → dev.md+spec → test.md`。
每写完一份跑 `./scripts/aiko-validate.sh` 增量验证。**不要积累到最后批量改**。

### 4.5 参考标杆样板

| 档位 | 阶段 | 完整样板 |
| :--- | :--- | :--- |
| s 档 3 lane(已完工) | ready-to-archive | [add-nlp-intent-slot{-pd,,-test}/](../openspec/changes/) — 任务全勾完、test.md 对账表全 pass、review-log 已落,适合学习"完工应该长啥样" |
| m 档 4 lane(开发中) | draft | [nlp-command-intake{-pd,-arch,,-test}/](../openspec/changes/) — pd 入度 3 形成 SSoT 中心,arch / dev / test 三向引用,test.md 仍是骨架,适合学习"全跨角色协作" |

### 4.6 用 AI skill 加速

如果你用 Cursor / Kiro,本仓库提供 4 个 skill:

| skill | 何时用 |
| :--- | :--- |
| `aiko-new-change` | 建新 change(决策树定档 + 包骨架) |
| `aiko-draft-artifact` | 起草任意 lane 文档(整体文档 + 流转守则) |
| `aiko-pd-package` | PD 起草产品 lane(prd.md + 原型,m/l 档专用) |
| `aiko-validate-and-fix` | 跑 flow 校验 + 按错误码自动修 |

调用方式因工具而异(参 `.cursor/skills/<skill>/SKILL.md`)。

## 5. 提交流程(2 min)

```bash
git checkout -b feat/add-meeting-room-apply
git add openspec/changes/add-meeting-room-apply{,-pd,-test}
git commit -m "feat(meeting-room): add 申请会议室意图 (s 档)"
# pre-commit hook 自动跑 flow 校验
git push -u origin feat/add-meeting-room-apply
gh pr create --title "feat(meeting-room): 申请会议室意图" --body "..."
```

GitHub Actions 会自动跑 `./scripts/aiko-validate.sh`,flow 模式拒绝 ERROR/WARNING 通过(只查流转类,不卡内部格式)。

## 6. 归档晋升(change 完成后)

实施完成 + 任务全勾完 + test.md 对账表已生成 + review-log 已记录后,**在 .openspec.yaml 中加 `status: ready-to-archive`**,触发 pre-archive 完整性检查:

```yaml
lane: dev
change-type: s
status: ready-to-archive   # ← 加这一行,Validator 自动跑归档前检查
```

跑校验确认 0 ERROR + 0 WARNING:

```bash
./scripts/aiko-validate.sh
```

或者用环境变量批量启用(适合归档批审):

```bash
AIKO_PRE_ARCHIVE=1 ./scripts/aiko-validate.sh
```

参考 [add-nlp-intent-slot{-pd,,-test}/](../openspec/changes/) 三件套作为"已完工归档候选"的金标准样板:任务全勾完、test.md 对账表全 pass、review-log 留痕、status: ready-to-archive。

确认通过后,用 **group 归档**把同一 feature 的 PD / arch / dev / test 一起晋升:

```bash
openspec archive --group add-meeting-room-apply
```

它会把这一组 lane 一起 merge 进 `openspec/specs/` 基线,并把 change 目录移到 `openspec/changes/archive/`。

## 7. 跨 change 引用图(可选)

任何时候想可视化 change 关系:

```bash
./scripts/build-trace-graph.sh
```

输出 `docs/trace-graph.md`,含 mermaid 图(节点 = change,边 = trace 引用),按档位上色。在 GitHub / VSCode 直接渲染。

## 常见问题

### Q1:我不确定该建几个 change

按 lane 拆,一个 lane = 一个 change 包。规则:

- 一条 lane(pd/arch/dev/test)= 一个 change
- s 档常拆 3 个(pd + dev + test)
- m / l 档拆 4 个(pd + arch + dev + test)
- xs / tech 不建 PD 包

### Q2:flow 模式 WARNING 怎么办?

必须修 **或** 在 `review-log.md` 显式豁免。flow 模式的 WARNING 都是流转类(trace 断链、scenario 缺 fallback、覆盖缺口),理由要充分。CI 会拒绝未处理的 WARNING。

### Q3:我要引用上游 change 的 ID,但 ID 还没定

先用 `trace.upstream` 留路径占位(工作区根相对全路径),实施时再补正文里的上游 ID 引用。Validator 校验文件存在 + 引用闭环,上游 ID 未定时 trace 校验会报 ERROR,这就是该补的信号。

### Q4:Validator 报某条 INFO,我要不要修?

INFO 是提示,不强制修。但**必须**在 review-log 显式备注:接受 / 不接受 / 后续行动。

### Q5:能跳过 Aiko 扩展只跑 OpenSpec 原校验吗?

可以(用于 debug):

```bash
AIKO_OPENSPEC_ENABLED=0 ./scripts/aiko-validate.sh
```

但提交不允许跳过,CI 会强制跑 Aiko flow 校验。

## 速查表

| 我想... | 命令 |
| :--- | :--- |
| 初始化(clone 后) | `./scripts/bootstrap-openspec.sh` |
| 跑 flow 校验 | `./scripts/aiko-validate.sh` |
| 装 pre-commit hook | `./scripts/install-pre-commit-hook.sh` |
| 看完整 issue(含 INFO) | `node tools/openspec-aiko/bin/openspec.js validate <name> --type change --json` |
| 仅启用某流转校验器 | `AIKO_VALIDATORS=matrix,trace ./scripts/aiko-validate.sh` |
| 启用归档前检查 | `AIKO_PRE_ARCHIVE=1 ./scripts/aiko-validate.sh` |
| group 归档晋升 | `openspec archive --group <feat>` |
| 生成引用图 | `./scripts/build-trace-graph.sh` |
| 跑全部测试 | `cd tools/openspec-aiko && npm run test:aiko` |

## 相关文档

- [项目宪法 AGENTS.md](../AGENTS.md)(必读:中文优先 / AI 必须有手动降级 / 不调公网 LLM·API·SaaS / 数据不出企业内网 / 性能预算 / 中文实体 UTF-8 NFC)
- [敏捷分档](agile-tiers.md)(决策树 + lane 级开关)
- [单一事实源](single-source-of-truth.md)(上游只引不重写)
- [总纲 + 全集术语表](master-design.md)(一份读懂全貌)
- [Validator 目录](validator-catalog.md)(flow 模式流转校验器完整规则)
- [集成手册](openspec-ci.md)(本地 + CI 详细)
