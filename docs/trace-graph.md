# 跨 change 互引用图

> 自动生成于 2026-05-17 06:08:26。源工具:`tools/openspec-aiko/scripts/build-trace-graph.mjs`。
> 不要手工编辑本文件;运行 `./scripts/build-trace-graph.sh` 重新生成。

## 概览

- change 数:13
- 跨 change 引用边:17
- 孤立 change(无任何跨 change 边):0

边由各 change 下游文档 frontmatter 的 `trace.upstream` 解析而来:下游文档以全路径指向上游 lane 文档(prd.md / architecture.md / dev.md+spec / test.md),正文只引上游 ID 不重写。下表中每个节点对应一条 lane 文档;`lane` 列标明该 change 落在哪条 lane,`change-type` 为 lane 级开关(xs=仅 dev|s=prd+dev+spec+test|tech=arch+dev+spec+test|m/l=全 lane)。

## Mermaid 图

```mermaid
graph LR
  add_meeting_room_apply["🔵 add-meeting-room-apply<br/><small>dev.md+spec · s</small>"]
  add_meeting_room_apply_pd["🔵 add-meeting-room-apply-pd<br/><small>prd.md · s</small>"]
  add_meeting_room_apply_test["🔵 add-meeting-room-apply-test<br/><small>test.md · s</small>"]
  add_nlp_intent_slot["🔵 add-nlp-intent-slot<br/><small>dev.md+spec · s</small>"]
  add_nlp_intent_slot_pd["🔵 add-nlp-intent-slot-pd<br/><small>prd.md · s</small>"]
  add_nlp_intent_slot_test["🔵 add-nlp-intent-slot-test<br/><small>test.md · s</small>"]
  expand_building_dictionary["🟢 expand-building-dictionary<br/><small>dev.md · xs</small>"]
  nlp_command_intake["🟠 nlp-command-intake<br/><small>dev.md+spec · m</small>"]
  nlp_command_intake_arch["🟠 nlp-command-intake-arch<br/><small>architecture.md · m</small>"]
  nlp_command_intake_pd["🟠 nlp-command-intake-pd<br/><small>prd.md · m</small>"]
  nlp_command_intake_test["🟠 nlp-command-intake-test<br/><small>test.md · m</small>"]
  refactor_slot_extractor_config["⚙️ refactor-slot-extractor-config<br/><small>dev.md+spec · tech</small>"]
  refactor_slot_extractor_config_arch["⚙️ refactor-slot-extractor-config-arch<br/><small>architecture.md · tech</small>"]
  add_meeting_room_apply --> add_meeting_room_apply_pd
  add_meeting_room_apply_pd --> nlp_command_intake_pd
  add_meeting_room_apply_test --> add_meeting_room_apply_pd
  add_meeting_room_apply_test --> add_meeting_room_apply
  add_nlp_intent_slot --> add_nlp_intent_slot_pd
  add_nlp_intent_slot_pd --> add_nlp_intent_slot
  add_nlp_intent_slot_test --> add_nlp_intent_slot_pd
  add_nlp_intent_slot_test --> add_nlp_intent_slot
  expand_building_dictionary --> add_nlp_intent_slot_pd
  nlp_command_intake --> nlp_command_intake_arch
  nlp_command_intake --> nlp_command_intake_pd
  nlp_command_intake_arch --> nlp_command_intake_pd
  nlp_command_intake_arch --> nlp_command_intake
  nlp_command_intake_test --> nlp_command_intake_pd
  nlp_command_intake_test --> nlp_command_intake
  refactor_slot_extractor_config --> refactor_slot_extractor_config_arch
  refactor_slot_extractor_config_arch --> refactor_slot_extractor_config

  classDef tierXs fill:#d1fae5,stroke:#10b981;
  classDef tierS  fill:#dbeafe,stroke:#3b82f6;
  classDef tierTech fill:#e5e7eb,stroke:#6b7280;
  classDef tierM  fill:#fed7aa,stroke:#f59e0b;
  classDef tierL  fill:#fecaca,stroke:#ef4444;
  class add_meeting_room_apply tierS;
  class add_meeting_room_apply_pd tierS;
  class add_meeting_room_apply_test tierS;
  class add_nlp_intent_slot tierS;
  class add_nlp_intent_slot_pd tierS;
  class add_nlp_intent_slot_test tierS;
  class expand_building_dictionary tierXs;
  class nlp_command_intake tierM;
  class nlp_command_intake_arch tierM;
  class nlp_command_intake_pd tierM;
  class nlp_command_intake_test tierM;
  class refactor_slot_extractor_config tierTech;
  class refactor_slot_extractor_config_arch tierTech;
```

## change 摘要

`lane` 列对应该 change 的 lane 文档:`prd.md`(产品 PD)、`architecture.md`(架构 arch)、`dev.md`(开发,m/tech change 另含 `specs/<cap>/spec.md` 行为契约 delta)、`test.md`(测试)。`change-type` 为 lane 级开关。

| change | lane | change-type | 出度 | 入度 |
| :--- | :--- | :---: | :---: | :---: |
| `add-meeting-room-apply` | dev.md+spec | s | 1 | 1 |
| `add-meeting-room-apply-pd` | prd.md | s | 1 | 2 |
| `add-meeting-room-apply-test` | test.md | s | 2 | 0 |
| `add-nlp-intent-slot` | dev.md+spec | s | 1 | 2 |
| `add-nlp-intent-slot-pd` | prd.md | s | 1 | 3 |
| `add-nlp-intent-slot-test` | test.md | s | 2 | 0 |
| `expand-building-dictionary` | dev.md | xs | 1 | 0 |
| `nlp-command-intake` | dev.md+spec | m | 2 | 2 |
| `nlp-command-intake-arch` | architecture.md | m | 2 | 1 |
| `nlp-command-intake-pd` | prd.md | m | 0 | 4 |
| `nlp-command-intake-test` | test.md | m | 2 | 0 |
| `refactor-slot-extractor-config` | dev.md+spec | tech | 1 | 1 |
| `refactor-slot-extractor-config-arch` | architecture.md | tech | 1 | 1 |

## 外部引用

以下 trace 引用指向项目外文件 / 自由文本,不进入 mermaid 图(仅记录)。

- `expand-building-dictionary`:
  - `examples/nlp-slot-demo/aiko_nlp_slot/data/building-aliases.yaml`
- `refactor-slot-extractor-config-arch`:
  - `examples/nlp-slot-demo/aiko_nlp_slot/slot_extractor.py`
