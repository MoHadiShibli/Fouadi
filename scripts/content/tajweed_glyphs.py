"""Retired: rectangular transfer cannot faithfully colour the 1405/1421 prints.

Those word fonts have different original outlines from the V4 colour print.
Transferring V4 bounding boxes can colour adjacent strokes and marks. The content
build no longer consumes this script's old derived data. Exact print-specific
outline segmentation is required before colours can be offered for V1/V2.

See docs/content.md and docs/decisions.md#mushaf for the current rendering pipeline.
"""
import sys

if __name__ == '__main__':
    sys.exit('Retired inaccurate colour transfer. Build fonts with scripts/content/mushaf_fonts.py; V1/V2 retain their original monochrome lettering.')
