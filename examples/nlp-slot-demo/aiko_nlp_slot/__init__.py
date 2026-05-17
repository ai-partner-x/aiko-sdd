"""Aiko NLP slot extractor demo.

对应 OpenSpec change `add-nlp-intent-slot`(s 档).
spec: openspec/changes/add-nlp-intent-slot/specs/nlp-command-intake/spec.md
"""

from .slot_extractor import (
    BuildingSlot,
    BuildingSlotResult,
    extract_building,
    load_building_dictionary,
)

__all__ = [
    "BuildingSlot",
    "BuildingSlotResult",
    "extract_building",
    "load_building_dictionary",
]
