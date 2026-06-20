---
name: openspec-bulk-archive-change
description: 统一归档:按 group 或命名约定把 PD + Dev(N个) + Test + Arch 包一起归档,支持 review 状态检查(本地/远端)、delta merge 到 specs/、append merge 到 architecture/requirements/test-baseline。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI + config.yaml aiko.archive 配置。
metadata:
  author: aiko-team
  version: "2.0"
  generatedBy: "1.3.1"
---

# 统一归档(Group Archive)

把同一功能交付的所有制品包(PD + Dev + Test + Arch)一次性归档到 `openspec/specs/` + `openspec/changes/archive/`。

## 核心原则

- **本地是执行引擎**:所有生成、校验、流转、归档都在本地处理
- **远端是数据源之一**:可从远端获取 PD 包、获取 review 状态,但逻辑全在本地
- **双模式并存**:本地流转(手动改 status) + 远端流转(sync-status 拉取)

## 输入

用户对话中提供以下任一形式:

- `/opsx:bulk-archive --group extract-meeting-action-items`
- "帮我把 extract-meeting-action-items 相关的包一起归档"
- "归档全部就绪的 change"

如果用户没指明 group,先列出所有 active change 让用户选。

## Steps

### Step 1:识别关联包

按以下优先级识别同组包:

1. **group 字段匹配**:读所有 active change 的 `.openspec.yaml`,找 `group` 字段相同的包
2. **命名约定匹配**:按 `<feature>-pd` / `<feature>` / `<feature>-test` / `<feature>-arch` 规则自动关联

```bash
# 列出 active changes
ls openspec/changes/ | grep -v archive
```

对每个 change,读 `.openspec.yaml` 取 `group` / `schema` / `status` 字段。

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

**状态展示**:

```
| 包 | Schema | Status | 结果 |
| extract-meeting-action-items-pd | pd-driven | approved | ✓ |
| extract-meeting-action-items | spec-driven-s | ready-to-archive | ✓ |
| extract-meeting-action-items-test | test-driven | in-review | ✗ 未通过 |
```

### Step 3:Task 完成度检查

对每个包中有 `tasks.md` 的,检查未完成 task 数。

如有未完成 task:显示 WARNING + 确认继续。

### Step 4:Merge 到 specs/

按 `config.yaml` 的 `aiko.archive.merge` 配置,逐条执行:

#### 4.1 Delta merge(strategy: delta)

扫描每个 Dev 包的 `specs/<capability>/spec.md`:
- 必须含 `## ADDED Requirements` 等 delta 头
- 调用 OpenSpec 原生 `specs-apply` 逻辑合并到 `openspec/specs/capabilities/<capability>/spec.md`
- 如果 `openspec/specs/capabilities/` 不存在,先创建

#### 4.2 Append merge(strategy: append)

扫描各包中对应子目录:

- `architecture/adr/*.md` → append 到 `openspec/specs/architecture/adr/`(按文件名去重)
- `requirements/glossary.md` → 按 GLOSS-* ID 追加到 `openspec/specs/requirements/glossary.mdx`
- `test-baseline/acceptance-registry.md` → 按 ACC-* ID 追加到 `openspec/specs/test-baseline/acceptance-registry.mdx`

Append 规则:
- 按 `matchBy: id` 去重:已有同 ID 的条目 → 替换;新 ID → 追加到末尾
- 不存在目标文件 → 创建骨架 + 写入

#### 4.3 无 merge 子目录的包

PD 包、测试包如果没有 `specs/` / `architecture/` / `requirements/` / `test-baseline/` 子目录,跳过 merge,只做归档移动。

### Step 5:移动到 archive

```bash
mkdir -p openspec/changes/archive/YYYY-MM-DD-<group>/

# 按角色分子目录归档
mv openspec/changes/<feature>-pd openspec/changes/archive/YYYY-MM-DD-<group>/pd
mv openspec/changes/<feature> openspec/changes/archive/YYYY-MM-DD-<group>/dev
mv openspec/changes/<feature>-test openspec/changes/archive/YYYY-MM-DD-<group>/test
mv openspec/changes/<feature>-arch openspec/changes/archive/YYYY-MM-DD-<group>/arch  # 如存在
```

