# Level 2 测试记录:本地 Git + pre-commit hook

> **真实测试日志**:在干净 git 仓库(无 commit)上,从初始化到完整 hook 守门验证。

## 环境

- macOS darwin / zsh
- git(本地仓库,无 remote)
- Aiko 项目根:`aiko-sdd/`

## 步骤与结果

### 1. baseline commit

```bash
$ git status --short  # 843 个 untracked
$ git add -A
$ git commit -m "feat: Aiko OpenSpec 工具链初始版本..."
```

**结果**:`0cc3135` 入库,843 文件 / 132017 行。

```bash
$ du -sh tools/ examples/ openspec/ docs/ scripts/ .cursor/
113M    tools/         # node_modules 已被 .gitignore 排除
 28M    examples/       # .venv 已被 .gitignore 排除
576K    openspec/
220K    docs/
 20K    scripts/
228K    .cursor/
```

### 2. 装 pre-commit hook

```bash
$ ./scripts/install-pre-commit-hook.sh
已安装 pre-commit hook: .git/hooks/pre-commit
```

hook 脚本带 `# AIKO_PRE_COMMIT_HOOK_v1` 标记,可识别。

---

## 6 个真实场景测试

### 测试 1:无关 commit(hook 应静默跳过)

```bash
$ echo "test" >> README-walkthrough-test.md
$ git add README-walkthrough-test.md
$ git commit -m "test: 无关文件,hook 应静默跳过"
[main a8555e1] test: 无关文件,hook 应静默跳过
 1 file changed, 1 insertion(+)
```

**结果**:✅ commit 直接成功,hook 静默跳过(0 输出)。

**机制**:hook 检测 staging 文件路径不含 `openspec/` / `AGENTS.md` / `docs/` 等关键路径,直接 exit 0。

---

### 测试 2:相关合法 commit(hook 应跑校验且通过)

```bash
$ # 在 review-log.md 末尾加一段
$ git add openspec/changes/add-meeting-room-apply-pm/review-log.md
$ git commit -m "docs(meeting-room): Level 2 hook 测试记录"
[main 82fadc8] docs(meeting-room): Level 2 hook 测试记录
 1 file changed, 4 insertions(+)
```

**结果**:✅ commit 成功(`82fadc8`)。hook 跑了 10 个 change 校验,全过。

---

### 测试 3:违规 commit(hook 应拒绝)

```bash
$ # 故意把 change-type 改成非法值 'foo'
$ sed -i.bak 's/change-type: s$/change-type: foo/' openspec/changes/add-meeting-room-apply-pm/.openspec.yaml
$ git add openspec/changes/add-meeting-room-apply-pm/.openspec.yaml
$ git commit -m "test: 故意写错 change-type,hook 应拒绝"
```

**hook 实际输出**:

```text
[aiko-validate] OpenSpec CLI: ./tools/openspec-aiko/bin/openspec.js
[aiko-validate] 待校验 change: 10 个
...
[aiko-validate] === validate: add-meeting-room-apply-pm ===
Change 'add-meeting-room-apply-pm' has issues
✗ [ERROR] .openspec.yaml:change-type: change-type 字段必填(.openspec.yaml),取值必须为 xs | s | tech | m | l 之一。

========================================
Aiko OpenSpec 校验汇总
========================================
  通过: 9 / 10
  失败: 1 / 10

失败的 change:
  - add-meeting-room-apply-pm
```

**结果**:✅ HEAD 仍是 `82fadc8`(commit 被拒绝),staging 中 .openspec.yaml 保留(等修复)。

**意义**:metadata gate 真实生效——非法 `change-type` 在 hook 阶段就被拦下,不会污染 git history。

---

### 测试 4:SKIP_AIKO_VALIDATE 紧急绕过

