# 商城选品下单支付 — 完整流转 Walkthrough

`group: shop-checkout` · 场景：**选商品 → 创建订单 → 支付**

## 1. 制品包

| 角色 | 目录 | 核心 ACC/TC |
| :--- | :--- | :--- |
| PD | `shop-checkout-pd/` | ACC-SC-FLOW-001/002 |
| Test | `shop-checkout-test/` | TC-SC-* E2E |
| Dev | `shop-checkout/` | tasks §1–§5 |

## 2. Git 分支（AI 模式）

```text
develop          DoR：三包 validate + bundle resolve
feature/shop-checkout   §1–§4 L2 E2E 全绿
develop          L3 集成回归
release/v0.2-shop-checkout   正式 test-evidence
main             group archive → specs/
```

## 3. 命令速查

```bash
# DoR
./scripts/aiko-validate.sh
node tools/openspec-aiko/bin/openspec.js bundle resolve shop-checkout

# L2/L3 E2E
./scripts/ci/shop-checkout-e2e.sh

# 归档（main）
node tools/openspec-aiko/bin/openspec.js archive --group shop-checkout -y --skip-review
```

## 4. 代码仓

`examples/shop-checkout-demo/` — FastAPI + SQLite + Playwright
