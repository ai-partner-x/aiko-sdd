#!/usr/bin/env bash
# Aiko OpenSpec 校验脚本
#
# 用途:
#   - 本地: 提交前/push 前手动跑一次,确认全部 change 合规
#   - CI: GitHub Actions / GitLab CI 在 PR 时跑,违规拒合并
#   - pre-commit hook: 装上后每次 git commit 自动跑
#
# 工作方式:
#   1. 自动定位 OpenSpec Aiko fork 的 CLI 入口
#   2. 列举 openspec/changes/ 下所有 change 目录(不含 archive/)
#   3. 逐个跑 `openspec validate <name> --type change --strict`
#   4. 任一失败 → exit 1
#
# OpenSpec CLI 解析顺序:
#   1. 环境变量 AIKO_OPENSPEC_CLI(显式指定)
#   2. 仓库内 vendored 副本 tools/openspec-aiko/bin/openspec.js(本地化依赖,推荐)
#   3. 同级目录 ../openspec/OpenSpec-1.3.1/bin/openspec.js(workspace 默认布局)
#   4. PATH 上的 `openspec` 可执行(发布到 npm 后)
#
# 退出码:
#   0  全部 change 通过
#   1  有违规 / 找不到 CLI
#   2  脚本本身错误(如不在 git 仓库根目录)

set -euo pipefail

# ── 颜色 ──────────────────────────────────────────────────────────
if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  RED=$'\033[31m'
  GREEN=$'\033[32m'
  YELLOW=$'\033[33m'
  CYAN=$'\033[36m'
  RESET=$'\033[0m'
else
  RED=''; GREEN=''; YELLOW=''; CYAN=''; RESET=''
fi

log() { echo "${CYAN}[aiko-validate]${RESET} $*" >&2; }
err() { echo "${RED}[aiko-validate ERROR]${RESET} $*" >&2; }
ok()  { echo "${GREEN}[aiko-validate OK]${RESET} $*" >&2; }

# ── 项目根目录定位 ────────────────────────────────────────────────
PROJECT_ROOT="${PROJECT_ROOT:-$(pwd)}"
cd "$PROJECT_ROOT"

if [ ! -d "openspec/changes" ]; then
  err "未找到 openspec/changes/ 目录。请在 Aiko 项目根目录运行本脚本。"
  err "当前目录: $PROJECT_ROOT"
  exit 2
fi

# ── 定位 OpenSpec CLI ─────────────────────────────────────────────
OPENSPEC_CLI=""

# 1. 显式环境变量
if [ -n "${AIKO_OPENSPEC_CLI:-}" ]; then
  if [ -f "$AIKO_OPENSPEC_CLI" ]; then
    OPENSPEC_CLI="$AIKO_OPENSPEC_CLI"
  else
    err "AIKO_OPENSPEC_CLI 指向的文件不存在: $AIKO_OPENSPEC_CLI"
    exit 1
  fi
fi

# 2. 仓库内 vendored 副本(本地化依赖,推荐):tools/openspec-aiko/
#    需要先跑过 ./scripts/bootstrap-openspec.sh(或 cd tools/openspec-aiko && npm ci && npm run build)
if [ -z "$OPENSPEC_CLI" ]; then
  CANDIDATE_VENDOR="$PROJECT_ROOT/tools/openspec-aiko/bin/openspec.js"
  if [ -f "$CANDIDATE_VENDOR" ] && [ -f "$PROJECT_ROOT/tools/openspec-aiko/dist/index.js" ]; then
    OPENSPEC_CLI="$CANDIDATE_VENDOR"
  elif [ -f "$CANDIDATE_VENDOR" ]; then
    err "tools/openspec-aiko 已 vendor,但未编译。请先跑 ./scripts/bootstrap-openspec.sh"
    exit 1
  fi
fi

# 3. workspace 默认布局: ../openspec/OpenSpec-1.3.1/bin/openspec.js
if [ -z "$OPENSPEC_CLI" ]; then
  CANDIDATE="$PROJECT_ROOT/../openspec/OpenSpec-1.3.1/bin/openspec.js"
  if [ -f "$CANDIDATE" ]; then
    OPENSPEC_CLI="$CANDIDATE"
  fi