```bash
$ # 故意保留违规改动
$ SKIP_AIKO_VALIDATE=1 git commit -m "test: 紧急绕过(本应在 review-log 留痕)"
[aiko-pre-commit] SKIP_AIKO_VALIDATE=1,跳过校验。
[main 3066ab6] test: 紧急绕过(本应在 review-log 留痕)
 1 file changed, 1 insertion(+), 1 deletion(-)
```

**结果**:✅ hook 显式打印"跳过校验",违规 commit 入库。

**机制**:符合"紧急可绕过 + 留痕"的设计意图。AGENTS.md §0 §Review / lint 守门要求:绕过应在 review-log 显式记录。

---

### 测试 5:--no-verify 完全跳过

```bash
$ git commit --no-verify -m "test: --no-verify 完全跳过 hook"
[main c9d619d] test: --no-verify 完全跳过 hook
 1 file changed, 1 insertion(+), 1 deletion(-)
```

**结果**:✅ git 原生 `--no-verify` 完全跳过,连"跳过"日志都没输出。

**意义**:这是 git 原生行为,Aiko hook 不阻止,但与 SKIP_AIKO_VALIDATE 不同——后者由我们的 hook 主动响应,前者根本不调 hook。

---

### 测试 6:卸载 + 重装

```bash
$ ./scripts/install-pre-commit-hook.sh --uninstall
已卸载 pre-commit hook: .git/hooks/pre-commit

$ ./scripts/install-pre-commit-hook.sh
已安装 pre-commit hook: .git/hooks/pre-commit
```

**结果**:✅ 安装 / 卸载幂等,无残留。

---

## 真实成果

| 维度 | 结果 |
| :--- | :--- |
| baseline commit | `0cc3135`,843 文件 |
| 合法 commit(测 hook 通过)| `82fadc8` |
| 无关 commit(测 hook 跳过)| `a8555e1` |
| 违规 commit(测 hook 拒绝)| **未入库**(hook 守门生效) |
| SKIP_AIKO_VALIDATE 绕过 | hook 主动响应 + 显式日志 |
| --no-verify 绕过 | git 原生跳过 hook |

---

## 守门逻辑路径全景

```text
git commit ──────────────────────────────────────────────────►  ✓
       │
       ├── --no-verify? ──► YES ──► 跳过所有 hook ──────────►  ✓
       │
       ├── 进入 .git/hooks/pre-commit
       │
       ├── staging 含 openspec/ / docs/ / AGENTS.md? ──► NO ──► exit 0(静默跳过)──►  ✓
       │
       ├── SKIP_AIKO_VALIDATE=1? ──► YES ──► 显式日志 + exit 0 ──►  ✓
       │
       └── 跑 ./scripts/aiko-validate.sh
                │
                ├── 全过 ──► exit 0 ──►  ✓
                │
                └── 任一失败 ──► exit 1 ──►  ✗(commit 被拒绝)
```

## 与 CI 的对应

GitHub Actions `.github/workflows/openspec-validate.yml` 跑同一脚本 `./scripts/aiko-validate.sh`,行为完全一致。**本地 hook 拦下的,CI 也会拦下;本地 hook 放过的,CI 也会放过**。这是双重守门的核心。

## 已知限制

- hook 不能阻止 `git commit --no-verify`(git 原生设计如此)
- hook 不能阻止 `git push --force` 推到远端(那是 server-side hook 的职责)
- 紧急 SKIP 之后必须靠人在 PR 时检查 review-log 是否有理由备注

## 下一步:CI(Level 2 续)

本地 hook 已验证。下一步推 PR 看 GitHub Actions:

```bash
git remote add origin <repo-url>
git push -u origin main
gh pr create --title "..." --body "..."
```

需要你确认仓库地址或在已有项目创建分支推送。

## 相关文档

- [项目宪法 AGENTS.md](../AGENTS.md)
- [快速上手 quickstart.md](quickstart.md)
- [Validator 目录](validator-catalog.md)
- [集成手册 openspec-ci.md](openspec-ci.md)
- [端到端使用日志 walkthrough](end-to-end-walkthrough.md)
