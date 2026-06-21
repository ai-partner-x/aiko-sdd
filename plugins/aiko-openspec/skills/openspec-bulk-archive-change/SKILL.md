---
name: openspec-bulk-archive-change
description: 统一归档:按 group 或命名约定把同一功能的 4 条 lane 包(产品 PD + 架构 arch + 开发 dev/spec + 测试 test)一起归档,支持 review 状态检查(本地/远端)、按 trace 闭环校验、把 4 lane 一起 merge 进 openspec/specs/ 并移入 changes/archive/。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI + config.yaml aiko.archive 配置 + aiko.validation.mode: flow。
metadata:
  author: aiko-team
  version: "2.0"
  generatedBy: "1.3.1"
---

# 统一归档(Group Archive)

把同一功能交付的 4 条 lane 制品包(产品 / 架构 / 开发 / 测试)一次性归档到 `openspec/specs/` + `openspec/changes/archive/`。

## 核心原则

- **本地是执行引擎**:所有生成、校验、流转、归档都在本地处理
- **远端是数据源之一**:可从远端获取 PD 包、获取 review 状态,但逻辑全在本地
- **双模式并存**:本地流转(手动改 status) + 远端流转(sync-status 拉取)
- **以流转为中心**:归档前后都以 `trace.upstream` 闭环为准,而非旧的逐制品 schema 校验

## 制品模型(v2 / 4 条 lane)

每个功能由 4 条 lane 组成,整体是可读 Markdown(几乎不写 entity-yaml,仅 frontmatter 用少量 yaml;ID 用 `###` 标题或加粗承载):

- **产品 lane(PD)**:`prd.md`(VISION/GOAL · PERSONA/SCEN · REQ-FN/REQ-SEC(优先级+验收→ACC) · REQ-NFR 表格 · ACC 门禁 · GLOSS · ROLL/ALERT/SOP)+ `prototype/`(完整前端工程,`prd.md` frontmatter 用 `prototype:` 指向)
- **架构 lane(arch)**:`architecture.md`(系统分层 mermaid / 集成拓扑 / 边界 / ADR(Context-Options-Decision-Consequences)/ 降级 / 安全 / 可观测;ID 用 `ARCH-` / `ADR-`;引上游 REQ/ACC 不重写)
- **开发 lane(dev)**:`dev.md`(方案 / 内部设计 mermaid+决策 引 ARCH/ADR / 任务 `- [ ]`)+ `specs/<capability>/spec.md`(`## ADDED Requirements` + `### Requirement:` + `#### Scenario: GIVEN/WHEN/THEN`,每条 trace REQ/ACC,含 happy+fallback)
- **测试 lane(test)**:`test.md`(`### TC-*` 引 ACC/scenario + ACC↔TC 对账表 pass/实测值)

分档(change-type)= lane 级开关:

| 分档 | 包含 lane |
| --- | --- |
| xs | 仅 dev.md |
| s | prd + dev + spec + test(prototype 选填) |
| tech | architecture + dev + spec + test(无 PD) |
| m / l | 全 4 lane |

包命名:`<feat>-pd` / `<feat>-arch` / `<feat>`(dev) / `<feat>-test`,以 `groupByNaming` 关联。

## 输入

用户对话中提供以下任一形式:

- `/opsx:bulk-archive --group extract-meeting-action-items`
- "帮我把 extract-meeting-action-items 相关的包一起归档"
- "归档全部就绪的 change"

如果用户没指明 group,先列出所有 active change 让用户选。

## Steps

### Step 1:识别关联包

按以下优先级识别同组的 4 lane 包:

1. **group 字段匹配**:读所有 active change 的 `.openspec.yaml`,找 `group` 字段相同的包
2. **命名约定匹配**:按 `<feat>-pd`(产品)/ `<feat>-arch`(架构)/ `<feat>`(开发)/ `<feat>-test`(测试)规则自动关联

```bash
# 列出 active changes
ls openspec/changes/ | grep -v archive
```

对每个 change,读 `.openspec.yaml` 取 `group` / `change-type`(分档)/ `status` 字段,并读各下游包 frontmatter 的 `trace.upstream` 以确认 lane 间指向。

### Step 2:状态检查

读 `openspec/config.yaml` 的 `aiko.archive.requireReview` 配置。

**如果 `requireReview: true`(严格模式)**:

1. 如果 `aiko.status.source == remote` 且 `aiko.status.syncOnArchive == true`:
   - 先调远端 endpoint 拉取最新 status 写入本地 `.openspec.yaml`
2. 检查所有关联包的 `status` 字段:
   - 必须为 `approved` 或 `ready-to-archive` 才允许归档
   - 任何包 status 不满足 → 阻断,列出哪些包未通过

**如果 `requireReview: false`(宽松模式,默认)**:

- 跳过状态检查,显示 WARNING 提示即可
- 用户可通过 `--skip-review` 强制跳过

**状态展示**(按 lane):

