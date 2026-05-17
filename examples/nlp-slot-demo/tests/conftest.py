"""pytest fixtures."""

from pathlib import Path

import pytest

from aiko_nlp_slot import load_building_dictionary


@pytest.fixture(scope="session")
def dictionary():
    """加载词典(整个 session 仅加载一次)."""
    p = Path(__file__).parent.parent / "aiko_nlp_slot" / "data" / "building-aliases.yaml"
    return load_building_dictionary(p)
