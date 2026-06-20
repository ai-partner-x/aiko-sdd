# examples 模块详情文档

## 1. 引言

examples 模块是 aiko-sdd（Aiko OpenSpec SDD 工具链）仓库的示例与演示层。它的核心使命是为 OpenSpec 工具链（PD 包 -> 架构 -> 开发包 -> 测试包）产出的制品提供**真实可运行的代码验证**，而非仅停留在文档层面。每个 demo 场景都完整映射对应的 `openspec/changes/<name>/` 目录，证明从 spec 到 code 到 test 再到 evidence 的完整链路可追溯、可复现。

该模块当前在仓库中实现为一个统一的 `checkout-l-demo` 目录，承载商城端到端生命周期场景（登录 -> 商品浏览 -> 下单 -> 支付 -> 订单状态确认）。从 OpenSpec 三包视角看，它对应 `checkout-l-pd`（PD 包）、`checkout-l-test`（测试包）和 `checkout-l`（开发包），形成 L 档（large scale）完整的 pipeline 流转闭环。

该模块不属于核心业务代码，不部署到生产环境。它是 Aiko OpenSpec 工具链的**活证据**——每个 demo 的 artifacts 目录存放 pytest/Playwright 真实运行结果（截图、JUnit XML、HTML 报告），供 `test-evidence.mdx` 引用，形成 spec-to-code-to-evidence 的闭环可验证性。

## 2. 项目结构

| 路径 | 用途 |
| :--- | :--- |
| `examples/checkout-l-demo/` | 商城端到端生命周期 demo 根目录 |
| `examples/checkout-l-demo/shop_checkout_service/app.py` | FastAPI 主应用，定义全部 API 路由与页面路由 |
| `examples/checkout-l-demo/shop_checkout_service/db.py` | SQLite 连接工厂 + Flyway 风格迁移执行器 |
| `examples/checkout-l-demo/shop_checkout_service/product_repository.py` | 商品 Repository（list_active / get） |
| `examples/checkout-l-demo/shop_checkout_service/order_repository.py` | 订单 Repository（create_from_product / link_payment / sync_payment_status） |
| `examples/checkout-l-demo/shop_checkout_service/payment_repository.py` | 支付 Repository（create / get / mark_paid），含 PaymentError 异常类 |
| `examples/checkout-l-demo/shop_checkout_service/signature.py` | HMAC-SHA256 回调签名生成与验证 |
| `examples/checkout-l-demo/shop_checkout_service/migrations/V20260523__shop_checkout.sql` | 建表 + 种子数据 SQL（product / shop_order / payment_order） |
| `examples/checkout-l-demo/web/` | 前端静态页面（shop / checkout / pending / success / order-detail） |
| `examples/checkout-l-demo/tests/test_shop_checkout_service.py` | pytest 能力单测（3 个 Scenario 类，7 个用例） |
| `examples/checkout-l-demo/tests/e2e/api/` | API E2E 测试（登录会话 + 订单支付全流程） |
| `examples/checkout-l-demo/tests/e2e/browser/` | Playwright Browser E2E 测试（TypeScript spec + evidence 截图工具） |
| `examples/checkout-l-demo/artifacts/` | 测试运行产物（截图、JUnit XML、HTML 报告） |
| `examples/checkout-l-demo/prototype/` | 产品原型（HTML + MDX 产品设计文档） |
| `examples/checkout-l-demo/playwright.config.js` | Playwright 配置（webServer 自动启停 uvicorn） |
| `examples/checkout-l-demo/package.json` | Node.js 依赖（@playwright/test 1.60.0） |
| `examples/checkout-l-demo/requirements.txt` | Python 运行时依赖（fastapi / uvicorn / httpx） |
| `openspec/changes/checkout-l-pd/` | PD 包（product-design / acceptance / requirements / nfr / stories 等） |
| `openspec/changes/checkout-l-test/` | 测试包（test-cases / test-evidence） |
| `openspec/changes/checkout-l/` | 开发包（spec / design / proposal / tasks） |
| `scripts/ci/checkout-l-demo-e2e.sh` | CI 集成脚本（venv 创建 + pytest 全量运行 + 产物输出） |

