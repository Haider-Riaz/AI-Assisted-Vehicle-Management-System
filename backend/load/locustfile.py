"""Speed test: 50 people use the app at the same time (NFR3)."""

import itertools

from locust import HttpUser, between, events, task

password = "Karachi-Road-2026"
limit = 3000
numbers = itertools.count()


class Owner(HttpUser):
    """A personal owner who reads often and writes sometimes."""

    host = "http://localhost:8001"
    wait_time = between(1, 3)

    def on_start(self):
        """Sign in as a user of their own."""
        self.token = self.client.get("/api/auth/session/", name="session").json()["csrf"]
        details = {"email": f"load{next(numbers)}@example.com", "password": password}
        reply = self.send("/api/auth/login/", details, "sign in")
        self.token = reply.json()["csrf"]
        self.car = self.client.get("/api/personal/vehicles/", name="cars").json()[0]["id"]

    def send(self, path, data, name):
        """Post JSON with the forgery token."""
        return self.client.post(path, json=data, headers={"X-CSRFToken": self.token}, name=name)

    @task(6)
    def dashboard(self):
        """Load every record and total."""
        self.client.get("/api/personal/records/", name="dashboard")

    @task(3)
    def log_expense(self):
        """Save an expense."""
        details = {"car": self.car, "category": "Fuel", "amount": "7200"}
        details |= {"date": "2026-01-10", "note": "Speed test"}
        self.send("/api/personal/expenses/", details, "save expense")

    @task(1)
    def page(self):
        """Open the app itself."""
        self.client.get("/personal", name="page")


@events.quitting.add_listener
def judge(environment, **details):
    """Fail the run when a promise is broken."""
    total = environment.stats.total
    slowest = max(
        (row.get_response_time_percentile(0.95) for row in environment.stats.entries.values()),
        default=limit,
    )
    passed = total.num_requests > 0 and total.num_failures == 0 and slowest <= limit
    print(
        f"95% of every action within {slowest:.0f} ms, limit {limit} ms, {total.num_failures} failed"
    )
    print("PASSED" if passed else "FAILED")
    environment.process_exit_code = 0 if passed else 1
