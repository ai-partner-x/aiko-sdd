# Aiko Extension Layer

本目录是 Aiko 团队针对 OpenSpec 1.3.x 的扩展硬约束层。所有扩展代码集中在此目录,
方便在 OpenSpec 升级时保持兼容。

## 设计原则

1. **不动 OpenSpec 现有 zod schema**,只在新文件里新增扩展 schema(用 superRefine + 字段级追加)。
2. **OpenSpec 现有文件改动只做 hook 调用**,改动用 `// AIKO-PATCH:` 注释标记,git 升级时一眼可见。
3. **Aiko 扩展全部在 `src/aiko/`**,未来升级 OpenSpec 时只需 sync 这个目录 + 重放 4 处 patch。
4. **Fail-soft**: Aiko 扩展崩溃不应阻塞 OpenSpec 原校验,所有 hook 用 try-catch 包裹;
   单个 Validator 崩溃不影响其他 Validator(由 `safeRunValidator` 保证)。
5. **Opt-in**:Aiko 扩展默认关闭,需要项目显式在 `openspec/config.yaml` 里 `aiko.enabled: true`。

## 目录结构

```
src/aiko/
├── README.md                     本说明
├── index.ts                      公共 API,被 OpenSpec 调用(applyAikoChangeDirRules / isAikoEnabled / ...)
├── change-metadata.aiko.ts       扩展 ChangeMetadata 的 zod schema(强制 change-type 等字段)
├── tier-matrix.ts                19 制品 × 5 档矩阵定义
├── matrix-validator.ts           矩阵校验底层实现
├── validator-types.ts            AikoValidator 接口 + ValidatorContext + safeRunValidator
├── registry.ts                   全部 Validator 的注册表 (VALIDATORS 数组)
├── messages.ts                   中文错误消息常量
└── validators/                   每条硬约束一个文件
    └── matrix.ts                 matrix Validator 接口适配
```

## 加新硬约束的步骤(5 步)

例: 加 "trace.upstream ID 引用必须真实存在" 校验。

```text
1. 新建 src/aiko/validators/trace.ts
   export const traceValidator: AikoValidator = {
     id: 'trace',
     description: '校验 front-matter trace.upstream 引用的 ID 在目标文件真实存在',
     run({ changeDir, projectRoot, metadata }) {
       // ... 实现 ...
       return issues;
     },
   };

2. 在 src/aiko/registry.ts 加 import + 注册:
   import { traceValidator } from './validators/trace.js';
   export const VALIDATORS = [matrixValidator, traceValidator];

3. (可选)在 src/aiko/messages.ts 加错误消息常量:
   TRACE_UPSTREAM_FILE_NOT_FOUND: (path) => `引用的上游文件不存在: ${path}`,

4. 写单元测试 test/aiko/<topic>-validator.test.ts(参考已有 3 份),
   覆盖 happy / error / 边界 / 豁免。运行 npm run test:aiko 确认全部通过。

5. npm run build && openspec validate <change> --type change
```

**调用入口 `applyAikoChangeDirRules` 不需要修改**——registry 自动遍历全部 Validator。

## 测试

Aiko 扩展层有独立的单元测试套件,与 OpenSpec 1402 原测试隔离:

```bash
npm run test:aiko          # 仅跑 Aiko 265 测试 (~700 ms)
npm run test:aiko:watch    # watch 模式
npm test                   # OpenSpec 1402 + Aiko 265 全跑 (~30 min,主要是 init 测试)
```

测试用例分布:

```text
test/aiko/
├── helpers.ts                                  # 共用 fixture 工厂
├── matrix-validator.test.ts                    # 14 个用例
├── trace-validator.test.ts                     # 30 个用例(含 3 个跨 change ID 兜底)
├── ai-constraints-validator.test.ts            # 32 个用例
├── perf-budget-validator.test.ts               # 32 个用例
├── ssot-validator.test.ts                      # 51 个用例
├── language-validator.test.ts                  # 23 个用例
├── nfr-acceptance-coverage-validator.test.ts   # 17 个用例
├── glossary-usage-validator.test.ts            # 14 个用例
├── scenario-quality-validator.test.ts          # 14 个用例
├── id-uniqueness-validator.test.ts             # 11 个用例
└── pre-archive-validator.test.ts               # 27 个用例
```

