# 端到端真实场景流程:从 0 到归档

本文是一份"真实使用日志",记录用 Aiko OpenSpec 工具链(决策树 + skills + 11 个 Validator + 4 个角色 schema + pre-archive)从 0 起步到归档完整生命周期的真实过程。

读者:**新成员看完应能完全照搬这套流程做自己的 change**。

> 配套样板(都已 ready-to-archive,可直接打开看):
> - s 档:[add-meeting-room-apply{-pd,,-test}/](../openspec/changes/) — **本文走通的 change**
> - s 档第二例:[add-nlp-intent-slot{-pd,,-test}/](../openspec/changes/)
> - m 档:[nlp-command-intake{-pd,-arch,,-test}/](../openspec/changes/)

---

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

## 第 2 步:决定建几个 change

s 档典型 3 个 change:

| change | schema | 主笔 |
| :--- | :--- | :--- |
| `add-meeting-room-apply-pd` | pd-driven | 产品 |
| `add-meeting-room-apply` | spec-driven-s | 开发 |
| `add-meeting-room-apply-test` | test-driven | 测试 |

## 第 3 步:建骨架(5 分钟)

```bash
mkdir -p openspec/changes/add-meeting-room-apply-pd
cat > openspec/changes/add-meeting-room-apply-pd/.openspec.yaml <<EOF
schema: pd-driven
change-type: s
scale: small
summary: 给 NLP 意图识别新增会议室预订意图(meeting_room_apply)
EOF

# 同样建 add-meeting-room-apply 和 add-meeting-room-apply-test
```

跑校验确认骨架合法:

```bash
./scripts/aiko-validate.sh
```

期望:**报缺必填件 ERROR**(如 `档位 s 必填制品 "requirements" 缺失`)— 这是预期信号,告诉你下一步起草什么。

## 第 4 步:PD 包(产品视角)

按 s 档矩阵,PD 包必填 `requirements + acceptance`,选填 `glossary`(本次跳过,无新术语)。

### 4.1 起草 requirements.md

只回答"系统应做什么":

```markdown
## REQ-FN-NLP-020:会议室预订意图识别

```yaml
id: REQ-FN-NLP-020
category: functional
priority: P0
business-rules:
  - 识别意图:meeting_room_apply
  - 抽取实体:room_size / time / duration / purpose
ai-boundary:
  enabled: true
  fallback: 切换到既有会议室申请表单,保留用户输入  # ← AI 硬约束必填
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pd/requirements.mdx#REQ-FN-NLP-001
\\`\\`\\`
```

**SSoT 自检**:

- ✅ 不写 EARS / GIVEN-WHEN-THEN(那归 specs)
- ✅ 不写表名 / API 字段(那归 design)
- ✅ 不写模型品牌(那归 adr.md)

### 4.2 起草 acceptance.md

只写 predicate 与数据集,不重述需求叙述:

```yaml
id: ACC-NLP-MEETING-ROOM
type: accuracy
metric: meeting_room_intent_accuracy
target: ">= 0.92"
dataset: nlp-meeting-room-eval-v1
sample-size: 200
```

**AI 硬约束**:必含 ACC-NLP-MEETING-ROOM-FALLBACK(否则 ai-constraints Validator 报 ERROR)。

### 4.3 跑校验

```bash
./scripts/aiko-validate.sh
```

如果报 WARNING `NFR 缺 acceptance` 或 ERROR `引用 ACC 不存在`(nfr-acceptance-coverage Validator),立即修。本次因为复用上游 nfr.md 不报错,跳过。

### 4.4 PD 包 review-log.md

显式记录:

- 档位决策(决策树第几条命中)
- s 档矩阵下哪些制品 SKIPPED-CONDITIONAL / SKIPPED-OPTIONAL(nfr / ai-spec / adr / glossary 都跳过,各有理由)
- AI 硬约束自检 5 项

## 第 5 步:开发包(spec + tasks)

### 5.1 起草 specs/<capability>/spec.md

EARS + Gherkin 三段。**第一次跑校验时被 scenario-quality Validator 抓到**:

```text
✗ ERROR: Scenario "不破坏既有 seat_* 意图" 缺 GIVEN
```

这是 Validator 实际抓到的真实问题。补 GIVEN 段:

```markdown
#### Scenario: 不破坏既有 seat_* 意图

- **GIVEN** 系统已部署 add-meeting-room-apply 改动     ← 补这一行
- **WHEN** 用户输入 "申请明天上午北京大厦 3 人会议工位"
- **THEN** intent="seat_apply"(不被误识为 meeting_room_apply)
```

**经验**:回归类 Scenario 也必须有 GIVEN(描述系统已变更状态)。

### 5.2 起草 tasks.md

按主流程依赖排序:

