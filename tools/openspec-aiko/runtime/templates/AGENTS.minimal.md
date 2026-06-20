# AGENTS.md — Aiko OpenSpec 消费者项目

## 硬约束

- 无 spec 不动代码：`openspec/changes/<name>/` 制品就绪后再实施
- `change-type` 必填：xs | s | tech | m | l
- AI 不可用时必须降级；模型与数据不出企业内网
- 中文制品默认简体 UTF-8 NFC

## 标准资产在 CLI

schemas、workflow-vocabulary、pipeline/workflow 脚本由 **OpenSpec CLI 包**提供，随 `npm update` 升级。
项目内**默认不复制**；仅 fork 定制 schema 时用 `openspec schema fork` 或 `openspec aiko init --copy-platform`。

## 常用命令

```bash
openspec aiko validate              # 全量校验 active changes
openspec new change <name> --schema pd-driven
openspec validate <change> --type change --strict
openspec aiko pipeline init --change <dev> --demo <demo-name>
openspec aiko pipeline advance --change <dev> --to e2e_run
openspec archive --group <group> --yes
```

## Plugin

安装 Claude Code plugin `aiko-openspec`（skills / hooks / opsx commands）。
