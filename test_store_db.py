import sqlite3
from backend import store

# Test the store.db() context manager
print("=== Testing store.db() ===")

with store.db() as con:
    # Insert a test session with username='testadmin'
    con.execute("INSERT INTO sessions (token_hash, csrf, created, last_seen, username) VALUES (?,?,?,?,?)",
                ('test-hash', 'test-csrf', 12345, 12345, 'testadmin'))
    con.commit()
    
    # Read it back
    row = con.execute("SELECT * FROM sessions WHERE token_hash=?", ('test-hash',)).fetchone()
    print(f"Inserted username: 'testadmin'")
    print(f"Read back username: {repr(row['username'])}")
    print(f"Row dict: {dict(row)}")

print()
print("=== Checking database directly ===")
con = sqlite3.connect('/home/dizon/.local/share/vercerta/vercerta.db')
con.row_factory = sqlite3.Row
cur = con.cursor()
cur.execute("SELECT * FROM sessions")
for r in cur.fetchall():
    print(f"  username={repr(r['username'])}, csrf={r['csrf'][:10]}...")
con.close()
