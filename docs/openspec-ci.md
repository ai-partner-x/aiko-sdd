# OpenSpec 校验集成(本地 + CI)

把 Aiko 硬约束接到本地工作流和 CI 中,让违规无法溜过 review。

> 校验对象是 **AIKO-SDD v2(流转为中心)** 的制品模型:4 条 lane(产品 PD / 架构 arch / 开发 dev / 测试 test)整体可读 Markdown,下游靠 frontmatter `trace.upstream` 全路径指向上游、正文引上游 ID 不重写;校验跑 `aiko.validation.mode: flow`,关掉格式类(entity-schema / perf-budget),守住流转类(matrix / trace 闭环 / scenario-quality / coverage / 顺序)。

## 本地化依赖

OpenSpec Aiko 扩展以**仓库内 vendored 副本**形式集成,不依赖外部 fork 或 npm 注册中心:

```text
aiko-sdd/
└── tools/
    └── openspec-aiko/        ← OpenSpec 1.3.x + Aiko 扩展(src/aiko/)
        ├── src/              (TS 源码,签入 git)
        ├── schemas/          (内置 schemas,签入 git)
        ├── package.json      (签入 git)
        ├── package-lock.json (签入 git)
        ├── node_modules/     (.gitignore,首次跑 bootstrap 时安装)
        └── dist/             (.gitignore,bootstrap 时编译)
```

clone aiko-sdd 后只需跑一次 `./scripts/bootstrap-openspec.sh` 就能用。CI 也跑同一个脚本,行为一致。

## 三个集成点

| 集成点 | 时机 | 配置文件 | 核心命令 |
| :--- | :--- | :--- | :--- |
| **首次 / 升级初始化** | clone 后或 `tools/openspec-aiko/src` 有改动 | — | `./scripts/bootstrap-openspec.sh` |
| **本地手动校验** | 任意时刻 | — | `./scripts/aiko-validate.sh` |
| **本地 pre-commit hook** | 每次 `git commit` | `.pre-commit-config.yaml` | `./scripts/install-pre-commit-hook.sh` |
| **GitHub Actions CI** | PR / push 到 main | `.github/workflows/*.yml` | validate + workflow-gates + release-cd |
| **GitLab CI** | MR / push / tag | `.gitlab-ci.yml` | validate + workflow-gates + release-cd |

**路径 SSOT**：`scripts/ci/ci-paths.yaml`（validate / workflow 两套 paths，三端同步）。

## 1. 初始化(bootstrap)

clone aiko-sdd 后第一件事:

```bash
./scripts/bootstrap-openspec.sh
```

它会:

1. 检测 `tools/openspec-aiko/` 是否存在
2. 缺 `node_modules` → 跑 `npm ci`(锁定版本)
3. 缺 `dist` 或 `src/` 比 `dist/` 新 → 跑 `npm run build`
4. 自检 `bin/openspec.js --version`

二次跑会幂等:已是最新就跳过,只在 src 改动时增量编译。

### 强制重装 + 重编译

```bash
./scripts/bootstrap-openspec.sh --force
```

适用于:依赖大改、TS 配置变化、本地 dist 损坏。

## 2. 本地手动校验

```bash
./scripts/aiko-validate.sh
```

脚本会:

1. 自动定位 OpenSpec Aiko CLI(优先级见下表)
2. 扫 `openspec/changes/` 下全部含 `.openspec.yaml` 的目录(不含 `archive/`)
3. 逐个跑 `openspec validate <name> --type change --strict`(校验模式由 `openspec/config.yaml#aiko.validation.mode: flow` 驱动)
4. 任一失败即 exit 1

`flow` 模式下校验器分两类:

| 类别 | 含义 | 在 flow 模式 |
| :--- | :--- | :--- |
| **格式类** | `entity-schema`(entity-yaml 字段约束)、`perf-budget`(性能预算 YAML 数值) | **关**(v2 几乎不写 entity-yaml,制品以可读 Markdown 为主) |
| **流转类** | `matrix`(分档↔lane 矩阵)、`trace`(`trace.upstream` 闭环)、`scenario-quality`(Scenario GIVEN/WHEN/THEN 质量)、`coverage`(ACC↔TC 对账)、`order`(lane 顺序 PD→arch→dev→test) | **守**(v2 的核心:流转闭环 + 制品齐全) |

