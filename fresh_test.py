import requests
import sqlite3
import time

PROXY = "ns^#bBdERPBovo2LQ6d#pGxGSH2KOnMYtka#29-#cuoV9OkP*SDUft&GtDiH3QRV"

print("=== Fresh test: Clear sessions, test admin, then owner ===\n")

# Clear sessions
con = sqlite3.connect('/home/dijon/.local/share/vercerta/vercerta.db')
con.execute('DELETE FROM sessions')
con.execute('DELETE FROM failures')
con.commit()
con.close()
print("Sessions and failures cleared\n")

# Test testadmin login
print("1. testadmin login with proxy:")
resp = requests.post(
    "https://vercerta.pages.dev/api/login",
    json={"username": "testadmin", "password": "testpass123"},
    headers={"content-type": "application/json", "x-vercerta-proxy": PROXY},
    timeout=10
)
print(f"   Status: {resp.status_code}")
print(f"   Response: {resp.text[:100]}")
cookie = resp.cookies.get('_certa') or resp.cookies.get('__Host-vercerta')
print(f"   Cookie: {cookie[:30] if cookie else 'N/A'}")

if cookie:
    print("\n2. /api/me with testadmin cookie:")
    me_resp = requests.get(
        "https://vercerta.pages.dev/api/me",
        cookies={"_certa": cookie},
        timeout=10
    )
    print(f"   Status: {me_resp.status_code}")
    print(f"   Response: {me_resp.text}")

# Check DB sessions
print("\n3. Database sessions after testadmin:")
con = sqlite3.connect('/home/dijon/.local/share/vercerta/vercerta.db')
con.row_factory = sqlite3.Row
cur = con.cursor()
cur.execute("SELECT * FROM sessions")
rows = cur.fetchall()
print(f"   Total sessions: {len(rows)}")
for i, r in enumerate(rows):
    print(f"   Session {i}: username={r['username']}, csrf={r['csrf'][:16]}..., created={r['created']}")
con.close()

# Test Owner login
print("\n4. Owner login with proxy:")
resp = requests.post(
    "https://vercerta.pages.dev/api/login",
    json={"username": "Owner", "password": "TrustN01"},
    headers={"content-type": "application/json", "x-vercerta-proxy": PROXY},
    timeout=10
)
print(f"   Status: {resp.status_code}")
print(f"   Response: {resp.text}")

if resp.status_code == 200:
    cookie = resp.cookies.get('_certa') or resp.cookies.get('__Host-vercerta')
    print(f"   Cookie: {cookie[:30] if cookie else 'N/A'}")
    
    if cookie:
        print("\n5. /api/me with Owner cookie:")
        me_resp = requests.get(
            "https://vercerta.pages.dev/api/me",
            cookies={"_certa": cookie},
            timeout=10
        )
        print(f"   Status: {me_resp.status_code}")
        print(f"   Response: {me_resp.text}")
else:
    # Check DB sessions after failed Owner login
    print("\n5. Database sessions after Owner login:")
    con = sqlite3.connect('/home/dijon/.local/share/vercerta/vercerta.db')
    con.row_factory = sqlite3.Row
    cur = con.cursor()
    cur.execute("SELECT * FROM sessions")
    rows = cur.fetchall()
    print(f"   Total sessions: {len(rows)}")
    for i, r in enumerate(rows):
        print(f"   Session {i}: username={r['username']}, csrf={r['csrf'][:16]}..., created={r['created']}")
    con.close()
