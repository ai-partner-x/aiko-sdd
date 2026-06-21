---
name: using-aiko-openspec
description: Use when working on OpenSpec changes in Aiko — 按 4 lane 整体 Markdown 文档起草制品（PD/arch/dev/test），下游 frontmatter 用 trace.upstream 指上游，编辑后跑 flow 校验闭环。
license: MIT
metadata:
  author: aiko-team
  version: "2.0"
---

<EXTREMELY-IMPORTANT>
OpenSpec 制品走 Aiko v2「流转为中心」协议：制品不再是 19 个 entity-yaml/.mdx，而是 **4 条 lane 的整体可读 Markdown 文档**（PD / 架构 / 开发 / 测试），几乎不写 entity-yaml，只在 frontmatter 留少量 yaml；制品内 ID 用 `### 标题` 或加粗承载。

1. 起草前先读最新标准 docs（`openspec/AGENTS.md` 与各 lane 模板），按 lane 产出整体文档，不要凭旧 entity 模板臆造字段
2. 下游 lane 在 frontmatter 用 `trace.upstream` 列出上游文件（工作区根相对全路径）；正文引上游 ID（REQ-/ACC-/ARCH-/ADR-）即可，**不重写上游内容**
3. 修订后跑 flow 校验：`./scripts/aiko-validate.sh`（aiko-sdd monorepo）或 `openspec validate <change> --strict`；校验 mode 为 `flow`，关掉格式类（entity-schema/perf-budget），死守流转类（matrix 齐全 / trace 闭环 / scenario 质量 / coverage / 顺序），有 ERROR 当场修正

若任务涉及 OpenSpec 制品，你必须 invoke 对应 skill（`aiko-new-change` / `aiko-draft-artifact` / `aiko-pd-package` 等），按 4 lane 标准起草。

硬约束（不变、勿删）：中文优先 / AI 必须手动降级 / 不调公网 LLM·API·SaaS / 数据不出企业内网 / 守性能预算 / 中文 NFC。
</EXTREMELY-IMPORTANT>

## 制品模型（4 lane · 整体文档）

| Lane | 主文档 | 内容要点（ID 前缀） | 配套 |
| :--- | :--- | :--- | :--- |
| 产品 PD | `prd.md` | 背景目标 VISION/GOAL · 场景 PERSONA/SCEN · 功能需求 REQ-FN/REQ-SEC（带优先级+验收→ACC）· 非功能表格 REQ-NFR · 验收门禁 ACC（←REQ，可断言判据+例）· 术语 GLOSS · 上线 ROLL/ALERT/SOP | `prototype/`（完整前端工程 html/react/vue；prd.md frontmatter `prototype:` 指向） |
| 架构 arch | `architecture.md` | 系统分层 mermaid / 集成拓扑 / 边界 / ADR(Context-Options-Decision-Consequences) / 降级 / 安全 / 可观测（ARCH-/ADR-）；引上游 REQ/ACC 不重写 | — |
| 开发 dev | `dev.md` | 方案 / 内部设计 mermaid+决策（引 ARCH/ADR）/ 任务 `- [ ]` | `specs/<capability>/spec.md`（`## ADDED Requirements` + `### Requirement:` + `#### Scenario:` GIVEN/WHEN/THEN，每条 trace REQ/ACC，含 happy+fallback） |
| 测试 test | `test.md` | 测试用例 `### TC-*`（引 ACC/scenario）+ 证据 ACC↔TC 对账表（pass/实测值） | — |

## 分档（change-type）= lane 级开关

| 档 | 产出 lane |
| :--- | :--- |
| xs | 仅 `dev.md` |
| s | prd + dev + spec + test（原型选填） |
| tech | architecture + dev + spec + test（无 PD） |
| m / l | 全 lane（PD + arch + dev + test） |

## 包命名 / 关联 / 流转 / 归档

- **包命名**：`<feat>-pd` / `<feat>-arch` / `<feat>`(dev) / `<feat>-test`，靠 `groupByNaming` 关联成一组
- **流转 trace**：下游 frontmatter `trace.upstream` 用**工作区根相对全路径**指向上游文件；正文引上游 ID 不重写
- **归档**：`openspec archive --group <feat>` → 4 lane 一起 merge 进 `openspec/specs/`，并把 change 移入 `changes/archive/`

## 优先 skill 索引

| 场景 | Skill |
| :--- | :--- |
| 新建 change（建 4 lane 骨架 + groupByNaming） | `aiko-new-change` |
| 起草单条 lane 制品 | `aiko-draft-artifact` |
| PD 包全套（prd.md + prototype/） | `aiko-pd-package` |
| PD → 开发包（dev.md + specs/） | `aiko-pd-to-dev` |
| PD → 测试包（test.md + ACC↔TC 对账） | `aiko-pd-to-test` |
| flow 校验 / 修错 | `aiko-validate-and-fix` |
| 快速 propose | `openspec-propose` |

## Mermaid 图

- 架构/开发文档里的图用 **mermaid**，直接写进 Markdown ` ```mermaid ` 围栏（`flowchart TB` / `sequenceDiagram` 等）
- 整体文档为可读 Markdown，**不再用 entity-yaml 字段承载图**；ID 用 `### 标题` 或加粗，不写 plantuml/mermaid yaml 字段
- flow 校验只看流转闭环与 scenario 质量，不做图格式 lint

## 校验

- 配置：`aiko.validation.mode: flow`
- 命令：`./scripts/aiko-validate.sh` 或 `openspec validate <change> --strict`
- 守：matrix 齐全 / trace 闭环 / scenario-quality / coverage / 顺序；关：entity-schema / perf-budget
