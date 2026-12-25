"""Monthly report as a PDF file."""

import io
from html import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

ink = colors.HexColor("#0C1F33")
muted = colors.HexColor("#55708A")
line = colors.HexColor("#C9D8E4")
blue = colors.HexColor("#1168B0")

title = ParagraphStyle("title", fontName="Helvetica-Bold", fontSize=20, leading=25, textColor=ink)
heading = ParagraphStyle("heading", parent=title, fontSize=12, leading=16, spaceBefore=16)
small = ParagraphStyle("small", fontName="Helvetica", fontSize=9, leading=13, textColor=muted)
cell = ParagraphStyle("cell", fontName="Helvetica", fontSize=10, leading=13, textColor=ink)


def pkr(value):
    """Write an amount, with losses in brackets."""
    text = f"PKR {abs(value):,.0f}"
    return f"({text})" if value < 0 else text


def money_table(rows, strong=()):
    """Lay out names and amounts."""
    cells = [[Paragraph(escape(name), cell), pkr(value)] for name, value in rows]
    style = [
        ("FONT", (1, 0), (1, -1), "Helvetica", 10),
        ("TEXTCOLOR", (1, 0), (1, -1), ink),
        ("ALIGN", (1, 0), (1, -1), "RIGHT"),
        ("LINEABOVE", (0, 0), (-1, -1), 0.5, line),
        ("LEFTPADDING", (0, 0), (0, -1), 0),
        ("RIGHTPADDING", (1, 0), (1, -1), 0),
    ]
    for row in strong:
        style += [
            ("FONT", (1, row), (1, row), "Helvetica-Bold", 11),
            ("LINEABOVE", (0, row), (-1, row), 1, ink),
        ]
    return Table(cells, colWidths=[115.7 * mm, 50 * mm], style=TableStyle(style))


def month_pdf(showroom, month, today, report, position, sales):
    """Build the report of one month."""
    name = f"{month:%B %Y}"
    parts = [
        Paragraph(escape(showroom), small),
        Paragraph(f"Report for {name}", title),
        Paragraph("For managing the showroom. These are not certified accounts.", small),
        Paragraph("Profit and loss", heading),
        Spacer(1, 6),
        money_table(
            [
                ("Sales", report["income"]),
                ("Cost of cars sold", -report["cost"]),
                ("Gross profit", report["gross"]),
                ("Showroom expenses", -report["spent"]),
                ("Net profit", report["net"]),
            ],
            strong=(2, 4),
        ),
        Paragraph(f"Money position on {today:%d %B %Y}", heading),
        Spacer(1, 6),
        money_table(
            [
                (f"Received in {name}", report["received"]),
                ("Customers owe you", position["receivable"]),
                ("You owe suppliers and bills", position["payable"]),
                ("Stock at cost", position["stock"]),
            ]
        ),
        Paragraph("Profit on each car sold", heading),
        Spacer(1, 6),
    ]
    if sales:
        parts.append(money_table([(f"{sale.car}, {sale.code}", sale.profit) for sale in sales]))
    parts += [
        Spacer(1, 8),
        Paragraph(
            (
                "Sale price minus the car's cost and any showroom expenses recorded against it."
                if sales
                else f"No cars were sold in {name}."
            ),
            small,
        ),
    ]

    def page_mark(canvas, document):
        canvas.setFillColor(blue)
        canvas.rect(0, A4[1] - 4 * mm, A4[0], 4 * mm, stroke=0, fill=1)
        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(muted)
        canvas.drawString(20 * mm, 12 * mm, "apexfleet.ai")
        canvas.drawRightString(190 * mm, 12 * mm, f"Page {document.page}")

    result = io.BytesIO()
    document = SimpleDocTemplate(
        result,
        pagesize=A4,
        leftMargin=20 * mm,
        rightMargin=20 * mm,
        topMargin=18 * mm,
        bottomMargin=20 * mm,
        title=f"Report for {name}",
        author="apexfleet.ai",
    )
    document.build(parts, onFirstPage=page_mark, onLaterPages=page_mark)
    return result.getvalue()
