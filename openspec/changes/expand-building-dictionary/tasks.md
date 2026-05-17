---
schema: spec-driven-xs
change-type: xs
artifact: tasks
status: ready-to-archive
owner: 数据.<姓名>
language: zh-CN
trace:
  upstream:
    - examples/nlp-slot-demo/aiko_nlp_slot/data/building-aliases.yaml
    - openspec/changes/add-nlp-intent-slot-pm/glossary.md#GLOSS-001
    - AGENTS.md §Hard Constraints "中文实体名 UTF-8 NFC"
---

# 实施任务清单:楼栋字典扩充(xs 档)

## 起源

成都办事处于 2026-05-17 启用,需要 NLP 工位查询能识别。本改动**仅扩充配置数据**:

- 不改 spec 行为契约
- 不引入新依赖 / 新模块
- 不调整 NFR 数字
- 单文件改动 < 10 行 yaml + 1 个回归测试
- 1 小时内完成

按 docs/agile-tiers.md 决策树第 4 条命中 → **xs 档**。

## 任务

- [x] 1.1 在 `examples/nlp-slot-demo/aiko_nlp_slot/data/building-aliases.yaml` 加 GLOSS-004 成都办事处 + 3 个别名(成都楼 / 成都中心 / 西部办事处)
       <!-- 字典改动需保持 NFC 形式,加载时 _nfc() 会再校验一次 -->
- [x] 1.2 在 `tests/test_extract_building.py::TestAliasName` 加 `test_chengdu_office_added_via_xs_change` 守住标准名 + 别名两条路径
- [x] 1.3 跑 `.venv/bin/pytest`(本地)→ 14/14 全过
- [x] 1.4 `./scripts/aiko-validate.sh`(本地)→ 11/11 全过(包含本 change)

## AGENTS.md 硬约束自检(xs 档也不能省)

- [x] 中文实体名 UTF-8 NFC:成都办事处 / 成都楼 等都是 NFC 形式(见 building-aliases.yaml 里的字符)
- [x] 不调公网 LLM:仅改本地词典,无任何网络调用变化
- [x] 不出企业内网:词典是本地配置文件
- [x] AI 降级路径不变:既有 `should_fallback()` 不受影响
- [x] 性能预算不变:词典从 3 条增到 4 条,O(n) 查询常量级影响

## 升档自检

- [ ] 跨多业务线 / 战略级? **否** → 不升 l
- [ ] 跨子模块 / 调 NFR / 引新能力? **否** → 不升 m
- [ ] 不影响外部行为? **是**(不改 spec,只扩词典)→ 不归 tech
- [ ] 1 天内完成且不改 spec? **是** → **xs 档确认**

不升档。

## 回滚

```bash
# 1 行 yaml 改动 + 1 个测试 → git revert 即可
git revert <commit>
```

无需 K8s rollout,无需服务重启。
