---
name: aiko-validate-and-fix
description: 跑 Aiko OpenSpec flow 校验,按错误关键词自动定位修复方法。任何起草 / 修订完成后或 review 前使用,确认 strict 模式 0 ERROR 0 WARNING。flow 模式只守流转(制品齐全 / trace 闭环 / scenario 质量 / 覆盖 / 顺序),关掉格式类(entity-schema / perf-budget)。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI(./tools/openspec-aiko/),config aiko.validation.mode: flow
metadata:
  author: aiko-team
  version: "2.0"
---

# Validate-and-fix 协议(flow 校验)

任何起草 / 修订完成后必须跑一次 Aiko 校验。本 skill 假定项目 config 已开 **flow** 校验:

```yaml
# .openspec/config.yaml 或工作区 config
aiko:
  validation:
    mode: flow
```

flow 模式**关掉**格式类校验(entity-schema 字段、perf-budget predicate 格式),**只守流转类**:

- **matrix 齐全** —— 分档(change-type)对应的 lane / 文件按开关齐全
- **trace 闭环** —— 下游 frontmatter `trace.upstream` 指到真实上游文件,正文引用的上游 ID 真实存在
- **scenario-quality** —— spec.md 的 `#### Scenario:` 写法成立(GIVEN/WHEN/THEN 齐、含 happy + fallback)
- **coverage** —— ACC ↔ TC 对账齐全、REQ/ACC 被下游接住
- **顺序** —— lane 间引用方向正确(下游引上游,不反向、不重写)

> 本 skill 把 flow 校验会报的错误关键词与修复方法整理成查找表。**不再**修 entity-yaml 字段缺失 / predicate 写法 / PlantUML 标记这类格式问题——flow 模式不再报它们。

## 制品模型(v2 / 流转为中心,4 条 lane)

整体是可读 Markdown,几乎不写 entity-yaml(仅 frontmatter 少量 yaml);ID 用 `###` 标题或**加粗**承载。

| lane | 主文件 | 装什么 |
| :--- | :--- | :--- |
| 产品 PD | `prd.md`(+ `prototype/`) | 背景目标 VISION/GOAL · 用户场景 PERSONA/SCEN · 功能需求 REQ-FN/REQ-SEC(优先级 + 验收 → ACC)· 非功能表格 REQ-NFR · 验收门禁 ACC(← REQ,可断言判据 + 例)· 术语 GLOSS · 上线 ROLL/ALERT/SOP;frontmatter `prototype:` 指向完整前端工程 |
| 架构 arch | `architecture.md` | 系统分层 mermaid / 集成拓扑 / 边界 / ADR(Context-Options-Decision-Consequences)/ 降级 / 安全 / 可观测;ID 用 ARCH- / ADR-;**引上游 REQ/ACC 不重写** |
| 开发 dev | `dev.md` + `specs/<capability>/spec.md` | dev.md:方案 / 内部设计 mermaid + 决策(引 ARCH/ADR)/ 任务 `- [ ]`。spec.md:`## ADDED Requirements` + `### Requirement:` + `#### Scenario:` GIVEN/WHEN/THEN,每条 trace 到 REQ/ACC,含 happy + fallback |
| 测试 test | `test.md` | 测试用例 `### TC-*`(引 ACC / scenario)+ 证据 ACC↔TC 对账表(pass / 实测值) |

### 分档(change-type)= lane 级开关

| 档 | 启用的 lane / 文件 |
| :--- | :--- |
| `xs` | 仅 `dev.md` |
| `s` | `prd` + `dev` + `spec` + `test`(原型选填) |
| `tech` | `architecture` + `dev` + `spec` + `test`(**无 PD**) |
| `m` / `l` | 全 lane |

### 包命名与流转

- 包命名:`<feat>-pd` / `<feat>-arch` / `<feat>`(dev) / `<feat>-test`,`groupByNaming` 关联。
- 流转(trace):下游 frontmatter `trace.upstream` 用**工作区根相对全路径**指向上游文件;正文引上游 ID **不重写**。

## 第 1 步:跑校验

### 全部 change(标准用法)

```bash
./scripts/aiko-validate.sh
```

期望:`通过: N / N`,`全部 N 个 change 校验通过`。

### 单个 change 详细输出

```bash
openspec validate <change> --strict
node openspec validate <change> --type change --json
```

`--strict` 把 WARNING 也视为不通过;JSON 输出含 INFO 级提示(strict 模式默认隐藏)。

### 仅跑某类流转校验(debug)

```bash
AIKO_VALIDATORS=matrix ./scripts/aiko-validate.sh
AIKO_VALIDATORS=trace,coverage ./scripts/aiko-validate.sh
AIKO_VALIDATORS=scenario-quality ./scripts/aiko-validate.sh
```

### 确认 flow 模式已生效

```bash
grep -A2 'validation' .openspec/config.yaml   # 期望 mode: flow
```

