---
id: <change-name>-pm
schema: pm-driven
artifact: product-design
version: 1
status: draft
owner: 产品.<姓名>
reviewers:
  - 架构.<姓名>
  - 开发.<姓名>
  - 测试.<姓名>
  - 设计.<姓名>
last-reviewed: YYYY-MM-DD
language: zh-CN
trace:
  upstream:
    - requirements.md
  downstream: []
---

# 产品设计约束：<名称>

本文是**产品给工程的设计约束**，不是技术架构。技术架构归 `architecture.md`，本文只装产品层面的"必须如此"。

## 索引

| ID | 类型 | 标题 | 等级 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| DESIGN-001 | prototype | 原型链接 | core | draft |
| IA-001 | info-arch | 页面层级 | extended | draft |
| INTERACT-001 | interaction | 关键交互 | core | draft |
| INTEG-001 | integration | 集成点 | extended | draft |
| CONSTR-001 | constraint | 已知技术约束 | extended | draft |

---

## 1. DESIGN-* 原型

### DESIGN-001：原型与流程图

```yaml
id: DESIGN-001
status: draft
type: prototype                    # [core] 至少首屏 + 核心流程
links:
  high-fidelity: <Figma / Sketch 链接>
  flow-chart: <用户流程图链接>
  screenshots:                     # 关键页面截图
    - <截图链接 1>
    - <截图链接 2>
covered-screens:                   # 覆盖的页面/状态
  - <页面 / 状态名>
owner: 产品.<姓名>
trace:
  upstream:
    - REQ-FN-<...>
```

---

## 2. IA-* 信息架构

> 信息架构（Information Architecture）：信息怎么组织 / 分类 / 命名 / 导航，是**产品层面**的概念，不是技术架构。

### IA-001：页面层级与导航

```yaml
id: IA-001
status: draft
type: page-hierarchy               # [extended]
hierarchy: |                       # 站点地图 / 页面层级
  - 首页
    - 工位申请
      - 自然语言输入
      - 表单输入
    - 我的申请
navigation:                        # 导航结构
  primary:                         # 一级菜单
    - <菜单 1>
    - <菜单 2>
  secondary:                       # 二级菜单
    - <菜单 1.1>
content-classification:            # [full] 内容分类
  - by: <分类维度>
    values:
      - <分类 1>
      - <分类 2>
```

---

## 3. INTERACT-* 交互逻辑

### INTERACT-001：关键交互状态

```yaml
id: INTERACT-001
status: draft
type: state-handling               # [core] 任何项目必填
related-screen: <页面名>
states:                            # [core] loading / 空 / 错 必填
  - state: loading
    behavior: <显示什么 / 多久后超时 / 是否可取消>
  - state: empty
    behavior: <无数据时显示什么 / 是否提供引导>
  - state: error
    behavior: <错误提示文案 / 是否提供重试 / 是否记录日志>
  - state: unauthorized            # [extended]
    behavior: <未登录时如何跳转 / 是否保留意图>
feedback:                          # [extended] 操作反馈
  - action: <用户动作>
    feedback: <系统反馈,例: toast / 模态 / 内联>
    duration: <持续时长>
related-acceptance:
  - ACC-<...>
trace:
  upstream:
    - REQ-FN-<...>
```

---

## 4. INTEG-* 集成点

### INTEG-001：<集成对象>

```yaml
id: INTEG-001
status: draft
type: product-integration          # [extended] 产品视角的集成需求,不是技术方案
target: <集成对象,例: 企业微信扫码登录>
purpose: <为什么必须打通>
user-experience: <用户视角的体验要求>
data-flow: <信息流向,产品视角>
constraints:                       # 产品视角约束
  - <约束 1>
trace:
  upstream:
    - REQ-FN-<...>
```

---

## 5. CONSTR-* 已知技术约束

### CONSTR-001：<约束名>

```yaml
id: CONSTR-001
status: draft
type: known-constraint             # [extended]
constraint: <必须用 X / 兼容 Y / 本地化部署 / ...>
reason: <来自合规 / 现有系统 / 战略决策 / 客户合同>
impact: <对设计的影响>
trace:
  upstream:
    - VISION-001                   # 来源
```

---

## 6. 跨平台一致性矩阵

> [full] 大项目必填

| 维度 | Web | iOS | Android | 小程序 |
| :--- | :--- | :--- | :--- | :--- |
| 主流程 | 必须支持 | 必须支持 | 必须支持 | 必须支持 |
| 自然语言输入 | 必须支持 | 必须支持 | 必须支持 | 不支持 |
| 多轮对话 | 必须支持 | 必须支持 | 必须支持 | 仅查看 |

---

## 禁止

- 不写表结构、API 字段、缓存 key（那是 `architecture.md` / `design.md`）。
- 不写视觉规范 / Design System（跨项目复用，不在 PM 范围）。
- 不把交互逻辑写在 `requirements.md` 里。
- 不写工程实施步骤（那是 `tasks.md`）。
