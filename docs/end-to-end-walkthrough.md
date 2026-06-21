# 端到端真实场景流程:从 0 到归档

本文是一份"真实使用日志",记录用 Aiko OpenSpec 工具链(决策树定档 + 4 条 lane 整体可读文档 + flow 模式校验 + group 归档)从 0 起步到归档完整生命周期的真实过程。

读者:**新成员看完应能完全照搬这套流程做自己的 change**。

> 配套样板(都可直接打开看):
> - m 档四 lane(开发中):[report-export-v2{-pd,-arch,,-test}/](../openspec/changes/) — pd / arch / dev+spec / test 四包齐全,trace 互引,适合对照"全跨角色协作长啥样"
> - 本文走的是 **s 档三 lane**(pd + dev+spec + test),把这套结构裁到最小集

---

## 核心心智(先建立)

旧版围绕"19 个制品 × 5 档矩阵"逐件填 entity-yaml;**最新标准(v2)以流转为中心**,三句话先记住:

- **4 条 lane,每条收成一份整体可读 Markdown**:产品 `prd.md`(+`prototype/`)、架构 `architecture.md`、开发 `dev.md`+`specs/<cap>/spec.md`、测试 `test.md`。几乎不写 entity-yaml,只在文件顶部 frontmatter 放少量 yaml。
- **分档 = lane 级开关**:`change-type` 只决定**开哪几条 lane**,不再是逐件勾矩阵。
- **流转 (trace) 才是核心资产**:下游 frontmatter 的 `trace.upstream` 用工作区根相对全路径指向上游文件,正文只**引用上游 ID**(`REQ-*`/`ACC-*`/`ARCH-*`/`ADR-*`),**不重写**上游内容。

校验也随之换成 **flow 模式**:`config.yaml` 里 `aiko.validation.mode: flow` —— 关掉格式类(entity-schema / perf-budget),只守流转类(matrix 制品齐全 / trace 闭环 / scenario-quality / coverage / 顺序)。

## 场景

**用户需求**:"NLP 系统现在能识别工位申请 / 查询 / 取消三个意图,产品想加一个**会议室预订**意图。员工说'帮我订明天下午 2 点的 5 人会议室',系统应该结构化解析后引导用户进入既有会议室申请表单。"

## 第 1 步:档位决策(2 分钟)

按 [docs/agile-tiers.md](agile-tiers.md) 决策树自检:

```text
1. 改动是否影响外部行为?            是(用户能用新意图)→ 不是 tech
2. 是否跨多业务线 / 战略级?           否(NLP 单业务线)→ 不是 l
3. 是否跨子模块 / 调 NFR / 引入新能力? 否(沿用现有 NLP 模型 + NFR)→ 不是 m
4. 1 天内完成且不改 spec?             否(需新 REQ + 测试)→ 不是 xs
5. 默认                              s 档
```

**档位 = `s`**。如果不确定,永远升一档(决策树铁律)。

## 第 2 步:分档 → 决定开哪几条 lane → 建几个 change

分档直接映射成 lane 级开关:

| 档位 | 开的 lane(写哪些文件) |
| :--- | :--- |
| `xs` | 仅 `dev.md` |
| `s` | `prd.md`(+`prototype/` 选填) + `dev.md`+`spec.md` + `test.md` |
| `tech` | `architecture.md` + `dev.md`+`spec.md` + `test.md`(无 PD) |
| `m` / `l` | 全 lane(`prd.md`+原型 + `architecture.md` + `dev.md`+`spec.md` + `test.md`) |

一条 lane = 一个 change 包。**s 档典型 3 个 change**:

| change 名 | lane | schema | 主笔角色 | 主文件 |
| :--- | :--- | :--- | :--- | :--- |
| `add-meeting-room-apply-pd` | 产品 | pd-driven | 产品 | `prd.md`(+`prototype/` 选填) |
| `add-meeting-room-apply` | 开发 | spec-driven | 开发 | `dev.md` + `specs/meeting-room-apply/spec.md` |
| `add-meeting-room-apply-test` | 测试 | test-driven | 测试 | `test.md` |

