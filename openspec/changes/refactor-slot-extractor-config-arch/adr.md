---
id: refactor-slot-extractor-config-arch
schema: arch-driven
artifact: adr
version: 1
status: ready-to-archive
owner: 架构.王五
reviewers:
  - 开发.赵六
  - 测试.孙七
last-reviewed: 2026-05-17
language: zh-CN
trace:
  upstream:
    - examples/nlp-slot-demo/aiko_nlp_slot/slot_extractor.py
  downstream:
    - openspec/changes/refactor-slot-extractor-config/design.md
    - openspec/changes/refactor-slot-extractor-config/tasks.md
---

# 架构决策记录:slot_extractor 阈值配置抽取(tech 档)

## 索引

| ID | 决策 | 状态 |
| :--- | :--- | :--- |
| ADR-001 | 用 frozen dataclass 而非 dict 承载阈值 | accepted |
| ADR-002 | DEFAULT_MATCH_CONFIG 模块级单例 vs 函数默认参数 | accepted |
| ADR-003 | 阈值常量保留 vs 全部废弃 | accepted |

---

## ADR-001:用 frozen dataclass 承载阈值

```yaml
id: ADR-001
status: accepted
date: 2026-05-17
deciders:
  - 架构.王五
  - 开发.赵六
context: |
  slot_extractor.py 当前有 4 个硬编码常量(CONFIDENCE_HIGH 等)。
  tech 档目标:把它们抽出来,允许调用方按租户/测试场景调阈值,
  但**不改变默认行为**(tech 档铁律)。
options:
  - id: A
    name: frozen dataclass(本档采用)
    pros:
      - 强类型(IDE / mypy 友好)
      - 不可变(线程安全 / 防意外修改)
      - 字段名明确,review 可读
      - dataclass(slots=True) 内存友好
    cons:
      - 比 dict 多 1-2 行声明
  - id: B
    name: dict
    pros:
      - 最简单
    cons:
      - 无类型(typo "fallback_threshould" 不会报错)
      - 可变(可能被意外改)
  - id: C
    name: NamedTuple
    pros:
      - 不可变 + 类型
    cons:
      - 没有默认值字段语法,要全部传或写 _replace
decision: 选 A(frozen dataclass MatchConfig)。
trade-offs:
  - 接受 dataclass 多 6 行声明换强类型 + IDE 提示
revisit-condition: 若发现需要嵌套/动态字段(如 per-tenant override map),考虑 Pydantic / TypedDict
```

---

## ADR-002:DEFAULT_MATCH_CONFIG 模块级单例

```yaml
id: ADR-002
status: accepted
date: 2026-05-17
deciders:
  - 架构.王五
  - 开发.赵六
context: |
  `extract_building(utterance, dictionary, config=None)` 怎么处理 None?
options:
  - id: A
    name: 模块级 DEFAULT_MATCH_CONFIG = MatchConfig() + None 时引用它(本档采用)
    pros:
      - 默认行为可被外部读取(测试断言 / 文档生成)
      - 单实例,不重复构造
  - id: B
    name: config: MatchConfig = MatchConfig() 函数默认参数
    pros: 简单
    cons:
      - mutable default argument 反模式(虽然 frozen 不可变,但风格上仍不推荐)
      - 每次调用都重新构造(虽然 dataclass 极廉价)
decision: 选 A。
trade-offs: 无显著代价
```

---

## ADR-003:阈值常量保留 vs 全部废弃

```yaml
id: ADR-003
status: accepted
date: 2026-05-17
deciders:
  - 架构.王五
  - 开发.赵六
context: |
  抽出 MatchConfig 后,旧常量 CONFIDENCE_HIGH / ALIAS / FUZZY / FALLBACK_THRESHOLD 怎么处理?
options:
  - id: A
    name: 保留旧常量作为 DEFAULT 的来源(本档采用)
    pros:
      - 保留外部对常量的 import(向后兼容)
      - 测试可断言"DEFAULT.confidence_high == CONFIDENCE_HIGH"
    cons:
      - 同一数字两处(常量 + dataclass 默认值)
  - id: B
    name: 废弃常量,完全用 MatchConfig 字段默认值
    pros: DRY
    cons:
      - 破坏现有 import(虽然本 demo 暂无外部消费,真实生产环境可能有)
      - 失去"常量"的语义清晰度
decision: 选 A。常量保留作为单一来源,MatchConfig 默认值引用它们。
trade-offs:
  - 重复读起来稍冗余,但保证向后兼容 + 单源
revisit-condition: 若 MatchConfig 字段超过 10 个,可能升级到独立常量模块
```

## 禁止

- 不写 capability 行为契约(归 dev 包 spec)
- 不写代码片段(归 design / tasks)
- 不重定义需求(本 change 无 PM 包,因 tech 档不改外部行为)