每个 Validator 测试覆盖:happy path、error path、边界条件、外部豁免、跨 schema 不串扰等。
新增 Validator 时按相同结构在 `test/aiko/<topic>-validator.test.ts` 加测试。

## CLI 控制

```bash
# 启用 Aiko 扩展(项目级开关,在 openspec/config.yaml 配置)
aiko:
  enabled: true

# 临时禁用 Aiko(环境变量优先)
AIKO_OPENSPEC_ENABLED=0 openspec validate <change>

# 仅运行指定 Validator(debug / 渐进式启用新约束)
AIKO_VALIDATORS=matrix openspec validate <change>
AIKO_VALIDATORS=matrix,trace openspec validate <change>
```

## 兼容版本

当前实现与 OpenSpec **1.3.x** 兼容。升级到 OpenSpec 主版本(2.0+)时需要:

1. 拉 upstream tag,执行 `git rebase`。
2. 检查 `// AIKO-PATCH:` 标记的 4 处冲突。
3. 检查本目录每个文件顶部的 `@compat` 注释,确认依赖的 OpenSpec 类型 / API 没有 breaking change。
4. 跑 `npm test` + `npm run test:aiko`,确认全过。

## 升级 patch 清单

OpenSpec 原文件改动一律用 `// AIKO-PATCH:` 注释标记,目前涉及 3 个文件 4 处:

```bash
# 升级 OpenSpec 时快速定位 patch
grep -rn "AIKO-PATCH:" src/
```

| 文件 | patch 位置 | 作用 |
| :--- | :--- | :--- |
| `src/utils/change-metadata.ts` | 顶部 import + getActiveSchema | Aiko 启用时切换 zod schema |
| `src/utils/change-utils.ts` | createChange 末尾 | 新建 change 时按 Aiko 推导 metadata 默认值 |
| `src/commands/validate.ts` | validateByType + runBulkValidation | 在原校验后追加 Aiko 校验 |

## 扩展约束清单

第一批(已落地):

- ✅ `change-type` 字段必填,取值 ∈ {xs, s, tech, m, l}(metadata gate)
- ✅ schema 后缀与 change-type 一致(spec-driven-* 系列,metadata gate)
- ✅ 19×5 矩阵中 ● 必填的制品存在 / ─ 跳过的制品不存在(matrix Validator)
- ✅ 跨制品 trace.upstream ID 引用真实存在(trace Validator,含项目级 ID 兜底)
- ✅ AGENTS.md AI 硬约束:fallback / 内网 / 不调用公网 LLM / 数据隔离(ai-constraints Validator)
- ✅ 性能/准确率字段规范:5 字段必填、target 为 predicate、命名/方向规范、项目级硬约束按档位 INFO/WARNING(perf-budget Validator)
- ✅ SSoT 防重复:EARS 仅 spec / Scenario 仅 spec / 系统视角不在 stories / 模型品牌不在 ai-spec / mermaid 不在 glossary(ssot Validator)
- ✅ 中文规范:UTF-8 NFC ERROR + 中文比例 ≥ 30% INFO + 中英文/数字间空格 INFO(language Validator)
- ✅ NFR ↔ ACC 双向互覆盖:NFR 必引 ACC、ACC 必回引 REQ、引用的 ACC 必须存在(nfr-acceptance-coverage Validator)
- ✅ glossary 使用率:定义的 GLOSS-* 必须至少被引用一次(glossary-usage Validator,m/l 档启用)
- ✅ specs Scenario 质量:Requirement 至少 1 个 Scenario、Gherkin 三段、名称不重复(scenario-quality Validator)
- ✅ ID 唯一性:同 change 内每个 ID 仅定义一次(id-uniqueness Validator)
- ✅ 归档前完整性(opt-in):tasks 已勾完 / m/l 档 test-evidence 必填 / review-log 留痕(pre-archive Validator,默认关闭)

第二批(后续按 registry 增量加):

- ⏳ artifact 内容 yaml schema 严格校验(字段类型 / 必填子字段)
- ⏳ OpenAPI / Swagger 引用真实性(若 design.md 引外部 API spec)

详见 [docs/validator-catalog.md](../../../docs/validator-catalog.md)。
