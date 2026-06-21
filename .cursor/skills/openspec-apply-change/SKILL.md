---
name: openspec-apply-change
description: Implement tasks from an OpenSpec change. Use when the user wants to start implementing, continue implementation, or work through tasks.
license: MIT
compatibility: Requires openspec CLI.
metadata:
  author: openspec
  version: "2.0"
  generatedBy: "1.3.1"
---

Implement tasks from an OpenSpec change.

**Input**: Optionally specify a change name. If omitted, check if it can be inferred from conversation context. If vague or ambiguous you MUST prompt for available changes.

**Steps**

1. **Select the change**

   If a name is provided, use it. Otherwise:
   - Infer from conversation context if the user mentioned a change
   - Auto-select if only one active change exists
   - If ambiguous, run `openspec list --json` to get available changes and use the **AskUserQuestion tool** to let the user select

   Always announce: "Using change: <name>" and how to override (e.g., `/opsx:apply <other>`).

2. **Check status to understand the schema**
   ```bash
   openspec status --change "<name>" --json
   ```
   Parse the JSON to understand:
   - `schemaName`: The workflow being used (e.g., "spec-driven")
   - 哪个制品承载任务清单 —— AIKO-SDD v2 中**任务清单写在开发 lane 的 `dev.md`**（`## 任务` 下的 `- [ ]` 列表），不再是独立的 `tasks.md`

3. **Get apply instructions**

   ```bash
   openspec instructions apply --change "<name>" --json
   ```

   This returns:
   - `contextFiles`: artifact ID -> array of concrete file paths（按 lane 组织，见下文 §4）
   - Progress (total, complete, remaining)
   - Task list with status
   - Dynamic instruction based on current state

   **Handle states:**
   - If `state: "blocked"` (missing artifacts): show message, suggest using openspec-continue-change
   - If `state: "all_done"`: congratulate, suggest archive
   - Otherwise: proceed to implementation

4. **Read context files（按 lane / change-type 读最新制品）**

   读 `contextFiles` 列出的全部文件路径。AIKO-SDD v2 以「流转为中心」组织成 4 条 lane，制品几乎全是可读 Markdown（仅 frontmatter 少量 yaml，ID 用 `###` 标题或加粗承载，不写 entity-yaml、无 `.mdx`）。按 change-type 分档（lane 级开关）读对应制品：

   - **产品 lane（包 `<feat>-pd`）**：`prd.md`（背景目标 VISION/GOAL · 用户场景 PERSONA/SCEN · 功能需求 REQ-FN/REQ-SEC（优先级+验收→ACC）· 非功能表格 REQ-NFR · 验收门禁 ACC（←REQ，可断言判据+例）· 术语 GLOSS · 上线 ROLL/ALERT/SOP）+ `prototype/`（完整前端工程 html/react/vue，`prd.md` frontmatter `prototype:` 指向）
   - **架构 lane（包 `<feat>-arch`）**：`architecture.md`（系统分层 mermaid / 集成拓扑 / 边界 / ADR（Context-Options-Decision-Consequences）/ 降级 / 安全 / 可观测；`ARCH-`、`ADR-`；引上游 REQ/ACC 不重写）
   - **开发 lane（包 `<feat>`，即 dev）**：`dev.md`（方案 / 内部设计 mermaid+决策 引 ARCH/ADR / **任务 `- [ ]`**）+ `specs/<capability>/spec.md`（`## ADDED Requirements` + `### Requirement:` + `#### Scenario:` GIVEN/WHEN/THEN，每条 trace REQ/ACC，含 happy+fallback）
   - **测试 lane（包 `<feat>-test`）**：`test.md`（测试用例 `### TC-*` 引 ACC/scenario + 证据 ACC↔TC 对账表 pass/实测值）

   **分档（change-type）= lane 级开关：**
   - `xs`：仅 `dev.md`
   - `s`：`prd.md` + `dev.md` + `spec.md` + `test.md`（原型选填）
   - `tech`：`architecture.md` + `dev.md` + `spec.md` + `test.md`（无 PD）
   - `m` / `l`：全 lane

   **流转（trace）**：下游制品 frontmatter `trace.upstream` 用工作区根相对全路径指向上游文件；正文引上游 ID（REQ/ACC/ARCH/ADR）一律不重写。读上游时优先按 `trace.upstream` 找到来源，确认要实施的 `dev.md` 任务对应哪些 spec scenario 与上游 REQ/ACC。

5. **Show current progress**

   Display:
   - Schema being used
   - Change-type 分档（涉及哪些 lane）
   - Progress: "N/M tasks complete"（任务来自 `dev.md` 的 `- [ ]` 清单）
   - Remaining tasks overview
   - Dynamic instruction from CLI

