# 商城选品下单支付 Demo

端到端业务：**商品选择 → 订单创建 → 支付**，覆盖 Aiko 三包 + Git 分支流转。

## OpenSpec 三包

| 包 | 路径 |
| :--- | :--- |
| PD | `openspec/changes/shop-checkout-pd/` |
| Test | `openspec/changes/shop-checkout-test/` |
| Dev | `openspec/changes/shop-checkout/` |

`group: shop-checkout`

## 快速验证

```bash
cd examples/shop-checkout-demo
# 或仓库根目录：
./scripts/ci/shop-checkout-e2e.sh
```

## 用户路径（Browser）

1. `/shop` — 登录并选择「无线鼠标」
2. `/checkout` — 确认订单并支付
3. `/payment/pending` — 待支付
4. 模拟支付成功 → `/payment/success` → 订单详情「已支付」

## API 路径

| 步骤 | API |
| :--- | :--- |
| 选品 | `GET /api/products` |
| 下单 | `POST /api/orders` `{ productId, payerId }` |
| 支付 | `POST /api/payments` |
| 回调 | `POST /api/payments/callback` |

完整流程说明见 [docs/walkthroughs/shop-checkout-lifecycle.md](../../docs/walkthroughs/shop-checkout-lifecycle.md)。