## 3. 核心组件

### 3.1 FastAPI 应用层（app.py）

`shop_checkout_service/app.py` 是整个 demo 的入口。它采用工厂函数 `create_app(db_path)` 模式，接收数据库路径参数，内部初始化三个 Repository 实例（ProductRepository / OrderRepository / PaymentRepository），并注册所有 API 路由和静态文件服务。所有受保护接口通过 `require_auth()` 函数校验 Bearer token（硬编码 `demo-api-key`），未携带或错误 token 返回 401。该文件同时定义了 Pydantic request model（CreateOrderFromProductRequest / CreatePaymentRequest / CallbackRequest）以及全局 PaymentError 异常处理器。

**关键文件**: `file://examples/checkout-l-demo/shop_checkout_service/app.py`

### 3.2 数据层（db.py + migrations）

`db.py` 提供 SQLite 连接工厂，核心逻辑是 `apply_migrations()` 函数——它扫描 `migrations/` 目录下所有 `V*.sql` 文件，按字典序执行（Flyway 风格版本号命名）。当前只有一个迁移文件 `V20260523__shop_checkout.sql`，创建三张表（product / shop_order / payment_order）并插入两条种子商品数据（无线鼠标 99.5 元、机械键盘 299.0 元）。`connect()` 函数默认使用 `:memory:` 内存数据库，保证测试隔离性。

**关键文件**: `file://examples/checkout-l-demo/shop_checkout_service/db.py`, `file://examples/checkout-l-demo/shop_checkout_service/migrations/V20260523__shop_checkout.sql`

### 3.3 Repository 层

三个 Repository 类均基于 `sqlite3.Connection`，采用 frozen dataclass 作为记录载体：

- **ProductRepository**: 只读仓库，提供 `list_active()`（按 product_id 排序查询 status='active' 的商品）和 `get(product_id)`（按主键查找，不存在抛 KeyError）。
- **OrderRepository**: 核心业务仓库。`create_from_product()` 生成 `ORD-{uuid前10位大写}` 格式的订单号，初始状态 `pending`。`link_payment()` 将支付单 ID 关联到订单。`sync_payment_status()` 在回调成功后同步订单状态。所有写操作使用 `datetime('now')` 更新 `updated_at`。
- **PaymentRepository**: 支付核心。`create()` 校验金额必须大于 0 且与订单金额一致（AMOUNT_MISMATCH 检查）。`mark_paid()` 实现幂等性——相同 channel_txn_id 的重复调用直接返回，不同 channel_txn_id 的重复支付返回 409 CONFLICT。支付单 ID 格式为 `PAY-{uuid前12位大写}`。

**关键文件**: `file://examples/checkout-l-demo/shop_checkout_service/order_repository.py`, `file://examples/checkout-l-demo/shop_checkout_service/payment_repository.py`, `file://examples/checkout-l-demo/shop_checkout_service/product_repository.py`

### 3.4 HMAC 签名模块（signature.py）

支付回调的安全验证层。`sign_callback()` 使用 HMAC-SHA256 算法，以 `payment_id:channel_txn_id` 作为 payload、硬编码密钥 `payment-demo-callback-secret` 生成十六进制签名。`verify_callback_signature()` 使用 `hmac.compare_digest()` 进行常量时间比较，防止时序攻击。`/api/test/simulate-callback/{payment_id}` 端点是测试辅助接口，自动生成合法签名并触发回调。

**关键文件**: `file://examples/checkout-l-demo/shop_checkout_service/signature.py`

### 3.5 前端页面层（web/）

纯 HTML + Vanilla JS 实现的 5 个页面，通过 FastAPI 的 FileResponse 和 StaticFiles 提供服务：

