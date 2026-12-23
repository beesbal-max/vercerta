"""Every test uses fake secrets and a temporary folder, never the real ones."""
import os
import tempfile
from pathlib import Path

_tmp = Path(tempfile.mkdtemp())
(_tmp / "secrets.env").write_text(
    "VERCERTA_PROXY_SECRET=fake-proxy\nVERCERTA_MASTER_KEY=fake-master\n")
os.environ["VERCERTA_SECRETS_FILE"] = str(_tmp / "secrets.env")
os.environ["VERCERTA_DATA_DIR"] = str(_tmp / "data")
