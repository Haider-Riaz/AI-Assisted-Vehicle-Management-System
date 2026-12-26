"""Import rate lookup tests (FR8, FR13, UC7)."""

from decimal import Decimal
from types import SimpleNamespace

import httpx
import pytest
from google.genai import errors, types

from apps.assistant import gemini
from apps.importcost import rates

page = "https://rates.example/a"
found = {
    "customs_duty": 35,
    "additional_customs_duty": 0,
    "regulatory_duty": 30,
    "excise_duty": 2.5,
    "sales_tax": 18,
    "value_addition_tax": 3,
    "income_tax": None,
    "source": page,
    "note": "Confirm the regulatory duty.",
}
status = types.UrlRetrievalStatus


def reply(url=page, state=status.URL_RETRIEVAL_STATUS_SUCCESS):
    """Build the part of an answer that lists the opened pages."""
    opened = SimpleNamespace(retrieved_url=url, url_retrieval_status=state)
    details = SimpleNamespace(url_metadata=[opened])
    return SimpleNamespace(candidates=[SimpleNamespace(url_context_metadata=details)])


@pytest.fixture
def reader(monkeypatch):
    """Replace the page reader and remember its requests."""
    calls = []

    def ask(instructions, prompt, schema=None, tools=None):
        calls.append(prompt)
        result = ask.results.pop(0) if ask.results else (found, reply())
        if isinstance(result, Exception):
            raise result
        return result

    ask.results = []
    ask.calls = calls
    monkeypatch.setattr(gemini, "ask", ask)
    return ask


def look_up(dealer, **data):
    """Ask for rates."""
    details = {"engine_cc": 1000, "fuel": "Petrol", "used": True, **data}
    return dealer.call("post", "dealer/import-rates/", details)


# arithmetic
def test_duty_formula():
    """T-RAT-01"""
    given = {
        "customs_duty": Decimal(35),
        "regulatory_duty": Decimal(30),
        "excise_duty": Decimal("2.5"),
        "sales_tax": Decimal(18),
        "value_addition_tax": Decimal(3),
        "income_tax": Decimal(6),
    }
    # value 1,010,000, duty 656,500, excise 41,662.50, sales 358,714.125, income 124,012.60
    result = rates.calculate_duty(Decimal(900000), Decimal(80000), Decimal(20000), given)
    assert result == {"duty": 656500, "taxes": 524389}


@pytest.mark.parametrize(
    "data, code",
    [
        ({}, 200),
        ({"rates": {}}, 200),
        ({"rates": {"sales_tax": "300"}}, 200),
        ({"rates": {"sales_tax": "300.01"}}, 400),
        ({"rates": {"sales_tax": "-1"}}, 400),
        ({"rates": {"bribe": "5"}}, 400),
        ({"purchase": "0"}, 400),
    ],
)
def test_duty_input(dealer, data, code):
    """T-RAT-02"""
    details = {"purchase": "1000", "rates": {"sales_tax": "18"}, **data}
    assert dealer.call("post", "dealer/import-duty/", details).status_code == code


# lookup
def test_lookup_returns_checked_rates_once_a_day(dealer, reader):
    """T-RAT-03"""
    first = look_up(dealer).json()
    assert first["rates"]["customs_duty"] == 35
    assert first["rates"]["income_tax"] is None
    assert (first["source"], first["note"]) == (page, "Confirm the regulatory duty.")
    assert look_up(dealer).json() == first
    assert len(reader.calls) == 1
    look_up(dealer, engine_cc=1300)
    assert len(reader.calls) == 2


@pytest.mark.parametrize("bad", [-1, 301, "35", True, [35]])
def test_senseless_rates_are_dropped(dealer, reader, bad):
    """T-RAT-04"""
    reader.results = [({**found, "customs_duty": bad}, reply())]
    assert look_up(dealer).json()["rates"]["customs_duty"] is None


@pytest.mark.parametrize(
    "result",
    [
        (found, reply(state=status.URL_RETRIEVAL_STATUS_ERROR)),
        (found, reply(url="https://evil.example")),
        (found, SimpleNamespace(candidates=None)),
        ({"source": page}, reply()),
    ],
)
def test_rates_without_a_read_page_are_refused(dealer, reader, result):
    """T-RAT-05"""
    reader.results = [result]
    answer = look_up(dealer)
    assert answer.status_code == 503
    assert "by hand" in answer.json()["detail"]


def test_invented_source_is_replaced(dealer, reader):
    """T-RAT-06"""
    reader.results = [({**found, "source": "javascript:alert(1)"}, reply())]
    assert look_up(dealer).json()["source"] == page


def test_second_try_without_schema(dealer, reader):
    """T-RAT-07"""
    reader.results = [gemini.AiError(reason="refused request"), (found, reply())]
    assert look_up(dealer).status_code == 200
    reader.results = [gemini.AiError(reason="limit")]
    assert look_up(dealer, engine_cc=660).status_code == 503


@pytest.mark.parametrize(
    "data", [{"engine_cc": 49}, {"engine_cc": 9001}, {"engine_cc": "big"}, {"fuel": "Water"}]
)
def test_lookup_rejects(dealer, reader, data):
    """T-RAT-08"""
    assert look_up(dealer, **data).status_code == 400
    assert not reader.calls


def test_owners_have_no_lookup(owner, reader):
    """T-RAT-09"""
    assert look_up(owner).status_code == 403
    assert owner.call("get", "dealer/exchange-rate/JPY/").status_code == 403


# exchange rate
def service(monkeypatch, body, code=200):
    """Replace the rate service and count its calls."""
    calls = []

    def get(url, timeout):
        calls.append(url)
        return httpx.Response(code, json=body, request=httpx.Request("GET", url))

    monkeypatch.setattr(httpx, "get", get)
    return calls


def test_exchange_rate(dealer, monkeypatch):
    """T-RAT-10"""
    calls = service(monkeypatch, {"rates": {"PKR": 1.94567}})
    assert dealer.call("get", "dealer/exchange-rate/JPY/").json()["rate"] == 1.9457
    dealer.call("get", "dealer/exchange-rate/JPY/")
    assert calls == ["https://open.er-api.com/v6/latest/JPY"]


@pytest.mark.parametrize(
    "body, code",
    [({}, 200), ({"rates": {"PKR": 0}}, 200), ({"rates": {"PKR": "x"}}, 200), ({}, 500)],
)
def test_exchange_rate_failures(dealer, monkeypatch, body, code):
    """T-RAT-11"""
    service(monkeypatch, body, code)
    assert dealer.call("get", "dealer/exchange-rate/USD/").status_code == 503


@pytest.mark.parametrize("currency", ["PKR", "XXX", "jpy"])
def test_unknown_currency(dealer, monkeypatch, currency):
    """T-RAT-12"""
    calls = service(monkeypatch, {})
    assert dealer.call("get", f"dealer/exchange-rate/{currency}/").status_code == 404
    assert not calls


def test_library_errors_become_plain_ones(monkeypatch):
    """T-RAT-13"""

    def fail():
        raise errors.ClientError(400, {})

    monkeypatch.setattr(gemini, "make_client", fail)
    with pytest.raises(gemini.AiError) as caught:
        gemini.ask("a", "b")
    assert caught.value.reason == "refused request"


def test_daily_lookup_limit(dealer, reader, monkeypatch):
    """T-RAT-14"""
    monkeypatch.setattr("apps.importcost.views.LookupThrottle.rate", "2/day", raising=False)
    assert [look_up(dealer).status_code for _ in range(3)] == [200, 200, 429]
