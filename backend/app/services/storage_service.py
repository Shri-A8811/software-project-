import os
import csv
import io
from typing import List, Dict, Any, Optional
from datetime import datetime
from app.core.config import settings

class StorageService:
    def __init__(self, base_dir: Optional[str] = None):
        self.base_dir = base_dir or settings.STORAGE_DIR
        os.makedirs(self.base_dir, exist_ok=True)

    def get_full_path(self, filename: str) -> str:
        # Prevent directory traversal
        safe_name = os.path.basename(filename)
        return os.path.join(self.base_dir, safe_name)

    def save_bytes(self, data: bytes, filename: str) -> str:
        path = self.get_full_path(filename)
        with open(path, "wb") as f:
            f.write(data)
        return path

    def read_bytes(self, filename: str) -> bytes:
        path = self.get_full_path(filename)
        if not os.path.exists(path):
            raise FileNotFoundError(f"File {filename} not found in storage.")
        with open(path, "rb") as f:
            return f.read()

    def prune_old_exports(self, max_files: int = 20) -> None:
        """Retains only the most recent exported files to prevent unbounded disk growth."""
        try:
            files = [
                os.path.join(self.base_dir, f)
                for f in os.listdir(self.base_dir)
                if f.endswith((".csv", ".pdf")) and os.path.isfile(os.path.join(self.base_dir, f))
            ]
            if len(files) <= max_files:
                return
            files.sort(key=lambda p: os.path.getmtime(p), reverse=True)
            for old_path in files[max_files:]:
                os.remove(old_path)
        except Exception:
            pass

    def export_csv(self, rows: List[Dict[str, Any]], filename: str) -> str:
        path = self.get_full_path(filename)
        if not rows:
            with open(path, "w", newline="", encoding="utf-8") as f:
                f.write("No data available\n")
            self.prune_old_exports()
            return path
        
        headers = list(rows[0].keys())
        with open(path, "w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=headers)
            writer.writeheader()
            for r in rows:
                # Format dates and None values
                clean_row = {}
                for k, v in r.items():
                    if isinstance(v, datetime):
                        clean_row[k] = v.isoformat()
                    elif v is None:
                        clean_row[k] = ""
                    else:
                        clean_row[k] = str(v)
                writer.writerow(clean_row)
        self.prune_old_exports()
        return path

    def export_pdf(self, title: str, subtitle: str, summary_metrics: Dict[str, Any], rows: List[Dict[str, Any]], filename: str) -> str:
        """Generates a professional PDF report using ReportLab"""
        path = self.get_full_path(filename)
        try:
            from reportlab.lib.pagesizes import letter
            from reportlab.lib import colors
            from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
            from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

            doc = SimpleDocTemplate(path, pagesize=letter, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
            styles = getSampleStyleSheet()

            # Custom styles
            title_style = ParagraphStyle(
                'AgroTitle',
                parent=styles['Heading1'],
                fontSize=20,
                textColor=colors.HexColor("#1b4332"),
                spaceAfter=6
            )
            subtitle_style = ParagraphStyle(
                'AgroSubTitle',
                parent=styles['Normal'],
                fontSize=11,
                textColor=colors.HexColor("#4b5563"),
                spaceAfter=14
            )
            metric_style = ParagraphStyle(
                'AgroMetric',
                parent=styles['Normal'],
                fontSize=10,
                textColor=colors.HexColor("#111827")
            )

            story = []
            story.append(Paragraph(f"AgroFlow — {title}", title_style))
            story.append(Paragraph(f"{subtitle} | Generated on {datetime.now().strftime('%Y-%m-%d %H:%M:%S UTC')}", subtitle_style))
            story.append(Spacer(1, 10))

            # Metrics Table
            if summary_metrics:
                metric_data = [["Metric", "Value"]]
                for k, v in summary_metrics.items():
                    metric_data.append([str(k).replace("_", " ").title(), str(v)])
                m_table = Table(metric_data, colWidths=[240, 240])
                m_table.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#2d6a4f")),
                    ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
                    ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                    ('FONTSIZE', (0, 0), (-1, -1), 9),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
                    ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#d1d5db")),
                ]))
                story.append(m_table)
                story.append(Spacer(1, 16))

            # Main Rows Table
            if rows:
                headers = list(rows[0].keys())
                table_data = [[h.replace("_", " ").title() for h in headers]]
                for r in rows[:100]:  # limit to 100 rows for pdf
                    row_vals = []
                    for h in headers:
                        val = r.get(h, "")
                        if isinstance(val, datetime):
                            val = val.strftime("%Y-%m-%d %H:%M")
                        row_vals.append(str(val) if val is not None else "")
                    table_data.append(row_vals)

                col_w = 480 / max(1, len(headers))
                r_table = Table(table_data, colWidths=[col_w] * len(headers))
                r_table.setStyle(TableStyle([
                    ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#f4f5f0")),
                    ('TEXTCOLOR', (0, 0), (-1, 0), colors.HexColor("#1b4332")),
                    ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                    ('FONTSIZE', (0, 0), (-1, -1), 8),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
                    ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#e5e7eb")),
                ]))
                story.append(r_table)

            doc.build(story)
            self.prune_old_exports()
            return path
        except Exception as e:
            # Fallback to plain text if reportlab fails
            with open(path, "w", encoding="utf-8") as f:
                f.write(f"=== AgroFlow Report: {title} ===\n")
                f.write(f"Date: {datetime.now().isoformat()}\n\n")
                for k, v in summary_metrics.items():
                    f.write(f"{k}: {v}\n")
                f.write("\nRows:\n")
                for r in rows:
                    f.write(str(r) + "\n")
            return path

storage_service = StorageService()
