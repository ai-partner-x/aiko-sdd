#!/usr/bin/env bash
# 安装 git pre-commit hook,使每次 commit 自动跑 aiko-validate.sh。
#
# 用法:
#   ./scripts/install-pre-commit-hook.sh         # 安装
#   ./scripts/install-pre-commit-hook.sh --uninstall  # 卸载
#
# 跳过 hook 提交(紧急情况):
#   git commit --no-verify

set -euo pipefail

PROJECT_ROOT="${PROJECT_ROOT:-$(pwd)}"
cd "$PROJECT_ROOT"

if [ ! -d ".git" ]; then
  echo "ERROR: 不在 git 仓库根目录" >&2
  exit 1
fi

HOOK_PATH=".git/hooks/pre-commit"
MARKER='# AIKO_PRE_COMMIT_HOOK_v1'

if [ "${1:-}" = "--uninstall" ]; then
  if [ -f "$HOOK_PATH" ] && grep -q "$MARKER" "$HOOK_PATH"; then
    rm "$HOOK_PATH"
    echo "已卸载 pre-commit hook: $HOOK_PATH"
  else
    echo "未发现已安装的 Aiko pre-commit hook,无需卸载。"
  fi
  exit 0
fi

# 已存在的 hook 不属于 Aiko: 备份并提示
if [ -f "$HOOK_PATH" ] && ! grep -q "$MARKER" "$HOOK_PATH"; then
  BACKUP="${HOOK_PATH}.bak.$(date +%Y%m%d-%H%M%S)"
  echo "WARNING: $HOOK_PATH 已存在,已备份到 $BACKUP" >&2
  mv "$HOOK_PATH" "$BACKUP"
fi

cat > "$HOOK_PATH" <<EOF
#!/usr/bin/env bash
$MARKER

# 仅当本次 commit 包含 openspec/ / AGENTS.md / docs/ 改动时才跑校验
if ! git diff --cached --name-only | grep -qE '^(openspec/|AGENTS\.md|docs/|scripts/aiko-validate\.sh|\.github/workflows/openspec-validate\.yml)'; then
  exit 0
fi

# 可设置 SKIP_AIKO_VALIDATE=1 跳过(例如 WIP commit)
if [ "\${SKIP_AIKO_VALIDATE:-0}" = "1" ]; then
  echo "[aiko-pre-commit] SKIP_AIKO_VALIDATE=1,跳过校验。" >&2
  exit 0
fi

# 项目根
PROJECT_ROOT="\$(git rev-parse --show-toplevel)"
SCRIPT="\$PROJECT_ROOT/scripts/aiko-validate.sh"

if [ ! -x "\$SCRIPT" ]; then
  echo "[aiko-pre-commit] WARNING: \$SCRIPT 不可执行,跳过 Aiko 校验。" >&2
  exit 0
fi

cd "\$PROJECT_ROOT"
"\$SCRIPT"
EOF

chmod +x "$HOOK_PATH"
echo "已安装 pre-commit hook: $HOOK_PATH"
echo "跳过本次校验: SKIP_AIKO_VALIDATE=1 git commit ..."
echo "永久卸载: ./scripts/install-pre-commit-hook.sh --uninstall"
