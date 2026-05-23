"""楼栋槽位抽取(对应 add-nlp-intent-slot/specs spec.md)。

实现 spec.md 中的 3 个 Scenario:
  - happy path 标准楼栋名:输入命中标准名 → 返回 GLOSS-* + 高置信度
  - happy path 别名楼栋名:输入命中别名 → 返回标准 GLOSS-* + 中置信度
  - fallback path 低置信度:无命中 → confidence < 0.6 → 上层走 fallback

AGENTS.md 硬约束:
  - 中文实体名 UTF-8 NFC(unicodedata.normalize('NFC', x))
  - 不调公网 LLM/API/SaaS(本模块纯本地查表 + 模糊匹配)

trace:
  - openspec/changes/add-nlp-intent-slot-pd/requirements.mdx#REQ-FN-NLP-010
  - openspec/changes/add-nlp-intent-slot-pd/acceptance.mdx#ACC-NLP-SLOT-BUILDING
  - openspec/changes/add-nlp-intent-slot-pd/acceptance.mdx#ACC-NLP-SLOT-FALLBACK
"""

from __future__ import annotations

import unicodedata
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

import yaml


# ── 数据结构 ────────────────────────────────────────────────────────


@dataclass(frozen=True)
class BuildingSlot:
    """单个楼栋的标准定义(对应 GLOSS-* 一行)."""

    id: str  # GLOSS-001
    standard: str  # 北京大厦(NFC 归一化)
    aliases: tuple[str, ...]  # (总部楼, 主楼, ...)(NFC 归一化)


@dataclass(frozen=True)
class BuildingSlotResult:
    """slot_extractor 输出:命中或未命中,统一返回结构."""

    matched_id: str | None  # 命中的 GLOSS-*,未命中为 None
    matched_standard: str | None  # 标准名(对应 matched_id),未命中为 None
    confidence: float  # 0..1
    matched_alias: str | None  # 若靠别名命中,记录用了哪个别名(便于审计)


# 置信度档位(对应 GUARD-001 ConfidenceTier)
CONFIDENCE_HIGH = 0.92
CONFIDENCE_ALIAS = 0.85
CONFIDENCE_FUZZY = 0.65
CONFIDENCE_FALLBACK_THRESHOLD = 0.6  # < 这个值,上层应触发 fallback


@dataclass(frozen=True)
class MatchConfig:
    """模糊匹配 / 置信度阈值的可配置参数。

    对应 OpenSpec change `refactor-slot-extractor-config`(tech 档)。
    把硬编码阈值抽出来,以便:
      - 不同租户配不同阈值
      - 集成测试时调阈值验证边界
      - 在 review 时显式可见所有"魔法数字"

    默认值与 tech 档重构前的硬编码值完全一致(行为不变,这是 tech 档铁律)。
    """

    confidence_high: float = CONFIDENCE_HIGH
    confidence_alias: float = CONFIDENCE_ALIAS
    confidence_fuzzy: float = CONFIDENCE_FUZZY
    confidence_fallback_threshold: float = CONFIDENCE_FALLBACK_THRESHOLD
    fuzzy_min_overlap: int = 2  # 模糊命中最小字符重合数
    fuzzy_high_overlap: int = 3  # 高置信度模糊命中阈值
    fuzzy_low_confidence: float = 0.4  # 低重合度的模糊命中置信度


DEFAULT_MATCH_CONFIG = MatchConfig()


# ── 辅助:NFC 归一化(AGENTS.md 硬约束) ─────────────────────────────


def _nfc(s: str) -> str:
    """将字符串归一化为 UTF-8 NFC 形式。

    AGENTS.md §Hard Constraints:中文实体名 UTF-8 NFC。
    macOS / 某些复制粘贴会产生 NFD(分解)形式,需统一归 NFC 后再比对。
    """
    return unicodedata.normalize("NFC", s)


# ── 词典加载 ────────────────────────────────────────────────────────


