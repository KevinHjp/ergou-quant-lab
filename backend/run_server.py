"""Standalone entry point for PyInstaller-packaged ERGOU QUANT backend executable."""

import os
import uvicorn

from app.main import app


def main() -> None:
    host = os.getenv("ERGOU_HOST", "127.0.0.1")
    port = int(os.getenv("ERGOU_PORT", "8000"))
    uvicorn.run(app, host=host, port=port, log_level="warning")


if __name__ == "__main__":
    main()
