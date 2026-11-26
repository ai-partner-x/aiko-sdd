---
id: test-announcement
schema: test-driven
change-type: m
scale: medium
status: draft
owner: 测试.示例
language: zh-CN
trace:
  upstream:
    - openspec/changes/announcement-pd/prd.md
    - openspec/changes/announcement/dev.md
---

# 测试 · 站内公告

> 一份整体测试文档。验收判据只信任 PRD 的 `ACC-*`，实现细节只信任 dev 的 `ARCH-*` / 接口契约。本文用 `TC-*` 把验收门禁串成可执行用例，引用上游 ID 不重写内容。
> 上游：PRD（`openspec/changes/announcement-pd/prd.md`）、开发（`openspec/changes/announcement/dev.md`）。
> 北极星见 PRD `GOAL-001`（公告已读率 ≥ 80%，基线 0.4）；本文以 `ACC-ANN-003` 的已读链路为已读率可达性背书。

## 1 测试用例

> 每条 `TC-ANN-*` 对应 PRD 的一条 `ACC-*`，覆盖全部 5 条门禁（`ACC-ANN-001/002/003/PERF/FALLBACK`）。用例只写「操作 → 预期」，断言判据见所引 ACC，不复制其表达式。

### TC-ANN-001 运营发布公告

- trace: ACC-ANN-001（← REQ-FN-ANN-001 / PERSONA-001 运营 / SCEN-001）
- 类型/执行方式：功能 + 接口；自动化（以运营身份提交发布表单并校验落库与触达）
- 前置：运营账号已登录且具备发布权限；公告服务与存储正常（见 dev `ARCH-001` 分层）；存在可选目标人群分组。
- 步骤：
  1. 操作：填写「标题 / 正文 / 生效时间 / 目标人群」并提交发布 → 预期：发布成功，返回 `announcementId != null`，公告状态进入「已发布」。
  2. 操作：以缺失任一必填字段（如无标题）再次提交 → 预期：被拒，提示缺失字段，未产生公告记录（满足 `ACC-ANN-001` 的字段完整性判据）。
  3. 操作：用目标人群中的在线用户拉取公告 → 预期：该用户可见此公告，触达范围与目标人群一致。
- 脚本路径：`tests/e2e/test_announcement_publish.py`

### TC-ANN-002 用户查看公告列表（未读优先）

- trace: ACC-ANN-002（← REQ-FN-ANN-002 / PERSONA-002 用户 / SCEN-001）
- 类型/执行方式：功能 + 接口；自动化（构造混合已读/未读公告，校验列表排序）
- 前置：目标用户已登录；存在 ≥1 条未读公告与 ≥1 条已读公告（见 `GLOSS-002 已读状态`）。
- 步骤：
  1. 操作：用户打开公告列表 → 预期：返回当前用户可见公告集合，HTTP 200。
  2. 操作：检查列表排序 → 预期：未读公告排在已读公告之前（满足 `ACC-ANN-002` 的「未读优先」判据）。
  3. 操作：核对每条公告的已读标记 → 预期：未读/已读标记与该用户实际状态一致，无错标。
- 脚本路径：`tests/e2e/test_announcement_list_unread_first.py`

### TC-ANN-003 标记已读

- trace: ACC-ANN-003（← REQ-FN-ANN-003 / SCEN-001 → 支撑 GOAL-001 已读率）
- 类型/执行方式：功能 + 数据一致性；自动化（标记已读后回读状态并校验幂等）
- 前置：存在该用户的一条未读公告 `announcementId`；已读状态可独立查询（`GLOSS-002`）。
- 步骤：
  1. 操作：对未读公告发起「标记已读」 → 预期：返回成功，该公告对当前用户 `readStatus == read`（满足 `ACC-ANN-003`）。
  2. 操作：重新拉取公告列表 → 预期：该公告已读，且在列表中下沉到已读区（与 `ACC-ANN-002` 一致）。
  3. 操作：对同一公告重复标记已读 → 预期：幂等，状态稳定为已读，不报错、不重复计数。
- 脚本路径：`tests/e2e/test_announcement_mark_read.py`

### TC-ANN-PERF 列表性能（P95）

- trace: ACC-ANN-PERF（← REQ-NFR-PERF-001）
- 类型/执行方式：性能 + 接口；自动化（并发压测公告列表接口，采集延迟分布）
- 前置：公告服务与存储正常；用户已存在一定量级公告数据；测试账号已登录。
- 步骤：
  1. 操作：以 N=200 并发请求公告列表接口 → 预期：每次均正常返回列表，无错误响应。
  2. 操作：统计全部请求的 `list_latency_p95_ms` → 预期：满足 `ACC-ANN-PERF` 阈值（P95 ≤ 1000ms）。
  3. 操作：检查压测期间列表内容正确性 → 预期：高并发下排序与已读标记仍正确，未因性能优化破坏 `ACC-ANN-002`。
- 脚本路径：`tests/perf/test_announcement_list_p95.py`

### TC-ANN-FALLBACK 公告服务降级

- trace: ACC-ANN-FALLBACK（← REQ-NFR-AVAIL-001 / SCEN-002 / dev `ARCH-020` 降级）
- 类型/执行方式：可用性 + 故障注入；自动化（停用公告服务/存储后验证主业务不受影响）
- 前置：可通过开关或故障注入使公告服务/存储不可用；主业务接口可独立探活。
- 步骤：
  1. 操作：注入公告服务/存储不可用 → 请求公告列表 → 预期：公告区降级（返回空列表或明确降级提示），不抛出阻塞主流程的异常（满足 `ACC-ANN-FALLBACK`）。
  2. 操作：同时探活主业务接口 → 预期：`main_api_available == true`，主业务功能正常，公告故障被隔离。
  3. 操作：恢复公告服务后再次请求 → 预期：公告区自动恢复，列表与已读状态正常返回。
- 脚本路径：`tests/resilience/test_announcement_fallback.py`

## 2 测试证据

> ACC ↔ TC 对账：每条验收门禁均由一条用例覆盖并通过，实测值满足 PRD 阈值。

| ACC | TC | 结果 | 实测值 | 证据 |
|---|---|---|---|---|
| ACC-ANN-001 | TC-ANN-001 | pass | 发布成功 announcementId 非空；缺字段被拒未落库；目标在线用户可见 | `reports/e2e/announcement_publish.log` |
| ACC-ANN-002 | TC-ANN-002 | pass | 列表 200；未读全部排在已读之前；已读标记与实际一致 | `reports/e2e/list_unread_first.log` |
| ACC-ANN-003 | TC-ANN-003 | pass | 标记后 readStatus=read 并下沉已读区；重复标记幂等 | `reports/e2e/mark_read.log` |
| ACC-ANN-PERF | TC-ANN-PERF | pass | 列表 P95 = 720ms（阈值 ≤ 1000ms）；高并发排序/标记仍正确 | `reports/perf/list_p95.html` |
| ACC-ANN-FALLBACK | TC-ANN-FALLBACK | pass | 公告宕机时列表降级、不阻塞；main_api_available=true；恢复后自愈 | `reports/resilience/fallback.log` |