CLI 自动定位顺序:

| 顺序 | 路径 | 何时用 |
| :--- | :--- | :--- |
| 1 | `$AIKO_OPENSPEC_CLI` | 显式指定(测试 / debug 用)|
| 2 | `tools/openspec-aiko/bin/openspec.js` + `dist/` 存在 | **默认本地化路径(推荐)** |
| 3 | `../openspec/OpenSpec-1.3.1/bin/openspec.js` | workspace 同级布局(开发期) |
| 4 | `~/Documents/code/local/openspec/...` | 开发机绝对路径 |
| 5 | PATH 上的 `openspec` | 未来发布到 npm 后 |

### 临时禁用 Aiko(只跑 OpenSpec 原校验)

```bash
AIKO_OPENSPEC_ENABLED=0 ./scripts/aiko-validate.sh
```

### 仅跑指定 Validator(debug)

```bash
AIKO_VALIDATORS=matrix ./scripts/aiko-validate.sh
AIKO_VALIDATORS=trace ./scripts/aiko-validate.sh
AIKO_VALIDATORS=scenario-quality ./scripts/aiko-validate.sh
AIKO_VALIDATORS=coverage ./scripts/aiko-validate.sh
AIKO_VALIDATORS=ai-constraints ./scripts/aiko-validate.sh
AIKO_VALIDATORS=matrix,trace ./scripts/aiko-validate.sh
```

## 3. 本地 pre-commit hook