- **shop.html / shop.js**: 商品列表页。点击「登录 USER-01」后加载商品，点击「立即购买」跳转到 checkout 页并携带 productId。
- **checkout.html / checkout.js**: 结算页。登录后加载商品详情，提交时依次调用 `POST /api/orders` 和 `POST /api/payments`，成功后跳转 pending 页。
- **pending.html / pending.js**: 待支付页。展示支付单号和金额，点击「模拟支付成功」调用 `/api/test/simulate-callback/` 端点。
- **success.html / success.js**: 支付成功页。展示支付单号和订单号，提供「查看订单」链接。
- **order-detail.html / order-detail.js**: 订单详情页。根据 URL 路径中的 orderId 查询订单状态，paid 状态显示为「已支付」。

**关键文件**: `file://examples/checkout-l-demo/web/`

### 3.6 三层测试体系

测试分为能力单测、API E2E 和 Browser E2E 三层：

- **能力单测** (`tests/test_shop_checkout_service.py`): 3 个 Scenario 类（TestUnknownSkuOrder / TestUnauthAccessRejected / TestDuplicatePayRejected），共 7 个 pytest 用例，覆盖未知 SKU 404、未授权 401、重复支付 409 三个核心场景。使用 httpx AsyncClient + ASGITransport 直接调用 FastAPI app。
- **API E2E** (`tests/e2e/api/`): 2 个测试文件。`test_login_session.py` 验证合法/非法/缺失 token 三种认证场景。`test_order_paid_flow.py` 覆盖完整链路：列商品 -> 下单 pending -> 创建支付 -> HMAC 签名回调 -> paid 状态确认 -> 二次支付 409 拒绝。
- **Browser E2E** (`tests/e2e/browser/`): 2 个 Playwright spec。`test_login_session.spec.ts` 验证登录态可见性。`test_order_paid_flow.spec.ts` 覆盖完整用户路径（/shop -> /checkout -> /payment/pending -> /payment/success -> 订单详情「已支付」）。evidence.ts 工具函数将截图保存到 `artifacts/screenshots/` 并附加到 Playwright test report。

**关键文件**: `file://examples/checkout-l-demo/tests/test_shop_checkout_service.py`, `file://examples/checkout-l-demo/tests/e2e/api/test_order_paid_flow.py`, `file://examples/checkout-l-demo/tests/e2e/browser/test_order_paid_flow.spec.ts`

## 4. 架构总览

```mermaid
graph TB
    subgraph "Browser (Playwright E2E)"
        SHOP["/shop<br>商品列表"]
        CHECKOUT["/checkout<br>结算"]
        PENDING["/payment/pending<br>待支付"]
        SUCCESS["/payment/success<br>支付成功"]
        ORDER["/order/{id}<br>订单详情"]
    end

    subgraph "FastAPI app.py"
        direction TB
        AUTH["require_auth()<br>Bearer Token 校验"]
        ROUTES["API 路由层"]
        PAGES["页面路由层<br>FileResponse"]
    end

    subgraph "Repository 层"
        PROD_R["ProductRepository<br>list_active / get"]
        ORD_R["OrderRepository<br>create_from_product<br>link_payment<br>sync_payment_status"]
        PAY_R["PaymentRepository<br>create / get / mark_paid"]
    end

    subgraph "安全层"
        SIG["signature.py<br>HMAC-SHA256<br>sign_callback / verify"]
    end

    subgraph "数据层"
        DB["db.py<br>connect + apply_migrations"]
        SQL["V20260523__shop_checkout.sql<br>product / shop_order / payment_order"]
    end

    subgraph "OpenSpec 三包"
        PD["checkout-l-pd/<br>product-design / acceptance<br>requirements / nfr"]
        DEV["checkout-l/<br>spec / design / tasks"]
        TEST["checkout-l-test/<br>test-cases / test-evidence"]
    end

    SHOP --> CHECKOUT --> PENDING --> SUCCESS --> ORDER

    SHOP -->|GET /api/products| ROUTES
    CHECKOUT -->|POST /api/orders<br>POST /api/payments| ROUTES
    PENDING -->|POST /api/test/simulate-callback| ROUTES
    ORDER -->|GET /api/orders/:id| ROUTES

    ROUTES --> AUTH
    AUTH --> PROD_R
    AUTH --> ORD_R
    AUTH --> PAY_R
    ROUTES -->|callback| SIG

    PROD_R --> DB
    ORD_R --> DB
    PAY_R --> DB
    DB --> SQL

    PD -->|验收标准| TEST
    DEV -->|spec 驱动| PD
    TEST -->|test-evidence| DEV

    PAGES --> SHOP
    PAGES --> CHECKOUT
    PAGES --> PENDING
    PAGES --> SUCCESS
    PAGES --> ORDER
```

