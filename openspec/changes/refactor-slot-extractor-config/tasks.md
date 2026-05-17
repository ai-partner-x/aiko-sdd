---
schema: spec-driven-tech
change-type: tech
artifact: tasks
status: ready-to-archive
owner: 开发.赵六
language: zh-CN
trace:
  upstream:
    - openspec/changes/refactor-slot-extractor-config/design.md
    - openspec/changes/refactor-slot-extractor-config-arch/adr.md
---

# 实施任务清单:slot_extractor 配置抽取(tech 档)

## 1. 实现

- [x] 1.1 新增 `MatchConfig` frozen dataclass(7 字段,默认值 = 旧常量)
       <!-- 见 examples/nlp-slot-demo/aiko_nlp_slot/slot_extractor.py -->
- [x] 1.2 新增 `DEFAULT_MATCH_CONFIG = MatchConfig()` 模块级单例
- [x] 1.3 `extract_building` 加 `config: MatchConfig | None = None` 参数
- [x] 1.4 `should_fallback` 加 `config: MatchConfig | None = None` 参数
- [x] 1.5 `__init__.py` 导出 `MatchConfig` / `DEFAULT_MATCH_CONFIG`

## 2. 行为不变性测试(tech 档铁律守门)

- [x] 2.1 `test_default_config_equals_legacy_constants` — 字面量等价
- [x] 2.2 `test_default_config_matches_pre_refactor_behavior` — 默认 config 行为不变
- [x] 2.3 `test_custom_config_can_raise_threshold` — 新能力(strict 配置)
- [x] 2.4 `test_custom_config_can_lower_threshold` — 新能力(loose 配置)

## 3. 回归验证

- [x] 3.1 跑全套测试 → **18/18 全过**(原 14 + 新 4)
- [x] 3.2 跑 benchmark `python -m benchmarks` → **accuracy 1.0**(target ≥ 0.92,与重构前相同)
- [x] 3.3 跑 `./scripts/aiko-validate.sh` → 全部 change valid

## 4. tech 档铁律自检

- [x] 调用方零改动(参数向后兼容)
- [x] 默认行为完全不变(字面量等价 + benchmark 不变)
- [x] 不引入新依赖(只用 stdlib `dataclasses`)
- [x] 不调整 NFR 数字
- [x] 没有新能力被默认启用(自定义阈值需显式传 config)

## 5. 回滚

```bash
# 单文件改动 + 测试 → git revert 即可
git revert <commit>
```

旧调用方完全不需要改,因为参数向后兼容。
