"""楼栋槽位抽取测试。

每个测试明确对应:
  - openspec/changes/add-nlp-intent-slot/specs/nlp-command-intake/spec.mdx 的 Scenario
  - openspec/changes/add-nlp-intent-slot-pd/acceptance.mdx 的 ACC-*

trace:
  - ACC-NLP-SLOT-BUILDING(命中准确率)
  - ACC-NLP-SLOT-FALLBACK(降级路径)
  - AGENTS.md §Hard Constraints "中文实体名 UTF-8 NFC"
"""

import pytest

from aiko_nlp_slot import extract_building
from aiko_nlp_slot.slot_extractor import (
    CONFIDENCE_ALIAS,
    CONFIDENCE_FALLBACK_THRESHOLD,
    CONFIDENCE_HIGH,
    should_fallback,
)


# ── Scenario: happy path 标准楼栋名 ────────────────────────────────


class TestStandardName:
    """对应 spec Scenario "happy path 标准楼栋名"."""

    def test_standard_name_hit_returns_high_confidence(self, dictionary):
        # GIVEN 工位字典已加载,北京大厦(GLOSS-001)是标准名
        # WHEN 用户输入"帮我看北京大厦三层有没有空位"
        result = extract_building("帮我看北京大厦三层有没有空位", dictionary)
        # THEN matched_id=GLOSS-001,confidence>=0.92,无 alias
        assert result.matched_id == "GLOSS-001"
        assert result.matched_standard == "北京大厦"
        assert result.confidence >= CONFIDENCE_HIGH
        assert result.matched_alias is None
        assert not should_fallback(result)

    def test_standard_name_hit_for_other_building(self, dictionary):
        # GIVEN 上海中心(GLOSS-002)在字典内
        # WHEN 用户提到上海中心
        result = extract_building("订上海中心 8 层会议工位", dictionary)
        # THEN 命中 GLOSS-002 高置信度
        assert result.matched_id == "GLOSS-002"
        assert result.confidence >= CONFIDENCE_HIGH


# ── Scenario: happy path 别名楼栋名 ────────────────────────────────


class TestAliasName:
    """对应 spec Scenario "happy path 别名楼栋名"."""

    def test_alias_total_building_maps_to_main(self, dictionary):
        # GIVEN 总部楼是 GLOSS-001 的别名
        # WHEN 用户输入"总部楼有空位吗"
        result = extract_building("总部楼有空位吗", dictionary)
        # THEN 映射回标准名 GLOSS-001,confidence>=0.85,记录 matched_alias
        assert result.matched_id == "GLOSS-001"
        assert result.matched_standard == "北京大厦"  # 映射到标准名
        assert result.confidence >= CONFIDENCE_ALIAS
        assert result.confidence < CONFIDENCE_HIGH  # 别名置信度低于标准名
        assert result.matched_alias == "总部楼"
        assert not should_fallback(result)

    def test_alias_main_building(self, dictionary):
        # GIVEN 主楼也是 GLOSS-001 的别名
        result = extract_building("主楼三层", dictionary)
        assert result.matched_id == "GLOSS-001"
        assert result.matched_alias == "主楼"

    def test_chengdu_office_added_via_xs_change(self, dictionary):
        """对应 OpenSpec change `expand-building-dictionary`(xs 档)。

        xs 档新增 GLOSS-004 成都办事处 + 3 个别名。
        本测试守住"标准名 + 别名"双路径都能命中,
        防止 xs 改动时被误删/误改。
        """
        # 标准名命中
        result_std = extract_building("帮我看成都办事处", dictionary)
        assert result_std.matched_id == "GLOSS-004"
        assert result_std.matched_standard == "成都办事处"

        # 别名命中
        result_alias = extract_building("成都楼有空位吗", dictionary)
        assert result_alias.matched_id == "GLOSS-004"
        assert result_alias.matched_alias == "成都楼"


# ── Scenario: fallback path 低置信度 ───────────────────────────────


class TestLowConfidenceFallback:
    """对应 spec Scenario "fallback path 低置信度"."""

    def test_unknown_building_triggers_fallback(self, dictionary):
        # GIVEN 用户输入与字典内任何楼栋无关的文本
        # WHEN 用户输入 "帮我看那个楼"
        result = extract_building("帮我看那个楼", dictionary)
        # THEN confidence < 0.6,should_fallback=True
        assert result.confidence < CONFIDENCE_FALLBACK_THRESHOLD
        assert should_fallback(result)

    def test_empty_input_triggers_fallback(self, dictionary):
        result = extract_building("", dictionary)
        assert result.matched_id is None
        assert result.confidence == 0.0
        assert should_fallback(result)

    def test_completely_off_topic_triggers_fallback(self, dictionary):
        # 跟工位无关的话
        result = extract_building("今天天气怎么样", dictionary)
        assert should_fallback(result)


# ── AGENTS.md 硬约束:UTF-8 NFC ─────────────────────────────────────