6. **Implement tasks (loop until done or blocked)**

   逐条处理 `dev.md` 中 `## 任务` 下的 pending 任务：
   - Show which task is being worked on
   - Make the code changes required
   - 严格按 `specs/<capability>/spec.md` 的 `#### Scenario:` GIVEN/WHEN/THEN 落地，happy + fallback 两路都实现
   - Keep changes minimal and focused
   - 在 **`dev.md`** 里把该任务勾掉：`- [ ]` → `- [x]`（任务清单在 `dev.md`，不是 `tasks.md`）
   - Continue to next task

   **Pause if:**
   - Task is unclear → ask for clarification
   - Implementation reveals a design issue → 建议更新上游制品（PD 改 `prd.md`、架构改 `architecture.md`、设计/任务改 `dev.md`、契约改 `spec.md`），并提醒维护 frontmatter `trace.upstream` 闭环
   - Error or blocker encountered → report and wait for guidance
   - User interrupts

   **硬约束（实现时必须守，勿违反）**：中文优先 / AI 必须手动降级（不得自动降级）/ 不调公网 LLM·API·SaaS / 数据不出企业内网 / 守住性能预算 / 文本一律中文 NFC。

7. **On completion or pause, show status**

   Display:
   - Tasks completed this session
   - Overall progress: "N/M tasks complete"
   - If all done: 提示先校验再归档（见下「校验」「归档」）
   - If paused: explain why and wait for guidance

**校验（config `aiko.validation.mode: flow`）**

完成实现后、归档前必须校验。flow 模式**关掉格式类**校验（entity-schema、perf-budget），**守住流转类**校验：matrix 齐全 / trace 闭环 / scenario-quality / coverage（ACC↔TC 对账）/ 顺序。运行：

```bash
./scripts/aiko-validate.sh
# 或
openspec validate <change> --strict
```

校验不过先修流转（补全 trace.upstream、补 scenario、补对账表），不要绕过。

**归档**

4 条 lane 一起归档（按 `groupByNaming` 关联的 `<feat>-pd` / `<feat>-arch` / `<feat>` / `<feat>-test`）：

```bash
openspec archive --group <feat>
```

会把 4 lane 一起 merge 进 `openspec/specs/`，并把 change 移入 `changes/archive/`。

**Output During Implementation**

```
## Implementing: <change-name> (schema: <schema-name>, change-type: <xs|s|tech|m|l>)

Working on task 3/7: <task description>   (来自 dev.md)
[...implementation happening...]
✓ Task complete

Working on task 4/7: <task description>
[...implementation happening...]
✓ Task complete
```

**Output On Completion**

```
## Implementation Complete

**Change:** <change-name>
**Schema:** <schema-name>
**Change-type:** <xs|s|tech|m|l>
**Progress:** 7/7 tasks complete ✓（dev.md 任务全勾）

### Completed This Session
- [x] Task 1
- [x] Task 2
...

All tasks complete! 下一步：./scripts/aiko-validate.sh（flow 校验）→ openspec archive --group <feat>
```

**Output On Pause (Issue Encountered)**

```
## Implementation Paused

**Change:** <change-name>
**Schema:** <schema-name>
**Progress:** 4/7 tasks complete

### Issue Encountered
<description of the issue>

**Options:**
1. <option 1>
2. <option 2>
3. Other approach

What would you like to do?
```

**Guardrails**
- Keep going through tasks until done or blocked
- Always read context files before starting (from the apply instructions output)
- If task is ambiguous, pause and ask before implementing
- 若实现暴露设计问题，暂停并建议更新对应 lane 制品（prd.md / architecture.md / dev.md / spec.md），保持 trace.upstream 闭环
- Keep code changes minimal and scoped to each task
- 完成每个任务后立即在 **`dev.md`** 勾掉对应 `- [ ]`（任务清单在 dev.md）
- Pause on errors, blockers, or unclear requirements - don't guess
- Use contextFiles from CLI output, don't assume specific file names
- 守硬约束：中文优先 / AI 手动降级 / 不调公网 LLM·API·SaaS / 数据不出企业内网 / 性能预算 / 中文 NFC

**Aiko 项目（spec-driven 开发包）**

当仓库启用 Aiko 且 change 属于某 `group`（按 `groupByNaming` 存在 sibling `<feat>-pd` / `<feat>-arch` / `<feat>-test`，dev 即 `<feat>`）时，按 4-lane 流转模型实施：

1. **先读** [aiko-dev-pipeline](../aiko-dev-pipeline/SKILL.md) 确认 `aiko.pipeline.node`
2. **叠加** [aiko-apply-dev](../aiko-apply-dev/SKILL.md) 做开发 lane 语义
3. 每完成一个流程节点，**必须**调用 `scripts/pipeline/advance-node.sh`（禁止手改 pipeline）

阶段对应：

1. 阶段 A：实施开发 lane —— `dev.md` 的方案/内部设计 + `## 任务` 清单 + `specs/<capability>/spec.md` 的 scenario（capability + 可选 TDD）
2. 阶段 B：开发 lane 任务全 `[x]` 后，读测试 lane `test.md`（`### TC-*` 引 ACC/scenario），生成 PD 级 E2E 脚本
3. 阶段 C：跑 E2E 全绿 + 回填 `test.md` 的 ACC↔TC 对账表（pass/实测值）后，方可 flow 校验 → archive

**Fluid Workflow Integration**

This skill supports the "actions on a change" model:

- **Can be invoked anytime**: Before all artifacts are done (if tasks exist in dev.md), after partial implementation, interleaved with other actions
- **Allows artifact updates**: If implementation reveals design issues, suggest updating the relevant lane artifact (prd.md / architecture.md / dev.md / spec.md) and keep trace.upstream closed - not phase-locked, work fluidly
