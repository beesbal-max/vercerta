// Build: nav-features-2026-12-23
import { useEffect, useState } from "react";
import { call } from "./api";

type User = { username: string; csrf: string };
type Entry = { ts: number; event: string; ip: string };
type SecretKey = "gmailAddress" | "gmailAppPassword" | "aiApiKey";
type SecretEntry = { key: string; configured: boolean };
type SessionEntry = { reference: number; created: number; last_seen: number };
type Employee = {
  id: number;
  username: string;
  full_name: string;
  role: string;
  is_active: boolean;
  created_at: number;
};
type OverviewMetrics = {
  backend: string;
  database: string;
  encryption: string;
  active_sessions: number;
  total_audit_events: number;
  events_last_24h: number;
  most_recent_event: { event: string | null; ts: number | null };
  configured_secret_count: number;
};
type NavItem = { id: string; label: string; hint?: string; planned?: boolean };

const NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "Overview" },
  { id: "employees", label: "Employees" },
  { id: "activity", label: "Employee Activity", planned: true },
  { id: "roles", label: "Roles & Permissions", planned: true },
  { id: "secrets", label: "Secrets & Integrations" },
  { id: "settings", label: "Settings" },
  { id: "system", label: "System Status", planned: true },
];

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
  const [nav, setNav] = useState<NavItem>("overview");
  const [metrics, setMetrics] = useState<OverviewMetrics | null>(null);
  const [sessions, setSessions] = useState<SessionEntry[]>([]);
  const [metricsLoading, setMetricsLoading] = useState(false);
  const [sessionsLoading, setSessionsLoading] = useState(false);
