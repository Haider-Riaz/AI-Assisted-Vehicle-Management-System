"""The only place that talks to the language model."""

import json
import logging

from django.conf import settings
from google import genai
from google.genai import types
from rest_framework.exceptions import APIException

log = logging.getLogger("security")

unavailable = "The AI is not available right now. Try again later"
used_up = "The AI has reached its limit for now. Try again later"
busy = "The AI took too long to answer. Try again in a moment"
no_answer = "The AI could not answer that. Try asking in another way"
not_set_up = "The AI is not set up on this server yet"


class AiError(APIException):
    """A failure of the AI, in words the user can act on."""

    status_code = 503
    default_detail = unavailable

    def __init__(self, detail=None, reason=""):
        super().__init__(detail)
        self.reason = reason


def make_client():
    """Connect with the key that only the server knows."""
    if not settings.GEMINI_API_KEY:
        raise AiError(not_set_up, "no key")
    options = types.HttpOptions(
        api_version="v1beta",
        timeout=settings.GEMINI_TIMEOUT * 1000,
        retry_options=types.HttpRetryOptions(attempts=2, http_status_codes=[500, 502, 503, 504]),
    )
    return genai.Client(api_key=settings.GEMINI_API_KEY, http_options=options)


def explain(error):
    """Turn an error of the service into one of ours, without its details."""
    code = getattr(error, "code", None)
    log.warning("ai request failed: %s %s", type(error).__name__, code or "")
    if code == 429:
        return AiError(used_up, "limit")
    if code == 400:
        return AiError(unavailable, "refused request")
    if code in (401, 403):
        return AiError(unavailable, "key not accepted")
    if code == 404:
        return AiError(unavailable, "model not found")
    return AiError(busy, "no reply")


def read_json(text):
    """Read the object in an answer, even when it is wrapped in other text."""
    start, end = text.find("{"), text.rfind("}")
    try:
        data = json.loads(text[start : end + 1])
    except ValueError as error:
        raise AiError(no_answer, "not json") from error
    if not isinstance(data, dict):
        raise AiError(no_answer, "not json")
    return data


def ask(instructions, contents, schema=None, tools=None):
    """Ask once and return the answer as data, with the whole reply."""
    config = types.GenerateContentConfig(
        system_instruction=instructions,
        max_output_tokens=4096,
        thinking_config=types.ThinkingConfig(thinking_level="low"),
        tools=tools,
        response_mime_type="application/json" if schema else None,
        response_json_schema=schema,
    )
    try:
        with make_client() as client:
            reply = client.models.generate_content(
                model=settings.GEMINI_MODEL, contents=contents, config=config
            )
    except AiError:
        raise
    except Exception as error:  # the library raises errors of several others
        raise explain(error) from error
    if not reply.text:
        log.warning("ai gave no text")
        raise AiError(no_answer, "empty")
    return read_json(reply.text), reply
