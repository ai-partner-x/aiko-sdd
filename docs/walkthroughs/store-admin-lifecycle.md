# 店铺管理系统 — 完整流转 Walkthrough

`group: store-admin` · 场景：**创建店铺 → 上架商品 → 停用拦截**

## 1. 需求概览（产品设计）

| 需求 | 说明 |
| :--- | :--- |
| REQ-FN-SA-001 | 创建与查询店铺 |
| REQ-FN-SA-002 | 店铺停用 |
| REQ-FN-SA-003 | 店铺内商品上架 |

| 验收 ACC | 业务流程 |
| :--- | :--- |
| ACC-SA-FLOW-001 | 建店 → 上架 → 列表可见 |
| ACC-SA-FLOW-002 | 停用 → 拒绝上架 (403) |

## 2. 四角色制品包

| 角色 | 目录 | 核心产出 |
| :--- | :--- | :--- |
| 产品 PD | `store-admin-pd/` | requirements + acceptance |
| 架构 Arch | `store-admin-arch/` | ADR-SA-001（FastAPI + SQLite） |
| 测试 Test | `store-admin-test/` | test-cases + test-evidence |
| 开发 Dev | `store-admin/` | specs + tasks + **aiko.pipeline** |

## 3. 流程线（Validator → TDD → E2E → Pipeline）

```text
① 四包起草 + bundle apply-metadata
② ./scripts/aiko-validate.sh          （制品门禁 DoR）
③ aiko-dev-pipeline / advance-node:
     dor → impl → tdd → e2e_gen → e2e_run → evidence → ready
④ tasks §1 TDD → §3 E2E 脚本 → §4 跑绿 → §5 evidence
```

## 4. Git 工作流（AI 模式）

```text
develop                    DoR：四包 validate
feature/store-admin        §1–§4 L2 E2E 全绿 + pipeline ≥ e2e_run
    │ merge
develop                    L3 集成（本示例与 main 同步演示）
```

## 5. 命令速查

```bash
# DoR
./scripts/aiko-validate.sh
node tools/openspec-aiko/bin/openspec.js bundle apply-metadata store-admin

# Pipeline（dev 包）
./scripts/pipeline/advance-node.sh --change store-admin --to impl
./scripts/pipeline/advance-node.sh --change store-admin --to tdd
./scripts/pipeline/advance-node.sh --change store-admin --to e2e_gen
./scripts/pipeline/advance-node.sh --change store-admin --to e2e_run
./scripts/pipeline/check-pipeline-gate.sh --change store-admin --min-node e2e_run

# L2 E2E
./scripts/ci/store-admin-e2e.sh
```

## 6. 代码仓

`examples/store-admin-demo/` — FastAPI :8767 + `/admin` 管理页 + Playwright
