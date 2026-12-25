"""Run from the project folder: .venv/bin/python -m backend.create_admin"""
import getpass

from backend import security, store


def save(username: str, password: str):
    with store.db() as con:
        # Check if an administrator with this username already exists
        existing = con.execute(
            "SELECT id FROM admin WHERE username=?", (username,)
        ).fetchone()
        if existing:
            # Username already exists - do not overwrite
            store.audit("admin_save_skipped_username_exists", con=con)
            return
        # Insert new administrator account without specifying id
        # (auto-increment ensures unique id; preserves existing accounts)
        con.execute(
            "INSERT INTO admin (username, password_hash) VALUES (?, ?)",
            (username, security.hasher.hash(password)),
        )
        store.audit("admin_saved", con=con)


def main():
    with store.db() as con:
        exists = con.execute("SELECT 1 FROM admin").fetchone()
    if exists and input("An admin exists. Replace it? (type yes): ") != "yes":
        return
    username = input("Admin username: ").strip()
    password = getpass.getpass("Password (8+ characters, hidden): ")
    if not username or len(password) < 8 or password != getpass.getpass("Repeat password: "):
        raise SystemExit("Nothing saved: empty name, short password or passwords differ.")
    save(username, password)
    print("Admin saved.")


if __name__ == "__main__":
    main()