每次 `git commit` 时自动跑,违规拒提交。基于 [pre-commit](https://pre-commit.com/) framework,配置见根目录 `.pre-commit-config.yaml`。

### 安装

```bash
pip install -r requirements-dev.txt   # 或 brew install pre-commit
./scripts/install-pre-commit-hook.sh
```

会执行 `pre-commit install`,写入 `.git/hooks/pre-commit`(由 framework 管理)。

### Hook 清单

| Hook | 本地 pre-commit | GitHub / GitLab CI |
| :--- | :--- | :--- |
| `trailing-whitespace` / `end-of-file-fixer` | ✅ auto-fix | ❌（仅本地） |
| `check-yaml` / `check-merge-conflict` / `detect-private-key` 等 | ✅ | ✅ `run-precommit-checks.sh` |
| `shellcheck` | ✅ | ✅ 同上 |
| `gitleaks` | ✅ | ✅ 同上 |
| **`aiko-validate`** | ✅ | ✅ `aiko-validate.sh`（OpenSpec 全量,flow 模式） |

CI 跑 validator hooks 的方式（与 `.pre-commit-config.yaml` 单源）：

```bash
./scripts/ci/run-precommit-checks.sh
```

### 触发条件（aiko-validate）

仅当本次 commit 的 staged 文件包含以下任意路径时才跑 OpenSpec 校验（与 `scripts/ci/ci-paths.yaml#validate` 对齐）：

```text
openspec/**
AGENTS.md
docs/**
scripts/**
tools/openspec-aiko/**
.github/workflows/**
.gitlab-ci.yml
.pre-commit-config.yaml
```

无关 commit 时 hygiene hook 仍可能跑(仅 staged 文件);`aiko-validate` 直接跳过。

手动全量:

```bash
pre-commit run --all-files
```

### Workflow merge-gate（config 驱动；GitHub / GitLab 通用 job）

`openspec/config.yaml#aiko.gitPaths` 定义各 merge 边的 gates 列表。功能目标由 **change 元数据 + diff** 推导,不在 CI 里 per-feature 写 job。

**本地 / 手动:**

```bash
# MR feature→main（saas-trunk 模型）
./scripts/aiko-merge-gate.sh --merge feature→main --change store-admin --group store-admin

# 指定 demo 跑 E2E gate（示例工程 validate + ci-e2e）
./scripts/aiko-merge-gate.sh --gates validate,ci-e2e --demo payment-demo

# 仅跑某 workflowProfile 声明的 gates
./scripts/aiko-workflow-run.sh --profile new-feature-s --change store-admin

# 等价 OpenSpec 子命令
openspec aiko workflow merge-gate --merge feature→main --change store-admin --group store-admin
openspec aiko workflow run --profile new-feature-s --change store-admin
```

**GitHub / GitLab CI（通用入口）:**

```bash
# 与 CI job 相同逻辑;只打印 plan 不执行
./scripts/ci/run-workflow-gates.sh --dry-run
```

| 平台 | Job / Workflow |
| :--- | :--- |
| GitLab | `aiko-workflow-gates` |
| GitHub | `.github/workflows/workflow-gates.yml` |

二者均调用 `scripts/ci/run-workflow-gates.mjs`:读 MR/PR diff + `aiko.demos` + change `group`/`workflowProfile`,自动规划 merge-gate 或 demo E2E。

config SSOT 校验（改 workflowProfiles / gitPaths 后必跑）:

```bash
./scripts/aiko-validate-workflow-config.sh
```

### 紧急绕过

```bash
SKIP_AIKO_VALIDATE=1 git commit -m "WIP"
# 或者(标准 git --no-verify,跳过所有 hook)
git commit --no-verify -m "..."
```

绕过应在 review-log 留痕(参 AGENTS.md §0)。

### 卸载

```bash
./scripts/install-pre-commit-hook.sh --uninstall
```

## 4. GitHub Actions CI

与 GitLab **对称**的两条 workflow（路径见 `scripts/ci/ci-paths.yaml`）：

| Workflow | 作用 |
| :--- | :--- |
| `openspec-validate.yml` | `run-precommit-checks.sh` + bootstrap + `aiko-validate.sh` |
| `workflow-gates.yml` | `run-workflow-gates.sh`（Playwright 容器,MR E2E） |
| `release-cd.yml` | `run-release-cd.sh`（main / tag 发布 CD） |

### openspec-validate 运行步骤

```text
1. checkout
2. pip install pre-commit → ./scripts/ci/run-precommit-checks.sh
3. setup Node 20 → ./scripts/bootstrap-openspec.sh
4. ./scripts/aiko-validate.sh      (flow 模式:matrix / trace / scenario-quality / coverage / order)
5. (可选) JSON 报告 + trace graph artifact
```

完全使用仓库内 vendored 副本,**不需要任何外部 fork checkout、不需要 token、不需要 npm 私服**。

### 启用 branch protection

到主仓 GitHub Settings → Branches → main → Protection rules:

```text
☑ Require status checks to pass before merging
  Required:
    - Aiko OpenSpec 硬约束校验
    - Aiko workflow gates          ← 改 openspec/changes 或 examples 时
☑ Do not allow bypassing the above settings
```

未通过 CI 的 PR 物理上无法合并。

## 4b. GitLab CI（工程级 + 通用 workflow）

`.gitlab-ci.yml` 只写**通用 job 模板**,不为每个 demo / feature 复制 job。功能 gates 由 config + diff 在运行时规划。

| Job | Stage | 作用 |
| :--- | :--- | :--- |
| `aiko-openspec-validate` | validate | `run-precommit-checks.sh` + bootstrap + `aiko-validate.sh` |
| `aiko-workflow-gates` | workflow | `run-workflow-gates.sh`（MR diff → merge-gate） |
| `aiko-release-cd` | deploy | `run-release-cd.sh` + GitLab Pages（`public/`） |

**`aiko-openspec-validate` 触发**:`openspec/**`、`scripts/**`、`tools/openspec-aiko/**`、`AGENTS.md`、`docs/**` 等变更,或 push 到 default 分支。

**`aiko-workflow-gates` 触发**:`openspec/changes/**`、`examples/**`、workflow gate 脚本 / config 变更;使用 Playwright 镜像跑 demo E2E。与 validate job 路径分离,避免无关 MR 拉起重镜像。

**规划规则**（`scripts/ci/run-workflow-gates.mjs`）：

| diff 命中 | 执行 |
| :--- | :--- |
| `openspec/changes/<name>/` | 按 `group` 找 dev change,跑 `merge-gate --merge feature→main` |
| `examples/<demo>/` 或 `scripts/ci/*-e2e.sh` | 跑 `--gates validate,ci-e2e --demo <key>` |
| dev merge 已覆盖 demo | 不再单独跑 demo gate（去重） |

本地预览 plan：`./scripts/ci/run-workflow-gates.sh --dry-run`

## 4c. CD（main / tag 发布后）

**打 tag（`v*`）→ 自动 CD** 是推荐发版路径:无需 manual job。

```text
git tag v0.1.1 && git push origin v0.1.1
         ↓
GitLab: workflow 规则 ^v → validate → aiko-release-cd → Pages + Release 挂 tgz
GitHub: release-cd.yml (tags: v*) → 同上 + GitHub Release 附件
```

| 平台 | Job / Workflow | 自动触发 |
| :--- | :--- | :--- |
| GitLab | `aiko-release-cd` | **`^v` tag**、default 分支 push |
| GitHub | `release-cd.yml` | **`v*` tag**、main push |

Tag 流水线**不跑** `aiko-workflow-gates`（仅 MR）;CD 前会跑 `aiko-openspec-validate`（tag 匹配 `^v` 时自动）。

GitLab tag CD 完成后 `post-gitlab-release.sh` 会把 `dist/release/*.tgz` 挂到同名 Release。

**Runner 镜像**:GitLab 统一用 `AIKO_CI_IMAGE`（默认 `mcr.microsoft.com/playwright:v1.60.0-jammy`）。宿主机预拉:`./scripts/ci/gitlab-runner-prepull.sh`。

**Runner 无 GitHub**:`.gitlab-ci.yml` 设 `AIKO_CI_LIGHT=1`,validate 走内联 shellcheck/yaml 检查,完整 pre-commit + gitleaks 仍由 GitHub Actions 承担。

**执行内容**（`scripts/ci/run-release-cd.mjs`）：

| 步骤 | 说明 |
| :--- | :--- |
| `release` gate | 全量 validate + pre-archive 条件 |
| `integration` gate | 跨 demo 全量 E2E |
| `archive-group` | 每个 `ready-to-archive` group,跑 `openspec archive --group <feat>`(默认 dry-run) |
| 产物 | `npm pack` → `dist/release/`；E2E 报告 → `public/`（GitLab Pages） |

归档把已合 change merge 进 `specs/`(按 lane 落位):

| 上游 lane | 归并目标 |
| :--- | :--- |
| 架构 arch | `specs/architecture/` |
| 开发 dev spec | `specs/capabilities/` |
| 产品 PD | `specs/requirements/` |
| 测试 test | `specs/test-baseline/` |

归并后 change 目录移入 `changes/archive/`。

**环境变量**（GitLab CI/CD Variables 或 GitHub Secrets）：

| 变量 | 默认 | 说明 |
| :--- | :--- | :--- |
| `AIKO_CD_ARCHIVE` | `0` | `1` = 真执行 `openspec archive --group <feat>` |
| `AIKO_DRY_RUN_ARCHIVE` | `1` | `AIKO_CD_ARCHIVE=1` 时 CD 脚本设为 `0` |
| `AIKO_CD_NPM_PUBLISH` | `0` | `1` + `NPM_TOKEN` = `npm publish` |

本地预览:

```bash
./scripts/ci/run-release-cd.sh --dry-run
```

## 5. 升级 OpenSpec Aiko 副本

当 OpenSpec 上游有新版本,或 `src/aiko/` 扩展层有改动:

```bash
# 1. 在外部 OpenSpec fork 修改 / 同步
cd /path/to/openspec/OpenSpec-1.3.1
git pull upstream main
# (按 src/aiko/README.md 处理 AIKO-PATCH 冲突)

# 2. 同步到 aiko-sdd 的 vendored 副本
cd /path/to/aiko-sdd
rsync -av \
  --exclude='node_modules' --exclude='dist' --exclude='.git' \
  /path/to/openspec/OpenSpec-1.3.1/ tools/openspec-aiko/

# 3. 重新构建并验证
./scripts/bootstrap-openspec.sh --force
./scripts/aiko-validate.sh

# 4. 提交 vendored 改动
git add tools/openspec-aiko/
git commit -m "chore(openspec): sync vendored fork to v1.3.x"
```

未来如果决定发布到 npm 私服,把 `tools/openspec-aiko/` 删掉、改 `aiko-validate.sh` 的 CLI 解析顺序即可,工作流和 hook 都不用动。

## 校验失败如何修复

CI / hook 失败时,在终端先跑一次本地校验定位问题:

```bash
./scripts/aiko-validate.sh
```

按错误信息修对应制品(v2 制品都是可读 Markdown:PD 的 `prd.md`、arch 的 `architecture.md`、dev 的 `dev.md` + `specs/<cap>/spec.md`、test 的 `test.md`):

| 错误关键词 | 修复方向 |
| :--- | :--- |
| `change-type 字段必填` | 在 `.openspec.yaml` 加 `change-type: <xs/s/tech/m/l>`(lane 级开关) |
| `档位 X 必填制品 "Y" 缺失` | 按分档补 lane 制品:`xs`=仅 dev｜`s`=prd+dev+spec+test｜`tech`=arch+dev+spec+test(无 PD)｜`m/l`=全 lane |
| `档位 X 不应包含制品 "Y"` | 删 Y 或升档(如 `xs` 出现 prd.md) |
| `trace.upstream 路径不存在` | 检查下游 frontmatter `trace.upstream` 全路径指向上游文件是否拼对 |
| `锚点 / ID ... 在上游文件中找不到` | 正文引上游 ID(REQ-*/ACC-*/ARCH-*/ADR-*)不重写,检查 ID 拼写或上游确认已定义 |
| `本地 ID ... 在本 change 内任何制品中都未定义` | 检查同 change 内 ID 拼写 |
| `Scenario 缺 GIVEN/WHEN/THEN`（scenario-quality） | `specs/<cap>/spec.md` 行为契约 delta 的 Scenario 三段补齐,并 trace REQ/ACC |
| `ACC ... 无对应 TC`（coverage） | `test.md` 补 `TC-*` 引 ACC,完成 ACC↔TC 证据对账 |
| `lane 顺序错误`（order） | 制品顺序须 PD→arch→dev→test,下游不得先于上游定义 |
| `AI 类需求 ... 缺 ai-boundary.fallback` | AI 手动降级:REQ-FN-* 标注 AI 能力时必含非空 fallback(人工兜底) |
| `prd.md ... 未定义 ACC-*-FALLBACK` | 加一条降级验收门禁(对应 AI 手动降级) |
| `出现公网 LLM/SaaS 关键词` | 不调公网 SaaS:删除公网调用,或加同行否定词(严禁/不调用)说明是反例 |
| `缺 deployment-boundary` | 数据不出内网:加 `network: enterprise-internal-only` 或显式声明"不出企业内网" |
| `非 NFC 中文字符` | 中文优先 + NFC:正文统一 Unicode NFC 规范化 |

完整规则见 `tools/openspec-aiko/src/aiko/README.md`。

## 性能预期

| 场景 | 单次耗时 |
| :--- | :--- |
| `bootstrap-openspec.sh`(已编译,幂等)| <1 s |
| `bootstrap-openspec.sh --force`(全量重建)| ~10-15 s |
| 本地校验 4 个 change | ~200-500 ms |
| 本地校验 50 个 change | ~3-5 s |
| pre-commit hook(仅相关文件 staged)| ~500 ms |
| pre-commit hook(无相关文件)| <10 ms(直接退出)|
| CI 完整流程(checkout + bootstrap + validate)| ~30-45 s(npm cache 命中后)|

## 相关文档

- [敏捷分档 docs/agile-tiers.md](agile-tiers.md)
- [Validator 目录 docs/validator-catalog.md](validator-catalog.md)
- 项目宪法:[../AGENTS.md](../AGENTS.md)