若误用了 strict-format 模式会冒出 entity-schema / perf-budget 报错——那不是本 skill 的修复范围,先把 config 切回 `mode: flow`。

## 第 2 步:按错误关键词查修复方法(只列 flow 类)

### matrix(制品齐全)—— 分档 lane 开关

| 错误 | 修复 |
| :--- | :--- |
| `档位 X 缺少 lane "Y"` / `必填文件 "Y" 缺失` | 按分档表补齐:xs 只要 `dev.md`;s 要 `prd/dev/spec/test`;tech 要 `architecture/dev/spec/test`(无 PD);m/l 全 lane |
| `档位 X 不应包含 lane "Y"` | 删多余 lane;如确需保留,升档到该 lane 为必填的档(如 tech 想要 PD → 升 m) |
| `spec.md 缺失但 dev.md 已启用` | 在 `specs/<capability>/spec.md` 补 `## ADDED Requirements` + `### Requirement:` + `#### Scenario:` |
| `test.md 缺失但本档要求测试 lane` | 补 `test.md`,至少含 `### TC-*` + ACC↔TC 对账表 |
| `prototype 选填未提供`(s 档) | INFO 级。需要原型则在 `prd.md` frontmatter 加 `prototype: ./prototype/`;不需要可忽略 |

### trace(流转闭环 / 引用真实性)

| 错误 | 修复 |
| :--- | :--- |
| `trace.upstream 指向的上游文件不存在` | frontmatter `trace.upstream` 用**工作区根相对全路径**,例 `changes/<feat>-pd/prd.md`;检查路径拼写 |
| `正文引用上游 ID "..." 在上游文件中找不到` | 该 ID 必须在上游文件以 `### <ID>` 标题或**加粗** `**<ID>**` 形式真实存在;改引用或在上游补定义 |
| `下游重写了上游事实`(顺序违规) | 删正文复写,只保留引上游 ID;事实留在上游 lane(arch 引 REQ/ACC 不重写、dev 引 ARCH/ADR 不重写) |
| `trace.upstream 缺失但本 lane 有上游` | 下游 lane(arch/dev/test)frontmatter 必须有 `trace.upstream` 指到上游主文件 |

### scenario-quality(spec.md 场景质量)

| 错误 | 修复 |
| :--- | :--- |
| `Scenario 缺 GIVEN / WHEN / THEN` | 每条 `#### Scenario:` 补齐三段 `- **GIVEN** ... / **WHEN** ... / **THEN** ...` |
| `Requirement 只有 happy 没有 fallback 场景` | 每条 `### Requirement:` 至少一条正常路径 + 一条 fallback / 异常场景(AI 类必须含降级场景) |
| `Scenario 未 trace 到 REQ / ACC` | 在该 Requirement 或 Scenario 就近标注引用的 `REQ-*` / `ACC-*` ID |
| `spec.md 缺 ## ADDED Requirements` | spec.md 顶层须有 `## ADDED Requirements` 段,下挂 `### Requirement:` |

### coverage(ACC ↔ TC / 上下游接住)

| 错误 | 修复 |
| :--- | :--- |
| `ACC-* 未被任何 TC 覆盖` | 在 `test.md` 加 `### TC-*` 并引该 ACC,补进 ACC↔TC 对账表 |
| `TC-* 引用的 ACC / scenario 不存在` | 修正 TC 引用的 ID,使其指向 prd.md 的 ACC-* 或 spec.md 的 scenario |
| `ACC↔TC 对账表缺行 / 未填 pass 或实测值` | 对账表每行填 `pass` 或实测值;未跑的标注待执行 |
| `REQ / ACC 无下游接住` | 功能 REQ 应被 spec scenario 接住,验收 ACC 应被 TC 接住;补下游或在 review 备注豁免 |

### 顺序(lane 间引用方向)

| 错误 | 修复 |
| :--- | :--- |
| `arch lane 重写了 PD 的 REQ/ACC` | architecture.md 只**引** REQ/ACC,事实留 prd.md |
| `dev lane 重写了架构决策` | dev.md 只**引** ARCH/ADR,决策正文留 architecture.md |
| `test lane 重述验收标准` | test.md 不复述 ACC 正文,只引 ACC ID + 写测法和实测值 |
| `引用方向反向`(上游引下游) | trace 只能下游 → 上游;上游不得 `trace.upstream` 指向下游 |

### 硬约束(不变、勿删 —— flow 模式仍守)

下列是项目级硬约束,**不随 flow 放宽**,缺失时仍报:

