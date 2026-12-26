"""Turns a user's records into short lines the AI can read.

Every figure is calculated here or in the reports app. The AI only
explains them.
"""

from django.utils import timezone

from apps.expenses.models import monthly_totals
from apps.reports.dealer import money_position, monthly_report

from .privacy import Disguise

newest = 150


def pkr(value):
    """Write an amount in full."""
    return f"{value:,.2f}".removesuffix(".00")


class Facts:
    """Lines with a reference each, and what each reference means."""

    def __init__(self):
        self.lines = []
        self.labels = {}
        self.disguise = Disguise()

    def title(self, text):
        """Start a new part."""
        self.lines.append(f"\n# {text}")

    def add(self, ref, label, *parts):
        """Add one record."""
        self.labels[ref] = label
        self.lines.append(
            " | ".join([ref, *(str(part) for part in parts if part not in ("", None))])
        )

    def cut(self, rows, name):
        """Keep the newest rows and say when some are left out."""
        rows = list(rows)
        if len(rows) > newest:
            self.lines.append(f"Only the newest {newest} of {len(rows)} {name} are listed.")
        return rows[:newest]

    @property
    def text(self):
        """Return everything, without personal details."""
        return "\n".join(self.lines).strip()


def due_state(reminder, today):
    """Give the due point and how far away it is."""
    point = [str(reminder.date or ""), f"{reminder.mileage} km" if reminder.mileage else ""]
    return f"due {' or '.join(part for part in point if part)} ({reminder.describe(today)})"


def personal_facts(user, records):
    """Describe the records of a personal owner."""
    facts, today = Facts(), timezone.localdate()
    hide = facts.disguise.hide
    refs = {}
    for number, car in enumerate(records["cars"], 1):
        refs[car.pk] = f"V{number}"
        for private in (car.plate, car.chassis):
            if private:
                facts.disguise.words[private.lower()] = {f"V{number}"}

    facts.title("Cars: reference, name, mileage, details")
    for car in records["cars"]:
        archived = "archived" if car.archived else ""
        name = f"{car} {car.year}"
        facts.add(refs[car.pk], name, hide(name), f"{car.mileage} km", car.fuel, archived)

    facts.title("Total spent by month, car and category, in PKR")
    for number, row in enumerate(monthly_totals(user), 1):
        label = f"{row['month']} {row['category'].lower()} total"
        amount = f"{pkr(row['amount'])} in {row['count']} payments"
        facts.add(f"T{number}", label, row["month"], refs[row["car"]], row["category"], amount)

    facts.title("Expenses, newest first: date, car, category, amount in PKR, note")
    for number, row in enumerate(facts.cut(records["expenses"], "expenses"), 1):
        label = f"{row.note}, {row.date:%d %b %Y}"
        details = (row.date, refs[row.car_id], row.category, pkr(row.amount), hide(row.note))
        facts.add(f"E{number}", label, *details)

    facts.title("Reminders")
    for number, row in enumerate(records["reminders"], 1):
        state = f"done {row.done_on}" if row.done_on else due_state(row, today)
        facts.add(f"R{number}", row.title, refs[row.car_id], hide(row.title), row.type, state)

    facts.title("Documents")
    for number, row in enumerate(records["documents"], 1):
        expires = f"expires {row.expires}" if row.expires else "does not expire"
        car = refs.get(row.car_id, "no car")
        facts.add(f"D{number}", row.title, hide(row.title), row.type, car, expires)
    return facts


def dealer_facts(user, records):
    """Describe the records of a dealership."""
    facts, today = Facts(), timezone.localdate()
    hide, add_name = facts.disguise.hide, facts.disguise.add
    models = {word.lower() for car in records["stock"] for word in str(car).split()}
    for person in records["customers"]:
        words = [word for word in person.name.split() if word.lower() not in models]
        add_name("CUSTOMER", person.name, words)
    for car in records["stock"]:
        add_name("SUPPLIER", car.supplier)
        facts.disguise.words[car.chassis.lower()] = {car.code}

    facts.title("Money position today, in PKR")
    position = money_position(records["stock"], records["sales"], records["bills"])
    names = {
        "receivable": "customers owe the showroom",
        "payable": "showroom owes suppliers and unpaid bills",
        "stock": "cost of unsold stock",
    }
    for number, (name, amount) in enumerate(position.items(), 1):
        facts.add(f"P{number}", names[name].capitalize(), names[name], pkr(amount))

    facts.title("Monthly figures in PKR")
    months = monthly_report(records["sales"], records["bills"])
    for month in sorted(months, reverse=True):
        row = months[month]
        details = [f"{name} {pkr(amount)}" for name, amount in row.items()]
        facts.add(f"M{month}", f"Report for {month}", *details)
    facts.lines.append("gross = income - cost of cars sold, net = gross - spent on the showroom")

    facts.title("Cars in stock and sold, amounts in PKR")
    cars = sorted(records["stock"], key=lambda car: (car.status == "Sold", car.acquired))
    for car in facts.cut(cars, "cars"):
        costs = ", ".join(f"{name} {pkr(amount)}" for name, amount in car.costs.items())
        days = "" if car.status == "Sold" else f"{(today - car.acquired).days} days in stock"
        owed = f"{pkr(car.supplier_owed)} still owed to supplier" if car.supplier_owed else ""
        details = [
            hide(car),
            "imported" if car.imported else "local",
            car.status,
            days,
            f"bought {car.acquired} from {hide(car.supplier)}",
            f"total cost {pkr(car.landed)} ({costs})",
            f"asking {pkr(car.asking)}",
        ]
        if car.status != "Sold":
            details.append(f"expected profit {pkr(car.asking - car.landed)}")
        facts.add(car.code, f"{car}, {car.code}", *details, owed)

    facts.title("Sales, newest first, amounts in PKR")
    for sale in facts.cut(records["sales"], "sales"):
        details = [
            sale.date,
            sale.car.code,
            hide(sale.car),
            f"to {hide(sale.customer.name)}",
            f"price {pkr(sale.price)}",
            f"paid {pkr(sale.paid)}",
            f"still owes {pkr(sale.balance)}",
            f"profit {pkr(sale.profit)}",
        ]
        facts.add(sale.code, f"Sale {sale.code}, {sale.car}", *details)

    facts.title("Showroom expenses, newest first, amounts in PKR")
    codes = {car.pk: car.code for car in records["stock"]}
    for number, bill in enumerate(facts.cut(records["bills"], "expenses"), 1):
        label = f"{bill.note}, {bill.date:%d %b %Y}"
        paid = "paid" if bill.paid else "not paid"
        details = (bill.date, bill.category, pkr(bill.amount), hide(bill.note), paid)
        facts.add(f"B{number}", label, *details, codes.get(bill.car_id))
    return facts
