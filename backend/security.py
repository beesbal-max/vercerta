"""Passwords and encryption."""
import base64
import hashlib
import secrets

from argon2 import PasswordHasher
from argon2.exceptions import Argon2Error, InvalidHashError
from cryptography.fernet import Fernet

from backend import config

hasher = PasswordHasher()  # library defaults (about 64 MB per hash)


def check_password(password_hash: str, password: str) -> bool:
    try:
        return hasher.verify(password_hash, password)
    except (Argon2Error, InvalidHashError):
        return False


def _fernet() -> Fernet:
    key = hashlib.sha256(config.secrets()["VERCERTA_MASTER_KEY"].encode()).digest()
    return Fernet(base64.urlsafe_b64encode(key))


def encrypt(text: str) -> bytes:
    return _fernet().encrypt(text.encode())


def decrypt(blob: bytes) -> str:
    return _fernet().decrypt(blob).decode()

