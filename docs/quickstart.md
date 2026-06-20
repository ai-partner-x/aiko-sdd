# Aiko OpenSpec 快速上手

新成员从 0 到第一个 change,目标 30 分钟内跑通。

## 你将学到

- 项目结构、关键文档与脚本
- 本地化 OpenSpec Aiko CLI 怎么装
- 起草第一个 change:决策树 → 骨架 → 制品 → 校验
- 装 pre-commit hook 与 CI 配合

## 前置条件

- macOS / Linux(Windows 用 WSL2)
- Node.js ≥ 20.19
- Git
- 已 clone aiko-sdd 仓库

## 0. 项目地图(2 min)

```text
aiko-sdd/
├── AGENTS.md              ← 项目宪法(必读)
├── docs/
│   ├── agile-tiers.md         ← 5 档分档 + 19×5 矩阵
│   ├── single-source-of-truth.md  ← SSoT 准则
│   ├── master-design.md            ← 总纲 + 全集术语表(一份读懂全貌)
│   ├── validator-catalog.md       ← 7 个 Validator 完整规则
│   ├── trace-graph.md             ← 跨 change 引用图(自动生成)
│   └── openspec-ci.md             ← 集成手册
├── openspec/
│   ├── changes/             ← 各 change 目录(本地工作区)
│   └── specs/               ← 已归档稳定契约
├── scripts/
│   ├── bootstrap-openspec.sh    ← 初始化(只跑一次)
│   ├── aiko-validate.sh         ← 校验脚本
│   ├── install-pre-commit-hook.sh  ← 装 pre-commit framework
│   └── build-trace-graph.sh     ← 生成 mermaid 引用图
├── tools/
│   └── openspec-aiko/       ← vendored OpenSpec + Aiko 扩展(签入 git)
└── .cursor/
    ├── skills/aiko-*        ← AI 起草 skill(4 个)
    └── commands/opsx-*      ← 命令面板入口
```

**3 个必读**:`AGENTS.md` / `docs/agile-tiers.md` / `docs/single-source-of-truth.md`。

## 1. 安装(5 min)

```bash
cd aiko-sdd
./scripts/bootstrap-openspec.sh
```

它会:
1. 在 `tools/openspec-aiko/` 跑 `npm ci`(锁定版本)
2. 编译 TypeScript(产物在 `dist/`,被 .gitignore)
3. 自检 `bin/openspec.js --version`

**初次** 约 10-15 秒。再跑会幂等(秒级)。

## 2. 跑通现有 sample(2 min)

```bash
./scripts/aiko-validate.sh
```

期望输出:

```text
[aiko-validate] OpenSpec CLI: ./tools/openspec-aiko/bin/openspec.js
[aiko-validate] 待校验 change: 4 个
  - add-nlp-intent-slot
  - add-nlp-intent-slot-pd
  - add-nlp-intent-slot-test
  - nlp-command-intake-pd

[aiko-validate] === validate: ... ===
Change '...' is valid

========================================
Aiko OpenSpec 校验汇总
========================================
  通过: 4 / 4
[aiko-validate OK] 全部 4 个 change 校验通过。
```

跑通 = 环境 OK。可以开始建自己的 change。

## 3. 装 pre-commit hook(1 min)

```bash
pip install -r requirements-dev.txt   # 或 brew install pre-commit
./scripts/install-pre-commit-hook.sh
```

之后每次 `git commit` 会自动跑 `.pre-commit-config.yaml` 里的 hook,其中 **`aiko-validate`** 在你 stage 了 `openspec/`、`scripts/`、`docs/` 等相关文件时跑 OpenSpec strict 全量校验,违规拒提交。

手动全量:`pre-commit run --all-files`

紧急绕过:`SKIP_AIKO_VALIDATE=1 git commit ...` 或 `git commit --no-verify`(应在 review-log 留痕)。

## 4. 建第一个 change(15 min)

### 4.1 决定档位(决策树)

按 [docs/agile-tiers.md](agile-tiers.md) 顺序自检:

```text
1. 改动是否影响外部行为?       否 → tech
2. 跨多业务线 / 战略级?         是 → l
3. 跨子模块 / 调 NFR / 新能力?  是 → m
4. 1 天内完成且不改 spec?       是 → xs
5. 默认                         → s
```

