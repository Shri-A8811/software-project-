import os
import sys
from xml.sax.saxutils import escape
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MD_PATH = os.path.join(ROOT_DIR, "docs", "Agro_Processing_SRS_Fixed.md")
PDF_PATH = os.path.join(ROOT_DIR, "docs", "Agro_Processing_SRS_Fixed.pdf")


def build_srs_pdf():
    if not os.path.exists(MD_PATH):
        raise FileNotFoundError(f"Markdown SRS not found at {MD_PATH}")

    with open(MD_PATH, "r", encoding="utf-8") as f:
        lines = f.read().splitlines()

    doc = SimpleDocTemplate(
        PDF_PATH,
        pagesize=letter,
        rightMargin=42,
        leftMargin=42,
        topMargin=48,
        bottomMargin=48,
        title="AgroFlow Software Requirements Specification (v2.0 Harmonized)",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "SrsTitle",
        parent=styles["Heading1"],
        fontSize=19,
        leading=24,
        textColor=colors.HexColor("#1b4332"),
        spaceAfter=10,
    )
    h2_style = ParagraphStyle(
        "SrsH2",
        parent=styles["Heading2"],
        fontSize=13,
        leading=17,
        textColor=colors.HexColor("#1b4332"),
        spaceBefore=12,
        spaceAfter=6,
    )
    h3_style = ParagraphStyle(
        "SrsH3",
        parent=styles["Heading3"],
        fontSize=11,
        leading=14,
        textColor=colors.HexColor("#2d6a4f"),
        spaceBefore=8,
        spaceAfter=4,
    )
    body_style = ParagraphStyle(
        "SrsBody",
        parent=styles["Normal"],
        fontSize=9.5,
        leading=13.5,
        textColor=colors.HexColor("#1f2937"),
        spaceAfter=5,
    )
    cell_style = ParagraphStyle(
        "SrsCell",
        parent=styles["Normal"],
        fontSize=8,
        leading=10.5,
        textColor=colors.HexColor("#111827"),
    )
    header_cell_style = ParagraphStyle(
        "SrsHeaderCell",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=11,
        fontName="Helvetica-Bold",
        textColor=colors.whitesmoke,
    )

    story = []
    i = 0
    while i < len(lines):
        line = lines[i].rstrip()

        if not line.strip():
            i += 1
            continue

        if line.strip() == "---":
            story.append(Spacer(1, 6))
            i += 1
            continue

        if line.startswith("# "):
            story.append(Paragraph(escape(line[2:].strip()), title_style))
            i += 1
            continue

        if line.startswith("## "):
            story.append(Paragraph(escape(line[3:].strip()), h2_style))
            i += 1
            continue

        if line.startswith("### "):
            story.append(Paragraph(escape(line[4:].strip()), h3_style))
            i += 1
            continue

        # Markdown table parsing
        if line.startswith("|"):
            table_lines = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                table_lines.append(lines[i].strip())
                i += 1

            parsed_rows = []
            for idx_t, tline in enumerate(table_lines):
                cols = [c.strip() for c in tline.strip("|").split("|")]
                # Skip separator row |---|---|
                if idx_t == 1 and all(set(c) <= {"-", ":"} for c in cols if c):
                    continue
                parsed_rows.append(cols)

            if parsed_rows:
                num_cols = max(len(r) for r in parsed_rows)
                usable_w = 528.0
                col_w = usable_w / num_cols
                formatted_data = []
                for r_idx, r in enumerate(parsed_rows):
                    padded = r + [""] * (num_cols - len(r))
                    st = header_cell_style if r_idx == 0 else cell_style
                    formatted_data.append([Paragraph(escape(c.replace("**", "").replace("`", "")), st) for c in padded])

                tbl = Table(formatted_data, colWidths=[col_w] * num_cols, repeatRows=1)
                tbl.setStyle(
                    TableStyle(
                        [
                            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1b4332")),
                            ("TEXTCOLOR", (0, 0), (-1, 0), colors.whitesmoke),
                            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f4f5f0")]),
                            ("VALIGN", (0, 0), (-1, -1), "TOP"),
                            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#d1d5db")),
                            ("TOPPADDING", (0, 0), (-1, -1), 4),
                            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                            ("LEFTPADDING", (0, 0), (-1, -1), 5),
                            ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                        ]
                    )
                )
                story.append(tbl)
                story.append(Spacer(1, 8))
            continue

        # Bullet / numbered list or paragraph
        clean_text = escape(line.replace("**", "").replace("`", ""))
        if line.startswith("- "):
            clean_text = "• " + clean_text[2:]
        story.append(Paragraph(clean_text, body_style))
        i += 1

    def add_page_number(canvas, doc_obj):
        canvas.saveState()
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(colors.HexColor("#6b7280"))
        canvas.drawRightString(570, 24, f"AgroFlow SRS v2.0 | Page {doc_obj.page}")
        canvas.restoreState()

    doc.build(story, onFirstPage=add_page_number, onLaterPages=add_page_number)
    print(f"Generated SRS PDF successfully at: {PDF_PATH}")


if __name__ == "__main__":
    build_srs_pdf()