> 命名约定:`<feat>-pd` / `<feat>-arch` / `<feat>`(dev,无后缀)/ `<feat>-test`。s 档没有 arch 包;m/l 档四个包齐全。

## 第 3 步:建骨架(5 分钟)

每个包只放一个 `.openspec.yaml` 声明 `schema` + `change-type` + `scale`,主文件随后起草。

```bash
# 产品包(pd lane)
mkdir -p openspec/changes/add-meeting-room-apply-pd
cat > openspec/changes/add-meeting-room-apply-pd/.openspec.yaml <<EOF
schema: pd-driven
change-type: s
scale: small
summary: 给 NLP 意图识别新增会议室预订意图(meeting_room_apply)
status: draft
EOF

# 开发包(dev lane,含 specs/<capability>/ 子目录)
mkdir -p openspec/changes/add-meeting-room-apply/specs/meeting-room-apply
cat > openspec/changes/add-meeting-room-apply/.openspec.yaml <<EOF
schema: spec-driven
change-type: s
scale: small
status: draft
EOF

# 测试包(test lane)
mkdir -p openspec/changes/add-meeting-room-apply-test
cat > openspec/changes/add-meeting-room-apply-test/.openspec.yaml <<EOF
schema: test-driven
change-type: s
scale: small
status: draft
EOF
```

跑校验确认骨架合法:

```bash
./scripts/aiko-validate.sh
```

期望:**报缺必填 lane 主文件的 ERROR**(如 `档位 s 缺少 lane 文件 "prd.md"`)— 这是预期信号,告诉你下一步起草什么。matrix 校验器按 `change-type` 检查这一组 lane 是否齐全。

## 第 4 步:产品 lane —— `prd.md`(+ 原型)

s 档产品 lane 收成**一份整体 PRD**,章节用 `###` 标题或加粗承载 ID。本次新增一个意图,只需补功能需求 + 验收门禁两个章节,术语 / 上线沿用上游不重写。

### 4.1 起草 prd.md

```markdown
---
schema: pd-driven
change-type: s
prototype: ./prototype       # 指向完整前端工程(html/react/vue)
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pd/prd.md
---
# 会议室预订意图 PRD

## 3 功能需求

### REQ-FN-NLP-020 会议室预订意图识别   ·优先级 P0   验收→ACC-NLP-MEETING-ROOM
- 识别意图:`meeting_room_apply`
- 抽取实体:`room_size` / `time` / `duration` / `purpose`
- **AI 边界(硬约束必填)**:低置信度/AI 超时时切换到既有会议室申请表单,保留用户输入(对应 `ACC-NLP-MEETING-ROOM-FALLBACK`)

## 5 验收门禁

### ACC-NLP-MEETING-ROOM (←REQ-FN-NLP-020) 意图识别准确率
- 判据:`meeting_room_intent_accuracy >= 0.92`,数据集 `nlp-meeting-room-eval-v1`,样本 200
- 例:输入「帮我订明天下午 2 点的 5 人会议室」→ intent=`meeting_room_apply`

### ACC-NLP-MEETING-ROOM-FALLBACK (←REQ-FN-NLP-020) 降级路径
- 判据:置信度 < 阈值 或 AI 超时 时,回落既有会议室申请表单,保留原始输入,不丢失
```

**流转自检**(取代旧 SSoT 逐件自检):

- ✅ frontmatter `trace.upstream` 用工作区根相对全路径指向上游 `nlp-command-intake-pd/prd.md`
- ✅ 不写 EARS / GIVEN-WHEN-THEN(那归 `specs/<cap>/spec.md`)
- ✅ 不写表名 / API 字段(那归 `dev.md` 内部设计)
- ✅ 不写模型品牌(那归 `architecture.md` 的 `ADR-*`)
- ✅ AI 类需求必含 `*-FALLBACK`(否则 ai-constraints Validator 报 ERROR)

