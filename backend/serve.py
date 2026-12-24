"""Run the finished app on one address, for production and for trying the installable app."""

import os

from waitress import serve

from config.wsgi import application

if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    print(f"apexfleet.ai is running on http://localhost:{port}")
    serve(application, host=os.environ.get("HOST", "127.0.0.1"), port=port, threads=8, ident="")
