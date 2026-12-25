"""Showroom report tests (FR9, FR10)."""

import pytest

from .conftest import Browser


@pytest.fixture
def showroom(dealer):
    """Record two sales in two months, with expenses."""
    customer = dealer.add("customers")["id"]
    first = dealer.add("inventory", supplier_owed="300000")["id"]
    second = dealer.add("inventory", chassis="SECOND-1", purchase="2000000")["id"]
    dealer.add("inventory", chassis="UNSOLD-1", purchase="1000000", supplier_owed="50000")
    dealer.add("sales", car=first, customer=customer, deposit="1500000")
    sale = dealer.add(
        "sales", car=second, customer=customer, price="1900000", date="2026-03-02", deposit="100000"
    )
    payment = {"amount": "200000", "date": "2026-04-01", "method": "Cash"}
    dealer.call("post", f"dealer/sales/{sale['id']}/payments/", payment)
    dealer.add("expenses")
    dealer.add("expenses", car=first, category="Repairs", amount="20000", paid=False)
    return dealer


def test_monthly_figures(showroom):
    """T-RPT-01"""
    months = showroom.records()["months"]
    names = ["income", "cost", "gross", "spent", "net", "received"]
    table = {month: [row[name] for name in names] for month, row in months.items()}
    assert table == {
        "2026-02": [4500000, 4000000, 500000, 270000, 230000, 1500000],
        "2026-03": [1900000, 2000000, -100000, 0, -100000, 100000],
        "2026-04": [0, 0, 0, 0, 0, 200000],
    }


def test_money_position(showroom):
    """T-RPT-02"""
    assert showroom.records()["position"] == {
        "receivable": 3000000 + 1600000,
        "payable": 20000 + 350000,
        "stock": 1000000,
    }


def test_pdf(showroom):
    """T-RPT-03"""
    showroom.user.showroom = "Khan & <b>Sons"
    showroom.user.save()
    reply = showroom.call("get", "dealer/reports/2026/2/")
    assert reply["Content-Type"] == "application/pdf"
    assert 'filename="report-2026-02.pdf"' in reply["Content-Disposition"]
    assert reply.content.startswith(b"%PDF-")


@pytest.mark.parametrize("path, code", [("2020/1", 200), ("2026/13", 404), ("1900/1", 404)])
def test_pdf_months(dealer, path, code):
    """T-RPT-04"""
    assert dealer.call("get", f"dealer/reports/{path}/").status_code == code


def test_pdf_needs_a_dealership(owner):
    """T-RPT-06"""
    assert owner.call("get", "dealer/reports/2026/2/").status_code == 403
    assert Browser().get("/api/dealer/reports/2026/2/").status_code == 401