## 5. 详细组件分析

### 5.1 订单创建流程

`POST /api/orders` 端点接收 `{productId, payerId}` 请求体。在 `app.py` 第 70-90 行，处理流程为：

1. `require_auth()` 校验 Bearer token
2. `products.get(body.productId)` 查找商品，不存在抛 KeyError -> 404 PRODUCT_NOT_FOUND
3. `orders.create_from_product()` 内部生成 `ORD-{uuid.hex[:10].upper()}` 格式 ID，INSERT 到 `shop_order` 表，初始 status='pending'
4. 返回 OrderRecord.to_dict() 的 JSON（camelCase 字段名）

金额一致性由 `PaymentRepository.create()` 的 `expected_amount` 参数保证——当传入的 amount 与订单的 order.amount 不匹配时，抛出 `PaymentError("AMOUNT_MISMATCH")`。

### 5.2 支付回调与幂等性

`POST /api/payments/callback` 是支付渠道模拟回调端点（app.py 第 129-143 行）。处理流程：

1. `verify_callback_signature()` 验证 HMAC-SHA256 签名，不合法返回 400 INVALID_SIGNATURE
2. `payments.mark_paid(paymentId, channelTxnId)` 执行状态变更。幂等性逻辑在 `payment_repository.py` 第 74-89 行：若已是 paid 且 channel_txn_id 相同，直接返回（幂等）；若已 paid 但 channel_txn_id 不同，抛 409 CONFLICT
3. `orders.sync_payment_status()` 将订单状态同步为 paid
4. 若订单不存在（KeyError），静默忽略（callback 场景下订单可能已被删除）

`POST /api/test/simulate-callback/{payment_id}` 是测试辅助端点（app.py 第 145-150 行），自动用 `sign_callback()` 生成合法签名后调用 `payment_callback()`，免去测试中手动计算签名的麻烦。

### 5.3 认证机制

demo 采用最小化 Bearer token 认证（app.py 第 49-51 行）。`API_KEY` 硬编码为 `"demo-api-key"`，所有 `/api/*` 端点通过 `require_auth()` 函数校验 `Authorization` header 是否等于 `Bearer demo-api-key`。这不是生产级认证方案，而是 demo 级别的会话门禁验证——用于证明「未登录不可访问」这一验收条件（ACC-EMF-LOGIN-SUCCESS）。

前端 `shop.js` / `checkout.js` / `order-detail.js` 均以硬编码方式持有 `API_KEY`，通过 `authHeaders()` 函数注入请求头。

### 5.4 数据库迁移策略

`db.py` 的 `apply_migrations()` 采用 Flyway 风格的文件命名约定——`V{日期}__{描述}.sql`，按字典序排序后依次执行 `executescript()`。当前只有一个迁移文件，包含：

- `product` 表：`product_id TEXT PRIMARY KEY`，`price REAL NOT NULL CHECK (price > 0)`，`status TEXT DEFAULT 'active'`
- `shop_order` 表：`order_id TEXT PRIMARY KEY`，含 `payment_id TEXT` 外键字段（无 FOREIGN KEY 约束，demo 简化），`created_at` / `updated_at` 自动时间戳
- `payment_order` 表：`payment_id TEXT PRIMARY KEY`，`channel_txn_id TEXT`（回调后填入），并为 `order_id` 创建了索引 `idx_payment_order_order_id`
- 种子数据：PROD-001 无线鼠标 99.5 元、PROD-002 机械键盘 299.0 元

