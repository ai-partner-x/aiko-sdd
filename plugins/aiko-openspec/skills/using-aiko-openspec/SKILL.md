---
name: using-aiko-openspec
description: Use when working on OpenSpec changes in Aiko — read entities schema before drafting MDX, run validate after edits, fix diagram lint on plantuml/mermaid fields.
license: MIT
metadata:
  author: aiko-team
  version: "1.0"
---

<EXTREMELY-IMPORTANT>
OpenSpec 制品（`openspec/changes/**/*.mdx`）必须走 Aiko 协议：

1. 起草前读 `openspec/schemas/<lane>/entities/<artifact>.yaml`（字段/type/enum/tier 真相源）
2. 写 PlantUML / Mermaid 字段后会被 PostToolUse hook lint；有 ERROR 必须当场修正
3. 修订后跑 `openspec aiko validate`（或 `./scripts/aiko-validate.sh` 于 aiko-sdd monorepo）

若任务涉及 OpenSpec 制品，你必须 invoke 对应 skill（`aiko-draft-artifact` / `aiko-pd-package` / `openspec-propose` 等），不可凭模板臆造字段。
</EXTREMELY-IMPORTANT>

## 优先 skill 索引

| 场景 | Skill |
| :--- | :--- |
| 新建 change | `aiko-new-change` |
| 起草单个制品 | `aiko-draft-artifact` |
| PD 包全套 | `aiko-pd-package` |
| PD → 开发包 | `aiko-pd-to-dev` |
| PD → 测试包 | `aiko-pd-to-test` |
| 校验 / 修错 | `aiko-validate-and-fix` |
| 快速 propose | `openspec-propose` |

## Diagram 字段

- PlantUML：`@startuml` … `@enduml`，写在 `type: plantuml` 字段
- Mermaid：`flowchart TB` / `sequenceDiagram` 等开头，写在 `type: mermaid` 字段
- 勿在 yaml 字段内包 markdown ` ``` ` 围栏
- 手动 lint：`node scripts/lint-diagram-fields.mjs <file.mdx>`
