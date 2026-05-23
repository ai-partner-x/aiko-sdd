# Payment 完整流转演示

- run_id: `20260523-165459`
- branch: feature/payment-lifecycle-demo
- phase: DoR + L2 E2E（合 develop 前）


## Phase 0 — DoR

- `./scripts/aiko-validate.sh` → 3/3 pass
- `openspec bundle resolve payment` → pd + dev + test（s 档无 arch）

## Phase 1 — feature L2 E2E

- `./scripts/ci/payment-demo-e2e.sh` → pytest + Playwright 全绿
- screenshots: TC-PAY-UI-E2E-001/002


## Phase 2 — develop L3

- merge feature/payment-lifecycle-demo → develop
- `./scripts/ci/payment-demo-e2e.sh` → 全量回归全绿

## Phase 3 — release 正式 evidence

- `test-evidence.mdx` 追加 lifecycle demo 签收行
- release 上 E2E 再跑全绿

## Phase 4 — main 合并 + group archive

- `merge(release/v0.1-payment → main)`
- `openspec archive --group payment -y --skip-review`
- 归档位置: `openspec/changes/archive/2026-05-23-payment/{pd,dev,test}/`
- specs merge: `openspec/specs/capabilities/payment/spec.mdx` +2 requirements；acceptance/requirements append

## Phase 5 — 归档后

- active changes 中 payment 三包已移除
- `./scripts/aiko-validate.sh` 通过

## Git 分支拓扑（本次演示）

```text
feature/payment-lifecycle-demo  (DoR + L2 E2E + walkthrough)
        │
        ▼
develop                         (L3 全量 E2E)
        │
        ▼
release/v0.1-payment            (正式 test-evidence)
        │
        ▼
main                            (bulk-archive payment group)
```

