// Build: nav-features-2026-12-23
import { useEffect, useState } from "react";
import { call } from "./api";

type User = { username: string; csrf: string };
type Entry = { ts: number; event: string; ip: string };
type SecretKey = "gmailAddress" | "gmailAppPassword" | "aiApiKey";
type NavItem = { id: string; label: string; hint?: string };

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [form, setForm] = useState({ username: "", password: "" });
  const [message, setMessage] = useState("");
  const [secrets, setSecrets] = useState<Record<SecretKey, string | null>>({
    gmailAddress: null,
    gmailAppPassword: null,
    aiApiKey: null,
  });
  const [confirmPassword, setConfirmPassword] = useState("");
  const [testResults, setTestResults] = useState<Record<string, { success: boolean; message: string } | null>>({});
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
        gmailAddress: null,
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
      setSecrets({ gmailAddress: null, gmailAppPassword: null, aiApiKey: null });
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
      const body: Record<string, unknown> = { key, value };
      // Require password confirmation when replacing an existing secret
      if (secrets[key] !== null) {
        if (!confirmPassword) {
          setMessage("Password confirmation required to replace existing secret.");
          setSaving(false);
          return;
        }
        body.current_password = confirmPassword;
      }
      await call("secrets", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-csrf-token": user!.csrf,
        },
        body: JSON.stringify(body),
      });
      setSecrets({ ...secrets, [key]: "(saved)" });
      setConfirmPassword("");
      setMessage(` ${key.replace("gmailAddress", "Gmail address").replace("gmailAppPassword", "Gmail app password").replace("aiApiKey", "AI API key")} saved`);
    } catch (e) {
      setMessage((e as Error).message);
    }
    setSaving(false);
  };

  const testImap = async () => {
    setSaving(true);
    try {
      const result = await call("test-imap", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-csrf-token": user!.csrf,
        },
        body: JSON.stringify({ type: "imap" }),
      });
      setTestResults({ ...testResults, imap: result });
      setMessage(result.success ? "IMAP connection successful" : "IMAP connection failed: " + result.message);
    } catch (e) {
      setTestResults({ ...testResults, imap: { success: false, message: (e as Error).message } });
      setMessage("IMAP connection failed: " + (e as Error).message);
    }
    setSaving(false);
  };

  const testSmtp = async () => {
    setSaving(true);
    try {
      const result = await call("test-smtp", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-csrf-token": user!.csrf,
        },
        body: JSON.stringify({ type: "smtp" }),
      });
      setTestResults({ ...testResults, smtp: result });
      setMessage(result.success ? "SMTP connection successful" : "SMTP connection failed: " + result.message);
    } catch (e) {
      setTestResults({ ...testResults, smtp: { success: false, message: (e as Error).message } });
      setMessage("SMTP connection failed: " + (e as Error).message);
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
              <p>
                <label>Gmail address</label><br />
                {secrets.gmailAddress !== null ? (
                  <span>
                    <span style={{ color: "green" }}>{secrets.gmailAddress}</span>
                    <button
                      onClick={() => saveSecret("gmailAddress", "")}
                      style={{ marginLeft: "8px", background: "none", border: "none" }}
                      title="Clear"
                    >
                      ×
                    </button>
                  </span>
                ) : (
                  <>
                    <input
                      type="text"
                      value=""
                      onChange={(e) => setSecrets({ ...secrets, gmailAddress: e.target.value })}
                      placeholder="Enter Gmail address"
                    />
                    <button
                      onClick={() => saveSecret("gmailAddress", secrets.gmailAddress || "")}
                      style={{ marginLeft: "8px" }}
                      title="Save"
                    >
                      Save
                    </button>
                  </>
                )}
              </p>
              <p>
                <label>Gmail app password</label><br />
                {secrets.gmailAppPassword !== null ? (
                  <span>
                    <span style={{ color: "green" }}>{secrets.gmailAppPassword}</span>
                    <button
                      onClick={() => saveSecret("gmailAppPassword", "")}
                      style={{ marginLeft: "8px", background: "none", border: "none" }}
                      title="Clear"
                    >
                      Clear
                    </button>
                  </span>
                ) : (
                  <>
                    <input
                      type="password"
                      value=""
                      onChange={(e) => setSecrets({ ...secrets, gmailAppPassword: e.target.value })}
                      placeholder="Enter app password"
                    />
                    <button
                      onClick={() => saveSecret("gmailAppPassword", secrets.gmailAppPassword || "")}
                      style={{ marginLeft: "8px" }}
                      title="Save"
                    >
                      Save
                    </button>
                  </>
                )}
                {secrets.gmailAppPassword !== null && (
                  <>
                    <p style={{ marginTop: "6px", marginBottom: "6px" }}>
                      <label>Confirm password to replace:</label><br />
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Admin password"
                      />
                    </p>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button
                        onClick={testImap}
                        disabled={saving}
                        style={{ marginRight: "8px" }}
                      >
                        Test IMAP
                      </button>
                      <button
                        onClick={testSmtp}
                        disabled={saving}
                      >
                        Test SMTP
                      </button>
                    </div>
                    {testResults.imap && (
                      <p
                        style={{
                          marginTop: "6px",
                          color: testResults.imap.success ? "green" : "red",
                        }}
                      >
                        IMAP: {testResults.imap.message}
                      </p>
                    )}
                    {testResults.smtp && (
                      <p
                        style={{
                          marginTop: "6px",
                          color: testResults.smtp.success ? "green" : "red",
                        }}
                      >
                        SMTP: {testResults.smtp.message}
                      </p>
                    )}
                  </>
                )}
              </p>
              <p>
                <label>AI API key</label><br />
                {secrets.aiApiKey !== null ? (
                  <span>
                    <span style={{ color: "green" }}>{secrets.aiApiKey}</span>
                    <button
                      onClick={() => saveSecret("aiApiKey", "")}
                      style={{ marginLeft: "8px", background: "none", border: "none" }}
                      title="Clear"
                    >
                      ×
                    </button>
                  </span>
                ) : (
                  <>
                    <input
                      type="password"
                      value=""
                      onChange={(e) => setSecrets({ ...secrets, aiApiKey: e.target.value })}
                      placeholder="Enter API key"
                    />
                    <button
                      onClick={() => saveSecret("aiApiKey", secrets.aiApiKey || "")}
                      style={{ marginLeft: "8px" }}
                      title="Save"
                    >
                      Save
                    </button>
                  </>
                )}
                {secrets.aiApiKey !== null && (
                  <p style={{ marginTop: "6px", marginBottom: "6px" }}>
                    <label>Confirm password to replace:</label><br />
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Admin password"
                    />
                  </p>
                )}
              </p>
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
                <strong>Gmail address:</strong> {secrets.gmailAddress !== null ? secrets.gmailAddress : "(not set)"}<br />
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
