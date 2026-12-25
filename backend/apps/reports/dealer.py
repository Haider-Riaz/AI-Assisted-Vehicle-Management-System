"""Showroom figures.

gross profit = sales - cost of the cars sold
net profit = gross profit - showroom expenses of the month
"""

from collections import defaultdict

from apps.inventory.models import sold

figures = ["income", "cost", "gross", "spent", "net", "received"]


def monthly_report(sales, bills):
    """Return the profit and loss of every month with records."""
    months = defaultdict(lambda: dict.fromkeys(figures, 0))
    for sale in sales:
        row = months[f"{sale.date:%Y-%m}"]
        row["income"] += sale.price
        row["cost"] += sale.car.landed
        for payment in sale.payments.all():
            months[f"{payment.date:%Y-%m}"]["received"] += payment.amount
    for bill in bills:
        months[f"{bill.date:%Y-%m}"]["spent"] += bill.amount
    for row in months.values():
        row["gross"] = row["income"] - row["cost"]
        row["net"] = row["gross"] - row["spent"]
    return dict(months)


def money_position(cars, sales, bills):
    """Return what is owed and what the stock cost, as of today."""
    return {
        "receivable": sum(sale.balance for sale in sales),
        "payable": sum(bill.amount for bill in bills if not bill.paid)
        + sum(car.supplier_owed for car in cars),
        "stock": sum(car.landed for car in cars if car.status != sold),
    }


def empty_month():
    """Return a month without records."""
    return dict.fromkeys(figures, 0)
