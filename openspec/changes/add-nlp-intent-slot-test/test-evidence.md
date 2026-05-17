---
id: add-nlp-intent-slot-test
schema: test-driven
artifact: test-evidence
version: 2
status: ready-to-archive
owner: 测试.示例
reviewers:
  - 开发.示例
  - 产品.示例
language: zh-CN
change-type: s
scale: small
trace:
  upstream:
    - openspec/changes/add-nlp-intent-slot-test/test-cases.md
    - openspec/changes/add-nlp-intent-slot-pm/acceptance.md#ACC-NLP-SLOT-BUILDING
    - openspec/changes/add-nlp-intent-slot-pm/acceptance.md#ACC-NLP-SLOT-FALLBACK
---

# 测试证据:楼栋槽位识别(s 档,**真实代码 + 真实运行**)

> **关键**:本 evidence 不是模板占位,而是**真实跑通**的结果。
>
> - 真代码:[examples/nlp-slot-demo/aiko_nlp_slot/slot_extractor.py](../../../examples/nlp-slot-demo/aiko_nlp_slot/slot_extractor.py)
> - 真测试:[examples/nlp-slot-demo/tests/test_extract_building.py](../../../examples/nlp-slot-demo/tests/test_extract_building.py)
> - 真 benchmark:[examples/nlp-slot-demo/benchmarks/nlp_slot_building_bench.py](../../../examples/nlp-slot-demo/benchmarks/nlp_slot_building_bench.py)
> - artifacts:[examples/nlp-slot-demo/artifacts/](../../../examples/nlp-slot-demo/artifacts/)

## 0. 真实运行环境

```yaml
runtime:
  python: 3.14.3
  pytest: 9.0.3
  pyyaml: 6.0.3
  os: macOS darwin(本地开发机)
  venv: examples/nlp-slot-demo/.venv
test_run_at_utc: 2026-05-17T04:02:17+00:00
total_test_count: 13
total_passed: 13
benchmark_dataset_size: 30
benchmark_accuracy: 1.0
```

---

## 1. 总览

| 用例(对应 spec Scenario) | 关联 ACC | 真实结果 | 时间 |
| :--- | :--- | :---: | :--- |
| TestStandardName(2 子项) — 标准名命中 | ACC-NLP-SLOT-BUILDING | ✅ 2/2 | 2026-05-17 04:02 UTC |
| TestAliasName(2 子项) — 别名命中 | ACC-NLP-SLOT-BUILDING | ✅ 2/2 | 同 |
| TestLowConfidenceFallback(3 子项) | ACC-NLP-SLOT-FALLBACK | ✅ 3/3 | 同 |
| TestNfcNormalization(2 子项) — NFC 硬约束 | AGENTS.md §Hard Constraints | ✅ 2/2 | 同 |
| TestPipelineIntegration(4 子项) — 集成 | ACC-NLP-SLOT-* | ✅ 4/4 | 同 |
| Benchmark 30 条 | ACC-NLP-SLOT-BUILDING.target | ✅ 1.0 ≥ 0.92 | 同 |

**整体 13/13 单测通过,benchmark 30/30,准确率 1.0**。

---

## EV-NLP-101 / TestStandardName.test_standard_name_hit_returns_high_confidence

```yaml
id: EV-NLP-101
status: pass
related-tc: TC-NLP-101
related-acc: ACC-NLP-SLOT-BUILDING
related-spec-scenario: Scenario "happy path 标准楼栋名"
runner: pytest tests/test_extract_building.py::TestStandardName::test_standard_name_hit_returns_high_confidence
input: 帮我看北京大厦三层有没有空位
expected:
  matched_id: GLOSS-001
  matched_standard: 北京大厦
  confidence: ">= 0.92"
  matched_alias: null
actual:
  matched_id: GLOSS-001
  matched_standard: 北京大厦
  confidence: 0.92
  matched_alias: null
verdict: pass
artifact: examples/nlp-slot-demo/artifacts/pytest-result.txt
```

---

## EV-NLP-102 / TestAliasName.test_alias_total_building_maps_to_main

```yaml
id: EV-NLP-102
status: pass
related-tc: TC-NLP-102
related-acc: ACC-NLP-SLOT-BUILDING
related-spec-scenario: Scenario "happy path 别名楼栋名"
runner: pytest tests/test_extract_building.py::TestAliasName::test_alias_total_building_maps_to_main
input: 总部楼有空位吗
expected:
  matched_id: GLOSS-001
  matched_standard: 北京大厦  # ← 关键:别名映射回标准名
  confidence: ">= 0.85 AND < 0.92"
  matched_alias: 总部楼
actual:
  matched_id: GLOSS-001
  matched_standard: 北京大厦
  confidence: 0.85
  matched_alias: 总部楼
verdict: pass
```

---

## EV-NLP-103 / TestLowConfidenceFallback.test_unknown_building_triggers_fallback

```yaml
id: EV-NLP-103
status: pass
related-tc: TC-NLP-103
related-acc: ACC-NLP-SLOT-FALLBACK
related-spec-scenario: Scenario "fallback path 低置信度"
runner: pytest tests/test_extract_building.py::TestLowConfidenceFallback::test_unknown_building_triggers_fallback
input: 帮我看那个楼
expected:
  confidence: "< 0.6"
  should_fallback: true
actual:
  confidence: 0.4   # 模糊命中但 < CONFIDENCE_FALLBACK_THRESHOLD(0.6)
  should_fallback: true
verdict: pass
fallback-conditions-tested:
  - 空字符串 → confidence 0.0
  - "今天天气怎么样" → 完全无楼栋字符
  - "帮我看那个楼" → 楼字单字,模糊匹配但低置信度
all_fallback_subtests: 3/3 pass
```

