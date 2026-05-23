# aiko-nlp-slot-demo

最小可跑通的 `add-nlp-intent-slot` 真实代码 demo。验证 Aiko OpenSpec 工具链的**端到端闭环**:

```
spec(EARS + Gherkin)
  ↓
真代码(aiko_nlp_slot/slot_extractor.py)
  ↓
真测试(tests/test_extract_building.py,13 个用例)
  ↓
真 benchmark(benchmarks/,30 条数据集)
  ↓
真 evidence(openspec/changes/add-nlp-intent-slot-test/test-evidence.mdx)
```

## 对应的 OpenSpec change

| change | 路径 |
| :--- | :--- |
| PD 包 | [openspec/changes/add-nlp-intent-slot-pd/](../../openspec/changes/add-nlp-intent-slot-pd/) |
| 开发包(本 demo 的 spec) | [openspec/changes/add-nlp-intent-slot/](../../openspec/changes/add-nlp-intent-slot/) |
| 测试包(test-evidence) | [openspec/changes/add-nlp-intent-slot-test/](../../openspec/changes/add-nlp-intent-slot-test/) |

## 快速验证

```bash
# 1. 装依赖
python3 -m venv .venv
.venv/bin/pip install -e '.[dev]'

# 2. 跑测试(对应 spec 的 3 个 Scenario + NFC 硬约束)
.venv/bin/pytest

# 3. 跑 benchmark(对应 ACC-NLP-SLOT-BUILDING 准确率)
.venv/bin/python -m benchmarks
```

期望输出:

```text
============================== 13 passed in 0.01s ==============================

VERDICT: PASS(>= 0.92 target)
```

## 项目结构

```
nlp-slot-demo/
├── pyproject.toml                       # 项目配置 + pytest 配置
├── aiko_nlp_slot/
│   ├── __init__.py
│   ├── slot_extractor.py                # 核心:楼栋槽位抽取(对应 tasks §1.1)
│   └── data/
│       └── building-aliases.yaml        # 别名词典(对应 tasks §1.2)
├── tests/
│   ├── conftest.py                      # pytest fixtures
│   └── test_extract_building.py         # 13 个测试,5 个测试类
├── benchmarks/
│   ├── __init__.py
│   ├── __main__.py
│   └── nlp_slot_building_bench.py       # ACC 验收 benchmark(30 条数据集)
└── artifacts/                           # 真实运行结果(供 test-evidence 引用)
    ├── pytest-result.txt
    └── bench-result.json
```

## 与 spec 的对应关系

`tests/test_extract_building.py` 中每个测试类**直接对应** [add-nlp-intent-slot/specs/nlp-command-intake/spec.md](../../openspec/changes/add-nlp-intent-slot/specs/nlp-command-intake/spec.mdx) 的 Scenario:

| 测试类 | 对应 Scenario / 硬约束 |
| :--- | :--- |
| `TestStandardName` | "happy path 标准楼栋名" |
| `TestAliasName` | "happy path 别名楼栋名" |
| `TestLowConfidenceFallback` | "fallback path 低置信度" |
| `TestNfcNormalization` | AGENTS.md §Hard Constraints "中文实体名 UTF-8 NFC" |
| `TestPipelineIntegration` | tasks §2.3 集成测试 |

## AGENTS.md 硬约束实测

- **不调公网 LLM**:本模块纯本地查表 + 模糊匹配,代码可审,无任何 HTTP 调用
- **NFC 归一化**:`unicodedata.normalize('NFC', x)` 在词典加载与用户输入时各调一次,通过 `TestNfcNormalization` 验证
- **AI 降级路径**:`should_fallback(result)` 函数 + `CONFIDENCE_FALLBACK_THRESHOLD = 0.6` 实现,通过 `TestLowConfidenceFallback` 验证

## 这个 demo 的局限

本 demo **故意保持简单**:

- 数据集 30 条(真实场景应 200+)
- 模糊匹配是子串包含(真实场景应用模型 / TF-IDF / 编辑距离)
- 没接真实 NLP 模型(直接走规则,但符合 spec 规约,因为 spec 把"具体模型选型"留给了 ai-spec.md / adr.md)

**目的**:证明 Aiko 工具链可以从 spec 落到能跑的代码,并把真实运行结果反向回填到 evidence。**不是**做生产级 NLP 服务。

## 复现报告

```bash
.venv/bin/python --version       # Python 3.14.3
.venv/bin/pytest --version       # pytest 9.0.3
.venv/bin/python -c "import yaml; print(yaml.__version__)"  # 6.0.3
```

测试运行时间 ~0.01s,benchmark 运行时间 ~0.01s,完全本地化。