fi

# 4. /Users/.../openspec/OpenSpec-1.3.1(开发机绝对路径)
if [ -z "$OPENSPEC_CLI" ]; then
  CANDIDATE_ABS="${HOME}/Documents/code/local/openspec/OpenSpec-1.3.1/bin/openspec.js"
  if [ -f "$CANDIDATE_ABS" ]; then
    OPENSPEC_CLI="$CANDIDATE_ABS"
  fi
fi

# 5. PATH 上的 openspec(npm 全局安装,目前未发布)
if [ -z "$OPENSPEC_CLI" ]; then
  if command -v openspec >/dev/null 2>&1; then
    OPENSPEC_CLI="$(command -v openspec)"
  fi
fi

if [ -z "$OPENSPEC_CLI" ]; then
  err "未找到 OpenSpec CLI。请先 vendor + 编译本地副本:"
  err "  ./scripts/bootstrap-openspec.sh"
  err "或显式指定:"
  err "  export AIKO_OPENSPEC_CLI=/path/to/OpenSpec-1.3.1/bin/openspec.js"
  exit 1
fi

# 调用方式: .js 文件用 node 运行,二进制直接调
if [[ "$OPENSPEC_CLI" == *.js ]]; then
  CLI_CMD=(node "$OPENSPEC_CLI")
else
  CLI_CMD=("$OPENSPEC_CLI")
fi

log "OpenSpec CLI: $OPENSPEC_CLI"

# ── workflow config SSOT ──────────────────────────────────────────
if [ -x "${PROJECT_ROOT}/scripts/aiko-validate-workflow-config.sh" ]; then
  log "=== validate: workflow config ==="
  "${PROJECT_ROOT}/scripts/aiko-validate-workflow-config.sh"
fi

# ── 列举 change ───────────────────────────────────────────────────
# 不依赖 `openspec list`(只识别有 proposal.md 的)
# 直接扫 openspec/changes/*(排除 archive/ 与隐藏目录)
CHANGES=()
while IFS= read -r -d '' dir; do
  name=$(basename "$dir")
  case "$name" in
    archive|.*) continue ;;
  esac
  if [ -f "$dir/.openspec.yaml" ]; then
    CHANGES+=("$name")
  else
    log "${YELLOW}跳过 $name(无 .openspec.yaml)${RESET}"
  fi
done < <(find openspec/changes -mindepth 1 -maxdepth 1 -type d -print0 | sort -z)

if [ "${#CHANGES[@]}" -eq 0 ]; then
  log "${YELLOW}没有 change 需要校验。${RESET}"
  exit 0
fi

log "待校验 change: ${#CHANGES[@]} 个"
for c in "${CHANGES[@]}"; do
  log "  - $c"
done

# ── 逐个校验 ──────────────────────────────────────────────────────
PASSED=0
FAILED=0
FAILED_CHANGES=()

for change in "${CHANGES[@]}"; do
  echo
  log "=== validate: $change ==="
  if "${CLI_CMD[@]}" validate "$change" --type change --strict; then
    PASSED=$((PASSED + 1))
  else
    FAILED=$((FAILED + 1))
    FAILED_CHANGES+=("$change")
  fi
done

# ── 汇总 ──────────────────────────────────────────────────────────
echo
echo "${CYAN}========================================${RESET}"
echo "${CYAN}Aiko OpenSpec 校验汇总${RESET}"
echo "${CYAN}========================================${RESET}"
echo "  通过: ${GREEN}${PASSED}${RESET} / ${#CHANGES[@]}"
if [ "$FAILED" -gt 0 ]; then
  echo "  失败: ${RED}${FAILED}${RESET} / ${#CHANGES[@]}"
  echo
  echo "${RED}失败的 change:${RESET}"
  for c in "${FAILED_CHANGES[@]}"; do
    echo "  - $c"
  done
  exit 1
fi

ok "全部 ${#CHANGES[@]} 个 change 校验通过。"
