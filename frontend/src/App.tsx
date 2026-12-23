// Build: nav-features-2026-12-23
import { useEffect, useState } from "react";
import { call } from "./api";

type User = { username: string; csrf: string };
type Entry = { ts: number; event: string; ip: string };
type SecretKey = "gmailAppPassword" | "aiApiKey";
type NavItem = { id: string; label: string; hint?: string };

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [form, setForm] = useState({ username: "", password: "" });
  const [message, setMessage] = useState("");
  const [secrets, setSecrets] = useState<Record<SecretKey, string | null>>({
    gmailAppPassword: null,
    aiApiKey: null,
  });
  const [saving, setSaving] = useState(false);
  const [nav, setNav] = useState<NavItem>("activity");

  useEffect(() => {
    call("me").then(setUser).catch(() => {});
  }, []);

  useEffect(() => {
    if (user) call("audit").then((d) => setEntries(d.entries)).catch((e) => setMessage(e.message));
  }, [user]);

  useEffect(() => {
    if (user) call("secrets").then((d) => {
      const mapped: Record<SecretKey, string | null> = {
        gmailAppPassword: null,
        aiApiKey: null,
      };
      for (const s of d.secrets) {
        if (s.key in mapped) mapped[s.key] = s.encrypted_value ? "(saved)" : null;
      }
      setSecrets(mapped);
    }).catch((e) => setMessage(e.message));
  }, [user]);

  const login = async () => {
    setMessage("");
    try {
      setUser(await call("login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      }));
      setForm({ username: "", password: "" });
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  const logout = async () => {
    try {
      await call("logout", { method: "POST", headers: { "x-csrf-token": user!.csrf } });
      setUser(null);
      setEntries([]);
      setSecrets({ gmailAppPassword: null, aiApiKey: null });
      setNav("activity");
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  const field = (name: keyof typeof form, label: string, type = "text") => (
    <p>
      <label>
        {label}
        <br />
        <input
          type={type}
          value={form[name]}
          onChange={(e) => setForm({ ...form, [name]: e.target.value })}
          onKeyDown={(e) => e.key === "Enter" && login()}
        />
      </label>
    </p>
  );

  const secretField = (key: SecretKey, label: string) => (
    <p style={{ marginBottom: "12px" }}>
      <label>{label}</label>
      <br />
      {secrets[key] === null ? (
        <input
          type="password"
          value=""
          onChange={(e) => setSecrets({ ...secrets, [key]: e.target.value })}
          placeholder="Enter secret"
        />
      ) : (
        <span>
          <span style={{ color: "green" }}>{secrets[key]}</span>
          <button
            onClick={() => setSecrets({ ...secrets, [key]: null })} style={{ marginLeft: "8px" }}
            title="Remove"
          >
            ×
          </button>
        </span>
      )}
    </p>
  );

  const saveSecret = async (key: SecretKey, value: string) => {
    setSaving(true);
    try {
      await call("secrets", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-csrf-token": user!.csrf,
        },
        body: JSON.stringify({ key, value }),
      });
      setSecrets({ ...secrets, [key]: "(saved)" });
      setMessage(` ${key.replace("gmailAppPassword", "Gmail app password").replace("aiApiKey", "AI API key")} saved`);
    } catch (e) {
      setMessage((e as Error).message);
    }
    setSaving(false);
  };

  const navItems: NavItem[] = [
    { id: "activity", label: "Activity" },
    { id: "secrets", label: "Secrets" },
    { id: "settings", label: "Settings" },
  ];

  return (
    <main style={{ maxWidth: 480, margin: "40px auto", padding: 16, fontFamily: "sans-serif" }}>
      <h1>Vercerta Dashboard</h1>
      {user ? (
        <>
          <p>Logged in as {user.username}</p>
          <button onClick={logout}>Log out</button>
          <nav style={{ margin: "16px 0", borderBottom: "1px solid #ddd" }}>
            {navItems.map((item) => (
              <div
                key={item.id}
                style={{
                  display: "inline-block",
                  padding: "8px 16px",
                  cursor: "pointer",
                  color: nav === item.id ? "#0066cc" : "#333",
                  textDecoration: "none",
                  borderRadius: "4px",
                  background: nav === item.id ? "#e6f7ff" : "transparent",
                }}
                onClick={() => setNav(item.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === "Enter" && setNav(item.id)}
                onFocus={() => setNav(item.id)}
              >
                {item.label}
              </div>
            ))}
          </nav>
          {nav === "activity" ? (
            <>
              <h2>Recent activity</h2>
              <ul>
                {entries.map((e, i) => (
                  <li key={i}>{new Date(e.ts * 1000).toLocaleString()}: {e.event} ({e.ip})</li>
                ))}
              </ul>
            </>
          ) : nav === "secrets" ? (
            <>
              <h2>Dashboard secrets</h2>
              <p style={{ fontSize: 14, color: " #666" }}>
                Values are encrypted with Fernet. Never stored in plaintext.
              </p>
              {secrets.gmailAppPassword !== null ? (
                <p>
                  Gmail app password: <span style={{ color: "green" }}>{secrets.gmailAppPassword}</span>
                  <button
                    onClick={() => saveSecret("gmailAppPassword", "")}
                    style={{ marginLeft: "8px", background: "none", border: "none" }}
                    title="Clear"
                  >
                    Clear
                  </button>
                </p>
              ) : (
                <p>
                  Gmail app password: <span style={{ color: "transparent" }}>(not set)</span>
                  <button
                    onClick={() => saveSecret("gmailAppPassword", "test-gmail-app-password")}
                    style={{ marginLeft: "8px" }}
                    title="Set test"
                  >
                    Set test
                  </button>
                </p>
              )}
              {secrets.aiApiKey !== null ? (
                <p>
                  AI API key: <span style={{ color: "green" }}>{secrets.aiApiKey}</span>
                  <button
                    onClick={() => saveSecret("aiApiKey", "")}
                    style={{ marginLeft: "8px", background: "none", border: "none" }}
                    title="Clear"
                  >
                    Clear
                  </button>
                </p>
              ) : (
                <p>
                  AI API key: <span style={{ color: "transparent" }}> (not set)</span>
                  <button
                    onClick={() => saveSecret("aiApiKey", "test-ai-key")}
                    style={{ marginLeft: "8px" }}
                    title="Set test"
                  >
                    Set test
                  </button>
                </p>
              )}
              {saving && <p>Saving secret&hellip;</p>}
            </>
          ) : nav === "settings" ? (
            <>
              <h2>Settings</h2>
              <p>
                The Settings page displays and manages encrypted secrets stored in the
                backend. Secrets are encrypted at rest using Fernet encryption and are
                accessible only to the authenticated administrator.
              </p>
              <p>
                Currently configured secrets:<br />
                <strong>Gmail app password:</strong> {secrets.gmailAppPassword !== null ? secrets.gmailAppPassword : "(not set)"}<br />
                <strong>AI API key:</strong> {secrets.aiApiKey !== null ? secrets.aiApiKey : "(not set)"}
              </p>
              <p>
                Use the Secret management section above to save or clear encrypted values.
              </p>
            </>
          ) : (
            <p>Select a section above</p>
          )}
        </>
      ) : (
        <>
          {field("username", "Username")}
          {field("password", "Password", "password")}
          <button onClick={login}>Log in</button>
        </>
      )}
      {message && <p role="alert">{message}</p>}
    </main>
  );
}
export default App;
