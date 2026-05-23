/**
 * Scenario-Quality Validator: 校验 specs 下 *.md 中 Requirement / Scenario 质量。
 *
 * @compat OpenSpec 1.3.x
 *
 * 来源:
 *   - OpenSpec 1.3.x 文档:每个 Requirement 必须有至少一个 #### Scenario 子块
 *   - AGENTS.md §0:specs 是 capability 行为契约 SSoT,完整 Gherkin 必填
 *   - docs/single-source-of-truth.md:Scenario 只在 specs 子树
 *
 * 校验规则(共 4 类):
 *
 *   A. **每个 Requirement 至少 1 个 Scenario**(ERROR)
 *      `### Requirement: <name>` 标题下必须至少含一条 `#### Scenario:`
 *      OpenSpec 原 deltas 校验对此有要求,本 Validator 提前检测。
 *
 *   B. **每个 Scenario 必须含 GIVEN + WHEN + THEN 三段**(ERROR)
 *      Gherkin 完整性。允许任意大小写、可选 AND 子句,但三个关键词必须都出现。
 *
 *   C. **同文件内 Scenario 名不重复**(ERROR)
 *      同名 Scenario 会让追溯混乱。
 *
 *   D. **同文件内 Requirement 名不重复**(ERROR)
 *      同名 Requirement 同样不允许。
 *
 * 适用范围:
 *   - 仅扫 change 内 specs/ 目录下的所有 .md(spec-driven-* 主战场)
 *   - 其他 schema 不含 specs 时跳过
 *   - schema 不限,任何 schema 凡有 specs/ 目录就跑
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import type { ValidationIssue } from '../../core/validation/types.js';
import { isArtifactSourceFile } from '../artifact-sources.js';
import { AIKO_MESSAGES } from '../messages.js';
import type { AikoValidator, ValidatorContext } from '../validator-types.js';

// ── 配置 ──────────────────────────────────────────────────────────

const REQUIREMENT_HEADING = /^###\s+Requirement\s*:\s*(.+?)\s*$/;
const SCENARIO_HEADING = /^####\s+Scenario\s*:\s*(.+?)\s*$/;
const GHERKIN_KEYWORDS = ['GIVEN', 'WHEN', 'THEN'] as const;

// ── Validator 入口 ────────────────────────────────────────────────

export const scenarioQualityValidator: AikoValidator = {
  id: 'scenario-quality',
  description:
    '校验 specs/**/*.md 中 Requirement / Scenario 质量:每个 Requirement 至少 1 个 Scenario、Gherkin 三段完整、名称不重复。',
  enabled(_ctx: ValidatorContext): boolean {
    return true; // 任何 schema 凡有 specs/ 都校验
  },
  run({ changeDir }: ValidatorContext): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const specFiles = collectSpecFiles(changeDir);
    if (specFiles.length === 0) return issues;

    for (const file of specFiles) {
      const sourceRel = path.relative(changeDir, file) || path.basename(file);
      const content = safeRead(file);
      if (content == null) continue;

      const lines = content.split(/\r?\n/);
      const sections = parseSections(lines);

      // D. Requirement 名不重复
      const reqSeen = new Map<string, number>();
      for (const req of sections.requirements) {
        const prev = reqSeen.get(req.name);
        if (prev !== undefined) {
          issues.push({
            level: 'ERROR',
            path: sourceRel,
            message: AIKO_MESSAGES.REQUIREMENT_DUPLICATE_NAME(sourceRel, req.name, req.line),
          });
        } else {
          reqSeen.set(req.name, req.line);
        }
      }

      // C. Scenario 名不重复
      const scnSeen = new Map<string, number>();
      for (const scn of sections.scenarios) {
        const prev = scnSeen.get(scn.name);
        if (prev !== undefined) {
          issues.push({
            level: 'ERROR',
            path: sourceRel,
            message: AIKO_MESSAGES.SCENARIO_DUPLICATE_NAME(sourceRel, scn.name, scn.line),
          });
        } else {
          scnSeen.set(scn.name, scn.line);
        }
      }

      // A. 每个 Requirement 至少 1 个 Scenario
      for (const req of sections.requirements) {
        const childCount = sections.scenarios.filter(
          (s) => s.parentReqLine === req.line
        ).length;
        if (childCount === 0) {
          issues.push({
            level: 'ERROR',
            path: sourceRel,
            message: AIKO_MESSAGES.SCENARIO_REQUIREMENT_NO_SCENARIO(sourceRel, req.name),
          });
        }
      }

      // B. 每个 Scenario 含 GIVEN/WHEN/THEN
      for (const scn of sections.scenarios) {
        const missing = checkGherkinKeywords(lines, scn.bodyStartLine, scn.bodyEndLine);
        if (missing.length > 0) {
          issues.push({
            level: 'ERROR',
            path: sourceRel,
            message: AIKO_MESSAGES.SCENARIO_MISSING_GIVEN_WHEN_THEN(sourceRel, scn.name, missing),
          });
        }
      }
    }

    return issues;
  },
};

