# 跨 change 互引用图

> 自动生成于 2026-05-17 03:47:02。源工具:`tools/openspec-aiko/scripts/build-trace-graph.mjs`。
> 不要手工编辑本文件;运行 `./scripts/build-trace-graph.sh` 重新生成。

## 概览

- change 数:10
- 跨 change 引用边:14
- 孤立 change(无任何跨 change 边):0

## Mermaid 图

```mermaid
graph LR
  add_meeting_room_apply["🔵 add-meeting-room-apply<br/><small>spec-driven-s · s</small>"]
  add_meeting_room_apply_pm["🔵 add-meeting-room-apply-pm<br/><small>pm-driven · s</small>"]
  add_meeting_room_apply_test["🔵 add-meeting-room-apply-test<br/><small>test-driven · s</small>"]
  add_nlp_intent_slot["🔵 add-nlp-intent-slot<br/><small>spec-driven-s · s</small>"]
  add_nlp_intent_slot_pm["🔵 add-nlp-intent-slot-pm<br/><small>pm-driven · s</small>"]
  add_nlp_intent_slot_test["🔵 add-nlp-intent-slot-test<br/><small>test-driven · s</small>"]
  nlp_command_intake["🟠 nlp-command-intake<br/><small>spec-driven-m · m</small>"]
  nlp_command_intake_arch["🟠 nlp-command-intake-arch<br/><small>arch-driven · m</small>"]
  nlp_command_intake_pm["🟠 nlp-command-intake-pm<br/><small>pm-driven · m</small>"]
  nlp_command_intake_test["🟠 nlp-command-intake-test<br/><small>test-driven · m</small>"]
  add_meeting_room_apply --> add_meeting_room_apply_pm
  add_meeting_room_apply_pm --> nlp_command_intake_pm
  add_meeting_room_apply_test --> add_meeting_room_apply_pm
  add_meeting_room_apply_test --> add_meeting_room_apply
  add_nlp_intent_slot --> add_nlp_intent_slot_pm
  add_nlp_intent_slot_pm --> add_nlp_intent_slot
  add_nlp_intent_slot_test --> add_nlp_intent_slot_pm
  add_nlp_intent_slot_test --> add_nlp_intent_slot
  nlp_command_intake --> nlp_command_intake_arch
  nlp_command_intake --> nlp_command_intake_pm
  nlp_command_intake_arch --> nlp_command_intake_pm
  nlp_command_intake_arch --> nlp_command_intake
  nlp_command_intake_test --> nlp_command_intake_pm
  nlp_command_intake_test --> nlp_command_intake

  classDef tierXs fill:#d1fae5,stroke:#10b981;
  classDef tierS  fill:#dbeafe,stroke:#3b82f6;
  classDef tierTech fill:#e5e7eb,stroke:#6b7280;
  classDef tierM  fill:#fed7aa,stroke:#f59e0b;
  classDef tierL  fill:#fecaca,stroke:#ef4444;
  class add_meeting_room_apply tierS;
  class add_meeting_room_apply_pm tierS;
  class add_meeting_room_apply_test tierS;
  class add_nlp_intent_slot tierS;
  class add_nlp_intent_slot_pm tierS;
  class add_nlp_intent_slot_test tierS;
  class nlp_command_intake tierM;
  class nlp_command_intake_arch tierM;
  class nlp_command_intake_pm tierM;
  class nlp_command_intake_test tierM;
```

## change 摘要

| change | schema | change-type | 出度 | 入度 |
| :--- | :--- | :---: | :---: | :---: |
| `add-meeting-room-apply` | spec-driven-s | s | 1 | 1 |
| `add-meeting-room-apply-pm` | pm-driven | s | 1 | 2 |
| `add-meeting-room-apply-test` | test-driven | s | 2 | 0 |
| `add-nlp-intent-slot` | spec-driven-s | s | 1 | 2 |
| `add-nlp-intent-slot-pm` | pm-driven | s | 1 | 2 |
| `add-nlp-intent-slot-test` | test-driven | s | 2 | 0 |
| `nlp-command-intake` | spec-driven-m | m | 2 | 2 |
| `nlp-command-intake-arch` | arch-driven | m | 2 | 1 |
| `nlp-command-intake-pm` | pm-driven | m | 0 | 4 |
| `nlp-command-intake-test` | test-driven | m | 2 | 0 |
