# GitLab MR 内嵌 E2E 截图示例

本目录说明 **第二个 CI 集成示例**：在 Merge Request（MR）评论里自动贴验收结果 + 截图，而不只是 Job Artifacts 下载。

与 [`payment-demo`](../payment-demo/) 的关系：

| 示例 | 用途 |
| :--- | :--- |
| `payment-demo` | 代码 + 测试 + 本地/CI 跑 E2E |
| **`ci-mr-e2e-report`（本目录）** | MR 评论里展示截图与摘要的 CI 模式 |

## 流程

```text
开发者开 MR
  ↓
功能流水线（本地或交付方 CI，非根目录 .gitlab-ci.yml）
  ├─ aiko-merge-gate.sh --gates validate,ci-e2e --demo payment-demo
  └─ after_script: post-mr-e2e-report.sh（可选）
        ├─ POST /uploads 上传 PNG
        └─ POST /merge_requests/:iid/notes 发 Markdown 评论（含 ![截图](...)）
```

MR 页面会直接渲染图片，Review 时不用先下 Artifacts zip。

## 关键文件

| 文件 | 作用 |
| :--- | :--- |
| [`.gitlab-ci.yml`](../../.gitlab-ci.yml) | 根仓仅工程级 validate；MR 贴图需在**功能流水线**里接 `after_script` |
| [`scripts/ci/post-mr-e2e-report.sh`](../../scripts/ci/post-mr-e2e-report.sh) | 上传截图 + 发 MR 评论 |
| [`scripts/ci/payment-demo-e2e.sh`](../../scripts/ci/payment-demo-e2e.sh) | 生成 `artifacts/screenshots/*.png` |

## 触发条件

- **仅 MR Pipeline**（`CI_MERGE_REQUEST_IID` 有值）
- `main` 直 push 不会发 MR 评论（仍会上传 Job Artifacts）

## 权限

默认用 **`CI_JOB_TOKEN`** 调 GitLab API。若上传/评论 403，在项目 **Settings → CI/CD → Variables** 增加：

| Variable | 说明 |
| :--- | :--- |
| `AIKO_GITLAB_TOKEN` | Project/Personal Access Token，`api` scope |

## MR 评论长什么样

脚本会发一条带标记 `<!-- aiko-e2e-report:v1 -->` 的评论，包含：

- Pipeline / Job 链接
- pytest / Playwright JUnit 汇总（如 `6/6 passed`、`2/2 passed`）
- 每条 TC 截图 inline 显示（使用 GitLab Upload API 返回的**相对路径** `markdown` 字段，勿用绝对 URL）

## 本地无法模拟

上传 API 依赖 GitLab 运行时变量（`CI_JOB_TOKEN`、`CI_MERGE_REQUEST_IID`）。本地只能跑 E2E；要看 MR 内嵌图，请开 MR 触发 Pipeline。

## 复现步骤

1. 从 `main` 拉分支，改 `examples/payment-demo/` 任意文件
2. Push 并创建 MR → `http://<gitlab>/root/aiko-sdd/-/merge_requests/new`
3. 等 Pipeline 完成
4. 打开 MR **Discussion**，查看 bot 评论中的截图