// ── parsing ──────────────────────────────────────────────────────

interface RequirementSection {
  name: string;
  line: number; // 1-indexed
}

interface ScenarioSection {
  name: string;
  line: number; // 1-indexed
  /** Scenario 正文起始行(标题下一行,1-indexed) */
  bodyStartLine: number;
  /** Scenario 正文结束行(下一个 Requirement / Scenario 标题前,1-indexed inclusive) */
  bodyEndLine: number;
  /** 所属 Requirement 标题的行号 */
  parentReqLine: number;
}

interface Sections {
  requirements: RequirementSection[];
  scenarios: ScenarioSection[];
}

function parseSections(lines: string[]): Sections {
  const requirements: RequirementSection[] = [];
  const scenarios: Array<ScenarioSection & { _bodyClosed: boolean }> = [];
  let lastReqLine = 0;
  let inFence = false;
  let fenceMarker = '';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNo = i + 1;

    // 跟踪代码块,内部出现 ### / #### 不视为标题
    const fenceMatch = /^(```+|~~~+)/.exec(line);
    if (fenceMatch) {
      const m = fenceMatch[1];
      if (!inFence) {
        inFence = true;
        fenceMarker = m;
      } else if (line.startsWith(fenceMarker)) {
        inFence = false;
        fenceMarker = '';
      }
      continue;
    }
    if (inFence) continue;

    let match = REQUIREMENT_HEADING.exec(line);
    if (match) {
      // 关闭上一个 Scenario 的 body
      closeLastScenario(scenarios, lineNo - 1);
      requirements.push({ name: match[1], line: lineNo });
      lastReqLine = lineNo;
      continue;
    }
    match = SCENARIO_HEADING.exec(line);
    if (match) {
      closeLastScenario(scenarios, lineNo - 1);
      scenarios.push({
        name: match[1],
        line: lineNo,
        bodyStartLine: lineNo + 1,
        bodyEndLine: lines.length, // 临时,会被下一个标题或末尾收尾
        parentReqLine: lastReqLine,
        _bodyClosed: false,
      });
    }
  }

  // 收尾最后一个 Scenario
  closeLastScenario(scenarios, lines.length);

  return {
    requirements,
    scenarios: scenarios.map(({ _bodyClosed, ...rest }) => rest),
  };
}

function closeLastScenario(
  scenarios: Array<ScenarioSection & { _bodyClosed: boolean }>,
  endLine: number
): void {
  for (let j = scenarios.length - 1; j >= 0; j--) {
    if (scenarios[j]._bodyClosed) break;
    scenarios[j].bodyEndLine = endLine;
    scenarios[j]._bodyClosed = true;
    break;
  }
}

function checkGherkinKeywords(
  lines: string[],
  startLine: number, // 1-indexed inclusive
  endLine: number    // 1-indexed inclusive
): string[] {
  const found = new Set<string>();
  for (let i = startLine - 1; i < Math.min(endLine, lines.length); i++) {
    const line = lines[i];
    for (const kw of GHERKIN_KEYWORDS) {
      // 匹配独立词,大小写不敏感,可在加粗 ** 中
      const re = new RegExp(`(^|[\\s*\\-\\>\\|\\(])${kw}\\b`, 'i');
      if (re.test(line)) found.add(kw);
    }
  }
  return GHERKIN_KEYWORDS.filter((k) => !found.has(k));
}

// ── 文件收集 ─────────────────────────────────────────────────────

function collectSpecFiles(changeDir: string): string[] {
  const specsRoot = path.join(changeDir, 'specs');
  if (!fs.existsSync(specsRoot)) return [];
  const out: string[] = [];
  walk(specsRoot, out);
  return out;

  function walk(dir: string, acc: string[]): void {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full, acc);
      else if (e.isFile() && isArtifactSourceFile(e.name)) acc.push(full);
    }
  }
}

function safeRead(file: string): string | null {
  try {
    return fs.readFileSync(file, 'utf-8');
  } catch {
    return null;
  }
}