不确定**永远升一档**,不允许降档求加速。

**示例**:加一个新意图槽位 `meeting_room_apply`(预订会议室)。
- 改动影响外部行为(用户能用新意图)→ 不是 tech
- 单 capability 内部 → 不是 l / m
- 1-3 周完成 → **s 档**

### 4.2 决定 schema(角色包)

s 档典型 3 个 change:

| change 名 | schema | 主笔角色 | 制品 |
| :--- | :--- | :--- | :--- |
| `add-meeting-room-apply-pd` | `pd-driven` | 产品 | requirements / acceptance / glossary 等(s 档矩阵决定) |
| `add-meeting-room-apply` | `spec-driven-s` | 开发 | proposal / specs / tasks |
| `add-meeting-room-apply-test` | `test-driven` | 测试 | test-cases |

### 4.3 创建骨架

```bash
# PD 包
mkdir -p openspec/changes/add-meeting-room-apply-pd
cat > openspec/changes/add-meeting-room-apply-pd/.openspec.yaml <<EOF
schema: pd-driven
change-type: s
scale: small
EOF

# 开发包
mkdir -p openspec/changes/add-meeting-room-apply
cat > openspec/changes/add-meeting-room-apply/.openspec.yaml <<EOF
schema: spec-driven-s
change-type: s
scale: small
EOF

# 测试包
mkdir -p openspec/changes/add-meeting-room-apply-test
cat > openspec/changes/add-meeting-room-apply-test/.openspec.yaml <<EOF
schema: test-driven
change-type: s
scale: small
EOF
```

跑校验确认骨架合法:

```bash
./scripts/aiko-validate.sh
```

会报缺必填制品(s 档矩阵 ●)的 ERROR,例:`档位 s 必填制品 "requirements" 缺失`。这是预期。

### 4.4 起草制品(参 19×5 矩阵)

s 档典型 6 件套:

| change | 制品 | 矩阵规则 |
| :--- | :--- | :--- |
| pd | requirements.md | ● |
| pd | acceptance.md | ● |
| pd | glossary.md | ○(团队偏好) |
| pd | nfr.md | ⚡(改 NFR 数字时必填) |
| pd | adr.md(归 arch 包,s 档常合并到 spec 包) | ⚡(引入新依赖时必填) |
| pd | ai-spec.md | ⚡(AI 类必填) |
| dev | proposal.md | ● |
| dev | specs/**/*.md | ● |
| dev | tasks.md | ● |
| test | test-cases.md | ● |

最简起草顺序:`requirements → acceptance → proposal → specs → tasks → test-cases`。

每件起草完跑 `./scripts/aiko-validate.sh` 增量验证。**不要积累到最后批量改**。

### 4.5 参考标杆样板

| 档位 | 阶段 | 完整样板 |
| :--- | :--- | :--- |
| s 档 3 件套(已完工) | ready-to-archive | [add-nlp-intent-slot{-pd,,-test}/](../openspec/changes/) — 全 tasks 勾完、test-evidence 全 pass、review-log 已落,适合学习"完工应该长啥样" |
| m 档 4 件套(开发中) | draft | [nlp-command-intake{-pd,-arch,,-test}/](../openspec/changes/) — pd 入度 3 形成 SSoT 中心,arch / dev / test 三向引用,test-evidence 仍是骨架,适合学习"全跨角色协作" |

### 4.6 用 AI skill 加速

如果你用 Cursor / Kiro,本仓库提供 4 个 skill:

| skill | 何时用 |
| :--- | :--- |
| `aiko-new-change` | 建新 change(决策树 + 骨架) |
| `aiko-draft-artifact` | 起草任意单个制品(矩阵 + SSoT 守则) |
| `aiko-pd-package` | PD 起草 PD 包(m/l 档专用) |
| `aiko-validate-and-fix` | 跑校验 + 按错误码自动修 |

调用方式因工具而异(参 `.cursor/skills/<skill>/SKILL.md`)。

## 5. 提交流程(2 min)

```bash
git checkout -b feat/add-meeting-room-apply
git add openspec/changes/add-meeting-room-apply{,-pd,-test}
git commit -m "feat(meeting-room): add 申请会议室意图 (s 档)"
# pre-commit hook 自动跑 validate
git push -u origin feat/add-meeting-room-apply
gh pr create --title "feat(meeting-room): 申请会议室意图" --body "..."
```

