#!/usr/bin/env bash
# CI 与 pre-commit 对齐：只跑 .pre-commit-config.yaml 中的 validator hooks。
# auto-fix hooks（trailing-whitespace 等）仅本地 pre-commit 执行，CI 不修改工作区。
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

if ! command -v pre-commit >/dev/null 2>&1; then
  if ! command -v pip3 >/dev/null 2>&1 && ! command -v pip >/dev/null 2>&1; then
    echo "[ci-precommit] pip not found; install python3-pip" >&2
    exit 2
  fi
  pip3 install -q -r requirements-dev.txt 2>/dev/null || pip install -q -r requirements-dev.txt
fi

# 与 .pre-commit-config.yaml 保持同步（不含 aiko-validate — 由 aiko-validate.sh 单独跑）
HOOKS=(
  check-yaml
  check-merge-conflict
  check-added-large-files
  detect-private-key
  check-executables-have-shebangs
  shellcheck
  gitleaks
)

for hook in "${HOOKS[@]}"; do
  echo "[ci-precommit] pre-commit run ${hook} --all-files"
  pre-commit run "$hook" --all-files
done

echo "[ci-precommit] ALL PASSED"
