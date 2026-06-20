---
name: /opsx-bulk-archive
id: opsx-bulk-archive
category: Workflow
description: 统一归档:按 group 把 PD/Dev/Test/Arch 包一起归档,支持状态检查(本地/远端)
---

统一归档同一功能的所有制品包。

**Input**: 可选 `--group <name>` 指定归档组。如未指定,自动识别或提示选择。

**Flags**:
- `--group <name>`:指定归档组 ID
- `--skip-review`:跳过 status 检查(宽松模式下默认跳过)
- `--force`:跳过 validate + status 检查(不推荐)
- `--dry-run`:只显示会做什么,不实际执行

**Steps**

1. **识别关联包**

   按 `group` 字段或命名约定(`*-pd` / `*-test` / `*-arch`)识别同组 change。

   ```bash
   # 读每个 active change 的 .openspec.yaml
   for dir in openspec/changes/*/; do
     cat "$dir/.openspec.yaml"  # 取 group / status / schema
   done
   ```

   用 **AskUserQuestion** 确认关联包列表。

2. **状态检查**

   读 `config.yaml` → `aiko.archive.requireReview`。

   - 严格模式:所有包 `status` 必须 ∈ {approved, ready-to-archive}
   - 远端模式:先 sync 状态再检查
   - 宽松模式:跳过,仅 WARNING

   展示状态表,阻断或确认继续。

3. **Task 完成度**

   检查各包 `tasks.md` 的 `- [ ]` 数量。有未完成的 → WARNING + 确认。

4. **跑 aiko-validate.sh**

   ```bash
   ./scripts/aiko-validate.sh
   ```

   有 ERROR → 阻断(除非 `--force`)。

5. **执行 merge**

   按 `config.yaml` `aiko.archive.merge` 配置:
   - `delta`:调用 `openspec-sync-specs` skill 处理 `specs/<cap>/spec.md`
   - `append`:按 ID 追加到 `openspec/specs/` 对应目录

6. **执行归档移动**

   ```bash
   mkdir -p openspec/changes/archive/YYYY-MM-DD-<group>/
   mv openspec/changes/<feature>-pd  openspec/changes/archive/YYYY-MM-DD-<group>/pd
   mv openspec/changes/<feature>     openspec/changes/archive/YYYY-MM-DD-<group>/dev
   mv openspec/changes/<feature>-test openspec/changes/archive/YYYY-MM-DD-<group>/test
   # arch 如存在
   mv openspec/changes/<feature>-arch openspec/changes/archive/YYYY-MM-DD-<group>/arch
   ```

7. **更新 status → archived**

   修改 archive 中所有 `.openspec.yaml` 的 `status: archived`。

8. **显示总结**

   ```
   ## 统一归档完成

   **Group:** <group-name>
   **归档位置:** openspec/changes/archive/YYYY-MM-DD-<group>/
   **包含:** pd/ + dev/ + test/
   **Specs merge:** + N added, ~ M modified
   **状态:** 全部通过
   ```

**Output On Success**

```
## 统一归档完成

**Group:** extract-meeting-action-items
**归档位置:** openspec/changes/archive/2026-05-18-extract-meeting-action-items/
**包含:**
  - pd/ (pd-driven)
  - dev/ (spec-driven-s)
  - test/ (test-driven)

**Specs merge:**
  ✓ capabilities/meeting-action-extraction: + 1 added
  ✓ requirements/glossary: + 4 terms
  ✓ test-baseline/acceptance-registry: + 6 ACC

All packages archived successfully.
```

**Output On Block (status check failed)**

```
## 归档阻断

以下包未通过状态检查:
  ✗ extract-meeting-action-items-test: status=in-review (需要 approved)

选项:
  1. 等待 review 通过后重试
  2. 使用 --skip-review 跳过检查
  3. 取消
```

**Guardrails**
- 归档前必须跑 validate(除非 --force)
- 严格模式下 status 不满足 → 硬阻断
- archive 目录已存在 → 阻断
- merge 失败 → 阻断(不部分归档)
- 只做 mv,不删除(可回滚)
- 远端 sync 失败 → WARNING,用本地 status 继续
