#!/usr/bin/env bash
# Aiko 跨 change 互引用图生成器(shell wrapper)
#
# 用途:
#   扫 openspec/changes/* 提取 trace 引用,生成 mermaid graph 到 docs/trace-graph.md。
#   适合在每次大批量 change 改动后运行,可视化 change 网络。
#
# 用法:
#   ./scripts/build-trace-graph.sh                       # 默认输出 docs/trace-graph.md
#   ./scripts/build-trace-graph.sh --output PATH         # 指定输出文件
#
# 退出码:
#   0  生成成功
#   1  生成失败(无 change / vendored 副本未编译 / node 错误)
#   2  脚本本身错误(不在 git 仓库根目录)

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

log() { echo "${CYAN}[trace-graph]${RESET} $*" >&2; }
err() { echo "${RED}[trace-graph ERROR]${RESET} $*" >&2; }
ok()  { echo "${GREEN}[trace-graph OK]${RESET} $*" >&2; }

# ── 项目根目录定位 ────────────────────────────────────────────────
PROJECT_ROOT="${PROJECT_ROOT:-$(pwd)}"
cd "$PROJECT_ROOT"

if [ ! -d "openspec/changes" ]; then
  err "未找到 openspec/changes/ 目录。请在 Aiko 项目根目录运行本脚本。"
  err "当前目录: $PROJECT_ROOT"
  exit 2
fi

# ── 定位 vendored 脚本 ────────────────────────────────────────────
VENDORED="$PROJECT_ROOT/tools/openspec-aiko/scripts/build-trace-graph.mjs"
if [ ! -f "$VENDORED" ]; then
  err "找不到 vendored 脚本: $VENDORED"
  err "请先 vendor OpenSpec(./scripts/bootstrap-openspec.sh)"
  exit 1
fi

# yaml 模块需要存在
NODE_MODULES="$PROJECT_ROOT/tools/openspec-aiko/node_modules"
if [ ! -d "$NODE_MODULES/yaml" ]; then
  err "tools/openspec-aiko/node_modules/yaml 缺失,请先跑 ./scripts/bootstrap-openspec.sh"
  exit 1
fi

# ── 解析参数 ──────────────────────────────────────────────────────
OUTPUT=""
while [ $# -gt 0 ]; do
  case "$1" in
    --output)
      OUTPUT="$2"; shift 2 ;;
    -h|--help)
      cat <<EOF
Usage: ./scripts/build-trace-graph.sh [--output PATH]

  --output PATH  生成的图 md 文件路径(默认 docs/trace-graph.md)
EOF
      exit 0
      ;;
    *)
      err "未知参数: $1"
      exit 2
      ;;
  esac
done

OUTPUT_ARGS=()
if [ -n "$OUTPUT" ]; then
  OUTPUT_ARGS+=(--output "$OUTPUT")
fi

# ── 跑生成 ────────────────────────────────────────────────────────
log "项目根: $PROJECT_ROOT"
log "脚本: $VENDORED"

# 用 vendored 的 node_modules 运行(以解析 yaml 依赖)
NODE_PATH="$NODE_MODULES" node "$VENDORED" \
  --project-root "$PROJECT_ROOT" \
  ${OUTPUT_ARGS[@]+"${OUTPUT_ARGS[@]}"}

ok "完成。"