### 5.5 Evidence 闭环机制

Browser E2E 测试通过 `evidence.ts` 中的 `captureEvidenceScreenshot()` 函数实现证据采集。该函数将截图保存到 `artifacts/screenshots/{tcId}-{step}.png`，并通过 `test.info().attach()` 附加到 Playwright 测试报告。这些截图路径在 `openspec/changes/checkout-l-test/test-evidence.mdx` 中被引用为证据文件，形成从 ACC（验收标准）-> TC（测试用例）-> evidence（截图/JUnit）的完整追溯链。

### 5.6 Pipeline 流转

根据 `openspec/changes/checkout-l/.openspec.yaml` 中的 pipeline history，L 档开发包经历了完整的 6 个节点流转：`impl -> tdd -> e2e_gen -> e2e_run -> evidence -> ready`。其中 `e2e_run` 节点的 gate 是 `scripts/ci/checkout-l-demo-e2e.sh`，该脚本创建 Python venv、安装依赖、运行 `pytest tests/ -q` 并输出 JUnit XML 到 artifacts 目录。

## 6. 依赖分析

### 6.1 外部依赖

| 依赖 | 版本 | 用途 |
| :--- | :--- | :--- |
| FastAPI | >= 0.115 | Python HTTP 框架，提供 API 路由、Pydantic 校验、异常处理 |
| uvicorn | >= 0.32 | ASGI 服务器，生产/测试环境运行 FastAPI app |
| httpx | >= 0.27 | Python HTTP 客户端，用于 pytest 中 ASGITransport 直接调用 app |
| pytest | >= 8.0 | Python 测试框架，支持 asyncio 标记 |
| @playwright/test | 1.60.0 | Browser E2E 测试框架，自动启停 webServer |
| SQLite3 | Python stdlib | 内嵌数据库，无外部服务依赖 |
| hmac / hashlib | Python stdlib | HMAC-SHA256 签名生成与验证 |
| unicodedata | Python stdlib | NFC 归一化（AGENTS.md 硬约束） |

### 6.2 内部依赖（OpenSpec 三包）

| 包 | 路径 | 关系 |
| :--- | :--- | :--- |
| PD 包 | `openspec/changes/checkout-l-pd/` | 定义 acceptance 验收标准（15 条 ACC），驱动测试用例设计 |
| 开发包 | `openspec/changes/checkout-l/` | 包含 spec（功能规格）、design（架构设计）、tasks（实施任务清单） |
| 测试包 | `openspec/changes/checkout-l-test/` | 定义 15 条 TC（test-cases.mdx）和证据矩阵（test-evidence.mdx） |

### 6.3 CI 脚本依赖

| 脚本 | 路径 | 用途 |
| :--- | :--- | :--- |
| checkout-l-demo-e2e.sh | `scripts/ci/checkout-l-demo-e2e.sh` | CI 门禁脚本，运行 pytest 全量测试并输出 artifacts |
| demo-e2e.template.sh | `scripts/ci/demo-e2e.template.sh` | E2E 脚本模板 |
| mall-demo-e2e.sh | `scripts/ci/mall-demo-e2e.sh` | 商城 E2E 脚本（历史版本） |

## 7. 性能考虑

当前 demo 使用 `:memory:` SQLite 数据库，无网络 I/O 开销，单请求延迟在毫秒级。根据 `AGENTS.md` 硬约束中的性能预算：

- 指令延迟 <= 5s / 工位延迟 <= 3s / 统计 < 1min
- 意图识别准确率 >= 90% / 推荐准确率 >= 95%

该 demo 不涉及 AI 意图识别和推荐能力（在 acceptance.mdx 中有 ACC-CHK-NA-INTENT 和 ACC-CHK-NA-RECOMMEND 两个不适用占位项，已获架构/PD 双 review approved exemption）。