```
| lane | 包 | 分档 | Status | 结果 |
| 产品 | extract-meeting-action-items-pd   | s | approved         | ✓ |
| 架构 | extract-meeting-action-items-arch | s | approved         | ✓ |
| 开发 | extract-meeting-action-items      | s | ready-to-archive | ✓ |
| 测试 | extract-meeting-action-items-test | s | in-review        | ✗ 未通过 |
```

### Step 3:flow 校验 + Task 完成度检查

归档前以流转为中心做校验(`aiko.validation.mode: flow`):关掉格式类(entity-schema / perf-budget),守住流转类。

```bash
./scripts/aiko-validate.sh
# 或逐 change 严格校验
openspec validate <change> --strict
```

flow 校验关注:

- **matrix 齐全**:按分档应有的 lane 是否齐(如 m/l 缺 architecture.md → ERROR)
- **trace 闭环**:下游 `trace.upstream` 指向的上游文件存在,正文引用的上游 ID(REQ/ACC/ARCH/ADR)在上游可解析
- **scenario-quality**:`spec.md` 的 `#### Scenario:` 用 GIVEN/WHEN/THEN,含 happy + fallback
- **coverage**:每条 ACC 在 `test.md` 的 ACC↔TC 对账表中有对应 TC
- **顺序**:产品 → 架构 → 开发 → 测试 的上下游顺序成立

有 ERROR 的 lane 不允许归档(除非 `--force`)。

对每个含任务清单(`dev.md` 内 `- [ ]` 或 `tasks.md`)的包,检查未完成 task 数;如有未完成:显示 WARNING + 确认继续。

### Step 4:Merge 4 lane 到 specs/

优先使用 OpenSpec 原生命令一把归档 4 lane:

```bash
openspec archive --group <feat>
```

该命令把同组 4 lane 一起 merge 进 `openspec/specs/`,再移动 changes 到 `changes/archive/`。下面是各 lane 的 merge 语义(`config.yaml` 的 `aiko.archive.merge` 控制):

#### 4.1 开发 lane:Delta merge(strategy: delta)

扫描开发包的 `specs/<capability>/spec.md`:

- 必须含 `## ADDED Requirements` / `## MODIFIED Requirements` / `## REMOVED Requirements` 等 delta 头
- 调用 OpenSpec 原生 `specs-apply` 逻辑合并到 `openspec/specs/<capability>/spec.md`
- 目标目录不存在则先创建

#### 4.2 架构 lane:Append merge(strategy: append)

扫描架构包的 `architecture.md`:

- 按 `ARCH-*` / `ADR-*` ID 追加/替换到 `openspec/specs/architecture.md`(按 ID 去重)
- ADR 的 Context-Options-Decision-Consequences 整段一起搬运,不重写上游 REQ/ACC

#### 4.3 产品 lane:Append merge(strategy: append)

扫描产品包的 `prd.md`:

- 按 `GLOSS-*` ID 追加/替换术语到 `openspec/specs/prd.md`(或集中术语区)
- 按 `ACC-*` ID 追加/替换验收门禁条目(含可断言判据 + 例)到 specs 的验收基线区
- `prototype/` 工程随产品包一并归档,`prd.md` frontmatter 的 `prototype:` 指向保持有效

#### 4.4 测试 lane:Append merge(strategy: append)

扫描测试包的 `test.md`:

- 按 `TC-*` ID 追加/替换用例,并保留 ACC↔TC 对账表(pass/实测值)到 specs 的测试基线区

Append 规则:

- 按 `matchBy: id` 去重:已有同 ID 的条目 → 替换;新 ID → 追加到末尾
- 不存在目标文件 → 创建骨架 + 写入

#### 4.5 缺 lane 的分档

按分档跳过缺失 lane(如 `tech` 无产品 lane、`xs` 仅 dev.md),只对存在的 lane 做 merge,其余只做归档移动。

### Step 5:移动到 archive

`openspec archive --group <feat>` 会自动移动;若手动操作,按 lane 分子目录归档:

```bash
mkdir -p openspec/changes/archive/YYYY-MM-DD-<group>/

mv openspec/changes/<feat>-pd   openspec/changes/archive/YYYY-MM-DD-<group>/pd    # 产品(如存在)
mv openspec/changes/<feat>-arch openspec/changes/archive/YYYY-MM-DD-<group>/arch  # 架构(如存在)
mv openspec/changes/<feat>      openspec/changes/archive/YYYY-MM-DD-<group>/dev    # 开发
mv openspec/changes/<feat>-test openspec/changes/archive/YYYY-MM-DD-<group>/test  # 测试(如存在)
```

如果一个功能拆了多个开发包:

```bash
mv openspec/changes/<feat>-a openspec/changes/archive/YYYY-MM-DD-<group>/dev-a
mv openspec/changes/<feat>-b openspec/changes/archive/YYYY-MM-DD-<group>/dev-b
```

### Step 6:更新所有包的 status

归档后把 archive 中所有 `.openspec.yaml` 的 `status` 改为 `archived`。

### Step 7:显示归档总结

