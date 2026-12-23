"""Authentication module for Vercerta.

Handles:
- Argon2 password hashing and verification
- Admin user creation and storage
- Login verification
- Session data (never stores secrets in session)
"""

import os
import json
from pathlib import Path
from argon2 import PasswordHasher

# Path for the admin user data (NOT in the git repo, lives next to the DB)
ADMIN_DATA_PATH = Path.home() / ".local" / "share" / "vercerta" / "admin.json"


def _ensure_admin_dir():
    """Ensure the directory for admin data exists."""
    ADMIN_DATA_PATH.parent.mkdir(parents=True, exist_ok=True)


def _load_admin_data() -> dict:
    """Load the stored admin user data from disk."""
    _ensure_admin_dir()
    if ADMIN_DATA_PATH.is_file():
        try:
            with open(ADMIN_DATA_PATH, "r") as f:
                return json.load(f)
        except (json.JSONDecodeError, OSError):
            return {"username": None, "password_hash": None}
    return {"username": None, "password_hash": None}


def _save_admin_data(data: dict):
    """Persist the admin user data to disk (never contains raw password)."""
    _ensure_admin_dir()
    with open(ADMIN_DATA_PATH, "w") as f:
        json.dump(data, f)


# Argon2 password hasher – uses environment variables for tuning
_ph = PasswordHasher(
    time_cost=int(os.environ.get("ARGON2_TIME_COST", "3")),
    memory_cost=int(os.environ.get("ARGON2_MEMORY_COST", "64")),
    parallelism=int(os.environ.get("ARGON2_PARALLELISM", "1")),
    hash_len=int(os.environ.get("ARGON2_HASH_LEN", "32")),
)


def hash_password(plaintext: str) -> str:
    """Hash a plaintext password using Argon2.

    Raises argon2_exceptions.AlgorithmError if hashing fails.
    """
    return _ph.hash(plaintext)


def verify_password(plaintext: str, hashed: str) -> bool:
    """Verify a plaintext password against an Argon2 hash.

    Returns True if the password matches, False otherwise.
    """
    try:
        _ph.verify(hashed, plaintext)
        return True
    except Exception:
        # Catches VerifyMismatchError and any other verify failure
        return False
    except argon2_exceptions.HashCostError:
        # Hash parameters no longer match the configured cost;
        # treat as verification failure.
        return False


def create_admin(username: str, plaintext_password: str) -> dict:
    """Create the one and only admin user.

    Stores only the Argon2 hash and the username (no secret values).
    Returns the saved admin data dict.
    """
    hash_ = hash_password(plaintext_password)
    data = {"username": username, "password_hash": hash_}
    _save_admin_data(data)
    return data


def check_admin_login(username: str, password: str) -> bool:
    """Verify login credentials against the stored admin data.

    Returns True if the username matches and the password verifies.
    """
    data = _load_admin_data()
    if data.get("username") != username:
        return False
    return verify_password(password, data.get("password_hash", ""))


def get_admin_username() -> str | None:
    """Return the stored admin username, or None if not set."""
    data = _load_admin_data()
    return data.get("username")