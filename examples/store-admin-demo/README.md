# 店铺管理系统 Demo

FastAPI + SQLite + Playwright，对应 OpenSpec `group: store-admin`。

## 本地运行

```bash
cd examples/store-admin-demo
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m uvicorn store_admin_service.app:create_app --factory --port 8767
# 打开 http://127.0.0.1:8767/admin
```

## 测试

```bash
./scripts/ci/store-admin-e2e.sh   # 从仓库根目录
```

API Key：`Bearer demo-api-key`
