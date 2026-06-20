#!/usr/bin/env bash
# 安装 pre-commit framework hook（.pre-commit-config.yaml 为单一真相源）。
#
# 用法:
#   ./scripts/install-pre-commit-hook.sh              # 安装
#   ./scripts/install-pre-commit-hook.sh --uninstall  # 卸载
#
# 依赖:
#   pip install -r requirements-dev.txt   # 或 brew install pre-commit
#
# 跳过 hook 提交(紧急情况):
#   SKIP_AIKO_VALIDATE=1 git commit ...
#   git commit --no-verify

set -euo pipefail

PROJECT_ROOT="${PROJECT_ROOT:-$(pwd)}"
cd "$PROJECT_ROOT"

if [ ! -d ".git" ]; then
  echo "ERROR: 不在 git 仓库根目录" >&2
  exit 1
fi

LEGACY_HOOK=".git/hooks/pre-commit"
LEGACY_MARKER='# AIKO_PRE_COMMIT_HOOK_v1'
CONFIG=".pre-commit-config.yaml"

remove_legacy_hook() {
  if [ -f "$LEGACY_HOOK" ] && grep -q "$LEGACY_MARKER" "$LEGACY_HOOK"; then
    rm "$LEGACY_HOOK"
    echo "已移除旧版手写 hook: $LEGACY_HOOK"
  fi
}

if [ "${1:-}" = "--uninstall" ]; then
  removed=0
  if command -v pre-commit >/dev/null 2>&1; then
    if pre-commit uninstall >/dev/null 2>&1; then
      echo "已卸载 pre-commit framework hook"
      removed=1
    fi
  fi
  if [ -f "$LEGACY_HOOK" ] && grep -q "$LEGACY_MARKER" "$LEGACY_HOOK"; then
    rm "$LEGACY_HOOK"
    echo "已移除旧版手写 hook: $LEGACY_HOOK"
    removed=1
  fi
  if [ "$removed" -eq 0 ]; then
    echo "未发现已安装的 Aiko pre-commit hook,无需卸载。"
  fi
  exit 0
fi

if [ ! -f "$CONFIG" ]; then
  echo "ERROR: 找不到 $CONFIG" >&2
  exit 1
fi

if ! command -v pre-commit >/dev/null 2>&1; then
  echo "ERROR: 未找到 pre-commit CLI。" >&2
  echo "请先安装: pip install -r requirements-dev.txt" >&2
  echo "或: brew install pre-commit" >&2
  exit 1
fi

remove_legacy_hook
chmod +x scripts/hooks/aiko-validate-precommit.sh scripts/aiko-validate.sh scripts/bootstrap-openspec.sh 2>/dev/null || true
pre-commit install --install-hooks

echo "已安装 pre-commit framework: $CONFIG"
echo "手动全量校验: pre-commit run --all-files"
echo "跳过 OpenSpec 校验: SKIP_AIKO_VALIDATE=1 git commit ..."
echo "跳过全部 hook: git commit --no-verify ..."
echo "永久卸载: ./scripts/install-pre-commit-hook.sh --uninstall"
