#!/usr/bin/env bash
# 测试 aiko-pd-to-dev skill:用 AI agent 从 PD 包推导开发包 + 测试包
#
# 用法(二选一):
#   ./scripts/test-pd-to-dev.sh claude    # 用 Claude Code
#   ./scripts/test-pd-to-dev.sh opencode  # 用 opencode
#
# 前置:
#   - PD 包 openspec/changes/extract-meeting-action-items-pd/ 已就位
#   - 开发包 / 测试包目录不存在(会被创建)
#
# 执行后检查:
#   ./scripts/aiko-validate.sh   (看是否全过)

set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$PROJECT_ROOT"

TOOL="${1:-claude}"

# 清理残留
rm -rf openspec/changes/extract-meeting-action-items openspec/changes/extract-meeting-action-items-test

PROMPT='你是 Aiko OpenSpec 开发包推导 agent。

请读取 .cursor/skills/aiko-pd-to-dev/SKILL.md 理解完整流程,然后从 PD 包 openspec/changes/extract-meeting-action-items-pd/ 推导生成开发包和测试包。


## 输入
PD 包位于 openspec/changes/extract-meeting-action-items-pd/,含:
- .openspec.yaml(pd-driven, s 档)
- requirements.md(3 个 REQ-FN + 1 个 REQ-SEC)
- acceptance.md(6 个 ACC)
- glossary.md(4 个 GLOSS)

## 输出要求

### 开发包:openspec/changes/extract-meeting-action-items/
1. .openspec.yaml → schema: spec-driven-s, change-type: s, scale: small
2. proposal.md → front-matter trace 引全部 PD REQ/ACC ID
3. specs/meeting-extract/spec.md → 顶部 HTML 注释列全部 PD ID + 每个 REQ-FN 对应 1 个 Requirement + 每个 Requirement 至少 2 个 Scenario(必须含 GIVEN + WHEN + THEN)
4. tasks.md → front-matter trace 引 PD ACC + ACC checklist 每个 ACC 至少出现 1 次
5. review-log.md

### 测试包:openspec/changes/extract-meeting-action-items-test/
1. .openspec.yaml → schema: test-driven, change-type: s, scale: small
2. test-cases.md → 每个 PD ACC 至少 1 个 TC
3. test-evidence.md → EV 模板(pending)
4. review-log.md

## 关键约束
- 中文为主
- spec 不写业务背景(只写行为契约 EARS + Gherkin)
- 不锁模型品牌(引 ADR)
- AI 项目必须有 fallback Scenario(PD 包 REQ-FN-MTG-001 含 ai-boundary.fallback)
- tasks.md 中 6 个 ACC ID 都必须出现
- 不重定义 NFR 数字(引 PD 包 ACC 原值)

## 完成后
跑命令 ./scripts/aiko-validate.sh 确认全过。如果有 ERROR 就修文件直到 0 ERROR。

开始。'

echo "=== 用 $TOOL 执行 PD→Dev 推导 ==="
echo "PD 包:openspec/changes/extract-meeting-action-items-pd/"
echo "期望产出:extract-meeting-action-items/ + extract-meeting-action-items-test/"
echo ""

case "$TOOL" in
  claude)
    echo "启动 Claude Code(交互模式)..."
    echo "提示已复制到剪贴板,或手动粘贴到 Claude Code 交互界面"
    echo ""
    echo "方式 1:直接跑(可能因产出量大被截断)"
    echo "  claude -p '<prompt>'"
    echo ""
    echo "方式 2(推荐):交互模式"
    echo "  claude"
    echo "  然后粘贴下面的 prompt"
    echo ""
    echo "========== PROMPT START =========="
    echo "$PROMPT"
    echo "========== PROMPT END =========="
    ;;
  opencode)
    echo "启动 opencode(交互模式)..."
    echo "提示如下,粘贴到 opencode TUI 中:"
    echo ""
    echo "========== PROMPT START =========="
    echo "$PROMPT"
    echo "========== PROMPT END =========="
    ;;
  *)
    echo "未知工具: $TOOL"
    echo "用法: ./scripts/test-pd-to-dev.sh [claude|opencode]"
    exit 1
    ;;
esac

echo ""
echo "=== 执行完后验证 ==="
echo "  ./scripts/aiko-validate.sh"
echo ""
echo "=== 看生成了什么文件 ==="
echo "  find openspec/changes/extract-meeting-action-items -type f"
echo "  find openspec/changes/extract-meeting-action-items-test -type f"
