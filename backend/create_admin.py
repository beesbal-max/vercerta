"""Run from the project folder: .venv/bin/python -m backend.create_admin"""
import getpass

from backend import security, store


def save(username: str, password: str):
    with store.db() as con:
        con.execute("INSERT OR REPLACE INTO admin VALUES(1,?,?)",
                    (username, security.hasher.hash(password)))
        con.execute("DELETE FROM sessions")
        con.execute("DELETE FROM failures")
    store.audit("admin_saved")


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
