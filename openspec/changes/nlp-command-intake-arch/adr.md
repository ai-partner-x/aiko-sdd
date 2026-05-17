---
id: nlp-command-intake-arch
schema: arch-driven
artifact: adr
version: 1
status: draft
owner: 架构.王五
reviewers:
  - 算法.周八
  - 开发.赵六
  - 安全.吴九
last-reviewed: 2026-05-17
language: zh-CN
trace:
  upstream:
    - openspec/changes/nlp-command-intake-arch/architecture.md
    - openspec/changes/nlp-command-intake-pm/ai-spec.md
    - openspec/changes/nlp-command-intake-pm/nfr.md
  downstream:
    - openspec/changes/nlp-command-intake/design.md
---

# 架构决策记录:NLP 指令入口

本文记录关键技术选型与权衡。**模型品牌 / 版本只在本文锁定**;`ai-spec.md` 不写品牌,`design.md` 引本 ADR。

## 索引

| ID | 决策 | 状态 | 涉及组件 |
| :--- | :--- | :--- | :--- |
| ADR-001 | NLP 解析模型方案 | accepted | llm-client, intake-orchestrator |
| ADR-002 | 多轮会话状态存储 | accepted | multi-turn-state-store |
| ADR-003 | 语音转写引擎 | accepted | asr-client |
| ADR-004 | 工位字典访问模式 | accepted | dict-cache, dict-rpc |

---

## ADR-001:NLP 解析模型方案

```yaml
id: ADR-001
status: accepted
date: 2026-05-17
deciders:
  - 架构.王五
  - 算法.周八
  - 开发.赵六
context: |
  REQ-FN-NLP-001 要求中文意图分类 + 实体抽取,P95 ≤ 5s,准确率 ≥ 0.90。
  ai-spec.md MODEL-001 列了 3 个候选方案(纯 LLM / 微调 BERT / 混合)。
  本期需快速上线 + 后续可演进。
options:
  - id: A
    name: 内网 LLM(Dify Workflow + Qwen-2.5-14B-Instruct,本地 vLLM 部署)+ Few-shot Prompt
    pros:
      - 灵活性高,小样本场景表现好
      - 后续意图扩展无需重训
      - 内网部署,合规
    cons:
      - 14B 模型 P95 ~3s,留给字典回查 / 编排空间紧
      - 推理成本约 0.015 元/次
      - 长尾场景仍需 fallback
  - id: B
    name: 微调小模型(BERT-base-chinese 双头:意图分类 + 实体序列标注)
    pros:
      - 延迟低(P95 ~500 ms)
      - 推理成本极低(~0.001 元/次)
      - 可解释性高
    cons:
      - 标注数据需求大(每意图 ≥ 2000 条)
      - 新增意图需重训
      - 多实体组合长尾较弱
  - id: C
    name: 规则 + 小模型混合(意图先规则后兜底 BERT;实体 LLM 抽)
    pros:
      - 高频场景延迟极低
      - 可控可解释
    cons:
      - 工程复杂度高(双链路 + 一致性维护)
      - 长尾仍依赖 LLM
decision: 选 A(内网 LLM Qwen-2.5-14B + Few-shot Prompt + Dify 编排)
rationale: |
  本期目标"快速 PoC + 上线 5% 灰度",Qwen-2.5-14B 在 100 条 dev 集准确率达 0.91,
  P95 延迟 ~2.8s 留 2s 给后续步骤,达标。
  数据冷启动阶段优先 LLM,有了真实数据后再评估方案 B 微调。
  方案 C 工程复杂度过高,本期不做。
trade-offs:
  - 接受:推理成本比方案 B 高 15 倍
  - 接受:依赖内网 LLM 平台稳定性,需要 fallback 兜底(已在 ARCH-004 / GUARD-001 覆盖)
related:
  upstream:
    - REQ-FN-NLP-001
    - REQ-NFR-PERF-001
    - MODEL-001
    - AI-FRAME-001
  downstream:
    - design.md(具体 prompt 模板与字段)
hard-constraint:
  - AGENTS.md §Hard Constraints:模型不出企业内网
  - 严禁调用公网 LLM/API/SaaS
revisit-condition: |
  上线 4 周后评估:若推理成本 / 延迟成为瓶颈,启动 ADR-001-v2 评估微调小模型。
```

---

