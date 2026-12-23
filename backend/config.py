"""Settings. Secrets come only from the owner's secrets file."""
import os
from pathlib import Path


def secrets() -> dict:
    path = Path(os.environ.get("VERCERTA_SECRETS_FILE",
                               Path.home() / ".config/vercerta/secrets.env"))
    values = {}
    if path.is_file():
        for line in path.read_text().splitlines():
            key, sep, value = line.strip().partition("=")
            if sep and not key.startswith("#"):
                values[key.strip()] = value.strip()
    for name in ("VERCERTA_PROXY_SECRET", "VERCERTA_MASTER_KEY"):
        if not values.get(name):
            raise SystemExit(f"{name} is missing or empty in {path}")
    return values


def data_dir() -> Path:
    path = Path(os.environ.get("VERCERTA_DATA_DIR",
                               Path.home() / ".local/share/vercerta"))
    path.mkdir(parents=True, exist_ok=True, mode=0o700)
    return path
