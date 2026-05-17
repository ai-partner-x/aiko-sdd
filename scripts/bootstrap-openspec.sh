#!/usr/bin/env bash
# 初始化本地 OpenSpec Aiko 副本(tools/openspec-aiko/)。
#
# 团队成员 clone aiko-sdd 后跑一次本脚本,即可在本地用 ./scripts/aiko-validate.sh 校验。
# CI 中也调用这个脚本,与本地行为完全一致。
#
# 用法:
#   ./scripts/bootstrap-openspec.sh              # 增量(已编译则跳过)
#   ./scripts/bootstrap-openspec.sh --force      # 强制重装 + 重编译
#
# 工作流程:
#   1. 检测 tools/openspec-aiko/ 存在
#   2. 检测 node_modules 与 dist 是否存在
#   3. 缺失 / 过期 → npm ci(锁定版本) + npm run build
#   4. 验证 bin/openspec.js 可执行 + --version 输出

set -euo pipefail

PROJECT_ROOT="${PROJECT_ROOT:-$(pwd)}"
cd "$PROJECT_ROOT"

if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  GREEN=$'\033[32m'
  YELLOW=$'\033[33m'
  CYAN=$'\033[36m'
  RED=$'\033[31m'
  RESET=$'\033[0m'
else
  GREEN=''; YELLOW=''; CYAN=''; RED=''; RESET=''
fi

log() { echo "${CYAN}[bootstrap]${RESET} $*"; }
err() { echo "${RED}[bootstrap ERROR]${RESET} $*" >&2; }
ok()  { echo "${GREEN}[bootstrap OK]${RESET} $*"; }

VENDOR_DIR="tools/openspec-aiko"
FORCE=0

if [ "${1:-}" = "--force" ]; then
  FORCE=1
fi

# ── 1. vendor 目录存在? ───────────────────────────────────────────
if [ ! -d "$VENDOR_DIR" ]; then
  err "$VENDOR_DIR 不存在。"
  err "请先把 OpenSpec Aiko fork 拷贝进来:"
  err "  rsync -av --exclude='node_modules' --exclude='dist' --exclude='.git' \\"
  err "    /path/to/OpenSpec-1.3.1/ $VENDOR_DIR/"
  exit 1
fi

cd "$VENDOR_DIR"

# ── 2. node_modules ──────────────────────────────────────────────
if [ "$FORCE" = "1" ]; then
  log "${YELLOW}--force: 删除 node_modules + dist${RESET}"
  rm -rf node_modules dist
fi

if [ ! -d "node_modules" ]; then
  log "安装依赖 (npm ci)..."
  if [ -f "package-lock.json" ]; then
    npm ci --no-audit --no-fund
  else
    log "${YELLOW}没有 package-lock.json,改用 npm install${RESET}"
    npm install --no-audit --no-fund
  fi
else
  log "node_modules 存在,跳过 npm ci"
fi

# ── 3. 编译 ──────────────────────────────────────────────────────
NEEDS_BUILD=0
if [ ! -d "dist" ] || [ ! -f "dist/index.js" ]; then
  NEEDS_BUILD=1
elif [ "$FORCE" = "1" ]; then
  NEEDS_BUILD=1
else
  # src 比 dist 新就重编译
  if [ "$(find src -name '*.ts' -newer dist/index.js 2>/dev/null | head -1)" != "" ]; then
    log "${YELLOW}src/ 比 dist/ 新,需要重编译${RESET}"
    NEEDS_BUILD=1
  fi
fi

if [ "$NEEDS_BUILD" = "1" ]; then
  log "编译 TypeScript..."
  npm run build
else
  log "dist/ 已是最新,跳过编译"
fi

# ── 4. 自检 ──────────────────────────────────────────────────────
if [ ! -f "bin/openspec.js" ]; then
  err "bin/openspec.js 不存在,编译可能失败。"
  exit 1
fi

VERSION=$(node bin/openspec.js --version 2>&1 || echo 'FAILED')
if [ "$VERSION" = "FAILED" ]; then
  err "bin/openspec.js 无法运行。"
  exit 1
fi

ok "OpenSpec Aiko 已就绪 (v$VERSION)"
ok "下一步: cd \"$PROJECT_ROOT\" && ./scripts/aiko-validate.sh"
