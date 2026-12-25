import sqlite3

con = sqlite3.connect('/home/dizon/.local/share/vercerta/vercerta.db')
cur = con.cursor()

# Check for triggers
cur.execute("SELECT name, sql FROM sqlite_master WHERE type='trigger'")
triggers = cur.fetchall()
print(f'Triggers: {triggers}')

# Check schema
cur.execute("SELECT sql FROM sqlite_master WHERE type='table' AND name='sessions'")
schema = cur.fetchone()
print(f'Sessions schema: {schema}')

# Check all tables
cur.execute("SELECT name FROM sqlite_master WHERE type='table'")
tables = cur.fetchall()
print(f'Tables: {tables}')

con.close()
