/**
 * Aiko 扩展校验的中文错误消息常量。
 *
 * @compat OpenSpec 1.3.x — 与 src/core/validation/constants.ts:VALIDATION_MESSAGES 同级。
 */

export const AIKO_MESSAGES = {
  // change-type 字段
  CHANGE_TYPE_REQUIRED:
    'change-type 字段必填(.openspec.yaml),取值必须为 xs | s | tech | m | l 之一。详见 docs/agile-tiers.md。',
  CHANGE_TYPE_INVALID: (got: string) =>
    `change-type 取值非法: "${got}",合法取值为 xs | s | tech | m | l。详见 docs/agile-tiers.md。`,

  // schema 后缀一致性
  SCHEMA_TYPE_SUFFIX_MISMATCH: (schema: string, changeType: string, suffix: string) =>
    `schema "${schema}" 与 change-type "${changeType}" 不一致: 开发层 schema 后缀必须与 change-type 一致(期望 spec-driven-${changeType},实际为 spec-driven-${suffix})。`,

  // tech 档与 PD 互斥
  TECH_INCOMPATIBLE_WITH_PD:
    'tech 档为工程主导,不应启用 pd-driven。如需产品需求文档请升档到 m / l。',

  // 矩阵校验
  MATRIX_REQUIRED_MISSING: (changeType: string, artifact: string) =>
    `档位 ${changeType} 必填制品 "${artifact}" 缺失。AI 起草前请按 docs/agile-tiers.md 矩阵补齐。`,
  MATRIX_SKIP_PRESENT: (changeType: string, artifact: string) =>
    `档位 ${changeType} 不应包含制品 "${artifact}"。如确需此制品,请按 docs/agile-tiers.md 升档,而非降级至本档。`,
  MATRIX_CONDITIONAL_INFO: (changeType: string, artifact: string) =>
    `档位 ${changeType} 的 "${artifact}" 为触发条件式必填,请确认触发条件是否成立(如不成立请在 review-log 显式记录 SKIPPED-CONDITIONAL)。`,

  // trace 引用校验
  TRACE_FILE_NOT_FOUND: (sourceFile: string, ref: string) =>
    `${sourceFile} 引用的上游文件不存在: "${ref}"。请检查路径是否正确,或确认上游 change 已创建。`,
  TRACE_ANCHOR_NOT_FOUND: (sourceFile: string, ref: string, anchor: string) =>
    `${sourceFile} 引用 "${ref}" 中的锚点 "${anchor}" 在目标文件中找不到。请确认 ID 拼写或上游已定义该 ID。`,
  TRACE_LOCAL_ID_NOT_DEFINED: (sourceFile: string, id: string) =>
    `${sourceFile} 引用的本地 ID "${id}" 在本 change 内任何制品中都未定义。请检查拼写或确认 ID 已落地。`,

  // AGENTS.md AI 硬约束(参 AGENTS.md §0、§AI 起草时,以及 docs/agile-tiers.md)
  AI_FALLBACK_REQUIRED: (sourceFile: string, reqId: string) =>
    `${sourceFile} 中的 AI 类需求 "${reqId}" 缺 ai-boundary.fallback。AI 不可用时必须降级到手动模式(AGENTS.md §Hard Constraints)。`,
  AI_ACCEPTANCE_FALLBACK_MISSING: (sourceFile: string) =>
    `${sourceFile} 是 AI 项目但未定义 ACC-*-FALLBACK。AI 项目必须至少有一条降级验收门禁(AGENTS.md §Hard Constraints)。`,
  AI_PUBLIC_LLM_DETECTED: (sourceFile: string, keyword: string) =>
    `${sourceFile} 出现公网 LLM/SaaS 关键词 "${keyword}"。AI 模型与数据不出企业内网,严禁调用公网 LLM/API/SaaS(AGENTS.md §Hard Constraints)。`,
  AI_DEPLOYMENT_BOUNDARY_MISSING: (sourceFile: string) =>
    `${sourceFile} 缺 deployment-boundary 或 network != enterprise-internal-only。AI 部署必须限定在企业内网(AGENTS.md §Hard Constraints)。`,
  AI_DATA_ISOLATION_MISSING: (sourceFile: string) =>
    `${sourceFile} 缺 DATA-*.isolation: strict。训练集与评估集必须严格隔离(AGENTS.md §Hard Constraints)。`,

  // 性能预算(AGENTS.md §0 §Hard Constraints, docs/agile-tiers.md)
  PERF_FIVE_FIELDS_INCOMPLETE: (sourceFile: string, metricName: string, missing: string[]) =>
    `${sourceFile} 中 metric "${metricName}" 缺字段: ${missing.join(', ')}。NFR/验收性能字段必须含 metric/target/unit/measurement/dataset/baseline 五字段(unit 对 ratio 类可省)。`,
  PERF_TARGET_INVALID: (sourceFile: string, metricName: string, target: string) =>
    `${sourceFile} 中 metric "${metricName}" 的 target "${target}" 不是可断言 predicate。target 必须形如 "<= N"、">= 0.NN"、"= 0"、"= 1.0",不接受形容词或裸数字。`,
  PERF_LATENCY_NAMING: (sourceFile: string, metricName: string) =>
    `${sourceFile} 中延迟类 metric "${metricName}" 命名不规范。延迟 metric 应形如 *_latency_p95_ms / *_latency_p50_ms,target 形如 "<= N"。`,
  PERF_ACCURACY_NAMING: (sourceFile: string, metricName: string) =>
    `${sourceFile} 中准确率类 metric "${metricName}" 的 target 应形如 ">= 0.NN" 或 ">= 1.0"。`,
  PERF_PROJECT_BUDGET_MISSING: (budgetName: string, expected: string) =>
    `项目级硬约束未机器化: ${budgetName} (${expected})。AGENTS.md §0 §Hard Constraints 要求该数字必须有对应 metric/acceptance 条目。`,

  // SSoT 防重复(参 docs/single-source-of-truth.md「禁止重复清单」)
  SSOT_FORBIDDEN_EARS: (sourceFile: string, expectedFile: string, line: number) =>
    `${sourceFile}:${line} 出现完整 EARS 句式(SHALL / MUST)。EARS 行为契约只在 ${expectedFile} 中定义,本文件应只写目标摘要 + ACC 引用。`,
  SSOT_FORBIDDEN_SCENARIO_HEADER: (sourceFile: string, line: number) =>
    `${sourceFile}:${line} 出现 4 级标题 "#### Scenario:"。GIVEN/WHEN/THEN 场景只在 specs/**/*.md 中定义,本文件应通过 ACC-* 或 trace 引用,不复述场景。`,
  SSOT_FORBIDDEN_SYSTEM_VOICE: (sourceFile: string, line: number) =>
    `${sourceFile}:${line} 出现"系统 SHALL/MUST"系统视角句式。stories.md 必须用用户视角("作为/我想/以便"),系统视角归 requirements.md / specs。`,
  SSOT_FORBIDDEN_MODEL_BRAND: (sourceFile: string, brand: string, line: number) =>
    `${sourceFile}:${line} 出现具体模型品牌 / 版本 "${brand}"。模型品牌选型归 adr.md,ai-spec.md 只描述任务定义、IO、评估 / 护栏,不锁定品牌。`,
  SSOT_FORBIDDEN_MERMAID: (sourceFile: string, line: number) =>
    `${sourceFile}:${line} 出现 mermaid 图块。术语表只装定义 + 别名 + 示例,不写流程或架构图。`,

  // 归档前完整性(参 AGENTS.md §0 + docs/agile-tiers.md §Review Checklist)
  PRE_ARCHIVE_TASKS_INCOMPLETE: (sourceFile: string, openCount: number) =>
    `${sourceFile} 还有 ${openCount} 个未完成任务("- [ ]")。归档前应将所有任务勾选为 "- [x]";如确需保留未完成项,请在 review-log 显式标注 SKIPPED-CONDITIONAL 与原因。`,
  PRE_ARCHIVE_TEST_EVIDENCE_MISSING: (changeType: string) =>
    `档位 ${changeType} 归档前必须提供 test-evidence.md(测试证据)。AGENTS.md §0 §测试守门要求:m/l 档归档时必有可追溯的测试证据。`,
  PRE_ARCHIVE_TEST_EVIDENCE_EMPTY: (sourceFile: string) =>
    `${sourceFile} 存在但内容为空 / 仅占位。归档前应填入实际执行结果(测试用例 ID、运行日志、覆盖率等)。`,
  PRE_ARCHIVE_REVIEW_LOG_MISSING: (changeType: string) =>
    `档位 ${changeType} 归档前建议保留 review-log.md(评审记录)。升降档操作、SKIPPED-CONDITIONAL 决策、争议结论必须在该文件留痕(AGENTS.md §0)。`,

  // NFR ↔ ACC 互覆盖率(参 docs/single-source-of-truth.md「事实归属表」)
  NFR_NO_ACCEPTANCE_LINK: (sourceFile: string, nfrId: string) =>
    `${sourceFile} 中 NFR "${nfrId}" 缺非空 acceptance 字段。每个 NFR 应至少关联一条 ACC-*(SSoT 互覆盖);如确无对应验收,请在 review-log 显式备注豁免理由。`,
  NFR_REFS_MISSING_ACC: (sourceFile: string, nfrId: string, accIds: string[]) =>
    `${sourceFile} 中 NFR "${nfrId}" 引用 ACC ${accIds.join(', ')} 在 acceptance.md 中未定义。请检查 ID 拼写或在 acceptance.md 起草对应门禁。`,
  ACC_NO_REQUIREMENT_LINK: (sourceFile: string, accId: string) =>
    `${sourceFile} 中 ACC "${accId}" 缺非空 requirements 字段。每条 ACC 应回引至少一条 REQ-*(SSoT 互覆盖);如确无对应需求,请在 review-log 显式备注。`,

  // glossary 使用率
  GLOSSARY_UNUSED: (sourceFile: string, glossId: string) =>
    `${sourceFile} 中术语 "${glossId}" 在本 change 内任何制品都未被引用。如确为通用术语请在 review-log 备注;否则建议删除避免死代码。`,

  // scenario 质量(specs/**/*.md)
  SCENARIO_REQUIREMENT_NO_SCENARIO: (sourceFile: string, requirementName: string) =>
    `${sourceFile} 中 Requirement "${requirementName}" 没有任何 #### Scenario 子块。OpenSpec 要求每个 Requirement 必须有至少一条 Scenario(参 OpenSpec 1.3.x 文档 + AGENTS.md §0)。`,
  SCENARIO_MISSING_GIVEN_WHEN_THEN: (sourceFile: string, scenarioName: string, missing: string[]) =>
    `${sourceFile} 中 Scenario "${scenarioName}" 缺 ${missing.join(' / ')}。Gherkin 场景必须含 GIVEN + WHEN + THEN 三段。`,
  SCENARIO_DUPLICATE_NAME: (sourceFile: string, scenarioName: string, line: number) =>
    `${sourceFile}:${line} Scenario 名称 "${scenarioName}" 在本文件出现多次。同一文件内 Scenario 名称必须唯一以保证可追溯。`,
  REQUIREMENT_DUPLICATE_NAME: (sourceFile: string, requirementName: string, line: number) =>
    `${sourceFile}:${line} Requirement 名称 "${requirementName}" 在本文件出现多次。同一文件内 Requirement 名称必须唯一。`,

  // ID 唯一性
  ID_DUPLICATE_DEFINITION: (id: string, locations: string[]) =>
    `ID "${id}" 在本 change 内被定义多次: ${locations.join(', ')}。每个 ID 只能在一处定义(SSoT 一处定义原则)。`,

  // 开发包覆盖 PD 包(dev-coverage)
  DEV_COVERAGE_NO_PD_PACKAGE: (devChange: string, expectedPd: string) =>
    `开发包 "${devChange}" 找不到配套 PD 包 "${expectedPd}"(应位于 openspec/changes/${expectedPd}/)。dev-coverage 校验需要 PD 包做覆盖率比对;若本 change 不依赖 PD 包,请在 .openspec.yaml 加 aiko.pd-package: none 显式声明。`,
  DEV_COVERAGE_REQ_NOT_COVERED: (devChange: string, reqId: string, pmFile: string) =>
    `PD 包中 ${pmFile} 定义的 ${reqId} 没在开发包 "${devChange}" specs/ 中被引用(trace.upstream)。请补充对应 Requirement 或在 review-log 显式 SKIPPED-CONDITIONAL 备注。`,
  DEV_COVERAGE_ACC_NOT_COVERED: (devChange: string, accId: string) =>
    `PD 包中 ${accId} 没在开发包 "${devChange}" tasks.md 的 ACC checklist / specs / proposal 中被引用。请补充任务步骤或显式备注豁免。`,
  DEV_COVERAGE_AI_FALLBACK_NOT_COVERED: (devChange: string, reqId: string) =>
    `PD 包 ${reqId} 含 ai-boundary.fallback,开发包 "${devChange}" 应有对应 fallback Scenario(spec)或 fallback 任务(tasks)。`,

  // 中文规范(AGENTS.md §1 §Review / lint 守门)
  LANG_NOT_NFC: (sourceFile: string, line: number, sample: string) =>
    `${sourceFile}:${line} 含未 UTF-8 NFC 归一化的中文字符 "${sample}"。AGENTS.md §1 要求中文实体名(地块/楼栋/工位/部门等)统一 NFC。修复: 用 .normalize('NFC') 重写或在编辑器里另存为 UTF-8 NFC。`,
  LANG_RATIO_TOO_LOW: (sourceFile: string, ratioPercent: number) =>
    `${sourceFile} 中文字符比例约 ${ratioPercent}%(AGENTS.md §1 建议 ≥ 40%,本工具阈值 30%)。如属合理场景(英文术语密集 / 大量技术 ID / 表格密集)请在 review-log 备注;否则建议中文化。`,
  LANG_MISSING_CJK_SPACE: (sourceFile: string, line: number, sample: string) =>
    `${sourceFile}:${line} 中英文/数字间应留半角空格,例 "${sample}"。AGENTS.md §1: P95 ≤ 2s 而不是 P95<=2s。`,

  // feature-bundle group / references SSoT
  BUNDLE_REFERENCES_MISMATCH: (
    role: string,
    group: string,
    expected: { type: string; change: string }[],
    actual: { type: string; change: string }[]
  ) => {
    const fmt = (refs: { type: string; change: string }[]) =>
      refs.length === 0
        ? '(无)'
        : refs.map((r) => `${r.type}:${r.change}`).join(', ');
    return (
      `角色 "${role}" 的 references 与 group "${group}" 模板不一致。` +
      `期望: ${fmt(expected)}; 实际: ${fmt(actual)}。` +
      `请运行 openspec bundle apply-metadata ${group} 自动修复,或按 docs/agile-tiers.md 四角色依赖模板手写。`
    );
  },
  BUNDLE_UPSTREAM_MISSING: (change: string, type: string) =>
    `references 指向上游包 "${change}"(${type}) 但 openspec/changes/${change}/ 不存在。请先创建上游包或修正 group/references。`,

  // 执行流水线 pipeline-gate
  PIPELINE_TASKS_MISSING:
    '已启用 aiko.pipeline 但找不到 tasks 制品。请补齐 tasks.mdx 后再推进流程状态。',
  PIPELINE_SECTION_AHEAD: (node: string, section: number, minNode: string) =>
    `tasks §${section} 已有勾选，但 pipeline.node="${node}" 低于所需节点 "${minNode}"。禁止跳过流程直接勾 task；请运行 scripts/pipeline/advance-node.sh 按顺序推进。`,
  PIPELINE_SECTION_COMPLETE_BEHIND: (node: string, section: number, minNode: string) =>
    `tasks §${section} 已全部勾选，但 pipeline.node="${node}" 尚未到达 "${minNode}"。请通过 gate 脚本推进流程状态，不要手改 .openspec.yaml。`,
  PIPELINE_E2E_GATE_MISSING:
    'tasks §4 已完成，但 pipeline.history 缺少 e2e_run 成功 gate 记录。请运行 scripts/pipeline/advance-node.sh --to e2e_run --gate 执行 E2E 脚本。',
  PIPELINE_READY_WITHOUT_HISTORY:
    'pipeline.node=ready 但 history 未记录 ready 节点。请仅通过 scripts/pipeline/advance-node.sh 推进到 ready。',
  PIPELINE_NODE_HISTORY_MISMATCH: (node: string, historyNode: string) =>
    `pipeline.node="${node}" 与 history 最后一条 node="${historyNode}" 不一致。请用 advance-node.sh 修复，勿手改 YAML。`,

  // entity schema 校验
  ENTITY_SCHEMA_LOAD_FAILED: (artifact: string, detail: string) =>
    `制品 "${artifact}" 的 entitySchema 加载失败: ${detail}`,
  ENTITY_FIELD_INVALID: (entityId: string, field: string | undefined, detail: string) =>
    field
      ? `实体 ${entityId} 字段 "${field}": ${detail}`
      : `实体 ${entityId}: ${detail}`,

  TEMPLATE_ENTITY_SCHEMA_MISSING: (artifact: string, template: string) =>
    `制品 "${artifact}" 的 template "${template}" 不存在，无法做 entity schema 对齐检查。`,
  TEMPLATE_ENTITY_SCHEMA_NO_BLOCKS: (artifact: string) =>
    `template 中尚无 ## ID + yaml 示例块（${artifact}）。迁移完成后应至少含一条实体样例。`,
  TEMPLATE_ENTITY_FIELD_INVALID: (entityId: string, field: string | undefined, detail: string) =>
    field
      ? `template 实体 ${entityId} 字段 "${field}": ${detail}`
      : `template 实体 ${entityId}: ${detail}`,

  // workflow profile / gitPath
  WORKFLOW_PROFILE_REQUIRED:
    'workflowProfile 必填。请在 .openspec.yaml 声明 workflowProfile（对应 openspec/config.yaml#aiko.workflowProfiles 的键名）。',
  WORKFLOW_PROFILE_UNKNOWN: (name: string, known: string[]) =>
    `workflowProfile "${name}" 不在 openspec/config.yaml#aiko.workflowProfiles 中。` +
    `合法值: ${known.length ? known.join(', ') : '(无)'}`,
  WORKFLOW_GIT_PATH_REQUIRED:
    'gitPath 缺失且 config 未设 aiko.project.defaultGitPath。请在 .openspec.yaml 声明 gitPath 或在 config 设 defaultGitPath。',
  WORKFLOW_GIT_PATH_UNKNOWN: (name: string, known: string[]) =>
    `gitPath "${name}" 不在 openspec/config.yaml#aiko.gitPaths 中。` +
    `合法值: ${known.length ? known.join(', ') : '(无)'}`,
  WORKFLOW_TIER_MISMATCH: (profile: string, expected: string, actual: string) =>
    `workflowProfile "${profile}" 要求 change-type="${expected}"，当前为 "${actual}"。`,
  WORKFLOW_ROLE_NOT_IN_PROFILE: (role: string, profile: string, packages: string[]) =>
    `本包角色 "${role}" 不在 workflowProfile "${profile}" 的 packages [${packages.join(', ')}] 中。`,
  WORKFLOW_GROUP_PROFILE_MISMATCH: (
    group: string,
    selfProfile: string,
    sibling: string,
    siblingProfile: string
  ) =>
    `group "${group}" 内 workflowProfile 不一致: 本包 "${selfProfile}" vs ${sibling} "${siblingProfile}"。同组应使用同一 workflowProfile。`,
  WORKFLOW_GROUP_GIT_PATH_MISMATCH: (
    group: string,
    selfPath: string,
    sibling: string,
    siblingPath: string
  ) =>
    `group "${group}" 内 gitPath 不一致: 本包 "${selfPath}" vs ${sibling} "${siblingPath}"。同组应使用同一 gitPath。`,

  // 通用提示
  GUIDE_AGILE_TIERS:
    '更多档位规则、决策树与 19 制品 × 5 档矩阵详见 docs/agile-tiers.md。',
} as const;
