// Build: nav-features-2026-12-23
import { useEffect, useState } from "react";
import { call, setCsrfToken, listEmailAccounts, createEmailAccount, updateEmailAccount, deleteEmailAccount, testImapForAccount, testSmtpForAccount, listAiProviders, createAiProvider, updateAiProvider, deleteAiProvider, getSecretsDashboard } from "./api";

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

type EmailAccount = {
  id: number;
  name: string;
  email_address: string;
  imap_hostname: string;
  imap_port: number;
  imap_security: string;
  smtp_hostname: string;
  smtp_port: number;
  smtp_security: string;
  app_password_encrypted: string;
  is_active: boolean;
  imap_status: string;
  smtp_status: string;
  last_tested: number | null;
};

type AIProvider = {
  id: number;
  name: string;
  provider: string;
  model: string | null;
  api_endpoint: string | null;
  api_key_configured: boolean;
  connection_status: string;
  last_tested: number | null;
  is_active: boolean;
  created_at: number;
};

type DashboardSummary = {
  emailAccounts: { total: number; configured: number; working: number; failing: number; untested: number };
  aiProviders: { total: number; configured: number; working: number; failing: number; untested: number };
  missingConfigs: string[];
};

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

  // Secrets & Integrations state
  const [emailAccounts, setEmailAccounts] = useState<EmailAccount[]>([]);
  const [aiProviders, setAiProviders] = useState<AIProvider[]>([]);
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [secretsLoading, setSecretsLoading] = useState(false);

  // Modal state
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [showAddProvider, setShowAddProvider] = useState(false);
  const [editingAccount, setEditingAccount] = useState<EmailAccount | null>(null);
  const [editingProvider, setEditingProvider] = useState<AIProvider | null>(null);
  const [deletingAccountId, setDeletingAccountId] = useState<number | null>(null);
  const [deletingProviderId, setDeletingProviderId] = useState<number | null>(null);

  // Form state
  const [accountForm, setAccountForm] = useState({
    name: "", email_address: "", imap_hostname: "imap.gmail.com", imap_port: 993,
    imap_security: "SSL", smtp_hostname: "smtp.gmail.com", smtp_port: 465,
    smtp_security: "SSL", app_password: "",
  });
  const [providerForm, setProviderForm] = useState({
    name: "", provider: "ollama", model: "", api_endpoint: "", api_key: "",
  });

  useEffect(() => {
    call("me").then((d) => {
      if (d && d.username) {
        setUser(d);
        setCsrfToken(d.csrf);
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (user) call("audit").then((d) => setEntries(d.entries || [])).catch((e) => setMessage(e.message));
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
  }, []);

  useEffect(() => {
    if (user) {
      setMetricsLoading(true);
      call("overview").then((d) => setMetrics(d)).catch((e) => setMessage(e.message)).finally(() => setMetricsLoading(false));
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      setSessionsLoading(true);
      call("sessions").then((d) => setSessions(d.sessions || [])).catch((e) => setMessage(e.message)).finally(() => setSessionsLoading(false));
    }
  }, [user]);

  useEffect(() => {
    if (user && nav === "secrets") {
      setSecretsLoading(true);
      Promise.all([
        listEmailAccounts().then((d: any) => setEmailAccounts(d.email_accounts || [])).catch(() => setEmailAccounts([])),
        listAiProviders().then((d: any) => setAiProviders(d.providers || [])).catch(() => setAiProviders([])),
        getSecretsDashboard().then((d: any) => setDashboard(d)).catch(() => setDashboard(null)),
      ]).finally(() => setSecretsLoading(false));
    }
  }, [user, nav]);

  const login = async () => {
    setMessage("");
    try {
      const userData = await call("login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      setUser(userData);
      setCsrfToken(userData.csrf);
      setForm({ username: "", password: "" });
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  const logout = async () => {
    try {
      await call("logout", { method: "POST", headers: { "x-csrf-token": user!.csrf } });
      setCsrfToken(null);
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

  // --- Secrets & Integrations helper functions ---

  const refreshSecretsData = async () => {
    setSecretsLoading(true);
    try {
      const [e, a, d] = await Promise.all([
        listEmailAccounts(),
        listAiProviders(),
        getSecretsDashboard(),
      ]);
      setEmailAccounts(e.email_accounts || []);
      setAiProviders(a.providers || []);
      setDashboard(d);
    } catch (e) {
      setMessage("Failed to load secrets data: " + (e as Error).message);
    } finally {
      setSecretsLoading(false);
    }
  };

  const testAccountImap = async (accountId: number) => {
    setSaving(true);
    try {
      const result = await testImapForAccount(accountId);
      setMessage(result.success ? "IMAP test successful" : "IMAP test failed: " + result.message);
      await refreshSecretsData();
    } catch (e) {
      setMessage("IMAP test failed: " + (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const testAccountSmtp = async (accountId: number) => {
    setSaving(true);
    try {
      const result = await testSmtpForAccount(accountId);
      setMessage(result.success ? "SMTP test successful" : "SMTP test failed: " + result.message);
      await refreshSecretsData();
    } catch (e) {
      setMessage("SMTP test failed: " + (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const testProviderConnection = async (providerId: number) => {
    setSaving(true);
    try {
      // Test via the legacy endpoint using provider name/model
      const provider = aiProviders.find(p => p.id === providerId);
      if (!provider) throw new Error("Provider not found");
      const result = await testAiConnection(provider.provider, provider.model || "");
      setMessage(result.success ? "Connection test successful" : "Connection test failed: " + result.message);
      await refreshSecretsData();
    } catch (e) {
      setMessage("Connection test failed: " + (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const saveAccount = async () => {
    setSaving(true);
    try {
      if (editingAccount) {
        const updates: any = { ...accountForm };
        if (updates.app_password === "") delete updates.app_password;
        await updateEmailAccount(editingAccount.id, updates);
        setMessage("Email account updated");
      } else {
        await createEmailAccount(accountForm);
        setMessage("Email account created");
      }
      setShowAddAccount(false);
      setEditingAccount(null);
      setAccountForm({
        name: "", email_address: "", imap_hostname: "imap.gmail.com", imap_port: 993,
        imap_security: "SSL", smtp_hostname: "smtp.gmail.com", smtp_port: 465,
        smtp_security: "SSL", app_password: "",
      });
      await refreshSecretsData();
    } catch (e) {
      setMessage("Save failed: " + (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const saveProvider = async () => {
    setSaving(true);
    try {
      if (editingProvider) {
        const updates: any = { ...providerForm };
        if (updates.api_key === "") delete updates.api_key;
        await updateAiProvider(editingProvider.id, updates);
        setMessage("AI provider updated");
      } else {
        await createAiProvider(providerForm);
        setMessage("AI provider created");
      }
      setShowAddProvider(false);
      setEditingProvider(null);
      setProviderForm({ name: "", provider: "ollama", model: "", api_endpoint: "", api_key: "" });
      await refreshSecretsData();
    } catch (e) {
      setMessage("Save failed: " + (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteAccount = (id: number) => {
    setDeletingAccountId(id);
  };

  const cancelDeleteAccount = () => {
    setDeletingAccountId(null);
  };

  const deleteAccountConfirmed = async () => {
    if (deletingAccountId === null) return;
    setSaving(true);
    try {
      await deleteEmailAccount(deletingAccountId);
      setMessage("Email account deleted");
      setDeletingAccountId(null);
      await refreshSecretsData();
    } catch (e) {
      setMessage("Delete failed: " + (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteProvider = (id: number) => {
    setDeletingProviderId(id);
  };

  const cancelDeleteProvider = () => {
    setDeletingProviderId(null);
  };

  const deleteProviderConfirmed = async () => {
    if (deletingProviderId === null) return;
    setSaving(true);
    try {
      await deleteAiProvider(deletingProviderId);
      setMessage("AI provider deleted");
      setDeletingProviderId(null);
      await refreshSecretsData();
    } catch (e) {
      setMessage("Delete failed: " + (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const statusBadge = (status: string) => {
    const color = status === "working" ? "#16a34a" : status === "failing" ? "#dc2626" : "#64748b";
    const label = status === "working" ? "Working" : status === "failing" ? "Failing" : "Untested";
    return (
      <span style={{ display: "inline-block", padding: "2px 8px", borderRadius: 12, fontSize: 11, fontWeight: 600, color: "#fff", background: color }}>
        {label}
      </span>
    );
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
              {secretsLoading ? (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "60vh" }}>
                  <p style={{ color: "#64748b", fontSize: 13 }}>Loading Secrets &amp; Integrations…</p>
                </div>
              ) : (
                <>
                  <h2 style={{ fontSize: 18, fontWeight: 600, color: "#0f172a", marginBottom: 12 }}>Secrets &amp; Integrations</h2>
                  <p style={{ fontSize: 12, color: "#64748b", marginBottom: 20 }}>
                    Manage encrypted email accounts, AI providers, and their connection statuses. All credentials are encrypted at rest with Fernet.
                  </p>

                  {/* Dashboard Summary */}
                  {dashboard && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16, marginBottom: 30 }}>
                      <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, padding: 16 }}>
                        <h3 style={{ margin: 0, fontSize: 12, textTransform: "uppercase", color: "#64748b", letterSpacing: "0.05em" }}>Email Accounts</h3>
                        <p style={{ margin: 6, fontSize: 20, fontWeight: 700, color: "#0f172a" }}>{dashboard.emailAccounts.total}</p>
                        <p style={{ margin: 2, fontSize: 12, color: "#64748b" }}>
                          {dashboard.emailAccounts.working} working • {dashboard.emailAccounts.failing} failing • {dashboard.emailAccounts.untested} untested
                        </p>
                      </div>
                      <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, padding: 16 }}>
                        <h3 style={{ margin: 0, fontSize: 12, textTransform: "uppercase", color: "#64748b", letterSpacing: "0.05em" }}>AI Providers</h3>
                        <p style={{ margin: 6, fontSize: 20, fontWeight: 700, color: "#0f172a" }}>{dashboard.aiProviders.total}</p>
                        <p style={{ margin: 2, fontSize: 12, color: "#64748b" }}>
                          {dashboard.aiProviders.working} working • {dashboard.aiProviders.failing} failing • {dashboard.aiProviders.untested} untested
                        </p>
                      </div>
                      {dashboard.missingConfigs.length > 0 && (
                        <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, padding: 16 }}>
                          <h3 style={{ margin: 0, fontSize: 12, textTransform: "uppercase", color: "#dc2626", letterSpacing: "0.05em" }}>Missing Configuration</h3>
                          <p style={{ margin: 6, fontSize: 13, color: "#dc2626" }}>{dashboard.missingConfigs.join(", ")} not configured</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Email Accounts Section */}
                  <div style={{ marginBottom: 40 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: "#0f172a" }}>Email Accounts</h3>
                      <button
                        onClick={() => { setShowAddAccount(true); setEditingAccount(null); setAccountForm({ name: "", email_address: "", imap_hostname: "imap.gmail.com", imap_port: 993, imap_security: "SSL", smtp_hostname: "smtp.gmail.com", smtp_port: 465, smtp_security: "SSL", app_password: "" }); }}
                        style={{ padding: "6px 14px", background: "#3b82f6", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 13 }}
                      >
                        Add Account
                      </button>
                    </div>
                    {emailAccounts.length === 0 ? (
                      <p style={{ color: "#64748b", fontSize: 13 }}>No email accounts configured.</p>
                    ) : (
                      <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, overflow: "hidden" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                          <thead>
                            <tr style={{ textAlign: "left", background: "#f1f5f9" }}>
                              <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Account</th>
                              <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>IMAP</th>
                              <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>SMTP</th>
                              <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Configuration</th>
                              <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Credentials</th>
                              <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {emailAccounts.map((acc) => (
                              <tr key={acc.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                                <td style={{ padding: 10, color: "#334155" }}>
                                  <strong>{acc.name}</strong><br />
                                  <span style={{ fontSize: 12, color: "#64748b" }}>{acc.email_address}</span>
                                </td>
                                <td style={{ padding: 10, color: "#334155" }}>{statusBadge(acc.imap_status)}</td>
                                <td style={{ padding: 10, color: "#334155" }}>{statusBadge(acc.smtp_status)}</td>
                                <td style={{ padding: 10, color: "#334155", fontSize: 12 }}>
                                  {acc.imap_hostname}:{acc.imap_port} ({acc.imap_security})<br />
                                  {acc.smtp_hostname}:{acc.smtp_port} ({acc.smtp_security})
                                </td>
                                <td style={{ padding: 10, color: "#334155", fontSize: 12 }}>
                                  {acc.app_password_encrypted ? "● Configured" : "○ Not set"}
                                </td>
                                <td style={{ padding: 10, color: "#334155" }}>
                                  <div style={{ display: "flex", gap: 4 }}>
                                    <button
                                      onClick={() => testAccountImap(acc.id)}
                                      disabled={saving}
                                      style={{ padding: "4px 8px", background: "#6b7280", color: "#fff", border: "none", borderRadius: 4, cursor: saving ? "not-allowed" : "pointer", fontSize: 11 }}
                                      title="Test IMAP"
                                    >
                                      IMAP
                                    </button>
                                    <button
                                      onClick={() => testAccountSmtp(acc.id)}
                                      disabled={saving}
                                      style={{ padding: "4px 8px", background: "#6b7280", color: "#fff", border: "none", borderRadius: 4, cursor: saving ? "not-allowed" : "pointer", fontSize: 11 }}
                                      title="Test SMTP"
                                    >
                                      SMTP
                                    </button>
                                    <button
                                      onClick={() => { setEditingAccount(acc); setAccountForm({ name: acc.name, email_address: acc.email_address, imap_hostname: acc.imap_hostname, imap_port: acc.imap_port, imap_security: acc.imap_security, smtp_hostname: acc.smtp_hostname, smtp_port: acc.smtp_port, smtp_security: acc.smtp_security, app_password: "" }); setShowAddAccount(true); }}
                                      style={{ padding: "4px 8px", background: "#3b82f6", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 11 }}
                                      title="Edit"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      onClick={() => confirmDeleteAccount(acc.id)}
                                      style={{ padding: "4px 8px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 11 }}
                                      title="Remove"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* AI Providers Section */}
                  <div style={{ marginBottom: 40 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: "#0f172a" }}>AI Providers</h3>
                      <button
                        onClick={() => { setShowAddProvider(true); setEditingProvider(null); setProviderForm({ name: "", provider: "ollama", model: "", api_endpoint: "", api_key: "" }); }}
                        style={{ padding: "6px 14px", background: "#3b82f6", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 13 }}
                      >
                        Add Provider
                      </button>
                    </div>
                    {aiProviders.length === 0 ? (
                      <p style={{ color: "#64748b", fontSize: 13 }}>No AI providers configured.</p>
                    ) : (
                      <div style={{ background: "#ffffff", border: "1px solid #e2e8f0", borderRadius: 8, overflow: "hidden" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                          <thead>
                            <tr style={{ textAlign: "left", background: "#f1f5f9" }}>
                              <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Provider</th>
                              <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Model</th>
                              <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>API Key</th>
                              <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Connection</th>
                              <th style={{ padding: 10, color: "#64748b", fontWeight: 600, fontSize: 11, textTransform: "uppercase" }}>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {aiProviders.map((prov) => (
                              <tr key={prov.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                                <td style={{ padding: 10, color: "#334155" }}>
                                  <strong>{prov.name}</strong><br />
                                  <span style={{ fontSize: 12, color: "#64748b" }}>{prov.provider}</span>
                                </td>
                                <td style={{ padding: 10, color: "#334155", fontSize: 12 }}>{prov.model || "—"}</td>
                                <td style={{ padding: 10, color: "#334155", fontSize: 12 }}>
                                  {prov.api_key_configured ? "● Configured" : "○ Not set"}
                                </td>
                                <td style={{ padding: 10, color: "#334155" }}>{statusBadge(prov.connection_status)}</td>
                                <td style={{ padding: 10, color: "#334155" }}>
                                  <div style={{ display: "flex", gap: 4 }}>
                                    <button
                                      onClick={() => testProviderConnection(prov.id)}
                                      disabled={saving}
                                      style={{ padding: "4px 8px", background: "#6b7280", color: "#fff", border: "none", borderRadius: 4, cursor: saving ? "not-allowed" : "pointer", fontSize: 11 }}
                                      title="Test Connection"
                                    >
                                      Test
                                    </button>
                                    <button
                                      onClick={() => { setEditingProvider(prov); setProviderForm({ name: prov.name, provider: prov.provider, model: prov.model || "", api_endpoint: prov.api_endpoint || "", api_key: "" }); setShowAddProvider(true); }}
                                      style={{ padding: "4px 8px", background: "#3b82f6", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 11 }}
                                      title="Edit"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      onClick={() => confirmDeleteProvider(prov.id)}
                                      style={{ padding: "4px 8px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 11 }}
                                      title="Remove"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Add/Edit Email Account Modal */}
                  {showAddAccount && (
                    <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.4)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <div style={{ background: "#fff", borderRadius: 8, padding: 24, minWidth: 420, maxWidth: "90vw", maxHeight: "90vh", overflow: "auto" }}>
                        <h3 style={{ margin: "0 0 16px 0", fontSize: 16, fontWeight: 600, color: "#0f172a" }}>{editingAccount ? "Edit Email Account" : "Add Email Account"}</h3>
                        <form onSubmit={(e) => { e.preventDefault(); saveAccount(); }} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                          <div>
                            <label style={{ display: "block", marginBottom: 4, fontSize: 12, fontWeight: 600, color: "#334155" }}>Account Name</label>
                            <input
                              type="text"
                              value={accountForm.name}
                              onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })}
                              placeholder="e.g. Gmail"
                              style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                              required
                            />
                          </div>
                          <div>
                            <label style={{ display: "block", marginBottom: 4, fontSize: 12, fontWeight: 600, color: "#334155" }}>Email Address</label>
                            <input
                              type="email"
                              value={accountForm.email_address}
                              onChange={(e) => setAccountForm({ ...accountForm, email_address: e.target.value })}
                              placeholder="user@gmail.com"
                              style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                              required
                            />
                          </div>
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                            <div>
                              <label style={{ display: "block", marginBottom: 4, fontSize: 12, fontWeight: 600, color: "#334155" }}>IMAP Host</label>
                              <input
                                type="text"
                                value={accountForm.imap_hostname}
                                onChange={(e) => setAccountForm({ ...accountForm, imap_hostname: e.target.value })}
                                placeholder="imap.gmail.com"
                                style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                                required
                              />
                            </div>
                            <div>
                              <label style={{ display: "block", marginBottom: 4, fontSize: 12, fontWeight: 600, color: "#334155" }}>IMAP Port</label>
                              <input
                                type="number"
                                value={accountForm.imap_port}
                                onChange={(e) => setAccountForm({ ...accountForm, imap_port: parseInt(e.target.value) || 993 })}
                                placeholder="993"
                                style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                                required
                              />
                            </div>
                          </div>
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                            <div>
                              <label style={{ display: "block", marginBottom: 4, fontSize: 12, fontWeight: 600, color: "#334155" }}>SMTP Host</label>
                              <input
                                type="text"
                                value={accountForm.smtp_hostname}
                                onChange={(e) => setAccountForm({ ...accountForm, smtp_hostname: e.target.value })}
                                placeholder="smtp.gmail.com"
                                style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                                required
                              />
                            </div>
                            <div>
                              <label style={{ display: "block", marginBottom: 4, fontSize: 12, fontWeight: 600, color: "#334155" }}>SMTP Port</label>
                              <input
                                type="number"
                                value={accountForm.smtp_port}
                                onChange={(e) => setAccountForm({ ...accountForm, smtp_port: parseInt(e.target.value) || 465 })}
                                placeholder="465"
                                style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                                required
                              />
                            </div>
                          </div>
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                            <div>
                              <label style={{ display: "block", marginBottom: 4, fontSize: 12, fontWeight: 600, color: "#334155" }}>IMAP Security</label>
                              <select
                                value={accountForm.imap_security}
                                onChange={(e) => setAccountForm({ ...accountForm, imap_security: e.target.value })}
                                style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                              >
                                <option value="SSL">SSL</option>
                                <option value="STARTTLS">STARTTLS</option>
                              </select>
                            </div>
                            <div>
                              <label style={{ display: "block", marginBottom: 4, fontSize: 12, fontWeight: 600, color: "#334155" }}>SMTP Security</label>
                              <select
                                value={accountForm.smtp_security}
                                onChange={(e) => setAccountForm({ ...accountForm, smtp_security: e.target.value })}
                                style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                              >
                                <option value="SSL">SSL</option>
                                <option value="STARTTLS">STARTTLS</option>
                              </select>
                            </div>
                          </div>
                          <div>
                            <label style={{ display: "block", marginBottom: 4, fontSize: 12, fontWeight: 600, color: "#334155" }}>App Password</label>
                            <input
                              type="password"
                              value={accountForm.app_password}
                              onChange={(e) => setAccountForm({ ...accountForm, app_password: e.target.value })}
                              placeholder={editingAccount ? "Leave blank to keep existing" : "Enter app password"}
                              style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                            />
                            {editingAccount && <p style={{ margin: "2px 0 0 0", fontSize: 11, color: "#64748b" }}>Leave blank to keep existing credentials.</p>}
                          </div>
                          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
                            <button
                              type="button"
                              onClick={() => { setShowAddAccount(false); setEditingAccount(null); }}
                              style={{ padding: "6px 12px", background: "#6b7280", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 13 }}
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={saving}
                              style={{ padding: "6px 12px", background: "#3b82f6", color: "#fff", border: "none", borderRadius: 4, cursor: saving ? "not-allowed" : "pointer", fontSize: 13 }}
                            >
                              {saving ? "Saving…" : editingAccount ? "Update" : "Create"}
                            </button>
                          </div>
                        </form>
                      </div>
                    </div>
                  )}

                  {/* Add/Edit AI Provider Modal */}
                  {showAddProvider && (
                    <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.4)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <div style={{ background: "#fff", borderRadius: 8, padding: 24, minWidth: 420, maxWidth: "90vw", maxHeight: "90vh", overflow: "auto" }}>
                        <h3 style={{ margin: "0 0 16px 0", fontSize: 16, fontWeight: 600, color: "#0f172a" }}>{editingProvider ? "Edit AI Provider" : "Add AI Provider"}</h3>
                        <form onSubmit={(e) => { e.preventDefault(); saveProvider(); }} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                          <div>
                            <label style={{ display: "block", marginBottom: 4, fontSize: 12, fontWeight: 600, color: "#334155" }}>Provider Name</label>
                            <input
                              type="text"
                              value={providerForm.name}
                              onChange={(e) => setProviderForm({ ...providerForm, name: e.target.value })}
                              placeholder="e.g. Ollama Local"
                              style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                              required
                            />
                          </div>
                          <div>
                            <label style={{ display: "block", marginBottom: 4, fontSize: 12, fontWeight: 600, color: "#334155" }}>Provider Type</label>
                            <select
                              value={providerForm.provider}
                              onChange={(e) => setProviderForm({ ...providerForm, provider: e.target.value })}
                              style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                              required
                            >
                              <option value="ollama">Ollama</option>
                              <option value="freellmapi">FreeLLMAPI</option>
                            </select>
                          </div>
                          <div>
                            <label style={{ display: "block", marginBottom: 4, fontSize: 12, fontWeight: 600, color: "#334155" }}>Model</label>
                            <input
                              type="text"
                              value={providerForm.model}
                              onChange={(e) => setProviderForm({ ...providerForm, model: e.target.value })}
                              placeholder="e.g. llama3.2"
                              style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                            />
                          </div>
                          <div>
                            <label style={{ display: "block", marginBottom: 4, fontSize: 12, fontWeight: 600, color: "#334155" }}>API Endpoint</label>
                            <input
                              type="text"
                              value={providerForm.api_endpoint}
                              onChange={(e) => setProviderForm({ ...providerForm, api_endpoint: e.target.value })}
                              placeholder="e.g. http://localhost:11434"
                              style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                            />
                          </div>
                          <div>
                            <label style={{ display: "block", marginBottom: 4, fontSize: 12, fontWeight: 600, color: "#334155" }}>API Key</label>
                            <input
                              type="password"
                              value={providerForm.api_key}
                              onChange={(e) => setProviderForm({ ...providerForm, api_key: e.target.value })}
                              placeholder={editingProvider ? "Leave blank to keep existing" : "Enter API key"}
                              style={{ width: "100%", padding: 6, border: "1px solid #cbd5e1", borderRadius: 4, fontSize: 13 }}
                            />
                            {editingProvider && <p style={{ margin: "2px 0 0 0", fontSize: 11, color: "#64748b" }}>Leave blank to keep existing credentials.</p>}
                          </div>
                          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
                            <button
                              type="button"
                              onClick={() => { setShowAddProvider(false); setEditingProvider(null); }}
                              style={{ padding: "6px 12px", background: "#6b7280", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 13 }}
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={saving}
                              style={{ padding: "6px 12px", background: "#3b82f6", color: "#fff", border: "none", borderRadius: 4, cursor: saving ? "not-allowed" : "pointer", fontSize: 13 }}
                            >
                              {saving ? "Saving…" : editingProvider ? "Update" : "Create"}
                            </button>
                          </div>
                        </form>
                      </div>
                    </div>
                  )}

                  {/* Delete Account Confirmation */}
                  {deletingAccountId !== null && (
                    <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.4)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <div style={{ background: "#fff", borderRadius: 8, padding: 24, minWidth: 360 }}>
                        <h3 style={{ margin: "0 0 12px 0", fontSize: 16, fontWeight: 600, color: "#0f172a" }}>Remove Email Account?</h3>
                        <p style={{ margin: "0 0 20px 0", fontSize: 13, color: "#334155" }}>This action cannot be undone. The account and its credentials will be permanently deleted.</p>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                          <button
                            onClick={cancelDeleteAccount}
                            style={{ padding: "6px 12px", background: "#6b7280", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 13 }}
                          >
                            Cancel
                          </button>
                          <button
                            onClick={deleteAccountConfirmed}
                            disabled={saving}
                            style={{ padding: "6px 12px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 4, cursor: saving ? "not-allowed" : "pointer", fontSize: 13 }}
                          >
                            {saving ? "Deleting…" : "Delete"}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Delete Provider Confirmation */}
                  {deletingProviderId !== null && (
                    <div style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.4)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <div style={{ background: "#fff", borderRadius: 8, padding: 24, minWidth: 360 }}>
                        <h3 style={{ margin: "0 0 12px 0", fontSize: 16, fontWeight: 600, color: "#0f172a" }}>Remove AI Provider?</h3>
                        <p style={{ margin: "0 0 20px 0", fontSize: 13, color: "#334155" }}>This action cannot be undone. The provider and its API key will be permanently deleted.</p>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                          <button
                            onClick={cancelDeleteProvider}
                            style={{ padding: "6px 12px", background: "#6b7280", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 13 }}
                          >
                            Cancel
                          </button>
                          <button
                            onClick={deleteProviderConfirmed}
                            disabled={saving}
                            style={{ padding: "6px 12px", background: "#ef4444", color: "#fff", border: "none", borderRadius: 4, cursor: saving ? "not-allowed" : "pointer", fontSize: 13 }}
                          >
                            {saving ? "Deleting…" : "Delete"}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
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