如果有多个 Dev 包:

```bash
mv openspec/changes/<feature>-a openspec/changes/archive/YYYY-MM-DD-<group>/dev-a
mv openspec/changes/<feature>-b openspec/changes/archive/YYYY-MM-DD-<group>/dev-b
```

### Step 6:更新所有包的 status

归档后把 archive 中所有 `.openspec.yaml` 的 `status` 改为 `archived`。

### Step 7:显示归档总结

```
## 统一归档完成

**Group:** extract-meeting-action-items
**归档位置:** openspec/changes/archive/2026-05-18-extract-meeting-action-items/
**包含:**
  - pd/ (pd-driven, s 档)
  - dev/ (spec-driven-s, s 档)
  - test/ (test-driven, s 档)

**Specs merge:**
  - capabilities/meeting-action-extraction/spec.md: + 1 added
  - requirements/glossary.md: + 4 terms (GLOSS-MTG-001..004)
  - test-baseline/acceptance-registry.md: + 6 ACC entries

**状态检查:** 全部通过 (或: 跳过)
**Task 完成度:** 全部完成 (或: 3 incomplete tasks, 用户确认继续)
```

## 配置参考

```yaml
# openspec/config.yaml
aiko:
  archive:
    requireReview: true/false
    groupByNaming: true
    merge:
      - source: specs
        target: capabilities
        strategy: delta
      - source: architecture
        target: architecture
        strategy: append
        matchBy: id
      - source: requirements
        target: requirements
        strategy: append
        matchBy: id
      - source: test-baseline
        target: test-baseline
        strategy: append
        matchBy: id
  status:
    source: local/remote
    endpoint: null
    syncOnArchive: true/false
```

## .openspec.yaml 状态字段

```yaml
# 任何制品包的 .openspec.yaml
status: draft                    # draft|in-progress|in-review|approved|rejected|ready-to-archive|archived
status-source: local             # local|remote
status-endpoint: null            # remote 模式时填 aiko-ide API URL
last-synced: null                # 最后一次远端同步时间
group: extract-meeting-action-items  # 统一归档组 ID
```

## 向后兼容

- 没有 `status` 字段的旧 change → 视为 `draft`
- 没有 `group` 字段 → 按命名约定自动识别;都没有则当作独立包单独归档
- 没有 `aiko.archive` 配置 → 使用默认值(requireReview: false, groupByNaming: true)

## Guardrails

- 归档前必须跑 `aiko-validate.sh`,有 ERROR 的不允许归档(除非 `--force`)
- Delta merge 失败(格式错误、冲突)→ 阻断归档,提示修复
- archive 目录已存在 → 阻断,提示重命名或清理
- 不自动删除 active change 目录(只做 mv,可回滚)
- 严格模式下缺少状态的包 → 阻断(不猜测状态)

## 与 aiko-ide 集成接口(预留)

归档完成后,如 `status-source: remote`:
- 可调远端 API 通知归档完成
- 可推送归档后的 specs/ 快照到远端
- 具体 API 由 aiko-ide 定义,本 skill 只预留 hook 点

## 相关 skill

- `openspec-archive-change`:单包归档(本 skill 的底层原子操作)
- `openspec-sync-specs`:delta spec merge 逻辑
- `aiko-pd-to-arch`:架构包
- `aiko-pd-to-test`:测试包
- `aiko-pd-to-dev`:开发包(可选编排测试)
- `aiko-validate-and-fix`:归档前校验

## 相关文档

- [master-design.md §7.4 制品包协作与统一归档](../../../../docs/master-design.md)
- [agile-tiers.md 归档流程](../../../../docs/agile-tiers.md)
- [config.yaml aiko.archive 配置](../../../../openspec/config.yaml)