### 4.2 原型 prototype/(选填)

s 档原型选填。若产品要给会议室预订意图一个可点的引导页,就在 `prototype/` 放一个能跑的前端工程(html/react/vue),由 frontmatter 的 `prototype:` 字段指向它。本次复用既有会议室申请表单,原型仅放一张承接示意页(`prototype/index.html`),不强求完整工程。

### 4.3 跑校验

```bash
./scripts/aiko-validate.sh
```

如果报 `引用 ACC 不存在` 或 `AI 需求缺 fallback`,立即修。本次因为复用上游 NFR、且补齐了 `*-FALLBACK`,只剩"下游 lane 文件未起草"的预期 ERROR。

## 第 5 步:开发 lane —— `dev.md` + `specs/<cap>/spec.md`

开发包两份产物:整体 `dev.md`(方案 / 内部设计 / 任务)+ 对外行为契约 `specs/meeting-room-apply/spec.md`。

### 5.1 起草 dev.md(三段,引上游 ID 不重写)

```markdown
---
id: dev-add-meeting-room-apply
schema: spec-driven
change-type: s
language: zh-CN
trace:
  upstream:
    - openspec/changes/add-meeting-room-apply-pd/prd.md
---
# DEV · 会议室预订意图

## 1 方案
落地 PRD 的会议室预订意图能力:在既有 NLP 意图识别管线接入 `meeting_room_apply`
(`REQ-FN-NLP-020`,`ACC-NLP-MEETING-ROOM`),抽取四槽位并复用 NFC 归一化函数。
低置信度/超时按 `ACC-NLP-MEETING-ROOM-FALLBACK` 回落既有会议室申请表单。详细判据见上游,不在此重写。

## 2 内部设计
mermaid 数据流(意图分类 → 槽位抽取 → 置信度门控 → 表单引导/降级)+ 关键决策。
沿用现有 NLP 模型,无新架构决策(s 档不开 arch lane),故无 ARCH-/ADR- 引用。

## 3 任务
- [ ] 3.1 INTENT_LABELS 加 meeting_room_apply
- [ ] 3.2 加 30 条 few-shot 示例
- [ ] 3.3 实现 4 个槽位抽取(room_size/time/duration/purpose)
- [ ] 3.4 复用 NFC 归一化函数(中文实体 UTF-8 NFC,AGENTS.md 硬约束)
- [ ] 3.5 置信度门控 + 降级到既有表单(引 ACC-NLP-MEETING-ROOM-FALLBACK)
- [ ] 3.6 单元 + 集成 + 回归测试(关键:验证不破坏 seat_*)
```

**实施期间**:每完成一项就 `- [ ]` → `- [x]`,供归档前 pre-archive 检查任务全勾。

### 5.2 起草 specs/meeting-room-apply/spec.md(对外行为契约 delta)

`spec.md` 是**对外行为契约 delta**:`## ADDED Requirements` + `### Requirement:` + `#### Scenario:`(GIVEN/WHEN/THEN),每条 trace 上游 `REQ-*`/`ACC-*`,每个 Requirement 至少 1 个 happy + 1 个 fallback。

第一次跑校验时被 **scenario-quality Validator** 抓到:

```text
✗ ERROR: Scenario "不破坏既有 seat_* 意图" 缺 GIVEN
```

这是 Validator 实际抓到的真实问题。补 GIVEN 段:

