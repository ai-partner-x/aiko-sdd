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