| 错误 | 修复 |
| :--- | :--- |
| `AI 类 REQ 缺降级 / fallback` | 该 REQ 必须有"AI 不可用时手动降级"的说明 + 对应 fallback 场景 + ACC 门禁 |
| `验收缺 AI 降级门禁` | `prd.md` ACC 段加一条降级验收(AI 不可用 → 手动模式可用) |
| `出现公网 LLM / API / SaaS 关键词` | 删 openai.com / gpt-4 / claude / anthropic 等;改内网部署模型,数据不出企业内网 |
| `缺性能预算` | REQ-NFR 表格保留性能预算(解析 / 加载 / 统计 / 意图 / 推荐等可断言目标值) |
| `中文未 NFC 归一化` | 用 `text.normalize('NFC')` 处理或编辑器另存为 UTF-8 NFC;人类可读内容中文优先 |

## 第 3 步:严重度处理优先级

```text
ERROR    必修。strict 模式 + CI 会拒绝合并。
WARNING  必修或在 review 显式豁免;strict 模式拒绝合并。
INFO     提示。备注后可接受(如 s 档原型选填未提供)。
```

## 第 4 步:常见组合修复路径

### "新 change 不通过校验"

1. 跑 `./scripts/aiko-validate.sh`
2. 看第一条 ERROR
3. 按上表查修复方法(flow 类:制品齐全 / trace 闭环 / scenario 质量 / 覆盖 / 顺序)
4. 修完重跑,按下一条 ERROR 继续
5. 全部 ERROR 修完后看 WARNING,显式豁免理由(如不修)
6. 最后跑 `openspec validate <change> --strict` 期望通过

### "lane 缺失 / 分档不匹配"

1. 确认包名后缀与 lane 一致:`<feat>-pd` / `<feat>-arch` / `<feat>` / `<feat>-test`
2. 对照分档表补齐该档应有的 lane:
   - xs → 只 `dev.md`
   - s → `prd.md` + `dev.md` + `specs/<cap>/spec.md` + `test.md`(原型选填)
   - tech → `architecture.md` + `dev.md` + `spec.md` + `test.md`(无 PD)
   - m/l → 全 lane
3. `groupByNaming` 会按命名把 4 lane 关联成一组

### "trace 闭环一片红"

通常是路径错或上游 ID 拼写错:

1. 检查下游 frontmatter `trace.upstream`:用**工作区根相对全路径**,例 `changes/<feat>-pd/prd.md`
2. 检查正文引的上游 ID(REQ-FN-* / ACC-* / ARCH-* / ADR-*)在上游文件以 `### <ID>` 或 `**<ID>**` 真实存在
3. 确认方向:下游引上游、不反向、不重写上游正文

### "scenario / coverage 不齐"

1. spec.md:每条 `### Requirement:` 至少 happy + fallback 两类 `#### Scenario:`,GIVEN/WHEN/THEN 齐
2. 每条 scenario 就近 trace 到 REQ / ACC
3. test.md:每条 ACC 至少一个 `### TC-*` 覆盖,ACC↔TC 对账表填 pass / 实测值

## 第 5 步:报告给用户

每次修完应给用户清晰反馈:

```text
✓ Aiko flow 校验完成
  - 修复 ERROR: 3 条(2 条 trace 闭环 / 1 条 scenario 缺 fallback)
  - 接受 INFO: 1 条(s 档原型选填未提供,已备注)
  - 待用户确认: 0 条

下一步建议:
  - <根据 change 进度给建议,如归档:openspec archive --group <feat>>
```

## 归档(全部通过后)

4 lane 一起归档:

```bash
openspec archive --group <feat>
```

会把 4 lane 一起 merge 进 `openspec/specs/`,并把 change 移到 `changes/archive/`。归档前确保 `openspec validate <change> --strict` 全绿、任务 `- [x]` 勾完。

## 反例(AI 必须避免)

❌ **修了一处不跑校验**
✅ 每次修订必须重跑 validate 确认无残留

❌ **按 strict-format 思路去修 entity-yaml 字段 / predicate 格式**
✅ flow 模式不报这些;只修制品齐全 / trace 闭环 / scenario 质量 / 覆盖 / 顺序

❌ **遇到 INFO 级也按 ERROR 处理**
✅ INFO 是提示(如 s 档原型选填未提供),备注后可接受

❌ **吞掉 strict 模式 WARNING**
✅ WARNING 必须修或显式豁免,strict 模式 CI 会拒绝

❌ **修 trace / 顺序错误时把上游正文复写进下游**
✅ 下游只引上游 ID(arch 引 REQ/ACC、dev 引 ARCH/ADR、test 引 ACC),正文事实留上游 lane

## 相关 skill

- `aiko-new-change`:建新 change(4 lane 骨架)
- `aiko-draft-artifact`:起草单个 lane 制品(prd / architecture / dev / spec / test)
- `aiko-pd-package` / `aiko-pd-to-arch` / `aiko-pd-to-dev` / `aiko-pd-to-test`:lane 间流转工作流

## 相关文档

- [项目宪法 AGENTS.md](../../../../AGENTS.md)
- [集成手册](../../../../docs/openspec-ci.md)
