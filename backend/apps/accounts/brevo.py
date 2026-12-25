"""Sends email through Brevo's web address, for networks that block mail ports."""

from email.utils import parseaddr

import httpx
from django.conf import settings
from django.core.mail.backends.base import BaseEmailBackend

address = "https://api.brevo.com/v3/smtp/email"


class MailError(OSError):
    """An email that Brevo did not accept."""


class BrevoBackend(BaseEmailBackend):
    """Plugs into Django in place of its SMTP sender."""

    def send_messages(self, messages):
        """Send each message and return how many were accepted."""
        sent = 0
        for message in messages or []:
            try:
                self.send(message)
                sent += 1
            except MailError:
                if not self.fail_silently:
                    raise
        return sent

    def send(self, message):
        """Send one plain text message."""
        name, sender = parseaddr(message.from_email)
        body = {
            "sender": {"name": name or "apexfleet.ai", "email": sender},
            "to": [{"email": person} for person in message.to],
            "subject": message.subject,
            "textContent": message.body,
        }
        headers = {"api-key": settings.BREVO_API_KEY, "accept": "application/json"}
        try:
            reply = httpx.post(address, json=body, headers=headers, timeout=settings.EMAIL_TIMEOUT)
        except httpx.HTTPError as error:
            raise MailError(f"no connection ({type(error).__name__})") from error
        if reply.status_code >= 300:
            raise MailError(f"{reply.status_code} {self.reason(reply)}")

    def reason(self, reply):
        """Read Brevo's explanation."""
        try:
            return str(reply.json()["message"])[:300]
        except (ValueError, KeyError, TypeError):
            return "no explanation given"