```markdown
## ADDED Requirements

### Requirement: 识别会议室预订意图   (trace: REQ-FN-NLP-020, ACC-NLP-MEETING-ROOM)

#### Scenario: 完整四槽位结构化解析(happy)
- **GIVEN** 系统已部署 add-meeting-room-apply 改动
- **WHEN** 用户输入「帮我订明天下午 2 点的 5 人会议室开 1 小时,做季度 review」
- **THEN** intent=meeting_room_apply
- **AND** 抽取 room_size=5 / time=明天下午 2 点 / duration=1 小时 / purpose=季度 review

#### Scenario: 低置信度降级到既有表单(fallback)
- **GIVEN** 系统已部署 add-meeting-room-apply 改动
- **WHEN** 用户输入意图模糊且置信度 < 阈值
- **THEN** 回落既有会议室申请表单,保留用户原始输入(ACC-NLP-MEETING-ROOM-FALLBACK)

### Requirement: 不破坏既有 seat_* 意图   (trace: REQ-FN-NLP-020)

#### Scenario: 回归不被误识(fallback/回归)
- **GIVEN** 系统已部署 add-meeting-room-apply 改动     ← 补这一行
- **WHEN** 用户输入「申请明天上午北京大厦 3 人会议工位」
- **THEN** intent=seat_apply(不被误识为 meeting_room_apply)
```

**经验**:回归类 Scenario 也必须有 GIVEN(描述系统已变更状态)。

### 5.3 跑校验

```bash
./scripts/aiko-validate.sh
```

dev-coverage 校验器会检查 `dev.md`/`spec.md` 是否覆盖上游每条 `REQ-*`/`ACC-*`;trace 校验器检查 `trace.upstream` 路径真实存在且引用闭环。补完 GIVEN 后 0 ERROR。

## 第 6 步:测试 lane —— `test.md`

测试包收成**一份整体 `test.md`**:用例段 + 证据对账段。验收判据只信任 PRD 的 `ACC-*`,实现细节只信任 dev 的接口契约,引用上游 ID 不重写。

### 6.1 测试用例段(### TC-*)

```markdown
---
id: test-add-meeting-room-apply
schema: test-driven
change-type: s
language: zh-CN
trace:
  upstream:
    - openspec/changes/add-meeting-room-apply-pd/prd.md
    - openspec/changes/add-meeting-room-apply/specs/meeting-room-apply/spec.md
---
# 测试 · 会议室预订意图

## 1 测试用例

### TC-MR-101 完整四槽位(happy)
- trace: ACC-NLP-MEETING-ROOM / Scenario「完整四槽位结构化解析」
- 步骤:输入「帮我订明天下午 2 点的 5 人会议室开 1 小时,做季度 review」
  → 预期 intent=meeting_room_apply 且四槽位齐全

### TC-MR-102 多轮补槽(happy)
- trace: ACC-NLP-MEETING-ROOM / Scenario「完整四槽位结构化解析」

### TC-MR-103 低置信度降级(fallback)
- trace: ACC-NLP-MEETING-ROOM-FALLBACK / Scenario「低置信度降级到既有表单」

### TC-MR-104 AI 超时降级(fallback)
- trace: ACC-NLP-MEETING-ROOM-FALLBACK

### TC-MR-105 回归不破坏 seat_*(回归)
- trace: Scenario「回归不被误识」
- 步骤:跑 seat-eval-v1,验证 seat_* 三类准确率不下降
```

5 个 TC:2 happy(完整 / 多轮)+ 2 fallback(低置信度 / AI 超时)+ 1 回归(不破坏 seat_*)。每个 TC 通过 trace 引用对应 `ACC-*` 或 spec scenario。

### 6.2 测试证据段(ACC ↔ TC 对账表,实施完成后填)

实施完成、跑通真实测试后,在同一份 `test.md` 里把每条验收门禁与用例对账,记录结果 / 实测值 / 证据:

```markdown
## 2 测试证据

> ACC ↔ TC 对账:每条验收门禁均由用例覆盖并通过,实测值满足 PRD 阈值。

| ACC | TC | 结果 | 实测值 | 证据 |
|---|---|---|---|---|
| ACC-NLP-MEETING-ROOM | TC-MR-101 | pass | accuracy=0.94(阈值 ≥ 0.92);四槽位齐全 | reports/e2e/mr_full_entities.log |
| ACC-NLP-MEETING-ROOM | TC-MR-102 | pass | 多轮补槽后四槽位齐全 | reports/e2e/mr_multiturn.log |
| ACC-NLP-MEETING-ROOM-FALLBACK | TC-MR-103 | pass | 低置信度回落既有表单,保留输入 | reports/e2e/mr_low_conf_fallback.log |
| ACC-NLP-MEETING-ROOM-FALLBACK | TC-MR-104 | pass | AI 超时回落既有表单 | reports/resilience/mr_timeout.log |
| (回归) | TC-MR-105 | pass | seat_* 三类准确率不下降(反而轻微提升) | reports/e2e/seat_regression.log |
```

**关键证据**:**TC-MR-105 回归** —— 跑 seat-eval-v1,验证 seat_* 三类**不下降**。这是新意图加入时最容易踩坑的地方。本次结果 seat_* 反而轻微提升(few-shot 拓宽了模型对申请类意图的理解)。

## 第 7 步:归档准备

### 7.1 加 status: ready-to-archive

任务全勾完、`test.md` 对账表全 pass 后,在每个包的 `.openspec.yaml` 加一行,触发 pre-archive 完整性检查:

```yaml
schema: pd-driven
change-type: s
scale: small
status: ready-to-archive   # ← 加这一行,pre-archive Validator 自动启用
```

3 个包(pd / dev / test)都加。

### 7.2 跑全套 flow 校验

```bash
./scripts/aiko-validate.sh
```

期望输出:

```text
[aiko-validate] mode: flow
[aiko-validate] === validate: add-meeting-room-apply ===
Change 'add-meeting-room-apply' is valid

[aiko-validate] === validate: add-meeting-room-apply-pd ===
Change 'add-meeting-room-apply-pd' is valid

[aiko-validate] === validate: add-meeting-room-apply-test ===
Change 'add-meeting-room-apply-test' is valid
...
[aiko-validate OK] 全部 change 校验通过。
```

flow 模式流转类校验器全过(0 ERROR / 0 WARNING),pre-archive 也跑通(任务全勾、`test.md` 对账表非空、`trace.upstream` 闭环)。

> 也可用环境变量批量启用归档前检查:`AIKO_PRE_ARCHIVE=1 ./scripts/aiko-validate.sh`。

### 7.3 生成 trace graph 给 PR review 看

```bash
./scripts/build-trace-graph.sh
```

打开 `docs/trace-graph.md` 看 mermaid 图,3 个 change 节点 + 互相引用边(test → pd+dev,dev → pd),直观可见。

### 7.4 提交

```bash
git checkout -b feat/add-meeting-room-apply
git add openspec/changes/add-meeting-room-apply{,-pd,-test}
git commit -m "feat(meeting-room): 申请会议室意图 (s 档完工待归档)"
git push -u origin feat/add-meeting-room-apply
gh pr create --title "feat(meeting-room): NLP 会议室预订意图(s 档)" --body "..."
```

pre-commit hook 自动跑 flow 校验,GitHub Actions CI 也会跑同一脚本(`./scripts/aiko-validate.sh`)。

### 7.5 group 归档晋升

PR 合入后,用 **group 归档**把同一 feature 的 pd / dev / test 一起晋升:

```bash
openspec archive --group add-meeting-room-apply
```

它按命名(`*-pd` / `*-test` / 无后缀 dev)自动识别这一组关联包,并把各 lane merge 进 `openspec/specs/` 基线:

| lane(来源) | merge 进的基线目录 |
| :--- | :--- |
| 架构 `architecture.md` | `specs/architecture` |
| 开发 `specs/<cap>/spec.md` | `specs/capabilities`(delta 合并) |
| 产品 `prd.md` | `specs/requirements` |
| 测试 `test.md` | `specs/test-baseline` |

归档后把 change 目录移到 `openspec/changes/archive/`。本次 s 档无 arch lane,只 merge 产品 / 开发 / 测试三条。

