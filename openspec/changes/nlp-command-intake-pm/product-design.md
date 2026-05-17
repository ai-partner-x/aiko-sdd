---
id: nlp-command-intake-pm
schema: pm-driven
artifact: product-design
version: 1
status: draft
owner: 产品.李四
reviewers:
  - 架构.王五
  - 开发.赵六
  - 测试.孙七
  - 设计.郑十
last-reviewed: 2026-05-16
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-pm/requirements.md
  downstream: []
---

# 产品设计约束：NLP 指令入口

## 索引

| ID | 类型 | 标题 | 等级 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| DESIGN-001 | prototype | 高保真原型与流程图 | core | draft |
| IA-001 | info-arch | 页面层级与导航 | extended | draft |
| INTERACT-001 | interaction | NLP 输入页交互状态 | core | draft |
| INTERACT-002 | interaction | 解析结果卡片交互 | core | draft |
| INTERACT-003 | interaction | 多轮补全交互 | extended | draft |
| INTEG-001 | integration | 企业微信入口集成 | extended | draft |
| INTEG-002 | integration | 工位字典回查集成 | extended | draft |
| CONSTR-001 | constraint | 本地化部署约束 | extended | draft |

---

## 1. DESIGN-001：高保真原型与流程图

```yaml
id: DESIGN-001
status: draft
type: prototype
links:
  high-fidelity: figma://aiko-sdd/seat-apply-nlp-v1
  flow-chart: figma://aiko-sdd/seat-apply-nlp-flow-v1
  screenshots:
    - figma://aiko-sdd/seat-apply-nlp-v1/frame/nlp-input
    - figma://aiko-sdd/seat-apply-nlp-v1/frame/parsed-result
    - figma://aiko-sdd/seat-apply-nlp-v1/frame/multi-turn
    - figma://aiko-sdd/seat-apply-nlp-v1/frame/fallback-form
covered-screens:
  - NLP 输入页 (文本 / 语音)
  - 解析结果确认卡片
  - 多轮补全对话
  - 降级到表单的过渡页
  - 错误态 (AI 不可用 / 网络异常)
owner: 产品.李四 + 设计.郑十
trace:
  upstream:
    - REQ-FN-NLP-001
    - REQ-FN-NLP-002
    - REQ-FN-NLP-004
```

---

## 2. IA-001：页面层级与导航

```yaml
id: IA-001
status: draft
type: page-hierarchy
hierarchy: |
  - 企业微信工作台
    - 工位申请 (现有入口)
      - NLP 输入页 (新)
        - 解析结果确认卡片
        - 多轮补全对话
      - 手动表单 (现有,保留为 fallback)
    - 我的申请
navigation:
  primary:
    - 工作台
    - 工位申请
    - 我的申请
  secondary:
    - 自然语言输入 (默认)
    - 手动表单
content-classification:
  - by: 输入方式
    values:
      - 自然语言文本
      - 自然语言语音
      - 表单
trace:
  upstream:
    - VISION-001
    - REQ-FN-NLP-001
```

---

## 3. INTERACT-001：NLP 输入页交互状态

```yaml
id: INTERACT-001
status: draft
type: state-handling
related-screen: NLP 输入页
states:
  - state: loading
    behavior: |
      显示"AI 正在解析中..." + 进度条; 5 秒内未返回结果显示"耗时较长"提示;
      8 秒后触发超时降级。
  - state: empty
    behavior: |
      首次进入显示提示语"你想申请什么样的工位?" + 3 个示例气泡 (例:
      "明天上午会议工位"、"下周二全天 8 人工位"、"取消今天的申请")。
  - state: error
    behavior: |
      AI 返回错误时,Toast 显示"AI 暂时不可用,已为您切换到表单",
      自动跳转表单页,保留用户原始输入文本。
  - state: unauthorized
    behavior: 未登录或 token 过期时跳转企业微信登录页,登录后返回 NLP 输入页并保留输入。
feedback:
  - action: 用户提交输入
    feedback: 输入框置灰 + loading 状态,禁止重复提交
    duration: 5-8 秒
  - action: 麦克风录音
    feedback: 显示波形动画 + 实时秒数
    duration: 最长 30 秒
related-acceptance:
  - ACC-NLP-LATENCY
  - ACC-NLP-FALLBACK
trace:
  upstream:
    - REQ-FN-NLP-001
    - REQ-FN-NLP-002
```

---

## 4. INTERACT-002：解析结果卡片交互