`test-evidence.mdx` 中预留了性能类 ACC 的证据占位（ACC-CHK-SAVE-001 保存延迟 P95、ACC-CHK-APPROVAL-001 审批查询 P95），标注为「待跑」状态，实际生产改造时需补充 benchmark 数据。

Playwright 配置中设置 `timeout: 30_000`（30 秒）作为单个 Browser E2E 测试的超时上限。

## 8. 故障排查指南

### 8.1 Playwright Browser E2E 启动失败

**现象**: `npm run test:e2e:mall` 报 webServer 超时或端口占用。
**排查**: `playwright.config.js` 中 webServer 配置使用端口 8766 启动 uvicorn。检查 8766 端口是否被占用；确认 `.venv/bin/python3` 存在且已安装 fastapi/uvicorn；检查 `PYTHONPATH` 是否设置为 demo 根目录。可通过 `lsof -i :8766` 排查端口冲突。

### 8.2 pytest 导入错误 ModuleNotFoundError

**现象**: `pytest tests/` 报 `ModuleNotFoundError: No module named 'shop_checkout_service'`。
**排查**: 需要设置 `PYTHONPATH` 为 demo 根目录。CI 脚本 `checkout-l-demo-e2e.sh` 中通过 `export PYTHONPATH="$DEMO"` 解决。手动运行时使用 `PYTHONPATH=. pytest tests/` 或 `cd examples/checkout-l-demo && PYTHONPATH=. pytest`。

### 8.3 HMAC 签名验证失败 (400 INVALID_SIGNATURE)

**现象**: 调用 `/api/payments/callback` 返回 400 INVALID_SIGNATURE。
**排查**: 确认签名生成使用了正确的密钥 `payment-demo-callback-secret`，payload 格式为 `{paymentId}:{channelTxnId}`。测试中可直接使用 `/api/test/simulate-callback/{paymentId}` 端点，它会自动生成合法签名。检查 `signature.py` 中 `hmac.new()` 的编码是否一致（均使用 UTF-8 `.encode()`）。

### 8.4 重复支付返回 409 CONFLICT

**现象**: 对已 paid 的支付单使用不同 channel_txn_id 再次回调，返回 409。
**排查**: 这是预期行为。`payment_repository.py` 第 78-79 行实现了该保护逻辑：若 `current.status == "paid"` 且 `current.channel_txn_id != channel_txn_id`，抛出 `PaymentError("CONFLICT")`。若需重新测试，使用新的支付单。

### 8.5 SQLite 数据库锁 (database is locked)

**现象**: 并发写入时报 `database is locked`。
**排查**: `db.py` 中 `connect()` 设置了 `check_same_thread=False` 以支持 FastAPI 多线程访问，但 SQLite 本身不支持高并发写入。demo 场景下该问题极少出现。若使用文件数据库（非 `:memory:`），确保无外部进程持有锁。

## 9. 结论

examples 模块（以 checkout-l-demo 为核心实现）是 aiko-sdd 仓库中 OpenSpec 工具链端到端验证的关键基础设施。它通过一个完整的商城端到端生命周期场景，证明了 PD 包（15 条验收标准）-> 开发包（spec + design + tasks）-> 测试包（15 条测试用例 + 证据矩阵）的三包流转闭环是可行且可追溯的。三层测试体系（pytest 能力单测 + API E2E + Playwright Browser E2E）配合 evidence 截图机制，确保了从 spec 到 code 到 evidence 的全链路可验证性。

该模块的设计遵循了 AGENTS.md 的全部硬约束：无 spec 不动代码、change-type 必填（L 档）、中文制品 UTF-8 NFC、AI 降级路径（本 demo 无 AI 依赖，已标记 exemption）。作为 demo 级别的活证据，它为后续生产改造提供了完整的参考实现和验证模板。

## 10. 附录

### 核心源码文件