## 整个流程统计

| 阶段 | 工作量 |
| :--- | :--- |
| 1. 档位决策 | 2 min |
| 2-3. 分档 + 建骨架 | 5 min |
| 4. 产品 lane(prd.md + 原型选填) | 30 min |
| 5. 开发 lane(dev.md + spec.md) | 45 min |
| 6. 测试 lane(test.md 用例段) | 20 min |
| 7. 真实编码 + 跑测试(本场景模拟) | 1-2 周 |
| 8. test.md 证据对账段填实测 | 30 min |
| 9. 归档准备 + flow 校验 + PR + group 归档 | 15 min |
| **合计文档时间** | **~2.5 小时** |

> 这个时间是写 lane 文档的时间,不含真实编码 + 测试运行 + 灰度。
> 文档阶段花 2 小时,在 1-3 周开发期内是非常划算的"前置投资"——
> 后续每次 review / 跨角色协作都能引 ID 而非靠口头沟通。

## 真实落地验证(Level 1 实测)

为了证明工具链不只是"写文档",团队真实用 Python 实现了 NLP 槽位抽取的最小 demo:

- 代码:[examples/nlp-slot-demo/aiko_nlp_slot/slot_extractor.py](../examples/nlp-slot-demo/aiko_nlp_slot/slot_extractor.py)
- 测试:13 个 pytest 用例,**直接对应** `spec.md` 的各 Scenario + NFC 硬约束
- benchmark:30 条数据集,实测准确率 1.0(target ≥ 0.92)
- 运行环境:Python 3.14.3 + pytest 9.0.3,3 次连跑无 flaky

复现命令:

```bash
cd examples/nlp-slot-demo
python3 -m venv .venv
.venv/bin/pip install -e '.[dev]'
.venv/bin/pytest                  # → 13 passed in 0.01s
.venv/bin/python -m benchmarks    # → accuracy 1.0,VERDICT: PASS
```

实测结果**反向回填**到测试 lane 的 `test.md` 证据对账段,形成真闭环:

```text
spec.md(Scenario: GIVEN/WHEN/THEN)
  ↓ 一对一映射
真测试类(TestStandardName / TestAliasName / TestLowConfidenceFallback / ...)
  ↓ pytest 跑通
test.md 证据对账表(每条 ACC ↔ TC pass + 实测值)
  ↓ status: ready-to-archive
group 归档候选
```

**这是工具链最重要的价值**:Validator 抓到的不是"写得是不是漂亮",而是"spec → code → test 链条是否对齐"。

## Validator 在过程中的作用(flow 模式实测)

本次端到端跑下来,flow 模式校验器实际**抓到 1 个真实问题、防住若干潜在问题**:

| Validator | 实际触发 | 产生价值 |
| :--- | :--- | :--- |
| matrix | 起草过程中提示档位缺必填 lane 文件(prd.md/dev.md/test.md) | 防止漏 lane |
| trace | 第一次写 `trace.upstream` 路径错被抓 | 防止悬空引用,守流转闭环 |
| ai-constraints | 提示 AI 需求必含 `ACC-*-FALLBACK` | AI 硬约束守门 |
| nfr-acceptance-coverage | 0 误报(沿用上游 NFR) | — |
| ssot | 起草 prd 时差点写"系统 SHALL" 被抓(那归 spec.md) | 上游只引不重写 |
| dev-coverage | 检查 dev.md/spec.md 覆盖上游每条 REQ/ACC | 防止开发漏接需求 |
| **scenario-quality** | **抓到 1 个 Scenario 缺 GIVEN** | 强制 Gherkin 完整性 |
| id-uniqueness | 0 误报 | — |
| language | 中文 NFC 自检 | 与既有 demo 复用现成归一化函数 |
| pre-archive | 加 status: ready-to-archive 后自动校验任务全勾 / test.md 对账非空 / trace 闭环 | 归档守门 |

