---
name: aiko-validate-and-fix
description: 跑 Aiko OpenSpec 校验,按错误码自动定位修复方法。任何起草 / 修订完成后或 review 前使用,确认 strict 模式 0 ERROR 0 WARNING。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI(./tools/openspec-aiko/)
metadata:
  author: aiko-team
  version: "1.0"
---

# Validate-and-fix 协议

任何起草 / 修订完成后必须跑一次 Aiko 校验。本 skill 把全部 **16 个 Validator** 的错误码与修复方法整理成查找表。

## 第 1 步:跑校验

### 全部 change(标准用法)

```bash
./scripts/aiko-validate.sh
```

期望:`通过: N / N`,`全部 N 个 change 校验通过`。

### 单个 change 详细输出

```bash
node openspec validate <change-name> --type change --json
openspec aiko validate
```

JSON 格式输出含 INFO 级提示(strict 模式默认隐藏)。

### 仅跑某个 Validator(debug)

```bash
AIKO_VALIDATORS=matrix ./scripts/aiko-validate.sh
AIKO_VALIDATORS=trace,perf-budget ./scripts/aiko-validate.sh
```

### 启用归档前完整性检查

```bash
AIKO_PRE_ARCHIVE=1 ./scripts/aiko-validate.sh
```

仅在 change 临近归档时启用,默认关闭。

## 第 2 步:按错误关键词查修复方法

### 元数据(metadata)类

| 错误 | 修复 |
| :--- | :--- |
| `change-type 字段必填` | 在 `.openspec.yaml` 加 `change-type: <xs/s/tech/m/l>` |
| `change-type 取值非法` | 改为合法值 xs/s/tech/m/l |
| `schema "..." 与 change-type "..." 不一致` | spec-driven-* 后缀必须等于 change-type;改任一即可 |
| `tech 档为工程主导,不应启用 pd-driven` | 删 pd-driven 这个 change,或升档到 m |

### matrix Validator(19×5 矩阵)

| 错误 | 修复 |
| :--- | :--- |
| `档位 X 必填制品 "Y" 缺失` | 按 [docs/agile-tiers.md](../../../../docs/agile-tiers.md) 补 Y.md 文件 |
| `档位 X 不应包含制品 "Y"` | 删 Y.md;如确需保留,升档到 docs/agile-tiers.md 中 Y 为 ●/○ 的档位 |
| `档位 X 的 "Y" 为触发条件式必填` | INFO 级。在 review-log.md 显式记录触发是否成立(成立 / SKIPPED-CONDITIONAL) |

### trace Validator(引用真实性)

| 错误 | 修复 |
| :--- | :--- |
| `引用的上游文件不存在` | 检查路径拼写;路径从项目根算起 `openspec/changes/<change>/file.md` |
| `锚点 ... 在目标文件中找不到` | 在目标文件加 `id: <ID>` 字段或在标题里写 ID |
| `本地 ID ... 在本 change 内任何制品中都未定义` | 在本 change 任一 .md 加 ID 定义,或改为路径引用上游 change |

### entity-schema Validator（YAML 实体块）

| 错误 | 修复 |
| :--- | :--- |
| `未在 entity schema 中定义的字段` | 删字段或改 `openspec/schemas/.../entities/*.yaml` |
| `实体 ID 不匹配任何 entityTypes.idPattern` | 修正 `## ID` 标题前缀 |
| `core 字段缺失或为空` | scale medium/large 时补 tier:core 字段 |
| `PlantUML 字段应含 @startuml` | 写完整 PlantUML 源码 |
| `prototype 对象必须含 src` | `prototype: { src: './path.html' }` 或字符串路径 |
| `PlantUML 缺少 @enduml` / `Mermaid 首行必须是` | `node scripts/lint-diagram-fields.mjs <file>`；Cursor hook 会自动提示 |

### template-entity-schema Validator（template 对齐）

| 错误 | 修复 |
| :--- | :--- |
| `template 实体 ... 字段不一致` | 对齐 `templates/*.mdx` 与 `entities/*.yaml` |
| `template 中尚无 ## ID + yaml` | 迁移 template 为 entity 格式（INFO） |

禁用 template lint:`AIKO_TEMPLATE_LINT=0 ./scripts/aiko-validate.sh`

### ai-constraints Validator(AI 5 类硬约束)

| 错误 | 修复 |
| :--- | :--- |
| `AI 类需求 ... 缺 ai-boundary.fallback` | 加 `ai-boundary: { enabled: true, fallback: AI 不可用时降级到... }` |
| `acceptance 未定义 ACC-*-FALLBACK` | 加一条 ACC-NLP-FALLBACK / ACC-RECOMMEND-FALLBACK 等门禁 |
| `出现公网 LLM/SaaS 关键词 "X"` | 删 X(openai.com / gpt-4 / claude / anthropic 等);改用内网部署模型 |
| `缺 deployment-boundary 或 network != enterprise-internal-only` | 加 `deployment-boundary: { network: enterprise-internal-only }` |
| `缺 DATA-*.isolation: strict` | 在 ai-spec.md DATA-* yaml block 加 `isolation: strict, train-eval-overlap: 0` |

### perf-budget Validator(性能字段)

