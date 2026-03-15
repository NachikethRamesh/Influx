"""
Generate polished PDF documents from markdown source files used in project planning.

This script intentionally supports a constrained markdown subset that is sufficient
for planning docs: headings, bullets, and regular paragraphs.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Iterable, List

from reportlab.lib import colors
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.styles import ParagraphStyle, StyleSheet1, getSampleStyleSheet
from reportlab.platypus import (
    HRFlowable,
    SimpleDocTemplate,
    Spacer,
    Paragraph,
)


# Keep all source-to-output mappings in one place for predictable generation.
DOC_MAPPINGS = [
    ("docs/plan-of-action.md", "output/pdf/Influx-Plan-of-Action.pdf", "Influx Plan of Action"),
    ("docs/v1-prd.md", "output/pdf/Influx-v1-PRD.pdf", "Influx v1 PRD"),
]


def ensure_directories(paths: Iterable[Path]) -> None:
    """Create parent directories for any output files that do not exist yet."""
    for path in paths:
        # Ensure each output directory exists before PDF generation starts.
        path.parent.mkdir(parents=True, exist_ok=True)


def escape_html(value: str) -> str:
    """Escape XML/HTML-sensitive characters for safe ReportLab paragraph rendering."""
    # ReportLab paragraph text is XML-like and needs escaping for literal characters.
    return (
        value.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


def build_styles() -> StyleSheet1:
    """Create the full style set used across all generated PDFs."""
    base = getSampleStyleSheet()

    # Define normal body style with stable line-height for dense technical docs.
    base.add(
        ParagraphStyle(
            name="InfluxBody",
            parent=base["Normal"],
            fontName="Helvetica",
            fontSize=10.5,
            leading=14,
            spaceBefore=2,
            spaceAfter=6,
        )
    )

    # Define title style used once at top of each document.
    base.add(
        ParagraphStyle(
            name="InfluxTitle",
            parent=base["Title"],
            fontName="Helvetica-Bold",
            fontSize=20,
            leading=24,
            spaceBefore=0,
            spaceAfter=12,
            textColor=colors.HexColor("#0B1220"),
        )
    )

    # Define hierarchical heading styles to preserve markdown structure.
    base.add(
        ParagraphStyle(
            name="InfluxH1",
            parent=base["Heading1"],
            fontName="Helvetica-Bold",
            fontSize=15,
            leading=19,
            spaceBefore=14,
            spaceAfter=6,
            textColor=colors.HexColor("#0F172A"),
        )
    )
    base.add(
        ParagraphStyle(
            name="InfluxH2",
            parent=base["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=12.5,
            leading=16,
            spaceBefore=12,
            spaceAfter=5,
            textColor=colors.HexColor("#1E293B"),
        )
    )
    base.add(
        ParagraphStyle(
            name="InfluxH3",
            parent=base["Heading3"],
            fontName="Helvetica-BoldOblique",
            fontSize=11,
            leading=14,
            spaceBefore=9,
            spaceAfter=4,
            textColor=colors.HexColor("#334155"),
        )
    )

    # Define bullet style with left indentation so list items are clearly scanable.
    base.add(
        ParagraphStyle(
            name="InfluxBullet",
            parent=base["InfluxBody"],
            leftIndent=18,
            firstLineIndent=-10,
            bulletIndent=8,
            spaceAfter=3,
        )
    )

    # Define code-like style for inline technical snippets rendered as separate lines.
    base.add(
        ParagraphStyle(
            name="InfluxCode",
            parent=base["InfluxBody"],
            fontName="Courier",
            fontSize=9.5,
            leading=13,
            leftIndent=10,
            textColor=colors.HexColor("#111827"),
        )
    )

    return base


def parse_markdown_lines(lines: List[str], styles: StyleSheet1) -> List[object]:
    """Convert markdown lines into ReportLab flowables."""
    flowables: List[object] = []
    in_code_block = False

    for raw_line in lines:
        # Normalize trailing whitespace while preserving intended indentation.
        line = raw_line.rstrip("\n")

        # Toggle code block mode for fenced markdown blocks.
        if line.strip().startswith("```"):
            in_code_block = not in_code_block
            # Add spacing around code blocks to keep layout readable.
            flowables.append(Spacer(1, 4))
            continue

        if in_code_block:
            # Render code block lines in monospace and preserve literal characters.
            escaped = escape_html(line if line else " ")
            flowables.append(Paragraph(escaped, styles["InfluxCode"]))
            continue

        if not line.strip():
            # Add a small spacer for blank lines to preserve paragraph separation.
            flowables.append(Spacer(1, 5))
            continue

        # Match heading tokens and map to style levels.
        heading_match = re.match(r"^(#{1,6})\s+(.*)$", line)
        if heading_match:
            hashes, text = heading_match.groups()
            escaped = escape_html(text.strip())
            if len(hashes) == 1:
                flowables.append(Paragraph(escaped, styles["InfluxH1"]))
            elif len(hashes) == 2:
                flowables.append(Paragraph(escaped, styles["InfluxH2"]))
            else:
                flowables.append(Paragraph(escaped, styles["InfluxH3"]))
            continue

        # Match markdown bullets and render with bullet styling.
        bullet_match = re.match(r"^\s*[-*]\s+(.*)$", line)
        if bullet_match:
            escaped = escape_html(bullet_match.group(1).strip())
            flowables.append(Paragraph(f"• {escaped}", styles["InfluxBullet"]))
            continue

        # Match numbered items and keep the number as body content.
        numbered_match = re.match(r"^\s*(\d+)\.\s+(.*)$", line)
        if numbered_match:
            index, text = numbered_match.groups()
            escaped = escape_html(text.strip())
            flowables.append(Paragraph(f"{index}. {escaped}", styles["InfluxBody"]))
            continue

        # Render all remaining lines as normal body text.
        flowables.append(Paragraph(escape_html(line.strip()), styles["InfluxBody"]))

    return flowables


def build_pdf(source_path: Path, output_path: Path, title: str, styles: StyleSheet1) -> None:
    """Build a single PDF document from a markdown source file."""
    # Read source markdown content with UTF-8 handling for portability.
    lines = source_path.read_text(encoding="utf-8").splitlines()

    # Configure a print-friendly page template with consistent margins.
    doc = SimpleDocTemplate(
        str(output_path),
        pagesize=LETTER,
        leftMargin=54,
        rightMargin=54,
        topMargin=54,
        bottomMargin=54,
        title=title,
        author="Influx Team",
    )

    story: List[object] = []

    # Add a top title block for immediate context.
    story.append(Paragraph(escape_html(title), styles["InfluxTitle"]))
    story.append(HRFlowable(width="100%", thickness=0.8, color=colors.HexColor("#CBD5E1")))
    story.append(Spacer(1, 10))

    # Convert markdown content into flowables and append to the story.
    story.extend(parse_markdown_lines(lines, styles))

    # Build and write the final PDF document.
    doc.build(story)


def main() -> None:
    """Entry point that generates every configured documentation PDF."""
    styles = build_styles()

    output_paths = [Path(output) for _, output, _ in DOC_MAPPINGS]
    # Ensure all destination directories exist before rendering starts.
    ensure_directories(output_paths)

    for source, output, title in DOC_MAPPINGS:
        source_path = Path(source)
        output_path = Path(output)

        # Fail fast with a clear message if a source document is missing.
        if not source_path.exists():
            raise FileNotFoundError(f"Missing source markdown file: {source_path}")

        # Generate each PDF from its markdown source definition.
        build_pdf(source_path, output_path, title, styles)
        print(f"Generated {output_path}")


if __name__ == "__main__":
    # Execute generation when script is run directly from the command line.
    main()
