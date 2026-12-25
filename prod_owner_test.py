import requests

PROXY = "ns^#bBdERPBovo2LQ6d#pGxGSH2KOnMYtka#29-#cuoV9OkP*SDUft&GtDiH3QRV"

print("=== Production Owner login with proxy ===")
resp = requests.post(
    "https://vercerta.pages.dev/api/login",
    json={"username": "Owner", "password": "TrustN01"},
    headers={"content-type": "application/json", "x-vercerta-proxy": PROXY},
    timeout=10
)
print(f"Status: {resp.status_code}")
print(f"Response: {resp.text}")
print(f"Set-Cookie: {resp.headers.get('Set-Cookie', 'N/A')}")

if resp.status_code == 200:
    cookie = resp.cookies.get('_certa') or resp.cookies.get('__Host-vercerta')
    print(f"Cookie: {cookie}")
    
    if cookie:
        print("\n=== /api/me with Owner cookie ===")
        me_resp = requests.get(
            "https://vercerta.pages.dev/api/me",
            cookies={"_certa": cookie},
            timeout=10
        )
        print(f"Status: {me_resp.status_code}")
        print(f"Response: {me_resp.text}")
else:
    # Even though login failed, let me check what sessions exist
    print("\n=== Checking sessions after failed login ===")
    import sqlite3
    con = sqlite3.connect('/home/dijon/.local/share/vercerta/vercerta.db')
    con.row_factory = sqlite3.Row
    cur = con.cursor()
    cur.execute("SELECT * FROM sessions")
    rows = cur.fetchall()
    print(f"Total sessions: {len(rows)}")
    for i, r in enumerate(rows):
        print(f"Session {i}: username={r['username']}, csrf={r['csrf'][:16]}..., created={r['created']}")
    con.close()
