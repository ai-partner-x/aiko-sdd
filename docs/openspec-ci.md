# OpenSpec 校验集成(本地 + CI)

把 Aiko 硬约束接到本地工作流和 CI 中,让违规无法溜过 review。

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
| **本地 pre-commit hook** | 每次 `git commit` | `.git/hooks/pre-commit` | `./scripts/install-pre-commit-hook.sh` |
| **GitHub Actions CI** | PR / push 到 main | `.github/workflows/openspec-validate.yml` | 自动跑 |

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
3. 逐个跑 `openspec validate <name> --type change --strict`
4. 任一失败即 exit 1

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
AIKO_VALIDATORS=ai-constraints ./scripts/aiko-validate.sh
AIKO_VALIDATORS=matrix,trace ./scripts/aiko-validate.sh
```

## 3. 本地 pre-commit hook

每次 `git commit` 时自动跑,违规拒提交。

### 安装

```bash
./scripts/install-pre-commit-hook.sh
```

写入 `.git/hooks/pre-commit`,带 `# AIKO_PRE_COMMIT_HOOK_v1` 标记。

### 触发条件

仅当本次 commit 的 staged 文件包含以下任意路径时才跑:

```text
openspec/**
AGENTS.md
docs/**
scripts/aiko-validate.sh
.github/workflows/openspec-validate.yml
```

无关 commit 直接放过(0 性能影响)。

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

`.github/workflows/openspec-validate.yml` 已经定义。触发条件:

- **PR 到 main / master / develop**:任何 change/AGENTS.md/docs/scripts/tools/openspec-aiko 改动
- **push 到 main / master**:同上
- **手动**:Actions UI 点 "Run workflow"

### 运行步骤

```text
1. checkout aiko-sdd(含 vendored tools/openspec-aiko/)
2. setup Node.js 20 + npm cache(基于 tools/openspec-aiko/package-lock.json)
3. ./scripts/bootstrap-openspec.sh    (npm ci + build)
4. ./scripts/aiko-validate.sh         (跑全部 change 校验)
5. (可选) 上传 JSON 报告作为 artifact
```

完全使用仓库内 vendored 副本,**不需要任何外部 fork checkout、不需要 token、不需要 npm 私服**。

### 启用 branch protection

到主仓 GitHub Settings → Branches → main → Protection rules:

```text
☑ Require status checks to pass before merging
  Required: Aiko OpenSpec 硬约束校验
☑ Do not allow bypassing the above settings
```

未通过 CI 的 PR 物理上无法合并。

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

按错误信息修对应制品:

| 错误关键词 | 修复方向 |
| :--- | :--- |
| `change-type 字段必填` | 在 `.openspec.yaml` 加 `change-type: <xs/s/tech/m/l>` |
| `schema "..." 与 change-type "..." 不一致` | schema 后缀必须等于 change-type(spec-driven-* 系列)|
| `档位 X 必填制品 "Y" 缺失` | 按 `docs/agile-tiers.md` 矩阵补 Y.md |
| `档位 X 不应包含制品 "Y"` | 删 Y.md 或升档 |
| `引用的上游文件不存在` | 检查 trace.upstream 路径拼写 |
| `锚点 ... 在目标文件中找不到` | 检查 ID 拼写,或上游确认已定义 |
| `本地 ID ... 在本 change 内任何制品中都未定义` | 检查同 change 内 ID 拼写 |
| `AI 类需求 ... 缺 ai-boundary.fallback` | REQ-FN-* + ai-boundary.enabled: true 必含非空 fallback |
| `acceptance.md ... 未定义 ACC-*-FALLBACK` | 加一条降级验收门禁 |
| `出现公网 LLM/SaaS 关键词` | 删除公网调用,或加同行否定词(严禁/不调用)说明是反例 |
| `缺 deployment-boundary` | 加 `network: enterprise-internal-only` 或显式声明"不出企业内网" |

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
- [OpenSpec Aiko 扩展集成 docs/openspec-aiko-extension.md](openspec-aiko-extension.md)
- 扩展源码 README:`tools/openspec-aiko/src/aiko/README.md`
- 项目宪法:[../AGENTS.md](../AGENTS.md)
