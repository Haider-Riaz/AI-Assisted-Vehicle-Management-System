"""Nobody reaches another person's records (NFR1)."""

import uuid

import pytest

from apps.accounts.models import User
from apps.documents.models import Document, StoredFile
from apps.expenses.models import Bill, Expense
from apps.inventory.models import StockCar
from apps.sales.models import Customer, Payment, Sale
from apps.vehicles.models import Vehicle

from .conftest import Account, Browser, dealer_samples

kinds = ["vehicles", "expenses", "reminders", "documents"]


@pytest.fixture
def victim(open_account):
    """Return an owner with one record of each kind."""
    account = open_account("victim@example.com")
    car = account.add("vehicles")["id"]
    account.ids = {
        "vehicles": car,
        "expenses": account.add("expenses", car=car)["id"],
        "reminders": account.add("reminders", car=car)["id"],
        "file": account.upload().json()["id"],
    }
    account.ids["documents"] = account.add("documents", file=account.ids["file"])["id"]
    return account


@pytest.mark.parametrize("kind", kinds)
def test_other_owner_cannot_read_change_or_delete(owner, victim, kind):
    """T-PRI-01"""
    path = f"personal/{kind}/{victim.ids[kind]}/"
    before = victim.records()
    assert owner.call("get", path).status_code == 404
    assert owner.call("patch", path, {"title": "x", "note": "x", "make": "x"}).status_code == 404
    assert owner.call("delete", path).status_code in (404, 405)
    assert owner.call("get", f"personal/{kind}/").json() == []
    assert victim.records() == before


@pytest.mark.parametrize("step", ["done", "snooze", "undo"])
def test_other_owner_cannot_run_reminder_steps(owner, victim, step):
    """T-PRI-02"""
    path = f"personal/reminders/{victim.ids['reminders']}/{step}/"
    assert owner.call("post", path).status_code == 404


def test_other_owner_cannot_open_or_take_a_file(owner, victim):
    """T-PRI-03"""
    file = victim.ids["file"]
    assert owner.call("get", f"files/{file}/").status_code == 404
    assert "file" in owner.try_add("documents", file=file).json()


@pytest.mark.parametrize("kind", ["expenses", "reminders", "documents"])
def test_records_cannot_point_to_another_persons_car(owner, victim, kind):
    """T-PRI-04"""
    file = {"file": owner.upload().json()["id"]} if kind == "documents" else {}
    known = owner.try_add(kind, car=victim.ids["vehicles"], **file).json()["car"]
    unknown = owner.try_add(kind, car=str(uuid.uuid4()), **file).json()["car"]
    assert known[0].split('"')[0] == unknown[0].split('"')[0]


def test_owner_cannot_be_typed_in(owner, victim):
    """T-PRI-05"""
    car = owner.add("vehicles", owner=str(victim.user.pk))
    assert Vehicle.objects.get(pk=car["id"]).owner == owner.user


@pytest.mark.parametrize("path", ["records", *kinds])
def test_dealers_and_visitors_stay_out(open_account, db, path):
    """T-PRI-06"""
    dealer = open_account("dealer@example.com", "Dealership")
    assert dealer.call("get", f"personal/{path}/").status_code == 403
    assert Browser().get(f"/api/personal/{path}/").status_code == 401


def test_visitors_cannot_upload_or_open_files(victim):
    """T-PRI-07"""
    visitor = Browser()
    assert visitor.get(f"/api/files/{victim.ids['file']}/").status_code == 401
    assert Account(visitor, None).upload().status_code == 401


def test_deleting_a_user_removes_every_record(victim):
    """T-PRI-08"""
    User.objects.get(pk=victim.user.pk).delete()
    assert not any(model.objects.exists() for model in (Vehicle, Expense, Document, StoredFile))


@pytest.mark.parametrize("pk", ["1", "x' OR 1=1", "../vehicles"])
def test_odd_ids_are_not_found(owner, pk):
    """T-PRI-09"""
    assert owner.call("get", f"personal/expenses/{pk}/").status_code == 404


# dealerships
dealer_kinds = ["inventory", "customers", "sales", "expenses"]


@pytest.fixture
def rival(open_account):
    """Return another dealership with one record of each kind."""
    account = open_account("rival@example.com", "Dealership")
    car, person = account.add("inventory")["id"], account.add("customers")["id"]
    sale = account.add("sales", car=car, customer=person, deposit="5")
    account.ids = {
        "inventory": car,
        "customers": person,
        "sales": sale["id"],
        "payment": sale["payments"][0]["id"],
        "expenses": account.add("expenses", car=car)["id"],
    }
    return account


@pytest.mark.parametrize("kind", dealer_kinds)
def test_other_dealer_cannot_read_change_or_delete(dealer, rival, kind):
    """T-PRI-10"""
    path = f"dealer/{kind}/{rival.ids[kind]}/"
    before = rival.records()
    assert dealer.call("get", path).status_code == 404
    assert dealer.call("patch", path, {"name": "x"}).status_code in (404, 405)
    assert dealer.call("delete", path).status_code == 404
    assert dealer.call("get", f"dealer/{kind}/").json() == []
    assert rival.records() == before


def test_other_dealer_cannot_run_steps(dealer, rival):
    """T-PRI-11"""
    car, sale = rival.ids["inventory"], rival.ids["sales"]
    payment = {"amount": "5", "date": "2026-02-20", "method": "Cash"}
    for method, path, data in [
        ("post", f"inventory/{car}/import-costs", {}),
        ("post", f"inventory/{car}/photos", {}),
        ("delete", f"inventory/{car}/photos/{uuid.uuid4()}", None),
        ("post", f"sales/{sale}/payments", payment),
        ("delete", f"sales/{sale}/payments/{rival.ids['payment']}", None),
    ]:
        assert dealer.call(method, f"dealer/{path}/", data).status_code == 404


def test_sales_cannot_use_another_dealers_records(dealer, rival, stock, buyer):
    """T-PRI-12"""
    own = {"car": stock["id"], "customer": buyer["id"]}
    assert "car" in dealer.try_add("sales", **{**own, "car": rival.ids["inventory"]}).json()
    reply = dealer.try_add("sales", **{**own, "customer": rival.ids["customers"]})
    assert "customer" in reply.json()
    assert "car" in dealer.try_add("expenses", car=rival.ids["inventory"]).json()


@pytest.mark.parametrize("path", ["records", *dealer_kinds])
def test_owners_and_visitors_stay_out_of_the_showroom(owner, path):
    """T-PRI-13"""
    assert owner.call("get", f"dealer/{path}/").status_code == 403
    assert Browser().get(f"/api/dealer/{path}/").status_code == 401


def test_two_profiles_of_one_person_stay_apart(owner, car):
    """T-PRI-14"""
    owner.browser.send("roles", {"role": "dealer", "showroom": "Sample Motors"})
    assert owner.call("get", "dealer/records/").json()["stock"] == []
    reply = owner.call("post", "dealer/expenses/", {**dealer_samples["expenses"], "car": car["id"]})
    assert "car" in reply.json()
    assert len(owner.call("get", "personal/records/").json()["cars"]) == 1


def test_deleting_a_dealer_removes_every_record(rival):
    """T-PRI-15"""
    User.objects.get(pk=rival.user.pk).delete()
    assert not any(model.objects.exists() for model in (StockCar, Customer, Sale, Payment, Bill))
