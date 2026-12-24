"""Response headers for pages and the API."""

api_policy = "default-src 'none'; frame-ancestors 'none'"
page_policy = "; ".join(
    [
        "default-src 'none'",
        "script-src 'self'",
        "style-src 'self'",
        "img-src 'self' blob: data:",
        "font-src 'self' data:",
        "connect-src 'self'",
        "manifest-src 'self'",
        "worker-src 'self'",
        "form-action 'self'",
        "base-uri 'none'",
        "frame-ancestors 'none'",
    ]
)


class HeadersMiddleware:
    """Tell browsers to load nothing from elsewhere and to keep API replies out of caches."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        is_api = request.path.startswith("/api/")
        response["Content-Security-Policy"] = api_policy if is_api else page_policy
        response["Permissions-Policy"] = "camera=(), geolocation=(), microphone=(), payment=()"
        if is_api:
            response["Cache-Control"] = "no-store"
        return response
