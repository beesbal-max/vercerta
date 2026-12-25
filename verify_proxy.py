import requests

# Test both accounts with the proxy header (the secret was supposedly synced)
PROXY = "ns^#bBdERPBovo2LQ6d#pGxGSH2KOnMYtka#29-#cuoV9OkP*SDUft&GtDiH3QRV"

print("=== Testing production API with proxy header ===")

# Test Owner login
print("\n1. Owner login:")
resp = requests.post(
    "https://vercerta.pages.dev/api/login",
    json={"username": "Owner", "password": "TrustN01"},
    headers={"content-type": "application/json", "x-vercerta-proxy": PROXY},
    timeout=10
)
print(f"   Status: {resp.status_code}")
print(f"   Response: {resp.text}")

# Test testadmin login
print("\n2. testadmin login:")
resp = requests.post(
    "https://vercerta.pages.dev/api/login",
    json={"username": "testadmin", "password": "testpass123"},
    headers={"content-type": "application/json", "x-vercerta-proxy": PROXY},
    timeout=10
)
print(f"   Status: {resp.status_code}")
print(f"   Response: {resp.text}")
