#!/usr/bin/env bash
# 一次性迁移: PD → PD (pd-driven → pd-driven, *-pd → *-pd)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "==> 1. 重命名目录"

mv openspec/schemas/pd-driven openspec/schemas/pd-driven

mv .cursor/skills/aiko-pd-package .cursor/skills/aiko-pd-package
mv .cursor/skills/aiko-pd-to-dev .cursor/skills/aiko-pd-to-dev

mv scripts/test-pd-to-dev.sh scripts/test-pd-to-dev.sh

for d in openspec/changes/archive/*-pm; do
  [ -d "$d" ] || continue
  mv "$d" "${d%-pm}-pd"
done

for d in openspec/changes/archive/*/pm; do
  [ -d "$d" ] || continue
  mv "$d" "$(dirname "$d")/pd"
done

echo "==> 2. 批量替换文本"

export ROOT
python3 <<'PY'
import os
from pathlib import Path

ROOT = Path(os.environ['ROOT'])
SKIP = {'node_modules', '.git', 'dist', '.pnpm-store', 'pnpm-lock.yaml'}
EXTS = {'.md', '.yaml', '.yml', '.ts', '.js', '.mjs', '.sh', '.json', '.mdx', '.html'}

# 顺序: 长模式优先
REPLACEMENTS = [
    ('aiko-pd-to-dev', 'aiko-pd-to-dev'),
    ('aiko-pd-package', 'aiko-pd-package'),
    ('DEV_COVERAGE_NO_PD_PACKAGE', 'DEV_COVERAGE_NO_PD_PACKAGE'),
    ('TECH_INCOMPATIBLE_WITH_PD', 'TECH_INCOMPATIBLE_WITH_PD'),
    ('pd-driven', 'pd-driven'),
    ("aiko: { 'pd-package': 'none' }", "aiko: { 'pd-package': 'none' }"),
    ("'pd-package': 'none'", "'pd-package': 'none'"),
    ('aiko.pd-package', 'aiko.pd-package'),
    ('expectedPd', 'expectedPd'),
    ('pdName', 'pdName'),
    ('pdDir', 'pdDir'),
    ("layer === 'pd'", "layer === 'pd'"),
    ("layer = pd", "layer = pd"),
    ("layer: 'pd'", "layer: 'pd'"),
    ("| 'pd' |", "| 'pd' |"),
    ("'pd' | 'dev'", "'pd' | 'dev'"),
    ("z.enum(['pd',", "z.enum(['pd',"),
    ("return 'pd'", "return 'pd'"),
    ("return new Set(['pd'])", "return new Set(['pd'])"),
    ("ChangeRole = 'pd'", "ChangeRole = 'pd'"),
    ("ArtifactLayer = 'pd'", "ArtifactLayer = 'pd'"),
    ('产品设计', '产品设计'),
    ('PD(产品设计)', 'PD(产品设计)'),
    ('PD(产品设计)', 'PD(产品设计)'),
    ('PD 包', 'PD 包'),
    ('PD 10', 'PD 10'),
    ('PD 制品', 'PD 制品'),
    ('PD/架构', 'PD/架构'),
    ('PD →', 'PD →'),
    ('PD 用', 'PD 用'),
    ('读 PD', '读 PD'),
    ('从 PD', '从 PD'),
    ('配套 PD', '配套 PD'),
    ('无 PD 包', '无 PD 包'),
    ('无 PD 包', '无 PD 包'),
    ('跳过 PD 包', '跳过 PD 包'),
    ('跳过 PD 包', '跳过 PD 包'),
    ('主笔 PD', '主笔 PD'),
    ('PD 仓库', 'PD 仓库'),
    ('PD 需求', 'PD 需求'),
    ('PD 起草', 'PD 起草'),
    ('PD 层', 'PD 层'),
    ('| PD |', '| PD |'),
    ('| **PD** |', '| **PD** |'),
    ('**PD** |', '**PD** |'),
    ('**PD(', '**PD('),
    ('(PD ', '(PD '),
    (' PD ', ' PD '),
    (' PD,', ' PD,'),
    (' PD)', ' PD)'),
    (' PD/', ' PD/'),
    (' PD+', ' PD+'),
    (' PD·', ' PD·'),
    (' PD 档', ' PD 档'),
    ('xs/tech 档不补不必要的 PD', 'xs/tech 档不补不必要的 PD'),
    ('PD 默认', 'PD 默认'),
    ('PD 包→', 'PD 包→'),
    ('1 PD 包', '1 PD 包'),
    ('groupByNaming: true           # 按 *-pd', 'groupByNaming: true           # 按 *-pd'),
    ('*-pd/*-test', '*-pd/*-test'),
    ('<feature>-pd', '<feature>-pd'),
    ('<x>-pd', '<x>-pd'),
    ('add-foo-pd', 'add-foo-pd'),
    ('${groupId}-pd', '${groupId}-pd'),
    ('endsWith(\'-pm\')', "endsWith('-pd')"),
    ('endsWith("-pd")', 'endsWith("-pd")'),
    ('`${featureName}-pd`', '`${featureName}-pd`'),
    ('`${devName}-pd`', '`${devName}-pd`'),
    ('-pd/`', '-pd/`'),
    ('-pd#', '-pd#'),
    ('-pd/', '-pd/'),
    ('-pd`', '-pd`'),
    ('-pd)', '-pd)'),
    ('-pd,', '-pd,'),
    ('-pd.', '-pd.'),
    ('-pm\n', '-pd\n'),
    ('-pd ', '-pd '),
    ('/pd/', '/pd/'),
    ('/pd ', '/pd '),
    ('(pd-driven', '(pd-driven'),
    (' pd/ ', ' pd/ '),
    (' pd/', ' pd/'),
    (' pd)', ' pd)'),
    (' pd,', ' pd,'),
    (' pd·', ' pd·'),
    ('role: \'PM\'', "role: 'PD'"),
    ('"aiko-pd"', '"aiko-pd"'),
    ('aiko-pd-artifacts', 'aiko-pd-artifacts'),
    ('aiko-pd-changes', 'aiko-pd-changes'),
    ('aiko-pd', 'aiko-pd'),
    ('test-pd-to-dev', 'test-pd-to-dev'),
    ('disabled for pd-driven', 'disabled for pd-driven'),
    ('enabled for pd-driven', 'enabled for pd-driven'),
    ('m 档(pd-driven', 'm 档(pd-driven'),
    ('orphan-feature-pd', 'orphan-feature-pd'),
    ('upstream-pd', 'upstream-pd'),
    ('feature-pd', 'feature-pd'),
    ('old-pd', 'old-pd'),
    ('nlp-pd', 'nlp-pd'),
    ('purchase-order-pd', 'purchase-order-pd'),
    ('product design', 'product design'),
]

