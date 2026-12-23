import { useState, useEffect } from "react";
import { checkHealth } from "./api";

function App() {
  const [healthy, setHealthy] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchHealth() {
      try {
        const result = await checkHealth();
        setHealthy(result.status === "ok");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
        setHealthy(false);
      } finally {
        setLoading(false);
      }
    }

    fetchHealth();
  }, []);

  if (loading) {
    return <p>Loading health check...</p>;
  }

  if (error) {
    return <p style={{ color: "red" }}>{error}</p>;
  }

  if (healthy) {
    return <p style={{ color: "green" }}>✓ Server is healthy</p>;
  }

  return <p style={{ color: "red" }}>✗ Server is unhealthy</p>;
}

export default App;