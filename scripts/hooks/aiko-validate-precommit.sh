#!/usr/bin/env bash
# pre-commit local hook entry: 跑 Aiko OpenSpec strict 全量校验。
# 由 .pre-commit-config.yaml 的 aiko-validate hook 调用；勿直接 git hook 硬编码。

set -euo pipefail

if [ "${SKIP_AIKO_VALIDATE:-0}" = "1" ]; then
  echo "[aiko-pre-commit] SKIP_AIKO_VALIDATE=1,跳过校验。" >&2
  exit 0
fi

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"

VALIDATE="$ROOT/scripts/aiko-validate.sh"
BOOTSTRAP="$ROOT/scripts/bootstrap-openspec.sh"

if [ ! -x "$VALIDATE" ]; then
  echo "[aiko-pre-commit ERROR] $VALIDATE 不可执行。请 chmod +x 后重试。" >&2
  exit 1
fi

if [ ! -f "$ROOT/tools/openspec-aiko/dist/index.js" ]; then
  if [ ! -x "$BOOTSTRAP" ]; then
    echo "[aiko-pre-commit ERROR] OpenSpec 未编译且 bootstrap 脚本不可执行。" >&2
    exit 1
  fi
  echo "[aiko-pre-commit] tools/openspec-aiko 未编译,自动 bootstrap..." >&2
  "$BOOTSTRAP"
fi

exec "$VALIDATE"