- `file://examples/checkout-l-demo/shop_checkout_service/app.py` — FastAPI 主应用（182 行）
- `file://examples/checkout-l-demo/shop_checkout_service/db.py` — SQLite 连接与迁移（21 行）
- `file://examples/checkout-l-demo/shop_checkout_service/product_repository.py` — 商品仓库（51 行）
- `file://examples/checkout-l-demo/shop_checkout_service/order_repository.py` — 订单仓库（97 行）
- `file://examples/checkout-l-demo/shop_checkout_service/payment_repository.py` — 支付仓库（102 行）
- `file://examples/checkout-l-demo/shop_checkout_service/signature.py` — HMAC 签名（22 行）
- `file://examples/checkout-l-demo/shop_checkout_service/migrations/V20260523__shop_checkout.sql` — 建表 SQL（36 行）

### 前端文件

- `file://examples/checkout-l-demo/web/shop.html` + `file://examples/checkout-l-demo/web/shop.js` — 商品列表页
- `file://examples/checkout-l-demo/web/checkout.html` + `file://examples/checkout-l-demo/web/checkout.js` — 结算页
- `file://examples/checkout-l-demo/web/pending.html` + `file://examples/checkout-l-demo/web/pending.js` — 待支付页
- `file://examples/checkout-l-demo/web/success.html` + `file://examples/checkout-l-demo/web/success.js` — 支付成功页
- `file://examples/checkout-l-demo/web/order-detail.html` + `file://examples/checkout-l-demo/web/order-detail.js` — 订单详情页
- `file://examples/checkout-l-demo/web/styles.css` — 全局样式

### 测试文件

- `file://examples/checkout-l-demo/tests/test_shop_checkout_service.py` — 能力单测（90 行）
- `file://examples/checkout-l-demo/tests/e2e/api/test_login_session.py` — 登录会话 API E2E（34 行）
- `file://examples/checkout-l-demo/tests/e2e/api/test_order_paid_flow.py` — 订单支付 API E2E（78 行）
- `file://examples/checkout-l-demo/tests/e2e/browser/test_login_session.spec.ts` — 登录 Browser E2E（17 行）
- `file://examples/checkout-l-demo/tests/e2e/browser/test_order_paid_flow.spec.ts` — 订单支付 Browser E2E（25 行）
- `file://examples/checkout-l-demo/tests/e2e/browser/evidence.ts` — 截图工具（22 行）
- `file://examples/checkout-l-demo/tests/conftest.py` — pytest fixture
- `file://examples/checkout-l-demo/tests/e2e/api/conftest.py` — API E2E fixture

### OpenSpec 三包文件

- `file://openspec/changes/checkout-l-pd/acceptance.mdx` — 验收标准（15 条 ACC）
- `file://openspec/changes/checkout-l-pd/product-design.mdx` — 产品设计
- `file://openspec/changes/checkout-l-pd/requirements.mdx` — 需求定义
- `file://openspec/changes/checkout-l-pd/nfr.mdx` — 非功能需求
- `file://openspec/changes/checkout-l-pd/stories.mdx` — 用户故事
- `file://openspec/changes/checkout-l/specs/checkout-l/spec.mdx` — 功能规格
- `file://openspec/changes/checkout-l/design.mdx` — 架构设计
- `file://openspec/changes/checkout-l/tasks.mdx` — 实施任务
- `file://openspec/changes/checkout-l-test/test-cases.mdx` — 测试用例（15 条 TC）
- `file://openspec/changes/checkout-l-test/test-evidence.mdx` — 测试证据矩阵

### 配置与 CI 文件

- `file://examples/checkout-l-demo/playwright.config.js` — Playwright 配置
- `file://examples/checkout-l-demo/package.json` — Node.js 依赖
- `file://examples/checkout-l-demo/requirements.txt` — Python 运行时依赖
- `file://examples/checkout-l-demo/requirements-dev.txt` — Python 开发依赖
- `file://examples/checkout-l-demo/pytest.ini` — pytest 配置
- `file://scripts/ci/checkout-l-demo-e2e.sh` — CI 门禁脚本
- `file://AGENTS.md` — 项目级硬约束