```markdown
## 1. 实现
- [ ] 1.1 INTENT_LABELS 加 meeting_room_apply
- [ ] 1.2 加 30 条 few-shot 示例
- [ ] 1.3 实现 4 个槽位抽取
- [ ] 1.4 复用 NFC 归一化函数

## 2. 验证
- [ ] 2.1 单元测试
- [ ] 2.2 集成测试
- [ ] 2.3 回归测试(关键!验证不破坏 seat_*)
...
```

**实施期间**:每完成一项就 `- [ ]` → `- [x]`。

### 5.3 起草 proposal.md + review-log

proposal:Why / What / Impact / 硬约束自检 / 升档触发自检。
review-log:实施期间发现的 Validator 抓到的问题 + 决策。

## 第 6 步:测试包

### 6.1 test-cases.md

5 个 TC:2 happy(完整 / 多轮)+ 2 fallback(低置信度 / AI 超时)+ 1 回归(不破坏 seat_*)。每个 TC 通过 trace.upstream 引用对应 ACC。

### 6.2 test-evidence.md(实施完成后填)

每个 TC 对应一个 EV(实测),含 ci-run-id / trace_id / duration_ms / verdict:

```yaml
id: EV-MR-101
status: pass
related-tc: TC-MR-101
related-acc: ACC-NLP-MEETING-ROOM
runner: pytest tests/integration/test_meeting_room_intent.py::test_full_entities
ci-run-id: ci-run-9901
input: 帮我订明天下午 2 点的 5 人会议室开 1 小时,做季度 review
output:
  intent: meeting_room_apply
  entities:
    room_size: 5
    time: 明天下午 2 点
    duration: 1 小时
    purpose: 季度 review
  confidence: 0.91
verdict: pass
duration_ms: 2140
trace_id: trace-aiko-mr-1ab3c4
```

**关键 EV**:**EV-MR-105 回归** — 跑 seat-eval-v1,验证 seat_* 三类**不下降**。这是新意图加入时最容易踩坑的地方。本次结果 seat_* 反而轻微提升(few-shot 拓宽了模型对申请类意图的理解)。

## 第 7 步:归档准备

### 7.1 加 status: ready-to-archive

```yaml
schema: pd-driven
change-type: s
scale: small
status: ready-to-archive   # ← 加这一行,pre-archive Validator 自动启用
```

3 个 change 都加。

### 7.2 跑全套校验

```bash
./scripts/aiko-validate.sh
```

期望输出:

```text
[aiko-validate] === validate: add-meeting-room-apply ===
Change 'add-meeting-room-apply' is valid

[aiko-validate] === validate: add-meeting-room-apply-pd ===
Change 'add-meeting-room-apply-pd' is valid

[aiko-validate] === validate: add-meeting-room-apply-test ===
Change 'add-meeting-room-apply-test' is valid
...
通过: 10 / 10
全部 10 个 change 校验通过。
```

11 个 Validator 全过(strict 模式 0 ERROR / 0 WARNING),pre-archive 也跑通(tasks 全勾、test-evidence 非空、review-log 存在)。

### 7.3 生成 trace graph 给 PR review 看

```bash
./scripts/build-trace-graph.sh
```

打开 `docs/trace-graph.md` 看 mermaid 图,3 个 change 节点 + 互相引用边,直观可见。

### 7.4 提交

```bash
git checkout -b feat/add-meeting-room-apply
git add openspec/changes/add-meeting-room-apply{,-pd,-test}
git commit -m "feat(meeting-room): 申请会议室意图 (s 档完工归档)"
git push -u origin feat/add-meeting-room-apply
gh pr create --title "feat(meeting-room): NLP 会议室预订意图(s 档)" --body "..."
```

pre-commit hook 自动跑校验,GitHub Actions CI 也会跑同一脚本。

## 整个流程统计

| 阶段 | 工作量 |
| :--- | :--- |
| 1. 档位决策 | 2 min |
| 2. 建骨架 | 5 min |
| 3. PD 包(requirements + acceptance + review-log) | 30 min |
| 4. 开发包(proposal + specs + tasks + review-log) | 45 min |
| 5. 测试包(test-cases + review-log) | 20 min |
| 6. 真实编码 + 跑测试(本场景模拟) | 1-2 周 |
| 7. test-evidence 填实测 | 30 min |
| 8. 归档准备 + 校验 + PR | 15 min |
| **合计文档时间** | **~2.5 小时** |

> 这个时间是写 spec 的时间,不含真实编码 + 测试运行 + 灰度。
> spec 阶段花 2 小时,在 1-3 周开发期内是非常划算的"前置投资"——
> 后续每次 review / 跨角色协作都能引 ID 而非靠口头沟通。

## 真实落地验证(Level 1 实测)

为了证明工具链不只是"写文档",团队真实用 Python 实现了 add-nlp-intent-slot 的最小 demo:

