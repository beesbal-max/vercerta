const API_BASE = import.meta.env.DEV ? "/api" : "/api";
const PROXY_SECRET = import.meta.env.DEV ? "ns^#bBdERPBovo2LQ6d#pGxGSH2KOnMYtka#29-#cuoV9OkP*SDUft&GtDiH3QRV" : "";

let csrfToken: string | null = null;

export function setCsrfToken(token: string | null) {
  csrfToken = token;
}

export async function call(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API_BASE}/${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "x-vercerta-proxy": PROXY_SECRET,
      ...(csrfToken ? { "x-csrf-token": csrfToken } : {}),
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error((typeof data.detail === "string" && data.detail) || data.error || `Error ${response.status}`);
  return data;
}

/** Email account API calls */
export async function listEmailAccounts() {
  return call("email-accounts");
}

export async function createEmailAccount(account: {
  name: string;
  email_address: string;
  imap_hostname: string;
  imap_port?: number;
  imap_security?: string;
  smtp_hostname: string;
  smtp_port?: number;
  smtp_security?: string;
  app_password: string;
}) {
  return call("email-accounts", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(account),
  });
}

export async function updateEmailAccount(accountId: number, updates: {
  name?: string;
  email_address?: string;
  imap_hostname?: string;
  imap_port?: number;
  imap_security?: string;
  smtp_hostname?: string;
  smtp_port?: number;
  smtp_security?: string;
  app_password?: string;
  is_active?: boolean;
}) {
  return call(`email-accounts/${accountId}`, {
    method: "PUT",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(updates),
  });
}

export async function deleteEmailAccount(accountId: number) {
  return call(`email-accounts/${accountId}`, {
    method: "DELETE",
  });
}

export async function testImapForAccount(accountId: number) {
  return call("test-imap-account", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({ account_id: accountId }),
  });
}

export async function testSmtpForAccount(accountId: number) {
  return call("test-smtp-account", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({ account_id: accountId }),
  });
}

/** AI provider API calls */
export async function getAiProvider() {
  return call("ai/provider");
}

export async function setAiProvider(provider: string, model?: string, apiEndpoint?: string, apiKey?: string) {
  return call("ai/provider", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({ provider, model, api_endpoint: apiEndpoint, api_key: apiKey }),
  });
}

export async function testAiConnection(provider: string, model: string) {
  return call("ai/test-connection", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({ provider, model }),
  });
}

/** Multi-provider AI management */
export async function listAiProviders() {
  return call("ai/providers");
}

export async function createAiProvider(provider: {
  name: string;
  provider: string;
  model?: string;
  api_endpoint?: string;
  api_key?: string;
}) {
  return call("ai/providers", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(provider),
  });
}

export async function updateAiProvider(providerId: number, updates: {
  name?: string;
  provider?: string;
  model?: string;
  api_endpoint?: string;
  api_key?: string;
  is_active?: boolean;
}) {
  return call(`ai/providers/${providerId}`, {
    method: "PUT",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(updates),
  });
}

export async function deleteAiProvider(providerId: number) {
  return call(`ai/providers/${providerId}`, {
    method: "DELETE",
  });
}

/** Dashboard summary */
export async function getSecretsDashboard() {
  return call("secrets/dashboard");
}