```
## 统一归档完成

**Group:** extract-meeting-action-items
**分档:** s
**归档位置:** openspec/changes/archive/2026-05-18-extract-meeting-action-items/
**包含 lane:**
  - pd/   (产品,prd.md + prototype/)
  - dev/  (开发,dev.md + specs/<capability>/spec.md)
  - test/ (测试,test.md)

**Specs merge:**
  - <capability>/spec.md: + 1 added(delta)
  - prd.md: + 4 terms (GLOSS-MTG-001..004) / + 6 ACC entries(append)
  - test.md: + 6 TC + ACC↔TC 对账(append)

**flow 校验:** trace 闭环 / coverage / scenario-quality 全部通过 (或: 跳过)
**Task 完成度:** 全部完成 (或: 3 incomplete tasks, 用户确认继续)
```

## 配置参考

```yaml
# openspec/config.yaml
aiko:
  validation:
    mode: flow            # flow: 关格式类(entity-schema/perf-budget),守流转类(matrix/trace/scenario-quality/coverage/顺序)
  archive:
    requireReview: true/false
    groupByNaming: true
    merge:
      - source: specs          # 开发 lane:spec.md delta
        target: capabilities
        strategy: delta
      - source: architecture   # 架构 lane:architecture.md 按 ARCH-/ADR- append
        target: architecture
        strategy: append
        matchBy: id
      - source: prd            # 产品 lane:prd.md 按 GLOSS-/ACC- append
        target: prd
        strategy: append
        matchBy: id
      - source: test           # 测试 lane:test.md 按 TC- append + ACC↔TC 对账
        target: test
        strategy: append
        matchBy: id
  status:
    source: local/remote
    endpoint: null
    syncOnArchive: true/false
```

## .openspec.yaml 与下游 trace 字段

```yaml
# 任何制品包的 .openspec.yaml
status: draft                    # draft|in-progress|in-review|approved|rejected|ready-to-archive|archived
status-source: local             # local|remote
status-endpoint: null            # remote 模式时填 aiko-ide API URL
last-synced: null                # 最后一次远端同步时间
group: extract-meeting-action-items  # 统一归档组 ID
change-type: s                   # xs|s|tech|m|l —— lane 级开关(决定该组应有哪些 lane)
```

```yaml
# 下游 lane 文件(architecture.md / dev.md / spec.md / test.md)的 frontmatter
# trace.upstream 用工作区根相对全路径指向上游文件;正文引上游 ID 不重写
trace:
  upstream:
    - openspec/changes/<feat>-pd/prd.md
    - openspec/changes/<feat>-arch/architecture.md
```

## 向后兼容

- 没有 `status` 字段的旧 change → 视为 `draft`
- 没有 `change-type` 字段 → 按存在的 lane 文件推断分档
- 没有 `group` 字段 → 按命名约定自动识别;都没有则当作独立包单独归档
- 没有 `aiko.archive` 配置 → 使用默认值(requireReview: false, groupByNaming: true)
- 旧的逐制品 entity-yaml / `.mdx` 制品(glossary.mdx / acceptance-registry.mdx 等)→ 按新模型归并到对应 lane 的 Markdown(`prd.md` / `architecture.md` / `test.md`),不再单独生成

## Guardrails

- 归档前必须跑 `./scripts/aiko-validate.sh`(`mode: flow`),有 ERROR 的不允许归档(除非 `--force`)
- trace 闭环不成立(下游 `trace.upstream` 指向缺失、引用的上游 ID 解析不到)→ 阻断归档
- Delta merge 失败(格式错误、冲突)→ 阻断归档,提示修复
- archive 目录已存在 → 阻断,提示重命名或清理
- 不自动删除 active change 目录(只做 mv,可回滚)
- 严格模式下缺少状态的包 → 阻断(不猜测状态)

## 硬约束(不变、勿删)

- 中文优先;文本统一中文 NFC 归一化
- AI 必须手动降级(不自动假定能力)
- 不调公网 LLM / API / SaaS;数据不出企业内网
- 性能预算(perf-budget)在 flow 模式下不作格式阻断,但仍是产品/架构约束

## 与 aiko-ide 集成接口(预留)

归档完成后,如 `status-source: remote`:

- 可调远端 API 通知归档完成
- 可推送归档后的 specs/ 快照到远端
- 具体 API 由 aiko-ide 定义,本 skill 只预留 hook 点

## 相关 skill

- `openspec-archive-change`:单包归档(本 skill 的底层原子操作)
- `openspec-sync-specs`:delta spec merge 逻辑
- `aiko-pd-to-arch`:架构 lane 包(architecture.md)
- `aiko-pd-to-test`:测试 lane 包(test.md)
- `aiko-pd-to-dev`:开发 lane 包(dev.md + spec.md,可选编排测试)
- `aiko-validate-and-fix`:归档前 flow 校验

## 相关文档

- [master-design.md §7.4 制品包协作与统一归档](../../../../docs/master-design.md)
- [agile-tiers.md 归档流程](../../../../docs/agile-tiers.md)
- [config.yaml aiko.archive 配置](../../../../openspec/config.yaml)