## ADR-002:多轮会话状态存储

```yaml
id: ADR-002
status: accepted
date: 2026-05-17
deciders:
  - 架构.王五
  - 开发.赵六
context: |
  REQ-FN-NLP-004 要求多轮补全最多 3 轮 / 90 秒。
  服务多副本部署,会话状态需跨副本共享。
options:
  - id: A
    name: Redis(企业内网现有集群)
    pros:
      - 跨副本一致
      - TTL 原生支持
      - 监控完善
    cons:
      - 多一个外部依赖
      - 网络抖动可能影响延迟
  - id: B
    name: 内存(组件本地)+ session sticky 路由
    pros:
      - 无外部依赖
      - 延迟最低
    cons:
      - sticky 路由破坏弹性扩缩容
      - 副本重启丢会话
  - id: C
    name: 客户端持久化(把会话 token + state 放前端)
    pros:
      - 服务端无状态
    cons:
      - 状态泄露风险
      - 不符合"状态归服务端"约定
decision: 选 A(Redis + key TTL = 90s)
rationale: |
  方案 A 副本一致 + TTL 自然支持,90s 短会话对 Redis 压力可忽略,
  企业现有 Redis 集群成熟,选 A 无新依赖审批。
related:
  upstream:
    - REQ-FN-NLP-004
    - ARCH-002
```

---

## ADR-003:语音转写引擎选型

```yaml
id: ADR-003
status: accepted
date: 2026-05-17
deciders:
  - 架构.王五
  - 算法.周八
context: |
  REQ-FN-NLP-002 要求中文短语音转写,P95 ≤ 3s。
  AGENTS.md 硬约束:不出企业内网,不调公网。
options:
  - id: A
    name: 内网 FunASR(Paraformer 中文模型,本地部署)
    pros:
      - 中文准确率行业领先
      - 开源,可控
      - 合规
    cons:
      - GPU 资源占用较高
  - id: B
    name: 内网 Whisper(open-source,本地部署)
    pros:
      - 多语种通用
      - 社区活跃
    cons:
      - 中文场景准确率低于 FunASR
      - 推理资源更高
decision: 选 A(FunASR Paraformer-large 中文版)
rationale: |
  本期仅做中文,FunASR 中文 CER 约 5%,优于 Whisper(中文场景 ~10%)。
  现有 GPU 集群可承载预期 30 QPS。
related:
  upstream:
    - REQ-FN-NLP-002
    - MODEL-002
hard-constraint:
  - AGENTS.md §Hard Constraints:不出企业内网
```

---

## ADR-004:工位字典访问模式

```yaml
id: ADR-004
status: accepted
date: 2026-05-17
deciders:
  - 架构.王五
  - 开发.赵六
context: |
  REQ-FN-NLP-003 要求实体回查,P95 单次 ≤ 800 ms。
  字典数据 ~10k 条,每周更新 1-2 次。
options:
  - id: A
    name: 本地 LRU + RPC 兜底(5 min TTL,启动预加载常用 top-2k)
    pros:
      - P50 命中本地,< 10 ms
      - 字典服务波动隔离
    cons:
      - 缓存与字典更新最大延迟 5 min
  - id: B
    name: 直查 dict-rpc(每次回查走网络)
    pros:
      - 实时一致
    cons:
      - 每次 +50-100 ms 延迟,挤占预算
  - id: C
    name: 全量本地副本(启动加载完整字典 10k 条)
    pros:
      - 全部本地命中
    cons:
      - 内存占用 ~50 MB/副本
      - 字典更新需要广播刷新
decision: 选 A(本地 LRU + RPC 兜底,TTL 5 min)
rationale: |
  字典访问读多写少,5 min 延迟对工位可接受;LRU 控制内存可控;
  缓存 miss 走 RPC,失败再降级到多轮补全。
related:
  upstream:
    - REQ-FN-NLP-003
    - ARCH-002
```

---

## 决策审计

每条 ADR 必须含:context / options / decision / rationale / trade-offs / revisit-condition。

升级 / 替换 ADR 时,**保留旧记录** + 标 status: superseded-by ADR-XXX,不要删除。

## 禁止

- 不写 PM 需求(归 requirements.md / ai-spec.md)
- 不写 capability 内部实现(归 design.md)
- 不写没有备选方案的"决策"(没权衡=不是 ADR)