| 错误 | 修复 |
| :--- | :--- |
| `metric "X" 缺字段: ...` | 5 字段必填:metric / target / unit / measurement / dataset / baseline。unit 对 ratio/accuracy 类可省 |
| `target "X" 不是可断言 predicate` | 改为 `"<= 5000"` / `">= 0.90"` / `"= 0"` / `"= 1.0"` 等形式 |
| `延迟类 metric 命名不规范` | metric 名加 `_ms` / `_seconds` 后缀;target 改成 `<=` |
| `准确率类 metric target 应形如 ">= 0.NN"` | 准确率 target 必须 ">=" 或 "= 1.0",不能 "<=" |
| `项目级硬约束未机器化: X` | INFO/WARNING 级。补对应 metric,或在 review-log 备注豁免理由 |

### ssot Validator(SSoT 防重复)

| 错误 | 修复 |
| :--- | :--- |
| `出现完整 EARS 句式` | 删 SHALL/MUST 句子,改为引用 REQ-* / ACC-* ID。EARS 只在 specs/**/*.md |
| `出现 4 级标题 "#### Scenario:"` | 删场景,改为引用 ACC-* / specs。Scenario 只在 specs/**/*.md |
| `出现"系统 SHALL/MUST"系统视角` | stories 改用户视角("作为...我想...以便..."),系统视角挪到 requirements |
| `出现具体模型品牌` | ai-spec 删品牌名,挪到 adr.md;ai-spec 写"任务定义、IO、评估、护栏" |
| `出现 mermaid 图块` | glossary 删图块,挪到 architecture.md / product-design.md |

### language Validator(中文规范)

| 错误 | 修复 |
| :--- | :--- |
| `含未 UTF-8 NFC 归一化的中文字符` | 用 `text.normalize('NFC')` 处理或编辑器另存为 UTF-8 NFC |
| `中文字符比例约 N%` | INFO 级。补充中文叙述,或在 review-log 显式豁免(如 yaml metadata 密集场景) |
| `中英文/数字间应留半角空格` | 中英文之间补半角空格:`P95 ≤ 5s` 不是 `P95<=5s` |

### pre-archive Validator(归档前完整性)

| 错误 | 修复 |
| :--- | :--- |
| `还有 N 个未完成任务` | tasks.md 全部勾为 `- [x]`,或在 review-log 标 SKIPPED-CONDITIONAL |
| `档位 X 必须提供 test-evidence.md` | m/l 档归档前必填 test-evidence,记录用例 ID + 运行日志 + 覆盖率 |
| `test-evidence.md 内容为空` | 补充实际执行结果(去掉空白后字符数 ≥ 20) |
| `档位 X 建议保留 review-log.md` | 起草 review-log.md(参考 nlp-command-intake-pd/review-log.md) |

## 第 3 步:严重度处理优先级

```text
ERROR    必修。strict 模式 + CI 会拒绝合并。
WARNING  必修或在 review-log 显式豁免;strict 模式拒绝合并
INFO     提示。可在 review-log 备注后接受。
```

## 第 4 步:常见组合修复路径

### "新 change 不通过校验"

1. 跑 `./scripts/aiko-validate.sh`
2. 看第一条 ERROR
3. 按上表查修复方法
4. 修完重跑,按下一条 ERROR 继续
5. 全部 ERROR 修完后看 WARNING,在 review-log 备注豁免理由(如不修)
6. 最后跑 `./scripts/aiko-validate.sh` 期望 `valid`

### "AI 项目硬约束多处缺失"

按主笔制品就近添加(参 aiko-draft-artifact 的硬约束表):

- `acceptance.md`:加 `ACC-NLP-FALLBACK`(AI 降级门禁)
- `ai-spec.md`:加 `deployment-boundary` + `DATA-*.isolation: strict`
- `nfr.md REQ-NFR-SEC-*`:加 `external_llm_call_count: = 0`
- `requirements.md` 的 AI 类 REQ:加 `ai-boundary.fallback`

### "trace 引用一片红"

通常是路径错或 ID 拼写错:

1. 检查 trace 写法:从项目根算 `openspec/changes/<name>/file.md`
2. 检查锚点(`#xxx` 部分)在目标文件中以 `id: xxx` 或 `## xxx:` 形式存在
3. 检查裸 ID(REQ-FN-001 等)在本 change 任一 .md 中有定义

## 第 5 步:报告给用户

每次修完应给用户清晰反馈:

```text
✓ Aiko 校验完成
  - 修复 ERROR: 3 条
  - 接受 INFO: 2 条(已在 review-log.md §2 备注豁免理由)
  - 待用户确认: 0 条

下一步建议:
  - <根据 change 进度给建议>
```

## 反例(AI 必须避免)

❌ **修了一处不跑校验**
✅ 每次修订必须重跑 validate 确认无残留

❌ **遇到 INFO 级也按 ERROR 处理**
✅ INFO 是提示,在 review-log 备注豁免即可,不必修

❌ **吞掉 strict 模式 WARNING**
✅ WARNING 必须修或显式豁免,strict 模式 CI 会拒绝

❌ **修 SSoT 错误时把内容删干净却没引上游 ID**
✅ 删的同时用 trace.upstream 引上游 ID,保持因果链

## 相关 skill

- `aiko-new-change`:建新 change
- `aiko-draft-artifact`:起草单个制品

## 相关文档

- [Validator 目录](../../../../docs/validator-catalog.md)(7 个 Validator 完整规则)
- [集成手册](../../../../docs/openspec-ci.md)
- [项目宪法 AGENTS.md](../../../../AGENTS.md)
