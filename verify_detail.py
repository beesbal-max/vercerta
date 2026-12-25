import requests
import sqlite3
import hashlib

PROXY = "ns^#bBdERPBovo2LQ6d#pGxGSH2KOnMYtka#29-#cuoV9OkP*SDUft&GtDiH3QRV"

print("=== Step 1: testadmin login with proxy ===")
resp = requests.post(
    "https://vercerta.pages.dev/api/login",
    json={"username": "testadmin", "password": "testpass123"},
    headers={"content-type": "application/json", "x-vercerta-proxy": PROXY},
    timeout=10
)
print(f"Status: {resp.status_code}")
print(f"Response: {resp.json()}")
cookie = resp.cookies.get('_certa') or resp.cookies.get('__Host-vercerta')
print(f"Cookie: {cookie}")

print("\n=== Step 2: /api/me with testadmin cookie ===")
me_resp = requests.get(
    "https://vercerta.pages.dev/api/me",
    cookies={"_certa": cookie} if cookie else {},
    timeout=10
)
print(f"Status: {me_resp.status_code}")
print(f"Response: {me_resp.text}")

print("\n=== Step 3: Check database sessions ===")
con = sqlite3.connect('/home/dijon/.local/share/vercerta/vercerta.db')
con.row_factory = sqlite3.Row
cur = con.cursor()
cur.execute("SELECT * FROM sessions")
rows = cur.fetchall()
print(f"Total sessions: {len(rows)}")
for i, r in enumerate(rows):
    print(f"Session {i}: username={r['username']}, token_hash={r['token_hash'][:20]}..., csrf={r['csrf'][:16]}...")
con.close()

print("\n=== Step 4: Owner login with proxy ===")
resp = requests.post(
    "https://vercerta.pages.dev/api/login",
    json={"username": "Owner", "password": "TrustN01"},
    headers={"content-type": "application/json", "x-vercerta-proxy": PROXY},
    timeout=10
)
print(f"Status: {resp.status_code}")
print(f"Response: {resp.text}")
if resp.status_code == 200:
    cookie = resp.cookies.get('_certa') or resp.cookies.get('__Host-vercerta')
    print(f"Cookie: {cookie}")
    
    print("\n=== Step 5: /api/me with Owner cookie ===")
    me_resp = requests.get(
        "https://vercerta.pages.dev/api/me",
        cookies={"_certa": cookie} if cookie else {},
        timeout=10
    )
    print(f"Status: {me_resp.status_code}")
    print(f"Response: {me_resp.text}")