def should_skip(path: Path) -> bool:
    parts = set(path.parts)
    if parts & SKIP:
        return True
    if path.name.endswith('.lock') or path.name.endswith('.map'):
        return True
    if 'node_modules' in path.parts:
        return True
    return False

def process_file(path: Path) -> bool:
    if path.suffix not in EXTS and path.name not in ('AGENTS.md', 'migrate-pm-to-pd.sh'):
        return False
    try:
        text = path.read_text(encoding='utf-8')
    except (UnicodeDecodeError, IsADirectoryError):
        return False
    orig = text
    for old, new in REPLACEMENTS:
        text = text.replace(old, new)
    if text != orig:
        path.write_text(text, encoding='utf-8')
        return True
    return False

count = 0
for dirpath, dirnames, filenames in os.walk(ROOT):
    dirnames[:] = [d for d in dirnames if d not in SKIP and d != 'node_modules']
    for name in filenames:
        p = Path(dirpath) / name
        if should_skip(p):
            continue
        if process_file(p):
            count += 1

# ai-aiko workbench
WB = ROOT.parent / 'ai-aiko' / 'ide-extensions' / 'aiko-workbench'
if WB.exists():
    for dirpath, dirnames, filenames in os.walk(WB):
        dirnames[:] = [d for d in dirnames if d not in SKIP and d != 'node_modules']
        for name in filenames:
            if name.endswith('.map'):
                continue
            p = Path(dirpath) / name
            if should_skip(p):
                continue
            if process_file(p):
                count += 1

print(f'updated {count} files')
PY

echo "==> 3. 更新 skill 文件名引用"
# SKILL front matter name fields
for f in .cursor/skills/aiko-pd-package/SKILL.md .cursor/skills/aiko-pd-to-dev/SKILL.md; do
  [ -f "$f" ] && sed -i '' 's/aiko-pd-/aiko-pd-/g; s/pd-driven/pd-driven/g; s/产品设计/产品设计/g; s/PD 包/PD 包/g' "$f" 2>/dev/null || true
done

echo "==> 完成"
