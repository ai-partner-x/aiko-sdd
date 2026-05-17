---
schema: spec-driven-tech
change-type: tech
artifact: design
status: ready-to-archive
owner: 开发.赵六
reviewers:
  - 架构.王五
last-reviewed: 2026-05-17
language: zh-CN
trace:
  upstream:
    - openspec/changes/refactor-slot-extractor-config-arch/adr.md
  downstream:
    - openspec/changes/refactor-slot-extractor-config/tasks.md
---

# 内部实现设计:slot_extractor 配置抽取

## 0. Why / What / Impact(tech 档无 proposal,合并到 design)

### Why

`slot_extractor.py` 当前有 4 个硬编码常量(置信度 / 模糊重合阈值 / fuzzy 低置信度值)。生产场景需要:

- 不同租户用不同阈值
- 集成测试时调阈值验证边界(strict / loose)
- review 时显式可见所有"魔法数字"

**关键**:本 change 是 **tech 档**,不改外部行为。默认配置必须与重构前完全一致。

### What

- 新增 `MatchConfig` frozen dataclass(7 字段,默认值 = 旧常量)
- 新增 `DEFAULT_MATCH_CONFIG` 模块级单例
- `extract_building` / `should_fallback` 增加 `config` 参数(可选,向后兼容)
- 旧常量保留(ADR-003)

### Impact

| 维度 | 影响 |
| :--- | :--- |
| 调用方 | 0 改动需要 |
| 行为 | 0 变化(benchmark 1.0 → 1.0) |
| 类型 | 强类型 frozen dataclass |
| 新依赖 | 仅 stdlib `dataclasses` |

## 1. MatchConfig dataclass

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
```

**设计要点**:

- `frozen=True`:不可变,线程安全(ADR-001)
- 默认值引用模块级常量,而非重复字面量(ADR-003)
- 单例 `DEFAULT_MATCH_CONFIG` 模块级缓存(ADR-002)

## 2. 函数签名变化

```python
# 旧:
def extract_building(utterance: str, dictionary: Iterable[BuildingSlot]) -> BuildingSlotResult: ...
def should_fallback(result: BuildingSlotResult) -> bool: ...

# 新:
def extract_building(
    utterance: str,
    dictionary: Iterable[BuildingSlot],
    config: MatchConfig | None = None,  # ← 新增
) -> BuildingSlotResult: ...

def should_fallback(
    result: BuildingSlotResult,
    config: MatchConfig | None = None,  # ← 新增
) -> bool: ...
```

`config=None` 时内部回退到 `DEFAULT_MATCH_CONFIG`,**确保默认行为与重构前完全等价**。

## 3. 调用方迁移路径

### 零改动(默认行为)

```python
# 旧调用:不变
result = extract_building("北京大厦", dictionary)
if should_fallback(result):
    ...
```

### 自定义阈值(新能力)

```python
strict = MatchConfig(confidence_fallback_threshold=0.7)
result = extract_building(utterance, dictionary, config=strict)
if should_fallback(result, config=strict):
    ...
```

注意 `should_fallback` 也要传同一 config(否则行为不一致)。

## 4. 行为不变性证明

每个 confidence 来源:

| 路径 | 重构前 | 重构后(默认 config) |
| :--- | :--- | :--- |
| 标准名命中 | `CONFIDENCE_HIGH = 0.92` | `cfg.confidence_high = 0.92` |
| 别名命中 | `CONFIDENCE_ALIAS = 0.85` | `cfg.confidence_alias = 0.85` |
| 模糊高重合 | `CONFIDENCE_FUZZY = 0.65` | `cfg.confidence_fuzzy = 0.65` |
| 模糊低重合 | `0.4`(字面量) | `cfg.fuzzy_low_confidence = 0.4` |
| 无命中 | `0.0` | `0.0`(无 config 参与) |

每条路径默认值都引用旧常量,**字面量等价**。`TestMatchConfigRefactor.test_default_config_matches_pre_refactor_behavior` 守住此性质。

## 5. 性能考量

- dataclass 实例创建 O(1),frozen 字段访问 O(1)
- 单例 DEFAULT_MATCH_CONFIG 避免重复构造
- benchmark 实测 1.0 → 1.0,无 regression

## 6. 安全考量

- frozen 防止运行时被恶意改阈值绕过 fallback
- 不引入新外部依赖(无供应链风险)

## 禁止

- 不写需求(归 PM 包 / 上游 spec)
- 不写新行为契约(tech 档不改外部行为)
- 不写测试结果(归 tasks.md 验收检查项)
