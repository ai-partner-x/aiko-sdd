# OpenSpec Aiko 扩展集成说明

本文记录 OpenSpec 1.3.1 fork 在 Aiko 项目中的集成方式与扩展能力。扩展层源码作为
**仓库内 vendored 副本**位于 `tools/openspec-aiko/src/aiko/`,源仓库的扩展点设计与
升级指南详见 [`tools/openspec-aiko/src/aiko/README.md`](../tools/openspec-aiko/src/aiko/README.md)。

CI/本地集成方式见 [docs/openspec-ci.md](openspec-ci.md)。

## 一、为什么做扩展

OpenSpec 1.3.1 的内置硬约束只覆盖到 spec.md 的 delta 结构(参 [docs/agile-tiers.md](agile-tiers.md))。
但 AGENTS.md §0 与项目实践要求每个 change 必须显式声明 `change-type` 等字段,
并按 19×5 矩阵决定哪些制品启用。这些「项目级硬约束」原本只能靠 review 守门,
现在通过 fork 的扩展层让 OpenSpec CLI 自己抓:

```bash
./scripts/aiko-validate.sh
# 或单个 change
node tools/openspec-aiko/bin/openspec.js validate <change-id> --type change --strict
```

非法 change 直接非零退出,可接入 git pre-commit / CI(详见 [openspec-ci.md](openspec-ci.md))。

## 二、已落地的硬约束(共 8 条)

按"门禁式 + Validator Registry"两层组织:

### 门禁式(metadata gate,3 条)

由 `tools/openspec-aiko/src/aiko/change-metadata.aiko.ts` 在 zod 解析阶段执行:

| # | 校验内容 | 错误示例(中文,机器抓)|
| :- | :--- | :--- |
| 1 | `.openspec.yaml` 必含 `change-type` 字段(取值 ∈ xs/s/tech/m/l) | `change-type 字段必填(.openspec.yaml),取值必须为 xs \| s \| tech \| m \| l 之一` |
| 2 | `schema: spec-driven-<X>` 与 `change-type: <X>` 必须一致 | `schema "spec-driven-l" 与 change-type "s" 不一致` |
| 3 | `change-type: tech` 与 `schema: pm-driven` 互斥 | `tech 档为工程主导,不应启用 pm-driven` |

### Validator Registry(3 个 Validator,5+ 条)

由 `tools/openspec-aiko/src/aiko/registry.ts` 注册,可通过 `AIKO_VALIDATORS=<id>` 单独启用:

| Validator | 校验内容 | 错误示例 |
| :--- | :--- | :--- |
| **matrix** | 19×5 制品矩阵: required 必填、skip 不应存在、conditional 信息提示 | `档位 s 不应包含制品 "stories"。请升档而非降级` |
| **trace** | 跨 change 文件存在 / 锚点存在 / 同 change 裸 ID 已定义 | `proposal.md 引用的本地 ID "REQ-FN-FAKE" 在本 change 内任何制品中都未定义` |
| **ai-constraints** | AI fallback 必填 / acceptance 含 *-FALLBACK / 不调用公网 LLM / 企业内网部署 | `acceptance.md 是 AI 项目但未定义 ACC-*-FALLBACK` |

矩阵按 schema 限定 layer 范围:`pm-driven` 只校验 PM 10 件、`arch-driven` 只校验架构 3 件、
`spec-driven-*` 只校验开发 4 件、`test-driven` 只校验测试 2 件。这与 Aiko 项目「四角色 4 schema 4 change」
的并行结构一致,不会跨 change 串扰。

## 三、启用与关闭

扩展是 **opt-in**,默认关闭以保证 OpenSpec 原生项目向后兼容。

### 启用(任一方式)

**方式 A:项目 `openspec/config.yaml`(推荐,已生效)**

```yaml
schema: spec-driven-m

aiko:
  enabled: true
```

**方式 B:环境变量**

```bash
export AIKO_OPENSPEC_ENABLED=1
node tools/openspec-aiko/bin/openspec.js validate --all --strict
```

### 临时关闭(不改 config)

```bash
AIKO_OPENSPEC_ENABLED=0 ./scripts/aiko-validate.sh
```

### 仅启用部分 Validator(debug)

```bash
AIKO_VALIDATORS=matrix          # 仅矩阵
AIKO_VALIDATORS=trace           # 仅引用真实性
AIKO_VALIDATORS=ai-constraints  # 仅 AI 硬约束
AIKO_VALIDATORS=matrix,trace    # 多个
```

环境变量优先级最高,可以临时绕过特定 Validator 做 debug。

## 四、与 OpenSpec 原行为的关系