def load_building_dictionary(path: str | Path) -> list[BuildingSlot]:
    """读取 building-aliases.yaml,返回 NFC 归一化后的楼栋列表。

    错误处理:
      - 文件不存在:raise FileNotFoundError
      - YAML 格式错误:raise yaml.YAMLError
      - 字段缺失:raise ValueError
    """
    p = Path(path)
    raw = yaml.safe_load(p.read_text(encoding="utf-8"))
    if not isinstance(raw, dict) or "buildings" not in raw:
        raise ValueError(f"{p}: missing top-level 'buildings' key")

    out: list[BuildingSlot] = []
    for entry in raw["buildings"]:
        if not isinstance(entry, dict):
            raise ValueError(f"{p}: each building entry must be a mapping")
        bid = entry.get("id")
        std = entry.get("standard")
        aliases = entry.get("aliases", []) or []
        if not bid or not std:
            raise ValueError(f"{p}: building entry missing id/standard: {entry}")
        out.append(
            BuildingSlot(
                id=bid,
                standard=_nfc(std),
                aliases=tuple(_nfc(a) for a in aliases),
            )
        )
    return out


# ── 抽取主入口 ──────────────────────────────────────────────────────


def extract_building(
    utterance: str,
    dictionary: Iterable[BuildingSlot],
    config: MatchConfig | None = None,
) -> BuildingSlotResult:
    """从用户中文输入抽取楼栋槽位。

    匹配优先级(对应 spec.md 3 个 Scenario):
      1. 输入含标准名 → matched_id 高置信度返回(对应 happy path 标准)
      2. 输入含某别名 → 映射回标准 GLOSS-* 中置信度返回(对应 happy path 别名)
      3. 模糊匹配(本 demo 简化为子串包含)→ 低置信度
      4. 无命中 → matched_id=None,confidence=0.0(对应 fallback path)

    上层根据 confidence < CONFIDENCE_FALLBACK_THRESHOLD 决定是否触发
    ACC-NLP-SLOT-FALLBACK 降级路径(展示全楼栋列表 / 跳表单)。

    Args:
        utterance: 用户原始中文输入(可能是 NFD 形式)
        dictionary: load_building_dictionary 返回的楼栋列表
        config: 匹配阈值配置(默认 None → 使用 DEFAULT_MATCH_CONFIG)

    Returns:
        BuildingSlotResult:命中信息 + 置信度 + 别名记录(若有)
    """
    cfg = config if config is not None else DEFAULT_MATCH_CONFIG

    if not utterance:
        return BuildingSlotResult(None, None, 0.0, None)

    norm = _nfc(utterance)
    dictionary_list = list(dictionary)

    # 1. 标准名命中(高置信度)
    for slot in dictionary_list:
        if slot.standard in norm:
            return BuildingSlotResult(
                matched_id=slot.id,
                matched_standard=slot.standard,
                confidence=cfg.confidence_high,
                matched_alias=None,
            )

    # 2. 别名命中(中置信度)
    for slot in dictionary_list:
        for alias in slot.aliases:
            if alias and alias in norm:
                return BuildingSlotResult(
                    matched_id=slot.id,
                    matched_standard=slot.standard,
                    confidence=cfg.confidence_alias,
                    matched_alias=alias,
                )

    # 3. 模糊命中(单字重合)
    best_overlap = 0
    best_slot: BuildingSlot | None = None
    for slot in dictionary_list:
        chars_in_std = set(slot.standard)
        overlap = sum(1 for ch in norm if ch in chars_in_std)
        if overlap > best_overlap:
            best_overlap = overlap
            best_slot = slot
    if best_slot is not None and best_overlap >= cfg.fuzzy_min_overlap:
        return BuildingSlotResult(
            matched_id=best_slot.id,
            matched_standard=best_slot.standard,
            confidence=cfg.confidence_fuzzy if best_overlap >= cfg.fuzzy_high_overlap else cfg.fuzzy_low_confidence,
            matched_alias=None,
        )

    # 4. 无命中 → fallback
    return BuildingSlotResult(None, None, 0.0, None)


def should_fallback(
    result: BuildingSlotResult,
    config: MatchConfig | None = None,
) -> bool:
    """根据置信度判断是否应触发 ACC-NLP-SLOT-FALLBACK 降级路径。"""
    cfg = config if config is not None else DEFAULT_MATCH_CONFIG
    return result.confidence < cfg.confidence_fallback_threshold
