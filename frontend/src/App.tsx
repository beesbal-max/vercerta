import { useEffect, useState } from "react";
import { call } from "./api";

type User = { username: string; csrf: string };
type Entry = { ts: number; event: string; ip: string };

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [form, setForm] = useState({ username: "", password: "" });
  const [message, setMessage] = useState("");

  useEffect(() => {
    call("me").then(setUser).catch(() => {});
  }, []);

  useEffect(() => {
    if (user) call("audit").then((d) => setEntries(d.entries)).catch((e) => setMessage(e.message));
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

  return (
    <main style={{ maxWidth: 480, margin: "40px auto", padding: 16, fontFamily: "sans-serif" }}>
      <h1>Vercerta</h1>
      {user ? (
        <>
          <p>Logged in as {user.username}</p>
          <button onClick={logout}>Log out</button>
          <h2>Recent activity</h2>
          <ul>
            {entries.map((e, i) => (
              <li key={i}>{new Date(e.ts * 1000).toLocaleString()}: {e.event} ({e.ip})</li>
            ))}
          </ul>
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