const [employees, setEmployees] = useState<Employee[]>([]);

  useEffect(() => {
    call("me").then(setUser).catch(() => {});
  }, []);

  useEffect(() => {
    if (user) call("audit").then((d) => setEntries(d.entries)).catch((e) => setMessage(e.message));
  }, [user]);

  useEffect(() => {
    if (user) call("secrets").then((d) => {
      // Initialize all secrets as not configured (null = input visible)
      const mapped: Record<SecretKey, string | null> = {
        gmailAddress: null,
        gmailAppPassword: null,
        aiApiKey: null,
      };
      // Update status based on backend response
      // Backend returns configured: True for any secret in DB
      // null means input visible/(not set), "(saved)" means configured and masked
      for (const s of d.secrets) {
        if (s.key in mapped) {
          if (s.configured) {
            mapped[s.key] = "(saved)";
          } else {
            mapped[s.key] = null;
          }
        }
      }
      setSecrets(mapped);
    }).catch((e) => setMessage(e.message));
  }, [user]);

  useEffect(() => {
    if (user) {
      setMetricsLoading(true);
      call("overview").then((d) => setMetrics(d)).catch((e) => setMessage(e.message)).finally(() => setMetricsLoading(false));
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      setSessionsLoading(true);
      call("sessions").then((d) => setSessions(d.sessions)).catch((e) => setMessage(e.message)).finally(() => setSessionsLoading(false));
    }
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
      setMetrics(null);
      setSessions([]);
      setNav("overview");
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

  const saveSecret = async (key: SecretKey, value: string) => {
    setSaving(true);
    try {
      const body: Record<string, unknown> = { key, value };
      if (secrets[key] === "(saved)") {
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

  const isPlanned = (item: NavItem) => !!item.planned;

  const overviewContent = (
    <>
      <h2>Overview</h2>
      <p style={{ fontSize: 14, color: "#666", marginBottom: 20 }}>
        Administrative dashboard summary. Session counts reflect active sessions only, not employee counts.
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 24 }}>
        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: 16 }}>
          <h3 style={{ margin: 0, fontSize: 12, textTransform: "uppercase", color: "#64748b", letterSpacing: "0.05em" }}>System status</h3>
          <p style={{ margin: 6, fontSize: 14, fontWeight: 600 }}>
            {metrics?.backend === "online" ? "● Online" : "● Offline"}
          </p>
          <p style={{ margin: 2, fontSize: 12, color: "#64748b" }}>Backend API</p>
        </div>
        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: 16 }}>
          <h3 style={{ margin: 0, fontSize: 12, textTransform: "uppercase", color: "#64748b", letterSpacing: "0.05em" }}>Database</h3>
          <p style={{ margin: 6, fontSize: 14, fontWeight: 600 }}>
            {metrics?.database === "healthy" ? "● Healthy" : "● Error"}
          </p>
          <p style={{ margin: 2, fontSize: 12, color: "#64748b" }}>SQLite storage</p>
        </div>
        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: 16 }}>
          <h3 style={{ margin: 0, fontSize: 12, textTransform: "uppercase", color: "#64748b", letterSpacing: "0.05em" }}>Active sessions</h3>
          <p style={{ margin: 6, fontSize: 14, fontWeight: 600 }}>
            {metrics?.active_sessions ?? 0}
          </p>
          <p style={{ margin: 2, fontSize: 12, color: "#64748b" }}>Sessions, not employees</p>
        </div>
        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: 16 }}>
          <h3 style={{ margin: 0, fontSize: 12, textTransform: "uppercase", color: "#64748b", letterSpacing: "0.05em" }}>Configured secrets</h3>
          <p style={{ margin: 6, fontSize: 14, fontWeight: 600 }}>
            {metrics?.configured_secret_count ?? 0}
          </p>
          <p style={{ margin: 2, fontSize: 12, color: "#64748b" }}>Key names only</p>
        </div>
      </div>

      <div style={{ marginBottom: 24 }}>
        <h3 style={{ marginBottom: 12, fontSize: 16, color: "#1e293b" }}>Active sessions</h3>
        <p style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>
          Sessions within 30-minute idle window and 8-hour maximum age. Session token hashes are never exposed.
        </p>
        <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", background: "#f1f5f9" }}>
                <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>ID</th>
                <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Created</th>
                <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Last seen</th>
              </tr>
            </thead>
            <tbody>
              {sessions.length === 0 ? (
                <tr>
                  <td style={{ padding: 16, color: "#94a3b8", textAlign: "center" }} colSpan={3}>No active sessions</td>
                </tr>
              ) : (
                sessions.map((s, i) => (
                  <tr key={s.reference} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={{ padding: 10, color: "#334155" }}>{s.reference}</td>
                    <td style={{ padding: 10, color: "#334155" }}>{new Date(s.created * 1000).toLocaleString()}</td>
                    <td style={{ padding: 10, color: "#334155" }}>{new Date(s.last_seen * 1000).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ marginBottom: 24 }}>
        <h3 style={{ marginBottom: 12, fontSize: 16, color: "#1e293b" }}>Recent activity</h3>
        <p style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>
          Attributable audit trail from backend audit log.
        </p>
        <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", background: "#f1f5f9" }}>
                <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Time</th>
                <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Event</th>
                <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>IP</th>
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 ? (
                <tr>
                  <td style={{ padding: 16, color: "#94a3b8", textAlign: "center" }} colSpan={3}>No recent activity</td>
                </tr>
              ) : (
                entries.slice(0, 10).map((e, i) => (
                  <tr key={i} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={{ padding: 10, color: "#334155" }}>{new Date(e.ts * 1000).toLocaleString()}</td>
                    <td style={{ padding: 10, color: "#334155" }}>{e.event}</td>
                    <td style={{ padding: 10, color: "#334155" }}>{e.ip}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ marginBottom: 24 }}>
        <h3 style={{ marginBottom: 12, fontSize: 16, color: "#1e293b" }}>System health</h3>
        <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: 16 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <tbody>
              <tr style={{ borderBottom: "1px solid #e2e8f0" }}>
                <td style={{ padding: 10, color: "#64748b" }}>Backend API</td>
                <td style={{ padding: 10, color: "#334155", fontWeight: 600 }}>
                  {metrics?.backend === "online" ? "● Online" : "● Offline"}
                </td>
              </tr>
              <tr style={{ borderBottom: "1px solid #e2e8f0" }}>
                <td style={{ padding: 10, color: "#64748b" }}>Database</td>
                <td style={{ padding: 10, color: "#334155", fontWeight: 600 }}>
                  {metrics?.database === "healthy" ? "● Healthy" : "● Error"}
                </td>
              </tr>
              <tr style={{ borderBottom: "1px solid #e2e8f0" }}>
                <td style={{ padding: 10, color: "#64748b" }}>Encryption</td>
                <td style={{ padding: 10, color: "#334155", fontWeight: 600 }}>
                  {metrics?.encryption === "configured" ? "● Configured" : "● Missing"}
                </td>
              </tr>
              <tr style={{ borderBottom: "1px solid #e2e8f0" }}>
                <td style={{ padding: 10, color: "#64748b" }}>Total audit events</td>
                <td style={{ padding: 10, color: "#334155", fontWeight: 600 }}>{metrics?.total_audit_events ?? 0}</td>
              </tr>
              <tr style={{ borderBottom: "1px solid #e2e8f0" }}>
                <td style={{ padding: 10, color: "#64748b" }}>Events (last 24h)</td>
                <td style={{ padding: 10, color: "#334155", fontWeight: 600 }}>{metrics?.events_last_24h ?? 0}</td>
              </tr>
              <tr>
                <td style={{ padding: 10, color: "#64748b" }}>Most recent event</td>
                <td style={{ padding: 10, color: "#334155", fontWeight: 600 }}>
                  {metrics?.most_recent_event.event ? `${metrics.most_recent_event.event} (${new Date(metrics.most_recent_event.ts * 1000).toLocaleString()})` : "—"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </>
  );

  return (
    <div style={{ display: "flex", height: "100vh", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <aside style={{ width: 260, background: "#1e293b", color: "#fff", display: "flex", flexDirection: "column" }}>
        <div style={{ padding: 20, borderBottom: "1px solid #334155" }}>
          <h1 style={{ margin: 0, fontSize: 18, fontWeight: 700, letterSpacing: "-0.02em" }}>VERCERTA</h1>
          <p style={{ margin: 4, fontSize: 11, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.05em" }}>Admin Dashboard</p>
        </div>
        <nav style={{ padding: 12, flex: 1, overflowY: "auto" }}>
          {NAV_ITEMS.map((item) => {
            const active = nav === item.id;
            const planned = item.planned;
            return (
              <div
                key={item.id}
                onClick={() => setNav(item.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === "Enter" && setNav(item.id)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: 10,
                  color: active ? "#fff" : planned ? "#64748b" : "#cbd5e1",
                  background: active ? "#334155" : "transparent",
                  borderRadius: 6,
                  marginBottom: 6,
                  cursor: planned ? "not-allowed" : "pointer",
                  userSelect: "none",
                  fontSize: 13,
                  fontWeight: active ? 600 : 400,
                }}
              >
                <span style={{ marginRight: 10 }}>{planned ? "○" : "●"}</span>
                {item.label}
                {planned && <span style={{ marginLeft: "auto", fontSize: 10 }}>(planned)</span>}
              </div>
            );
          })}
          <div style={{ marginTop: 20, paddingTop: 12, borderTop: "1px solid #334155" }}>
            <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 6 }}>{user?.username}</div>
            <div style={{ fontSize: 11, color: "#94a3b8" }}>Administrator</div>
            <button
              onClick={logout}
              style={{
                marginTop: 10,
                width: "100%",
                padding: 8,
                background: "transparent",
                border: "1px solid #475569",
                color: "#fff",
                borderRadius: 6,
                cursor: "pointer",
                fontSize: 12,
              }}
            >
              Log out
            </button>
          </div>
        </nav>
      </aside>
      <main style={{ flex: 1, background: "#f1f5f9", overflow: "auto", padding: 24 }}>
        <header style={{ marginBottom: 24, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 600, color: "#0f172a" }}>{nav.charAt(0).toUpperCase() + nav.slice(1)}</h1>
            <p style={{ margin: 2, fontSize: 13, color: "#64748b" }}>
              {nav === "overview" ? "Administrative dashboard summary. Session counts reflect active sessions only, not employee counts."
              : nav === "activity" ? "View and filter employee activity audit trail."
              : nav === "secrets" ? "Manage encrypted secrets and integration credentials."
              : nav === "settings" ? "Application configuration and administrative preferences."
              : "Section coming soon."}
            </p>
          </div>
        </header>

        {user ? (
          nav === "overview" ? overviewContent :
          nav === "activity" ? (
            <>
              <h2 style={{ fontSize: 18, fontWeight: 600, color: "#0f172a", marginBottom: 12 }}>Recent activity</h2>
              <p style={{ fontSize: 12, color: "#64748b", marginBottom: 12 }}>
                View and filter employee activity audit trail.
              </p>
              <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, overflow: "hidden" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ textAlign: "left", background: "#f1f5f9" }}>
                      <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Time</th>
                      <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Event</th>
                      <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>IP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.length === 0 ? (
                      <tr>
                        <td style={{ padding: 16, color: "#94a3b8", textAlign: "center" }} colSpan={3}>No recent activity</td>
                      </tr>
                    ) : (
                      entries.map((e, i) => (
                        <tr key={i} style={{ borderBottom: "1px solid #f1f5f9" }}>
                          <td style={{ padding: 10, color: "#334155" }}>{new Date(e.ts * 1000).toLocaleString()}</td>
                          <td style={{ padding: 10, color: "#334155" }}>{e.event}</td>
                          <td style={{ padding: 10, color: "#334155" }}>{e.ip}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) :
          nav === "secrets" ? (
            <>
              <h2 style={{ fontSize: 18, fontWeight: 600, color: "#0f172a", marginBottom: 12 }}>Dashboard secrets</h2>
              <p style={{ fontSize: 12, color: "#64748b", marginBottom: 12 }}>
                Values are encrypted with Fernet. Never stored in plaintext.
              </p>
              <p>
                <label style={{ display: "block", marginBottom: 6, fontSize: 13 }}>Gmail address</label><br />
                {secrets.gmailAddress !== null ? (
                  <span>
                    <span style={{ color: "green" }}>{secrets.gmailAddress}</span>
                    <button
                      onClick={() => saveSecret("gmailAddress", "")}
                      style={{ marginLeft: 8, background: "none", border: "none", color: "#64748b", cursor: "pointer" }}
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
                      style={{ padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                    />
                    <button
                      onClick={() => saveSecret("gmailAddress", secrets.gmailAddress || "")}
                      style={{ marginLeft: 8, padding: 6, background: "#3b82f6", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer" }}
                      title="Save"
                    >
                      Save
                    </button>
                  </>
                )}
              </p>
              <p>
                <label style={{ display: "block", marginBottom: 6, fontSize: 13 }}>Gmail app password</label><br />
                {secrets.gmailAppPassword !== null ? (
                  <span>
                    <span style={{ color: "green" }}>{secrets.gmailAppPassword}</span>
                    <button
                      onClick={() => saveSecret("gmailAppPassword", "")}
                      style={{ marginLeft: 8, background: "none", border: "none", color: "#64748b", cursor: "pointer" }}
                      title="Clear"
                    >
                      ×
                    </button>
                  </span>
                ) : (
                  <>
                    <input
                      type="password"
                      autocomplete="new-password"
                      value=""
                      onChange={(e) => setSecrets({ ...secrets, gmailAppPassword: e.target.value })}
                      placeholder="Enter app password"
                      style={{ padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                    />
                    <button
                      onClick={() => saveSecret("gmailAppPassword", secrets.gmailAppPassword || "")}
                      style={{ marginLeft: 8, padding: 6, background: "#3b82f6", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer" }}
                      title="Save"
                    >
                      Save
                    </button>
                  </>
                )}
                {secrets.gmailAppPassword !== null && (
                  <>
                    <p style={{ marginTop: 6, marginBottom: 6, fontSize: 13 }}>
                      <label style={{ display: "block", marginBottom: 4 }}>Confirm password to replace:</label>
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Admin password"
                        style={{ padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                      />
                    </p>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        onClick={testImap}
                        disabled={saving}
                        style={{ marginRight: 8, padding: 6, background: "#3b82f6", color: "#fff", border: "none", borderRadius: 4, cursor: saving ? "not-allowed" : "pointer" }}
                      >
                        Test IMAP
                      </button>
                      <button
                        onClick={testSmtp}
                        disabled={saving}
                        style={{ padding: 6, background: "#3b82f6", color: "#fff", border: "none", borderRadius: 4, cursor: saving ? "not-allowed" : "pointer" }}
                      >
                        Test SMTP
                      </button>
                    </div>
                    {testResults.imap && (
                      <p
                        style={{
                          marginTop: 6,
                          color: testResults.imap.success ? "#16a34a" : "#dc2626",
                          fontSize: 12,
                        }}
                      >
                        IMAP: {testResults.imap.message}
                      </p>
                    )}
                    {testResults.smtp && (
                      <p
                        style={{
                          marginTop: 6,
                          color: testResults.smtp.success ? "#16a34a" : "#dc2626",
                          fontSize: 12,
                        }}
                      >
                        SMTP: {testResults.smtp.message}
                      </p>
                    )}
                  </>
                )}
              </p>
              <p>
                <label style={{ display: "block", marginBottom: 6, fontSize: 13 }}>AI API key</label><br />
                {secrets.aiApiKey !== null ? (
                  <span>
                    <span style={{ color: "green" }}>{secrets.aiApiKey}</span>
                    <button
                      onClick={() => saveSecret("aiApiKey", "")}
                      style={{ marginLeft: 8, background: "none", border: "none", color: "#64748b", cursor: "pointer" }}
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
                      style={{ padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                    />
                    <button
                      onClick={() => saveSecret("aiApiKey", secrets.aiApiKey || "")}
                      style={{ marginLeft: 8, padding: 6, background: "#3b82f6", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer" }}
                      title="Save"
                    >
                      Save
                    </button>
                  </>
                )}
                {secrets.aiApiKey !== null && (
                  <p style={{ marginTop: 6, marginBottom: 6, fontSize: 13 }}>
                    <label style={{ display: "block", marginBottom: 4 }}>Confirm password to replace:</label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Admin password"
                      style={{ padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                    />
                  </p>
                )}
              </p>
              {saving && <p style={{ fontSize: 12, color: "#64748b" }}>Saving secret&hellip;</p>}
            </>
          ) :
          nav === "settings" ? (
            <>
              <h2 style={{ fontSize: 18, fontWeight: 600, color: "#0f172a", marginBottom: 12 }}>Settings</h2>
              <p style={{ fontSize: 12, color: "#64748b", marginBottom: 12 }}>
                The Settings page displays and manages encrypted secrets stored in the backend. Secrets are encrypted at rest using Fernet encryption and are accessible only to the authenticated administrator.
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
          ) : nav === "employees" ? (
            <>
              <h2 style={{ fontSize: 18, fontWeight: 600, color: "#0f172a", marginBottom: 12 }}>Manage Employees</h2>
              <p style={{ fontSize: 12, color: "#64748b", marginBottom: 12 }}>
                Administer employee accounts, roles, and permissions.
              </p>
              <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, padding: 24, maxHeight: 400, overflow: "auto" }}>
                {employees.length === 0 ? (
                  <p style={{ margin: 8, color: "#64748b" }}>No employees yet. <a href="#/" style={{ color: "#3b82f6" }}>Add your first employee</a> using the admin login.</p>
                ) : (
                  <div style={{ marginBottom: 24 }}>
                    <h3 style={{ fontSize: 14, fontWeight: 600, color: "#0f172a", marginBottom: 8 }}>Employee List</h3>
                    <div style={{ marginBottom: 12 }}>
                      <input
                        type="text"
                        placeholder="Search employees..."
                        style={{
                          padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13,
                          width: "500px", marginRight: 8
                        }}
                      />
                      <select
                        style={{
                          padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13,
                          width: "200px", marginRight: 8
                        }}
                      >
                        <option value="all">All</option>
                        <option value="active">Active only</option>
                        <option value="inactive">Inactive only</option>
                      </select>
                    </div>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                      <thead>
                        <tr style={{ textAlign: "left", background: "#f1f5f9" }}>
                          <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Name</th>
                          <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Role</th>
                          <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Status</th>
                          <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {employees.map((emp, i) => (
                          <tr key={i} style={{ borderBottom: "1px solid #f1f5f9" }}>
                            <td style={{ padding: 10, color: "#334155" }}>
                              <strong>{emp.full_name || emp.username}</strong>{' '}
                              {emp.is_active && <span style={{ color: "#10b981", fontSize: 12, marginLeft: 4 }}>Active</span>}
                              {!emp.is_active && <span style={{ color: "#f87171", fontSize: 12, marginLeft: 4 }}>Inactive</span>}
                            </td>
                            <td style={{ padding: 10, color: "#334155" }}>{emp.role}</td>
                            <td style={{ padding: 10, color: "#334155" }}>
                              {emp.is_active ? 'Online' : 'Offline'}
                            </td>
                            <td style={{ padding: 10, color: "#334155" }}>
                              <div style={{ display: "flex", gap: 4 }}>
                                <button
                                  onClick={() => window.open(`/edit-employee/${emp.id}`, '_blank')}
                                  style={{ padding: 4, background: "#6b7280", color: "#fff", border: "none", borderRadius: 4, fontSize: 12, cursor: "pointer" }}
                                  title="Edit"
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={() => window.open(`/revoke-sessions/${emp.id}`, '_blank')}
                                  style={{ padding: 4, background: "#ef4444", color: "#fff", border: "none", borderRadius: 4, fontSize: 12, cursor: "pointer" }}
                                  title="Revoke Sessions"
                                >
                                  Revoke
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div style={{ marginTop: 24, paddingTop: 12, borderTop: "1px solid #e2e8f0" }}>
                  <h3 style={{ fontSize: 14, fontWeight: 600, color: "#0f172a", marginBottom: 8 }}>Add New Employee</h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const formData = new FormData(form);
                      const data = Object.fromEntries(formData.entries());
                      // TODO: Call API to create employee
                      alert(`Employee ${data.username} would be created`);
                      form.reset();
                    }}
                  >
                    <div style={{ marginBottom: 12 }}>
                      <label style={{ display: "block", marginBottom: 4, fontSize: 13 }}>Username</label>
                      <input
                        type="text"
                        required
                        placeholder="username"
                        style={{ padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13, width: "100%" }}
                      />
                    </div>
                    <div style={{ marginBottom: 12 }}>
                      <label style={{ display: "block", marginBottom: 4, fontSize: 13 }}>Full Name</label>
                      <input
                        type="text"
                        placeholder="Full name"
                        style={{ padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13, width: "100%" }}
                      />
                    </div>
                    <div style={{ marginBottom: 12 }}>
                      <label style={{ display: "block", marginBottom: 4, fontSize: 13 }}>Role</label>
                      <select
                        style={{ padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13, width: "100%" }}
                      >
                        <option value="employee">employee</option>
                        <option value="manager">manager</option>
                      </select>
                    </div>
                    <div style={{ marginBottom: 12, display: "flex", justifyContent: "flex-end" }}>
                      <button
                        type="submit"
                        style={{
                          marginLeft: 8, padding: 6, background: "#3b82f6", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 13
                        }}
                      >
                        Create Employee
                      </button>
                      <button
                        type="button"
                        style={{
                          padding: 6, background: "#6b7280", color: "#fff", border: "none", borderRadius: 4, fontSize: 13, cursor: "pointer"
                        }}
                        onClick={form.reset}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </>
          ) : (
            <>
              <div style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 8, padding: 24, textAlign: "center" }}>
                <p style={{ color: "#64748b", margin: 0, fontSize: 14 }}>{nav.charAt(0).toUpperCase() + nav.slice(1)} section coming soon.</p>
              </div>
            </>
          )
        ) : (
          <>
            <div style={{ maxWidth: 400, margin: "0 auto", paddingTop: 60 }}>
              {field("username", "Username")}
              {field("password", "Password", "password")}
              <button onClick={login} style={{ marginTop: 12, padding: 8, background: "#3b82f6", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 14, width: "100%" }}>
                Log in
              </button>
            </div>
          </>
        )}
        {message && <p role="alert" style={{ marginTop: 12, color: "#dc2626", fontSize: 13 }}>{message}</p>}
      </main>
    </div>
  );
}

export default App;