class TestNfcNormalization:
    """对应 AGENTS.md §Hard Constraints "中文实体名 UTF-8 NFC"."""

    def test_nfd_input_still_matches_nfc_dictionary(self, dictionary):
        # GIVEN 字典中 "北京大厦" 是 NFC 形式
        # WHEN 用户输入是 NFD 形式(每个汉字本身在 BMP 区,
        #   但我们模拟一个含组合字符的等价场景:
        #   用 unicodedata.normalize('NFD', s) 把字符串分解再传入)
        import unicodedata

        nfd_input = unicodedata.normalize("NFD", "帮我看北京大厦三层")
        # THEN 经 _nfc 内部归一化后仍能命中
        result = extract_building(nfd_input, dictionary)
        assert result.matched_id == "GLOSS-001"
        assert result.confidence >= CONFIDENCE_HIGH

    def test_input_with_zero_width_space_preserved(self, dictionary):
        # 边界:含零宽空格的输入,本 demo 不专门处理但应不崩溃
        result = extract_building("北京\u200b大厦", dictionary)
        # 因为 "北京大厦" 原子串被零宽空格隔断,标准名命中失败,
        # 模糊命中上(字符重合 4 个 ≥ 3),仍返回 GLOSS-001 但低置信度
        assert result.matched_id == "GLOSS-001"
        assert result.confidence < CONFIDENCE_HIGH


# ── 集成断言:test_intent_pipeline_with_building 简化版 ────────────


class TestPipelineIntegration:
    """模拟 tasks.md §2.3 集成测试:走完整 pipeline."""

    @pytest.mark.parametrize(
        "utterance,expected_id,should_fb",
        [
            ("北京大厦三层", "GLOSS-001", False),
            ("总部楼", "GLOSS-001", False),
            ("上海中心", "GLOSS-002", False),
            ("订个房间", None, True),  # 不像楼栋名 → fallback
        ],
    )
    def test_pipeline_matrix(self, dictionary, utterance, expected_id, should_fb):
        result = extract_building(utterance, dictionary)
        assert result.matched_id == expected_id
        assert should_fallback(result) == should_fb


# ── tech 档重构守门:MatchConfig 行为不变 ──────────────────────────


class TestMatchConfigRefactor:
    """对应 OpenSpec change `refactor-slot-extractor-config`(tech 档)。

    tech 档铁律:**不改外部行为**。
    本测试守住:不传 config 时,行为必须与重构前完全一致。
    """

    def test_default_config_equals_legacy_constants(self):
        from aiko_nlp_slot import DEFAULT_MATCH_CONFIG
        from aiko_nlp_slot.slot_extractor import (
            CONFIDENCE_HIGH,
            CONFIDENCE_ALIAS,
            CONFIDENCE_FUZZY,
            CONFIDENCE_FALLBACK_THRESHOLD,
        )

        assert DEFAULT_MATCH_CONFIG.confidence_high == CONFIDENCE_HIGH
        assert DEFAULT_MATCH_CONFIG.confidence_alias == CONFIDENCE_ALIAS
        assert DEFAULT_MATCH_CONFIG.confidence_fuzzy == CONFIDENCE_FUZZY
        assert (
            DEFAULT_MATCH_CONFIG.confidence_fallback_threshold
            == CONFIDENCE_FALLBACK_THRESHOLD
        )

    def test_default_config_matches_pre_refactor_behavior(self, dictionary):
        # 标准名命中:置信度仍是 0.92(与重构前一致)
        result = extract_building("北京大厦", dictionary)
        assert result.confidence == 0.92

    def test_custom_config_can_raise_threshold(self, dictionary):
        # tech 档新能力:不同租户可调阈值
        from aiko_nlp_slot import MatchConfig

        # "北京大" 与 "北京大厦" 字符重合 3,模糊命中得 confidence_fuzzy(默认 0.65)
        result = extract_building("北京大", dictionary)
        assert result.matched_id == "GLOSS-001"
        assert result.confidence == 0.65  # fuzzy 默认值

        # 提高 fallback 阈值到 0.7,让 0.65 也判为 fallback
        strict_config = MatchConfig(confidence_fallback_threshold=0.7)
        assert should_fallback(result, config=strict_config) is True
        # 默认 0.6 阈值下,0.65 不 fallback
        assert should_fallback(result) is False

    def test_custom_config_can_lower_threshold(self, dictionary):
        # 反向:某租户允许低置信度也算命中
        from aiko_nlp_slot import MatchConfig

        # 用 config 调低 fuzzy_low_confidence,让低重合度命中也给较高置信度
        # 默认情况下"北京"两字重合 = 2,< fuzzy_high_overlap(3),用 fuzzy_low_confidence(0.4)
        result = extract_building("北京", dictionary)
        assert result.confidence == 0.4  # 默认低重合给 0.4

        # loose_config: 允许 0.4 也算命中(threshold 调到 0.3)
        loose_config = MatchConfig(confidence_fallback_threshold=0.3)
        assert should_fallback(result, config=loose_config) is False
        # 默认 threshold 0.6 下,0.4 < 0.6 → fallback
        assert should_fallback(result) is True