> flow 模式关掉的格式类校验器(entity-schema / perf-budget / template-entity-schema)本次不参与 —— 这正是新标准"守流转、不卡格式"的体现。

## 几条经验

### 1. 起草顺序很重要

`prd.md(+原型) → architecture.md(若开) → dev.md+spec.md → test.md`。**不要并行写**,因为下游 frontmatter 指向上游、正文引上游 ID,上游变了下游全要改。

### 2. 每写完一份 lane 文档立即跑校验

```bash
./scripts/aiko-validate.sh
```

不要等全部写完再跑——上游 ID 命名变化会牵动多个下游 lane,**积累修复成本指数增加**。

### 3. 选填 lane / 选填件要留痕

s 档原型选填、arch lane 不开。本次都跳过,但**在 dev.md / PR 描述里显式记录理由**(沿用现有 NLP 模型,无新架构决策)。否则 review 时会被反复问"为什么没写架构"。

### 4. 回归用例是新增意图必备

加新功能不是只验证新功能 work,**还要验证旧功能不被破坏**。TC-MR-105 用 seat-eval-v1 重跑就是这个目的,证据对账段必须留实测值。

### 5. trace 是真正的"工作流引擎"

`trace.upstream` 路径 + 正文 ID 引用 = 团队协作的电子契约。下游不能拍脑袋引 ID,上游不能随便改 ID —— 这就是以流转为中心落地的机器化方式。flow 模式抓的就是这条链是否闭环。

## 与 m 档样板的对比

| 维度 | 本场景(s 档) | report-export-v2(m 档) |
| :--- | :--- | :--- |
| change / lane 数 | 3(pd + dev + test) | 4(多 arch lane) |
| lane 文档 | prd + dev/spec + test | prd+原型 + architecture + dev/spec + test |
| 起草时间 | 2.5 小时 | 1-2 周 |
| 跨角色 review | 1 次合并 review | 4 次分阶段 review |
| 适用 | 单 capability 小特性 | 跨子模块 / 含 NFR 调整 / 新架构决策 |

档位**不是越大越好**。s 档之所以快,是因为只开了"必开的"lane。如果你判断成 m 档却实际是 s 档,你会浪费一周写不必要的 `architecture.md` / 完整原型工程。

## 如果出错了怎么办

任何 Validator ERROR 都按 [docs/validator-catalog.md](validator-catalog.md) 查表修。flow 模式下最常见 3 类:

1. **trace 引用不存在 / 断链**:检查 `trace.upstream` 路径拼写,从工作区根算起;补正文里的上游 ID 引用
2. **AI 类需求缺 fallback**:在 PRD 加 `ACC-*-FALLBACK`,在 spec.md 加对应 fallback Scenario
3. **scenario 缺 GIVEN/WHEN/THEN**:补完 Gherkin 三段(含回归类 Scenario 的 GIVEN)

如果 Validator 误报,在 PR 描述 / dev.md 显式备注豁免理由。flow 模式的 WARNING 都是流转类(trace 断链、scenario 缺 fallback、覆盖缺口),理由要充分,CI 会拒绝未处理的 WARNING。

---

## 相关文档

- [项目宪法 AGENTS.md](../AGENTS.md)(必读:中文优先 / AI 必须有手动降级 / 不调公网 LLM·API·SaaS / 数据不出企业内网 / 性能预算 / 中文实体 UTF-8 NFC)
- [敏捷分档](agile-tiers.md)(决策树 + lane 级开关)
- [单一事实源](single-source-of-truth.md)(上游只引不重写)
- [总纲 + 全集术语表](master-design.md)(一份读懂全貌)
- [Validator 目录](validator-catalog.md)(flow 模式流转校验器完整规则)
- [快速上手](quickstart.md)(30 分钟从 0 上手)
- 配套 skill:[.cursor/skills/aiko-*](../.cursor/skills/)(AI 起草引导)