GitHub Actions 会自动跑 `./scripts/aiko-validate.sh`,strict 模式拒绝 ERROR/WARNING 通过。

## 6. 归档(change 完成后)

实施完成 + tasks 全勾完 + test-evidence 已生成 + review-log 已记录后,**在 .openspec.yaml 中加 `status: ready-to-archive`**,触发 pre-archive Validator 完整性检查:

```yaml
schema: spec-driven-s
change-type: s
scale: small
status: ready-to-archive   # ← 加这一行,Validator 自动跑归档前检查
```

跑校验确认 0 ERROR + 0 WARNING:

```bash
./scripts/aiko-validate.sh
```

或者用环境变量批量启用(适合归档批审):

```bash
AIKO_PRE_ARCHIVE=1 ./scripts/aiko-validate.sh
```

参考 [add-nlp-intent-slot{-pd,,-test}/](../openspec/changes/) 三件套作为"已完工归档候选"的金标准样板:tasks 全勾完、test-evidence 全 pass、review-log 留痕、status: ready-to-archive。

确认通过后,用 OpenSpec 归档命令(具体方式见 OpenSpec 文档)将 change 移到 `openspec/changes/archive/`。

## 7. 跨 change 引用图(可选)

任何时候想可视化 change 关系:

```bash
./scripts/build-trace-graph.sh
```

输出 `docs/trace-graph.md`,含 mermaid 图(节点 = change,边 = trace 引用),按档位上色。在 GitHub / VSCode 直接渲染。

## 常见问题

### Q1:我不确定该建几个 change

按主笔角色拆。规则:

- 一个 schema(pd/arch/dev/test)= 一个 change
- s 档常拆 3 个(pd + dev + test)
- m / l 档拆 4 个(pd + arch + dev + test)
- xs / tech 不建 PD 包

### Q2:strict 模式 WARNING 怎么办?

必须修 **或** 在 `review-log.md` 显式豁免。豁免理由要充分(如英文术语密集、yaml metadata 占比高)。CI 会拒绝未处理的 WARNING。

### Q3:我要引用上游 change 的 ID,但 ID 还没定

先用 trace.upstream 留路径占位,实施时再补锚点。Validator 只校验文件存在,锚点未定时会报 ERROR,这就是该补的信号。

### Q4:Validator 报某条 INFO,我要不要修?

INFO 是提示,不强制修。但**必须**在 review-log 显式备注:接受 / 不接受 / 后续行动。

### Q5:能跳过 Aiko 扩展只跑 OpenSpec 原校验吗?

可以(用于 debug):

```bash
AIKO_OPENSPEC_ENABLED=0 ./scripts/aiko-validate.sh
```

但提交不允许跳过,CI 会强制跑 Aiko 校验。

## 速查表

| 我想... | 命令 |
| :--- | :--- |
| 初始化(clone 后) | `./scripts/bootstrap-openspec.sh` |
| 跑校验 | `./scripts/aiko-validate.sh` |
| 装 pre-commit hook | `./scripts/install-pre-commit-hook.sh` |
| 看完整 issue(含 INFO) | `node tools/openspec-aiko/bin/openspec.js validate <name> --type change --json` |
| 仅启用某 Validator | `AIKO_VALIDATORS=matrix,trace ./scripts/aiko-validate.sh` |
| 启用归档前检查 | `AIKO_PRE_ARCHIVE=1 ./scripts/aiko-validate.sh` |
| 生成引用图 | `./scripts/build-trace-graph.sh` |
| 跑全部测试 | `cd tools/openspec-aiko && npm run test:aiko` |

## 相关文档

- [项目宪法 AGENTS.md](../AGENTS.md)(必读)
- [敏捷分档](agile-tiers.md)(决策树 + 19×5 矩阵)
- [单一事实源](single-source-of-truth.md)(每个事实只在一处)
- [总纲 + 全集术语表](master-design.md)(一份读懂全貌)
- [Validator 目录](validator-catalog.md)(12 个 Validator 完整规则)
- [集成手册](openspec-ci.md)(本地 + CI 详细)
