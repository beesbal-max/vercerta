import sqlite3
from backend import security

con = sqlite3.connect('/home/dijon/.local/share/vercerta/vercerta.db')
con.row_factory = sqlite3.Row
cur = con.cursor()

# Check owner hash from DB
owner_hash = cur.execute('SELECT password_hash FROM admin WHERE username="Owner"').fetchone()[0]
print(f'Owner hash: {owner_hash}')

ok = security.check_password(owner_hash, 'TrustN01')
print(f'check_password(Owner, TrustN01): {ok}')

# Check exact string match
owner_row = cur.execute('SELECT * FROM admin WHERE username="Owner"').fetchone()
print(f'owner_row["username"]: {repr(owner_row["username"])}')
print(f"'Owner' == owner_row['username']: {'Owner' == owner_row['username']}")

con.close()
