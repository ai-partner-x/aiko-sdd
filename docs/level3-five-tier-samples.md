# Level 3:5 档样板全齐

> **真实落地**:补全 xs / tech 档样板,5 档全齐。每档样板都对应**真实可跑的代码改动**。

## 5 档全景

| 档位 | 样板 change | 真实代码改动 |
| :--- | :--- | :--- |
| **xs** | [expand-building-dictionary](../openspec/changes/expand-building-dictionary/) | 词典加 GLOSS-004 成都办事处 + 3 别名 + 1 测试 |
| **s** | [add-nlp-intent-slot{-pm,,-test}](../openspec/changes/) | slot_extractor.py + 14 测试 + benchmark 1.0 |
| **tech** | [refactor-slot-extractor-config{,-arch}](../openspec/changes/) | MatchConfig dataclass 抽配置,行为不变 |
| **m** | [nlp-command-intake{-pm,-arch,,-test}](../openspec/changes/) | 大型 NLP 入口 capability(PM 包 10 件 + arch + dev + test) |
| **l** | (无样板,等真实战略级 change) | — |

## xs 档:expand-building-dictionary

### 决策树命中

| 步骤 | 自检 | 命中 |
| :--- | :--- | :--- |
| 1. 改外部行为? | 是(NLP 能识别新楼) | 不是 tech |
| 2. 跨业务线? | 否 | 不是 l |
| 3. 跨子模块 / 调 NFR / 引新能力? | 否(仅扩词典) | 不是 m |
| 4. 1 天内完成且不改 spec? | **是**(改 1 个 yaml + 加 1 个测试) | **xs 档** ✓ |

### 制品集合(xs 档矩阵)

```
expand-building-dictionary/
├── .openspec.yaml(change-type: xs / status: ready-to-archive)
└── tasks.md          ← 唯一必填,xs 档"1 件套"
```

**没有** review-log / proposal / specs / design / test-cases 等任何其他制品。这就是 xs 档"敏捷友好"的体现 — 改个数据不需要 6 件套。

### 真实代码改动

```diff
# examples/nlp-slot-demo/aiko_nlp_slot/data/building-aliases.yaml
+  - id: GLOSS-004
+    standard: 成都办事处
+    aliases:
+      - 成都楼
+      - 成都中心
+      - 西部办事处
```

```diff
# examples/nlp-slot-demo/tests/test_extract_building.py
+    def test_chengdu_office_added_via_xs_change(self, dictionary):
+        result_std = extract_building("帮我看成都办事处", dictionary)
+        assert result_std.matched_id == "GLOSS-004"
+        result_alias = extract_building("成都楼有空位吗", dictionary)
+        assert result_alias.matched_id == "GLOSS-004"
```

实测:`pytest` 14/14 全过(原 13 + 新 1)。

## tech 档:refactor-slot-extractor-config

### 决策树命中

| 步骤 | 自检 | 命中 |
| :--- | :--- | :--- |
| 1. 改外部行为? | **否**(默认 config 完全等于重构前硬编码) | **tech 档** ✓ |

**tech 档铁律**:不改外部行为。如果 benchmark 数字漂哪怕 0.001,就要降级到 m 档。

### 制品集合(arch + dev 两个 change)

```
refactor-slot-extractor-config-arch/      ← arch 包(arch-driven)
├── .openspec.yaml
├── adr.md                ← ADR-001/002/003(3 个决策有 options + tradeoffs)
└── review-log.md

refactor-slot-extractor-config/           ← dev 包(spec-driven-tech)
├── .openspec.yaml
├── design.md             ← Why / What / Impact / 模块结构 / 行为不变性证明
├── tasks.md              ← 实施步骤 + 行为不变性测试 4 条
└── review-log.md
```

**注意**:tech 档矩阵里 `proposal` 与 `specs` 都是 ─(跳过)。Why / What / Impact 合并到 design.md §0,因为 tech 档不改外部行为契约,不需要 spec。

### 真实代码改动

新增 `MatchConfig` frozen dataclass,把 4 个硬编码常量抽出来;函数签名加 `config` 可选参数。

```python
@dataclass(frozen=True)
class MatchConfig:
    confidence_high: float = CONFIDENCE_HIGH                 # 0.92
    confidence_alias: float = CONFIDENCE_ALIAS               # 0.85
    confidence_fuzzy: float = CONFIDENCE_FUZZY               # 0.65
    confidence_fallback_threshold: float = CONFIDENCE_FALLBACK_THRESHOLD  # 0.6
    fuzzy_min_overlap: int = 2
    fuzzy_high_overlap: int = 3
    fuzzy_low_confidence: float = 0.4

DEFAULT_MATCH_CONFIG = MatchConfig()

def extract_building(utterance, dictionary, config=None):
    cfg = config if config is not None else DEFAULT_MATCH_CONFIG
    ...
```