| 场景 | OpenSpec 原行为 | Aiko 启用后 |
| :--- | :--- | :--- |
| `spec-driven-*` change | delta 校验 | delta 校验 + 矩阵 + change-type 必填 + trace + AI 约束 |
| `pm-driven` change | "No deltas found" 报错(误判) | 跳过 delta 校验,改为矩阵 + 其他校验 |
| `arch-driven` change | "No deltas found" 报错(误判) | 跳过 delta 校验,改为矩阵 + 其他校验 |
| `test-driven` change | "No deltas found" 报错(误判) | 跳过 delta 校验,改为矩阵 + 其他校验 |
| 自定义 fork schema | delta 校验 | delta 校验(Aiko 不干预)|

「跳过 delta 校验」只针对 OpenSpec 内置 4 条 delta-required 错误,其他错误(YAML 语法、
schema 名不存在等)仍会照常报。

## 五、CLI 体验示例

### 通过(合规 change)

```text
$ ./scripts/aiko-validate.sh
[aiko-validate] OpenSpec CLI: tools/openspec-aiko/bin/openspec.js
[aiko-validate] 待校验 change: 4 个
...
[aiko-validate OK] 全部 4 个 change 校验通过。
```

### 失败 1:change-type 缺失

```text
✗ [ERROR] .openspec.yaml:change-type: change-type 字段必填(.openspec.yaml)...
```

### 失败 2:schema 后缀不一致

```text
✗ [ERROR] .openspec.yaml:schema: schema "spec-driven-l" 与 change-type "s" 不一致...
```

### 失败 3:矩阵 skip 违规

```text
✗ [ERROR] stories.md: 档位 s 不应包含制品 "stories"。请升档而非降级...
```

### 失败 4:trace 引用失败

```text
✗ [ERROR] proposal.md: 引用 "openspec/changes/foo/req.md#REQ-FN-001" 中的锚点 "REQ-FN-001" 在目标文件中找不到。
```

### 失败 5:AI 公网 LLM 关键词

```text
✗ [ERROR] acceptance.md: 出现公网 LLM/SaaS 关键词 "openai.com"。AI 模型与数据不出企业内网,严禁调用公网 LLM/API/SaaS。
```

## 六、本仓库下的安装方式

OpenSpec Aiko 以 vendored 副本形式集成在仓库内,clone 后只需:

```bash
./scripts/bootstrap-openspec.sh        # 一次性初始化(npm ci + build)
./scripts/aiko-validate.sh             # 跑校验
```

完整集成流程见 [docs/openspec-ci.md](openspec-ci.md)。

未来如果决定发布到 npm 私服,vendored 副本可以删掉:

```bash
npm install -g @aiko/openspec
openspec validate <change> --type change
```

工作流和 hook 都不用改,只调整 `aiko-validate.sh` 的 CLI 解析顺序即可。

## 七、未来扩展路径

按 [tools/openspec-aiko/src/aiko/README.md](../tools/openspec-aiko/src/aiko/README.md) 的清单
增量加新 Validator(每条 1-2 小时,不动 OpenSpec 原文件):

- ⏳ SSoT 内容重复校验(ssot Validator)
- ⏳ 性能预算 / NFR 指标必填校验(perf-budget Validator)
- ⏳ 中文比例守门(language Validator)

每加一条新约束:

1. 在 `tools/openspec-aiko/src/aiko/validators/` 新建 `<name>.ts`,导出 `AikoValidator`。
2. 在 `tools/openspec-aiko/src/aiko/registry.ts` 加 1 行 import + 注册。
3. 跑 `./scripts/bootstrap-openspec.sh --force` 重新编译。
4. 跑 `./scripts/aiko-validate.sh` 验证。

## 八、与现有项目目录结构的兼容

本扩展不改动 aiko-sdd 现有制品位置:

- 制品仍在 `aiko-sdd/openspec/changes/<id>/...` 与 `aiko-sdd/openspec/specs/...`
- schema 仍在 `aiko-sdd/openspec/schemas/<schema-name>/...`
- 扩展只改了 OpenSpec 引擎(在 `tools/openspec-aiko/`)

「等稳定后再考虑是不是要把制品搬进 OpenSpec」这个决策仍然 open,
当前先在引擎层验证扩展能力是否够用。

## 相关文档

- [敏捷分档 docs/agile-tiers.md](agile-tiers.md)
- [需求包内容 docs/requirements-package-contents.md](requirements-package-contents.md)
- [生命周期 docs/lifecycle.md](lifecycle.md)
- [本地 + CI 集成 docs/openspec-ci.md](openspec-ci.md)
- [项目宪法 ../AGENTS.md](../AGENTS.md)
- 扩展源码 README:`tools/openspec-aiko/src/aiko/README.md`