```yaml
id: INTERACT-002
status: draft
type: state-handling
related-screen: 解析结果确认卡片
states:
  - state: high-confidence
    behavior: |
      置信度 >= 0.85: 直接显示解析结果,字段以正常样式呈现,
      右上角显示"AI 协助解析"小标识,提供"提交"和"修改"按钮。
  - state: medium-confidence
    behavior: |
      0.6 <= 置信度 < 0.85: 高亮可能错误的字段 (黄色边框) +
      "AI 不太确定,请核对"提示,默认进入"修改"模式。
  - state: low-confidence
    behavior: |
      置信度 < 0.6: 不显示结果卡片,直接进入多轮补全或切换表单 (INTERACT-003)。
feedback:
  - action: 用户点击字段
    feedback: 字段可编辑 + 历史 / 候选选项下拉
    duration: 即时
  - action: 用户点击"反馈识别错误"
    feedback: 弹出反馈表单,提交后 Toast "已记录,我们会改进"
    duration: < 1s
related-acceptance:
  - ACC-NLP-ACCURACY
trace:
  upstream:
    - REQ-FN-NLP-001
    - REQ-FN-NLP-003
    - GUARD-001
```

---

## 5. INTERACT-003：多轮补全交互

```yaml
id: INTERACT-003
status: draft
type: state-handling
related-screen: 多轮补全对话
states:
  - state: questioning
    behavior: |
      显示对话气泡:系统问题在左,用户回答在右; 每轮限时 30 秒,
      显示剩余轮数提示"还可补全 N 轮"。
  - state: max-turn-reached
    behavior: |
      第 3 轮仍未完成时,显示"我们试着用表单帮你完成" + "切换到表单"按钮,
      自动 5 秒后跳转。
  - state: user-cancelled
    behavior: 用户点击"取消"或返回时,释放会话状态,回到 NLP 输入页。
feedback:
  - action: 用户回答补全问题
    feedback: 系统在 < 2s 内追问下一字段或显示完整结果
related-acceptance:
  - ACC-NLP-MULTI-TURN
trace:
  upstream:
    - REQ-FN-NLP-004
```

---

## 6. INTEG-001：企业微信入口集成

```yaml
id: INTEG-001
status: draft
type: product-integration
target: 企业微信工作台
purpose: 用户在企业微信内一键进入 NLP 输入页,不跳出
user-experience: |
  从企业微信工作台"工位申请"卡片进入,不弹出浏览器或外部 App。
  用户身份通过企业微信 OAuth 自动注入,不需要二次登录。
data-flow: |
  企业微信 OAuth token → 内部网关 → 业务后台用户上下文 → NLP 输入页。
constraints:
  - 必须支持企业微信桌面客户端 + 移动客户端
  - 不能引入第三方 SDK 调用公网
trace:
  upstream:
    - REQ-FN-NLP-001
    - REQ-SEC-NLP-001
```

---

## 7. INTEG-002：工位字典回查集成

```yaml
id: INTEG-002
status: draft
type: product-integration
target: 既有工位字典服务
purpose: NLP 抽取的实体必须回查字典,校验楼栋 / 楼层 / 工位有效性
user-experience: |
  当抽取实体在字典中不存在时,提示"未找到 XXX,你是不是想说?" + 候选列表。
data-flow: |
  抽取实体 → 字典回查接口 → 命中 / 候选 / 未命中三种结果。
constraints:
  - 字典回查必须走内网服务
  - 单次查询超时 2 秒
trace:
  upstream:
    - REQ-FN-NLP-003
```

---

## 8. CONSTR-001：本地化部署约束

```yaml
id: CONSTR-001
status: draft
type: known-constraint
constraint: |
  所有 AI 模型 (NLP 解析 + 语音转写) 必须本地化部署,
  不允许调用任何公网 LLM / API / SaaS 服务。
reason: AGENTS.md §Hard Constraints "AI 模型与数据不出企业内网"
impact: |
  - 模型选型必须在内网 model registry 可用范围内 (Qwen / FunASR 等)
  - 不能用 OpenAI / Anthropic / 通义千问公网版等
  - 设计 / 测试链路必须能在断网环境下运行
trace:
  upstream:
    - AGENTS.md §Hard Constraints
    - REQ-NFR-SEC-001
```

---

## 跨平台一致性矩阵（本期）

| 维度 | Web PC | 企业微信 PC | 企业微信移动 |
| :--- | :--- | :--- | :--- |
| 文本输入 | 必须支持 | 必须支持 | 必须支持 |
| 语音输入 | 不支持 | 必须支持 | 必须支持 |
| 多轮补全 | 必须支持 | 必须支持 | 必须支持 |
| 降级到表单 | 必须支持 | 必须支持 | 必须支持 |
| AI 协助标识 | 必须显示 | 必须显示 | 必须显示 |

## 禁止

- 不写表结构、API 字段、缓存 key（那是 `architecture.md` / `design.md`）。
- 不写视觉规范 / Design System。
- 不把交互逻辑写到 `requirements.md`。
