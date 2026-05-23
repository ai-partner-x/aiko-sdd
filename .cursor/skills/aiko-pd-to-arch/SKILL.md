---
name: aiko-pd-to-arch
description: 从 PD 包(<feature>-pd)创建架构包(<feature>-arch)并自动写入 group/references。当 PD 包就绪、需要 m/l/tech 档架构层制品时使用。
license: MIT
compatibility: 需要 vendored OpenSpec Aiko CLI + 配套的 PD 包已存在于 openspec/changes/<feature>-pd/
metadata:
  author: aiko-team
  version: "1.0"
---

# 从 PD 包创建架构包(Aiko 协议)

本 skill 补齐 **arch-driven** 角色:读 PD 包,创建 `<feature>-arch`,用 bundle CLI 写入 `group` + `references`,再按矩阵起草 architecture / adr / quality-attributes。

## 适用场景

- change-type 为 `tech` / `m` / `l`,且矩阵要求 arch-driven 制品
- PD 包 `<feature>-pd` 已存在,含 `group: <feature>` 字段
- 开发包尚未开始,或需要架构决策先于开发落地

## 工作流程

### Step 1:确认 PD 包与 group

```bash
cat openspec/changes/<feature>-pd/.openspec.yaml
node tools/openspec-aiko/bin/openspec.js bundle resolve <feature>
```

若 PD 包缺 `group`,补上(= feature 短名,与开发包 slug 相同):

```yaml
group: <feature>
```

### Step 2:创建架构包骨架

```bash
node tools/openspec-aiko/bin/openspec.js new change "<feature>-arch" --schema arch-driven
```

编辑 `.openspec.yaml`,`change-type` / `scale` 与 PD 包一致。

### Step 3:写入 bundle metadata(不要手写 references)

```bash
node tools/openspec-aiko/bin/openspec.js bundle apply-metadata <feature> --role arch
```

期望 arch 包 references:

```yaml
references:
  - type: pd
    change: <feature>-pd
```

### Step 4:按矩阵起草制品

用 `aiko-draft-artifact` 逐件起草:

| 制品 | 要点 |
| :--- | :--- |
| `architecture.mdx` | 跨 capability 决策,引 REQ-*/ACC-*/NFR-* ID,不写实现细节 |
| `adr.mdx` | 选型 / 接口 / 降级 / 存储等有后悔风险的决策 |
| `quality-attributes.mdx`(m/l 选填) | 实现策略,目标值仍引 nfr.md |

trace 字段引 PD 包 ID,不重写 EARS / Scenario。

### Step 5:校验

```bash
./scripts/aiko-validate.sh
```

关注 `bundle-references` + `trace` + `matrix` Validator。

### Step 6:报告

```text
架构包: openspec/changes/<feature>-arch/
  group: <feature>
  references: pd → <feature>-pd
  制品: architecture / adr / (quality-attributes)
下一步:
  - 与 `aiko-pd-to-test` 并行（均只依赖 PD）
  - 二者就绪后调用 `aiko-pd-to-dev`（dev-only 或编排模式）
```

## 反例

❌ 手写 references 导致 Collab 依赖图与模板不一致
✅ 一律 `openspec bundle apply-metadata`

❌ 在 architecture 里复述 requirements EARS
✅ 只引 REQ-* / ACC-* ID

## 相关 skill

- `aiko-pd-package` — PD 端写 PD 包
- `aiko-pd-to-test` — 测试包（可与本 skill 并行）
- `aiko-pd-to-dev` — 开发包（读 PD + arch；test 包应先有骨架）
- `aiko-apply-dev` — 三包 validate 后：代码 + PD 验收 E2E
- `aiko-validate-and-fix` — Validator 修复指引
