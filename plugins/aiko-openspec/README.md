# Aiko OpenSpec Plugin

Aiko 项目的 OpenSpec 能力包：**skills**（起草 / 校验 / 归档）、**commands**（opsx-*）、**hooks**（SessionStart 注入协议、PostToolUse diagram lint）。

规则引擎仍在仓库 `tools/openspec-aiko`；本 plugin 只做 Agent 侧编排与即时反馈。

## 目录

```
plugins/aiko-openspec/
├── .claude-plugin/     # Claude Code / Aiko Studio
├── .cursor-plugin/     # Cursor（可选）
├── .codex-plugin/      # Codex（skills + commands）
├── skills/             # 20+ OpenSpec skills + using-aiko-openspec
├── commands/           # opsx-* slash commands
└── hooks/
    ├── hooks.json                      # Claude 标准（SessionStart / PostToolUse / Stop）
    ├── hooks-cursor.json               # Cursor camelCase
    ├── lib/                            # 共享 hook 工具（JSON 输出、项目根查找）
    ├── session-start.mjs               # SessionStart（Node，跨平台）
    ├── diagram-lint-post-tool-use.mjs  # PostToolUse diagram lint
    ├── openspec-validate-stop.mjs      # Stop 可选全量 validate
    ├── diagram-lint-hook.mjs           # 向后兼容别名
    └── run-hook.cmd                    # polyglot 包装（优先 node .mjs）
```

## 安装

### Aiko Studio / Claude Code

1. 在 Claude Code 中添加 marketplace：指向本目录 `.claude-plugin/marketplace.json`
2. 安装 plugin `aiko-openspec`
3. 打开 **Aiko 消费者项目**工作区（需含 `openspec/config.yaml`；CLI 通过 `npm link` / 全局 `openspec`）
4. 首次使用前编译并 link CLI：

```bash
cd tools/openspec-aiko && npm run build && npm link
```

消费者空目录初始化（**slim**：仅模板与业务目录，标准资产在 CLI 包）：

```bash
mkdir my-project && cd my-project
openspec aiko init .
# 安装 Claude plugin aiko-openspec
```

需要把 schemas / pipeline 复制进项目（fork / monorepo 旧行为）时：

```bash
openspec aiko init . --copy-platform
```

> **标准资产在 CLI**：schemas、workflow-vocabulary、pipeline 脚本随 `@fission-ai/openspec` 升级；项目默认不复制，避免 drift。定制 schema 用 `openspec schema fork`。

> **Hooks 全部为 Node `.mjs`**，Windows / macOS / Linux 只需 **Node.js**（`run-hook.cmd` 会优先调 `node *.mjs`）。
> 可选 Stop 全量校验（`AIKO_VALIDATE_ON_STOP=1`）仍会调用 `scripts/aiko-validate.sh`，Windows 需 **Git for Windows** 提供 bash。

### Cursor

1. Settings → Rules, Skills, Subagents → 安装本地 plugin：`.cursor-plugin/plugin.json`
2. 或保留仓库 `.cursor/hooks.json`（已委托到本 plugin 的 `diagram-lint-hook.mjs`）

### Windows

```powershell
cd tools\openspec-aiko
npm run build
node ..\..\scripts\lint-diagram-fields.mjs openspec\changes\<change>\stories.mdx
node plugins\aiko-openspec\hooks\session-start.mjs
node plugins\aiko-openspec\scripts\self-check.mjs
```

### 可选：会话结束全量校验

```bash
export AIKO_VALIDATE_ON_STOP=1
```

启用后 Stop hook 会跑 `./scripts/aiko-validate.sh` 并在失败时注入上下文。

## Hooks 行为

| 事件 | 行为 |
| :--- | :--- |
| **SessionStart** | 注入 `using-aiko-openspec` meta skill |
| **PostToolUse** | 编辑 `.md/.mdx` 后 lint PlantUML / Mermaid，有 ERROR 则 `additionalContext` |
| **Stop** | `AIKO_VALIDATE_ON_STOP=1` 时全量 validate |

## 手动 diagram lint

```bash
node scripts/lint-diagram-fields.mjs openspec/changes/<change>/stories.mdx
```

## 自测

```bash
node plugins/aiko-openspec/scripts/self-check.mjs   # 快速自检
node plugins/aiko-openspec/scripts/smoke-all.mjs    # 全套冒烟（含 Claude CLI）

# 或在 plugin 目录：
cd plugins/aiko-openspec && npm run self-check
cd plugins/aiko-openspec && npm run smoke
```

## Claude Code CLI 注意

用 `claude -p` 做自动化时 **不要** 加 `--allowedTools`——会与 stdin 冲突导致 CLI 报错。冒烟脚本 [`scripts/smoke-all.mjs`](scripts/smoke-all.mjs) 已避免此组合。

## 与 `.cursor/skills` 的关系

- **真相源**：`plugins/aiko-openspec/skills/`（plugin 安装时加载）
- 仓库 `.cursor/skills/` 保留为开发副本；重大变更请同步两边或以后以 plugin 为准
