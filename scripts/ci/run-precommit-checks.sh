#!/usr/bin/env bash
# CI 与 pre-commit 对齐：只跑 validator hooks（不含 aiko-validate）。
#
# GitLab Runner 若无法访问 github.com，设 AIKO_CI_LIGHT=1（.gitlab-ci.yml 默认）
# 走内联检查，不 clone pre-commit hook 仓库。
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

run_inline_ci_checks() {
  echo "[ci-precommit] light mode (no GitHub hook fetch)"

  if command -v shellcheck >/dev/null 2>&1; then
    echo "[ci-precommit] shellcheck scripts/"
    find scripts -name '*.sh' -print0 | xargs -0 shellcheck -S error
  else
    echo "[ci-precommit] skip shellcheck (not installed)" >&2
  fi

  echo "[ci-precommit] check merge conflict markers"
  if git grep -n '^<<<<<<<' -- . ':(exclude)tools/openspec-aiko' 2>/dev/null; then
    echo "[ci-precommit] merge conflict markers found" >&2
    exit 1
  fi

  echo "[ci-precommit] check private key patterns"
  if git grep -nE 'BEGIN (RSA|OPENSSH|EC) PRIVATE KEY' -- . 2>/dev/null; then
    echo "[ci-precommit] possible private key in repo" >&2
    exit 1
  fi

  echo "[ci-precommit] check yaml (python)"
  python3 - <<'PY'
import pathlib, sys
try:
    import yaml
except ImportError:
    print("[ci-precommit] skip yaml (PyYAML missing)")
    sys.exit(0)

errors = []
for path in pathlib.Path(".").rglob("*"):
    if not path.is_file():
        continue
    rel = path.as_posix()
    if rel.startswith("tools/openspec-aiko/") or "/node_modules/" in rel or "/.venv/" in rel:
        continue
    if path.suffix not in {".yml", ".yaml"}:
        continue
    try:
        list(yaml.safe_load_all(path.read_text(encoding="utf-8")))
    except Exception as exc:
        errors.append(f"{rel}: {exc}")
if errors:
    print("\n".join(errors), file=sys.stderr)
    sys.exit(1)
PY

  if command -v gitleaks >/dev/null 2>&1; then
    echo "[ci-precommit] gitleaks"
    gitleaks detect --source . --no-git --redact -v
  else
    echo "[ci-precommit] skip gitleaks (not installed; use GitHub Actions for full scan)"
  fi

  echo "[ci-precommit] ALL PASSED (light mode)"
}

if [ "${AIKO_CI_LIGHT:-0}" = "1" ]; then
  run_inline_ci_checks
  exit 0
fi

if ! command -v pre-commit >/dev/null 2>&1; then
  if ! command -v pip3 >/dev/null 2>&1 && ! command -v pip >/dev/null 2>&1; then
    echo "[ci-precommit] pip not found; install python3-pip" >&2
    exit 2
  fi
  pip3 install -q -r requirements-dev.txt 2>/dev/null || pip install -q -r requirements-dev.txt
fi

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
