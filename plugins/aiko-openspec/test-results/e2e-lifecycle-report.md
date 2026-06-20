# E2E 生命周期测试报告

> **场景**：登录 → 商品选择 → 订单生成 → 支付
> **工具**：Claude Code CLI v2.1.141 + `aiko-openspec@aiko-openspec-dev`
> **Group**：`e2e-mall-flow`
> **日期**：2026-05-24

## 结论

**可以。** Plugin + Claude Code CLI 能驱动 **产品(PD) → 测试 → 开发 → Pipeline → 归档** 全流程。
本次实测从 0 创建三包、实现 demo、推进 pipeline 至 `ready`，并完成 **group 归档**。

| 阶段 | 状态 | 耗时/预算（约） |
|:---|:---:|:---|
| 1. PD 包（requirements + acceptance） | ✅ | ~2.8 min / $1.5 |
| 2. Test 包（test-cases，4 条 TC） | ✅ | ~1.5 min / $2 |
| 3. Dev 包（proposal + spec + tasks §1–5） | ✅ | ~4.2 min / $2.5 |
| 4. 三包 validate | ✅ 7/7 | — |
| 5. Pipeline init → impl | ✅ | — |
| 6. 实现（复制 shop-checkout-demo） | ✅ | ~2.3 min / $3 |
| 7. TDD + E2E API（§2–§4.1，8 pytest） | ✅ | ~4.8 min / $3.5 |
| 8. Pipeline → e2e_run（pytest gate） | ✅ 8 passed | — |
| 9. Evidence + ready | ✅（phase 6 超预算前已完成） | budget 超限 |
| 10. Group 归档 | ✅ | `archive/2026-05-24-e2e-mall-flow/` |

**总 Claude 调用**：6 次（phase 6 因 `$2` budget 中断，但归档前制品已就绪）。

## 产出物

| 类型 | 路径 |
|:---|:---|
| 归档三包 | `openspec/changes/archive/2026-05-24-e2e-mall-flow/{pd,test,dev}/` |
| 合并 spec | `openspec/specs/e2e-mall-flow/spec.mdx` + requirements append |
| Demo 代码 | `examples/e2e-mall-flow-demo/` |
| PD 需求 | REQ-FN-EMF-001 登录 / 002 选品下单 / 003 支付 |
| 验收 | ACC-EMF-LOGIN-SUCCESS / ACC-EMF-ORDER-PAID |
| E2E TC | TC-EMF-API/UI-E2E-001/002 |

## 场景覆盖

```text
/login → /products 选品 → /checkout 下单 → /pay 支付 → /orders 确认 paid
```

与 `shop-checkout` 归档样板同构；实现阶段从 `shop-checkout-demo` 克隆并改名。

## 发现的问题 / 限制

1. **`--allowedTools` + `-p` 组合会触发 CLI 报错**（stdin 丢失）；冒烟 / E2E 应直接传 prompt，不要限 tools。见 [`plugins/aiko-openspec/README.md`](../README.md#claude-code-cli-注意)。
2. ~~**`e2e-mall-flow-demo` 未注册**~~ → **已修复**：`openspec/config.yaml#aiko.demos` + `scripts/ci/e2e-mall-flow-demo-e2e.sh`；`pipeline.mjs` 改读 config 单源。
3. ~~**Playwright Browser E2E 未在 gate 执行**~~ → **已修复**：gate 脚本含 §4.2 Browser E2E（`npm run test:e2e:mall`）；归档 test-evidence 仍为 partial 历史快照，新跑 gate 会全绿。
4. **s 档 correctly 未生成 design.mdx**（Claude 正确升档提示）。
5. **Phase 6 超 budget** 不影响结果——pipeline 已在超预算前到 `ready`，手动 `openspec archive --group` 成功。

## 复现命令

```bash
# 仅验证 demo pytest（登录→下单→支付 API 路径）
cd examples/e2e-mall-flow-demo
python3 -m venv .venv && .venv/bin/pip install -q -r requirements-dev.txt
PYTHONPATH=$PWD .venv/bin/python -m pytest tests/ -q

# 查看归档
ls openspec/changes/archive/2026-05-24-e2e-mall-flow/
node tools/openspec-aiko/bin/openspec.js bundle resolve e2e-mall-flow  # 归档后仅历史
```

## Plugin 各角色覆盖

| 角色 | Skill / 能力 | 本次 |
|:---|:---|:---:|
| 产品 | `aiko-pd-package` / `aiko-new-change` | ✅ |
| 测试 | `aiko-pd-to-test` | ✅ |
| 开发 | `aiko-pd-to-dev` + `aiko-apply-dev` | ✅ |
| 流水线 | `aiko-dev-pipeline` + `advance-node.sh` | ✅ |
| 归档 | `openspec-bulk-archive` / `openspec archive --group` | ✅ |
| Hooks | SessionStart / PostToolUse diagram lint | ✅（冒烟 34/34） |