### tech 档铁律守门(实测)

4 个新测试覆盖:

| 测试 | 守住什么 |
| :--- | :--- |
| `test_default_config_equals_legacy_constants` | 字面量等价(MatchConfig 默认值 == 旧常量) |
| `test_default_config_matches_pre_refactor_behavior` | 默认 config 行为不变(置信度 0.92 不变) |
| `test_custom_config_can_raise_threshold` | 新能力:strict 配置可调严 |
| `test_custom_config_can_lower_threshold` | 新能力:loose 配置可调松 |

实测结果:

```
============================== 18 passed in 0.01s ==============================
benchmark accuracy: 1.0(target ≥ 0.92,完全等于重构前)
```

### 实施过程踩过的坑(真实记录)

测试用例选择问题 — 首版 `test_custom_config_can_lower_threshold` 用 "帮我看那个楼" 作为输入,期望模糊命中。但**实际**:"楼" 字与字典任何标准名(北京大厦/上海中心/深圳大厦/成都办事处)都无字符重合,走到 fallback 路径返回 `confidence=0.0`,我的自定义阈值无效。

**修复**:改用"北京大"(与"北京大厦"重合 3 字)和"北京"(重合 2 字)作为测试输入。

**经验**:重构期写"行为不变性测试"时,要选**真实有匹配路径**的输入,否则验证不到目标行为。这种坑只有跑真实代码才能发现 —— 又一个 Level 1 + Level 3 联动的价值证明。

## 5 档对比

| 维度 | xs | s | tech | m | l |
| :--- | :---: | :---: | :---: | :---: | :---: |
| change 数 | 1 | 3 | 2 | 4 | (4) |
| 总制品数 | 1 | 6 | 4 | 18 | (19) |
| 起草时间 | 30 min | 2.5 h | 4 h | 1-2 周 | (2 月+) |
| 改外部行为? | 是 | 是 | 否 | 是 | 是 |
| review gate | PR review(1 人) | 合并 review | arch+dev | 4 阶段 | 4 阶段 |
| 真实代码改动 | 5 行 yaml + 1 测试 | 100 行 + 14 测试 | 30 行 + 4 测试 | (大型 capability) | — |

## Validator 在不同档位的行为

| Validator | xs | s | tech | m | l |
| :--- | :---: | :---: | :---: | :---: | :---: |
| matrix(必填件) | 仅 tasks | 6 件 | 4 件 | 全 | 全 |
| ai-constraints | 启用 | 启用(若 AI) | 启用(若 AI) | 启用 | 启用 |
| nfr-acceptance-coverage | — | 启用 | — | 启用 | 启用 |
| glossary-usage | — | — | — | 启用 | 启用 |
| pre-archive | task 完成 | + test-evidence | + review-log | 全 | 全 |

## Schema 设计要点(实施期间发现)

### `schemaRequiresDelta` 修正

OpenSpec 原校验要求 `spec-driven-*` 必须有 spec delta。但 Aiko 矩阵把 **xs / tech 档的 specs 标为 ─(跳过)**,所以这两档不应被"No deltas found"阻塞。

修正后(`src/aiko/index.ts`):

```typescript
export function schemaRequiresDelta(schemaName: string): boolean {
  if (schemaName === 'spec-driven-xs') return false;
  if (schemaName === 'spec-driven-tech') return false;
  if (schemaName.startsWith('spec-driven')) return true;  // s/m/l 必须有
  // ... pm/arch/test schema 都不要求
}
```

实测:xs / tech 档样板真实 valid。

## 现状全景

```
13 个 OpenSpec change(全 ready-to-archive)
├── xs 档:expand-building-dictionary(1)
├── s 档:add-nlp-intent-slot{-pm,,-test} + add-meeting-room-apply{-pm,,-test}(6)
├── tech 档:refactor-slot-extractor-config{,-arch}(2)
└── m 档:nlp-command-intake{-pm,-arch,,-test}(4)

Validator:11 个 / 268 单测 / 3 次连跑无 flaky
Python demo:18 个测试 / benchmark 1.0
git history:5 个真实 commit + pre-commit hook 6 场景全过
```

## 相关文档

- [快速上手 quickstart.md](quickstart.md)
- [端到端使用日志 walkthrough](end-to-end-walkthrough.md)
- [Level 2 本地 hook 测试](level2-local-git-hook-test.md)
- [敏捷分档 agile-tiers.md](agile-tiers.md)
- [Validator 目录](validator-catalog.md)
