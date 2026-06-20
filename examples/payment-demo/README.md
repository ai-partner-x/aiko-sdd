# aiko-payment-demo

最小可跑通的 `payment` 真实代码 demo，验证 Aiko OpenSpec 工具链 **PD 验收 E2E 闭环**：

```
payment-pd (ACC) → payment-test (TC) → payment (capability tasks)
  ↓ aiko-apply-dev
真代码 (payment_service/) + 能力单测 + PD 级 E2E (API + Browser)
  ↓
真 evidence (openspec/changes/payment-test/test-evidence.mdx)
```

## 对应的 OpenSpec change

| change | 路径 |
| :--- | :--- |
| PD 包 | [openspec/changes/payment-pd/](../../openspec/changes/payment-pd/) |
| 测试包 | [openspec/changes/payment-test/](../../openspec/changes/payment-test/) |
| 开发包 | [openspec/changes/payment/](../../openspec/changes/payment/) |

## 快速验证

```bash
cd examples/payment-demo

# 1. Python 依赖
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt

# 2. 能力单测 (tasks §2)
.venv/bin/pytest tests/test_payment_service.py

# 3. PD 验收 API E2E (tasks §4.1)
.venv/bin/pytest tests/e2e/api/

# 4. PD 验收 Browser E2E (tasks §4.2)
npm install
npm run test:e2e:payment

# 验收通过后查看 Browser 截图证据
open artifacts/screenshots/TC-PAY-UI-E2E-001-pending-final.png
open artifacts/screenshots/TC-PAY-UI-E2E-002-order-paid-final.png

# 或打开 Playwright HTML 报告（含每步截图 attach）
open artifacts/playwright-report/index.html
```

## MR 内嵌截图（第二个 example）

见 [examples/ci-mr-e2e-report/](../ci-mr-e2e-report/README.md)：开 Merge Request 时 CI 会自动在 MR 评论里贴 pytest/Playwright 摘要 + 浏览器验收截图（不只 Artifacts 下载）。

仓库根目录已配置 [`.gitlab-ci.yml`](../../.gitlab-ci.yml)，MR / 默认分支在 `examples/payment-demo/` 变更时会跑：

```bash
./scripts/ci/payment-demo-e2e.sh
```

**在 GitLab 查看结果：**

| 位置 | 内容 |
| :--- | :--- |
| **MR → Discussion** | 可选：`post-mr-e2e-report.sh` 贴图（功能流水线自行接入，不在工程级 `.gitlab-ci.yml`） |
| 本地 / 功能流水线 artifacts | `examples/payment-demo/artifacts/`：`screenshots/`、`playwright-report/`、日志 txt |
| Pipeline → **Tests** 页签 | JUnit 汇总（pytest + Playwright） |
| Job 日志 | 终端输出（同本地 `pytest` / `playwright test`） |

本地模拟 CI：

```bash
chmod +x scripts/ci/payment-demo-e2e.sh
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=0 ./scripts/ci/payment-demo-e2e.sh
```

## 项目结构

```
payment-demo/
├── payment_service/
│   ├── app.py                    # FastAPI REST + 静态收银台
│   ├── payment_repository.py     # payment_order 持久化
│   ├── migrations/V20260523__payment_order.sql
│   └── ...
├── tests/
│   ├── test_payment_service.py   # §2 能力 TDD
│   └── e2e/
│       ├── api/                  # §3–§4 ACC-PAY-* API E2E
│       └── browser/              # §3–§4 ACC-PAY-* Browser E2E
├── web/                          # 收银台 / 待支付 / 成功页
├── artifacts/                    # 验收运行结果
│   ├── pytest-result.txt
│   ├── playwright-result.txt
│   ├── screenshots/              # Browser E2E 成功截图（trace TC-*）
│   └── playwright-report/        # Playwright HTML 报告
```

## tasks 章节对应

| tasks | 代码 |
| :--- | :--- |
| §1.1 Flyway | `migrations/V20260523__payment_order.sql` |
| §1.2 POST /api/payments | `payment_service/app.py` |
| §1.3 POST /api/payments/callback | `payment_service/app.py` + `signature.py` |
| §2 能力 TDD | `tests/test_payment_service.py` |
| §3–§4 PD E2E | `tests/e2e/api/*` + `tests/e2e/browser/*` |

## AGENTS.md 硬约束

- 不调公网 LLM / 无外部 HTTP
- 回调签名为本地 HMAC，可审计
- 企业内网可部署的单进程 FastAPI + SQLite demo
