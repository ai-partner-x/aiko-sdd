/**
 * Aiko Validator Registry: 统一注册全部硬约束 Validator。
 *
 * @compat OpenSpec 1.3.x
 *
 * 加新硬约束的步骤:
 *   1. 新建 src/aiko/validators/<topic>.ts,导出实现 AikoValidator 接口的对象。
 *   2. 在本文件 import 并加入 VALIDATORS 数组。
 *   3. (可选)在 src/aiko/messages.ts 加错误消息常量。
 *   4. (可选)写单元测试覆盖 happy / error / fallback 三种情况。
 *   5. npm run build。
 *
 * 调用方(applyAikoChangeDirRules)无需修改。
 */

import type { AikoValidator } from './validator-types.js';

import { matrixValidator } from './validators/matrix.js';
import { traceValidator } from './validators/trace.js';
import { aiConstraintsValidator } from './validators/ai-constraints.js';
import { perfBudgetValidator } from './validators/perf-budget.js';
import { ssotValidator } from './validators/ssot.js';
import { languageValidator } from './validators/language.js';
import { nfrAcceptanceCoverageValidator } from './validators/nfr-acceptance-coverage.js';
import { glossaryUsageValidator } from './validators/glossary-usage.js';
import { scenarioQualityValidator } from './validators/scenario-quality.js';
import { idUniquenessValidator } from './validators/id-uniqueness.js';
import { devCoverageValidator } from './validators/dev-coverage.js';
import { preArchiveValidator } from './validators/pre-archive.js';
import { bundleReferencesValidator } from './validators/bundle-references.js';
import { pipelineGateValidator } from './validators/pipeline-gate.js';
import { entitySchemaValidator } from './validators/entity-schema.js';
import { workflowProfileValidator } from './validators/workflow-profile.js';
// 后续新增 Validator 在这里 import 并加入 VALIDATORS 数组。

/**
 * 全部已启用的 Aiko Validator,按声明顺序运行。
 *
 * 顺序原则:
 *   - "门禁式"放前(失败后续无意义):metadata 字段、矩阵
 *   - "全局式"放中(独立于其他):trace 引用、SSoT、ID 唯一
 *   - "细化式"放后:AGENTS.md AI 约束、性能预算、scenario 质量
 *   - "互覆盖式":NFR ↔ ACC、glossary 使用率(放在内容质量层)
 *   - "条件式"放最后(默认关闭,opt-in):pre-archive
 */
export const VALIDATORS: readonly AikoValidator[] = [
  workflowProfileValidator,
  matrixValidator,
  traceValidator,
  aiConstraintsValidator,
  perfBudgetValidator,
  ssotValidator,
  languageValidator,
  nfrAcceptanceCoverageValidator,
  glossaryUsageValidator,
  scenarioQualityValidator,
  idUniquenessValidator,
  entitySchemaValidator,
  devCoverageValidator,
  bundleReferencesValidator,
  pipelineGateValidator,
  preArchiveValidator,
];