- 代码:[examples/nlp-slot-demo/aiko_nlp_slot/slot_extractor.py](../examples/nlp-slot-demo/aiko_nlp_slot/slot_extractor.py)
- 测试:13 个 pytest 用例,**直接对应** spec 的 3 个 Scenario + NFC 硬约束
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

实测结果**反向回填**到 [add-nlp-intent-slot-test/test-evidence.md](../openspec/changes/add-nlp-intent-slot-test/test-evidence.mdx),形成真闭环:

```text
spec(EARS Scenario)
  ↓ 一对一映射
真测试类(TestStandardName / TestAliasName / TestLowConfidenceFallback / ...)
  ↓ pytest 跑通
真 EV(EV-NLP-101..104 + EV-ACC-AGGREGATE)
  ↓ status: ready-to-archive
归档候选
```

**这是工具链最重要的价值**:Validator 抓到的不是"写得是不是漂亮",而是"spec → code → test 链条是否对齐"。

## Validator 在过程中的作用(实测)

本次端到端跑下来,Validator 实际**抓到 1 个真实问题、防住若干潜在问题**:

| Validator | 实际触发 | 产生价值 |
| :--- | :--- | :--- |
| matrix | 起草过程中提示档位必填件未起草 | 防止漏件 |
| trace | 第一次写 trace.upstream 路径错被抓 | 防止悬空引用 |
| ai-constraints | 提示 acceptance 必含 *-FALLBACK | AI 硬约束守门 |
| nfr-acceptance-coverage | 0 误报(沿用上游 NFR) | — |
| ssot | 起草 stories 时差点写"系统 SHALL" 被抓 | SSoT 守门 |
| **scenario-quality** | **抓到 1 个 Scenario 缺 GIVEN** | 强制 Gherkin 完整性 |
| id-uniqueness | 0 误报 | — |
| pre-archive | 加 status: ready-to-archive 后自动校验 tasks 全勾 / test-evidence 非空 / review-log 存在 | 归档守门 |
| language | 中文 NFC 自检 | 与 add-nlp-intent-slot 复用现成函数 |

## 几条经验

### 1. 起草顺序很重要

PD → 开发 → 测试。**不要并行写**,因为下游引上游 ID,上游变了下游全要改。

### 2. 每写完一份制品立即跑校验

```bash
./scripts/aiko-validate.sh
```

不要等全部写完再跑——上游 ID 命名变化会牵动多个下游件,**积累修复成本指数增加**。

### 3. SKIPPED-CONDITIONAL / SKIPPED-OPTIONAL 必须留痕

s 档 nfr / ai-spec / adr 都是 ⚡ 触发条件式。本次都跳过,但**每个跳过的件都在 review-log §1.3 显式记录理由**。
否则 review 时会被反复问"为什么没写 nfr"。

### 4. 回归 EV 是新增意图必备

加新功能不是只验证新功能 work,**还要验证旧功能不被破坏**。EV-MR-105 用 seat-eval-v1 重跑就是这个目的。

### 5. trace 是真正的"工作流引擎"

Validator 抓的引用真实性 = 团队协作的电子契约。下游不能拍脑袋引 ID,上游不能随便改 ID — 这就是 SSoT 落地的机器化方式。

## 与 m 档样板的对比

| 维度 | 本场景(s 档) | nlp-command-intake(m 档) |
| :--- | :--- | :--- |
| change 数 | 3 | 4(多 arch 包) |
| 制品总数 | 6-7 件 | 18-20 件 |
| 起草时间 | 2.5 小时 | 1-2 周 |
| 跨角色 review | 1 次合并 review | 4 次分阶段 review |
| 适用 | 单 capability 小特性 | 跨子模块 / 含 NFR 调整 |

档位**不是越大越好**。s 档之所以快,是因为只动了"必动的"。如果你判断成 m 档却实际是 s 档,你会浪费一周写不必要的 vision / stories / rollout。

## 如果出错了怎么办

任何 Validator ERROR 都按 [docs/validator-catalog.md](validator-catalog.md) 查表修。最常见 3 类:

1. **trace 引用不存在**:检查路径拼写,从项目根算起
2. **AI 类需求缺 fallback**:加 `ai-boundary.fallback: ...`
3. **scenario 缺 GIVEN/WHEN/THEN**:补完 Gherkin 三段

如果 Validator 误报,在 `review-log.md` 显式备注豁免理由(参 nlp-command-intake-pd/review-log.md §2)。

---

## 相关文档

- [项目宪法 AGENTS.md](../AGENTS.md)
- [敏捷分档](agile-tiers.md)(决策树 + 19×5 矩阵)
- [单一事实源](single-source-of-truth.md)(每个事实只在一处)
- [Validator 目录](validator-catalog.md)(11 个 Validator 完整规则)
- [快速上手](quickstart.md)(30 分钟从 0 上手)
- 配套 skill:[.cursor/skills/aiko-*](../.cursor/skills/)(AI 起草引导)
