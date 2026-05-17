"""Entry point: python -m benchmarks."""

import sys

from .nlp_slot_building_bench import main

if __name__ == "__main__":
    sys.exit(main())