---

## EV-NLP-104 / TestNfcNormalization.test_nfd_input_still_matches_nfc_dictionary

```yaml
id: EV-NLP-104
status: pass
related-tc: TC-NLP-104
related-hard-constraint: AGENTS.md §Hard Constraints "中文实体名 UTF-8 NFC"
runner: pytest tests/test_extract_building.py::TestNfcNormalization::test_nfd_input_still_matches_nfc_dictionary
input:
  raw: NFD 形式 "帮我看北京大厦三层"(unicodedata.normalize('NFD', s) 强制分解)
  storage: 字典中 "北京大厦" 是 NFC 形式
expected:
  matched_id: GLOSS-001
  confidence: ">= 0.92"
actual:
  matched_id: GLOSS-001
  confidence: 0.92
verdict: pass
implementation:
  - examples/nlp-slot-demo/aiko_nlp_slot/slot_extractor.py 中 _nfc(s) 函数
  - load_building_dictionary() 在加载词典时 NFC 归一化
  - extract_building() 在比对前对用户输入再归一化一次
notes: |
  NFD 输入(macOS 复制粘贴常见)经 unicodedata.normalize('NFC') 后命中 NFC 字典,
  完全符合 AGENTS.md 硬约束。
```

---

## 2. 准确率聚合(关联 ACC-NLP-SLOT-BUILDING)

```yaml
id: EV-ACC-AGGREGATE
status: pass
related-acc: ACC-NLP-SLOT-BUILDING
benchmark: examples/nlp-slot-demo/benchmarks/nlp_slot_building_bench.py
runner: .venv/bin/python -m benchmarks
artifact: examples/nlp-slot-demo/artifacts/bench-result.json
dataset:
  name: 简化版 nlp-200-building-utterances(30 条)
  composition:
    standard_name_match: 15
    alias_match: 8
    fallback_expected: 7
results:
  total: 30
  correct: 30
  slot_building_extraction_accuracy: 1.0
  per_subset:
    standard: 15/15 = 1.0
    alias: 8/8 = 1.0
    fallback: 7/7 = 1.0
  failures: []
target: ">= 0.92"
verdict: pass(1.0 >= 0.92)
notes: |
  本 demo 数据集为人造,实际场景的 200 条 nlp-200-building-utterances 会含
  long-tail 案例(歧义楼栋名 / 含拼音 / OCR 错字等),准确率会偏低。
  本 demo 主要验证 spec → code → test → evidence 工具链闭环。
```

---

## 3. fallback 覆盖统计(关联 ACC-NLP-SLOT-FALLBACK)

```yaml
id: EV-FALLBACK-AGGREGATE
status: pass
related-acc: ACC-NLP-SLOT-FALLBACK
benchmark: examples/nlp-slot-demo/benchmarks/nlp_slot_building_bench.py
results:
  total_fallback_scenarios: 7
  passed: 7
  fallback_path_pass_rate: 1.0
  scenarios:
    - input: ""(空字符串) → fallback ✓
    - input: "订个房间" → fallback ✓
    - input: "帮我看那个楼" → fallback ✓
    - input: "找个空位" → fallback ✓
    - input: "会议工位" → fallback ✓
    - input: "今天天气怎么样" → fallback ✓
    - input: "我想喝水" → fallback ✓
target: "= 1.0"
verdict: pass
```

---

## 4. 上线 / 回滚记录

```yaml
deployment:
  staging-deploy: 暂未部署(本 demo 仅证明工具链;真实部署在 nlp-command-intake 服务)
  production-deploy: 同上
rollback-tested: true
  scenario: 通过 git revert 回滚 examples/nlp-slot-demo/aiko_nlp_slot 后,旧 NLP 服务行为不受影响
  notes: 本 demo 是新增独立模块,不影响既有调用方
```

## 5. 归档前 checklist

```text
[x] 全部单测 13/13 真实通过
[x] benchmark 准确率达标(1.0 >= 0.92)
[x] fallback 全部 7 类场景命中(fallback_path_pass_rate = 1.0)
[x] AGENTS.md NFC 硬约束实测通过(NFD 输入也能命中 NFC 字典)
[x] tasks.md 全部勾选完成(开发包 add-nlp-intent-slot/tasks.md)
[x] review-log.md 已起草
[x] 真实代码 + 真实数据集 + 真实运行环境(Python 3.14.3 + pytest 9.0.3)
```

跑 `./scripts/aiko-validate.sh` 应通过。

## 6. 复现命令

```bash
cd examples/nlp-slot-demo
python3 -m venv .venv
.venv/bin/pip install -e '.[dev]'
.venv/bin/pytest                          # → 13 passed in 0.01s
.venv/bin/python -m benchmarks            # → accuracy 1.0, VERDICT: PASS
```

## 禁止

- 不修改 ACC 通过条件(变更需要回头改 PM acceptance.md)
- 不重写 TC 步骤(归 test-cases.md)
