"""Aiko NLP slot extractor demo.

对应 OpenSpec change `add-nlp-intent-slot`(s 档,首版).
其后由 `refactor-slot-extractor-config`(tech 档)抽出 MatchConfig。

spec: openspec/changes/add-nlp-intent-slot/specs/nlp-command-intake/spec.mdx
"""

from .slot_extractor import (
    BuildingSlot,
    BuildingSlotResult,
    DEFAULT_MATCH_CONFIG,
    MatchConfig,
    extract_building,
    load_building_dictionary,
    should_fallback,
)

__all__ = [
    "BuildingSlot",
    "BuildingSlotResult",
    "DEFAULT_MATCH_CONFIG",
    "MatchConfig",
    "extract_building",
    "load_building_dictionary",
    "should_fallback",
]
