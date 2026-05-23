"""ACC-NLP-SLOT-BUILDING 准确率 benchmark.

对应:
  - openspec/changes/add-nlp-intent-slot-pd/acceptance.mdx#ACC-NLP-SLOT-BUILDING
  - target: slot_building_extraction_accuracy >= 0.92

数据集结构(简化版,真实场景从 nlp-200-building-utterances 读入):
  每条记录 (utterance, expected_id),expected_id=None 表示该样本应触发 fallback。

运行:
  .venv/bin/python -m benchmarks
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

from aiko_nlp_slot import extract_building, load_building_dictionary
from aiko_nlp_slot.slot_extractor import should_fallback


# 模拟 nlp-200-building-utterances 数据集(简化为 30 条作 demo)
# 真实场景应从 yaml/jsonl 文件加载并按比例采样。
DATASET = [
    # 标准名直接命中(15 条)
    ("帮我看北京大厦三层", "GLOSS-001"),
    ("北京大厦 5 层会议工位", "GLOSS-001"),
    ("申请北京大厦工位", "GLOSS-001"),
    ("订上海中心 8 层", "GLOSS-002"),
    ("上海中心有空位吗", "GLOSS-002"),
    ("上海中心 12 层会议室", "GLOSS-002"),
    ("深圳大厦", "GLOSS-003"),
    ("深圳大厦 3 层", "GLOSS-003"),
    ("北京大厦", "GLOSS-001"),
    ("我想要北京大厦", "GLOSS-001"),
    ("帮我看上海中心", "GLOSS-002"),
    ("订深圳大厦的", "GLOSS-003"),
    ("北京大厦明天", "GLOSS-001"),
    ("上海中心今天", "GLOSS-002"),
    ("深圳大厦下周", "GLOSS-003"),
    # 别名命中(8 条)
    ("总部楼有空位", "GLOSS-001"),
    ("主楼三层", "GLOSS-001"),
    ("总部大厦", "GLOSS-001"),
    ("上海楼", "GLOSS-002"),
    ("上海塔", "GLOSS-002"),
    ("南山楼", "GLOSS-003"),
    ("订总部楼", "GLOSS-001"),
    ("主楼会议工位", "GLOSS-001"),
    # 应触发 fallback(7 条)
    ("订个房间", None),
    ("帮我看那个楼", None),
    ("找个空位", None),
    ("会议工位", None),
    ("今天天气怎么样", None),
    ("我想喝水", None),
    ("", None),
]


def run_benchmark() -> dict:
    """跑全量数据集,返回准确率统计."""
    dictionary_path = (
        Path(__file__).parent.parent / "aiko_nlp_slot" / "data" / "building-aliases.yaml"
    )
    dictionary = load_building_dictionary(dictionary_path)

    total = len(DATASET)
    correct = 0
    standard_total = 0
    standard_correct = 0
    alias_total = 0
    alias_correct = 0
    fallback_total = 0
    fallback_correct = 0
    failures: list[dict] = []

    for utterance, expected_id in DATASET:
        result = extract_building(utterance, dictionary)
        is_fallback = should_fallback(result)

        # 期望 fallback
        if expected_id is None:
            fallback_total += 1
            if is_fallback:
                correct += 1
                fallback_correct += 1
            else:
                failures.append(
                    {
                        "utterance": utterance,
                        "expected": "fallback",
                        "actual_id": result.matched_id,
                        "actual_confidence": result.confidence,
                    }
                )
            continue

        # 期望命中具体 GLOSS-*
        is_alias = result.matched_alias is not None
        if is_alias:
            alias_total += 1
        else:
            standard_total += 1

        if result.matched_id == expected_id and not is_fallback:
            correct += 1
            if is_alias:
                alias_correct += 1
            else:
                standard_correct += 1
        else:
            failures.append(
                {
                    "utterance": utterance,
                    "expected_id": expected_id,
                    "actual_id": result.matched_id,
                    "actual_confidence": result.confidence,
                    "matched_alias": result.matched_alias,
                }
            )

    accuracy = correct / total if total else 0.0
    return {
        "total": total,
        "correct": correct,
        "slot_building_extraction_accuracy": round(accuracy, 4),
        "per_subset": {
            "standard": {
                "total": standard_total,
                "correct": standard_correct,
                "accuracy": round(
                    standard_correct / standard_total if standard_total else 0.0, 4
                ),
            },
            "alias": {
                "total": alias_total,
                "correct": alias_correct,
                "accuracy": round(alias_correct / alias_total if alias_total else 0.0, 4),
            },
            "fallback": {
                "total": fallback_total,
                "correct": fallback_correct,
                "accuracy": round(
                    fallback_correct / fallback_total if fallback_total else 0.0, 4
                ),
            },
        },
        "failures": failures,
        "target": ">= 0.92",
        "timestamp_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "python_version": sys.version,
    }


def main() -> int:
    result = run_benchmark()
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if result["slot_building_extraction_accuracy"] >= 0.92:
        print("\nVERDICT: PASS(>= 0.92 target)")
        return 0
    print("\nVERDICT: FAIL(< 0.92 target)")
    return 1


if __name__ == "__main__":
    sys.exit(main())
