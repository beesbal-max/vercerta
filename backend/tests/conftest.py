"""Pytest configuration for Vercerta auth tests.

Sets up fake secrets for test environment. No real values ever used.
"""

import os

# Fake secrets – never real values
os.environ["VERCERTA_PROXY_SECRET"] = "test-proxy-secret-fake"
os.environ["VERCERTA_MASTER_KEY"] = "test-master-key-fake"
os.environ["VERCERTA_SESSION_SECRET"] = "test-session-secret-fake"
os.environ["VERCERTA_TOTP_SECRET"] = "JBSWY3DPEHPK3PXP"  # example only