// Forwards /api/* to the backend and proves the request came from here.
const fail = (status: number, error: string) =>
  new Response(JSON.stringify({ error }), {
    status,
    headers: { "content-type": "application/json" },
  });

const isApiPath = (pathname: string): boolean => pathname.startsWith("/api/");

// Security headers applied to all responses (both SPA and API).
const securityHeaders = {
  "x-frame-options": "DENY",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-src 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
};

// Serves the React app HTML for non-API routes (SPA routing).
// This allows the root path "/" to load the login page instead of
// being forwarded to the backend (which only has /api/* routes).
const serveReactApp = (): Response => {
  return new Response(
    `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>VERCERTA</title>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`,
    {
      headers: {
        ...securityHeaders,
        "content-type": "text/html",
      },
    }
  );
};

// Read the Pages deployment branch from the runtime environment.
// Only "main" branch should forward to the backend; all other branches
// (including "development" previews) receive a 503 and are blocked.
export const onRequest = async ({ request, env }: any): Promise<Response> => {
  const DEPLOYMENT_BRANCH = env.CF_PAGES_BRANCH;
  // Fail closed when branch information is missing.
  if (!DEPLOYMENT_BRANCH) {
    return fail(503, "API disabled for preview deployments");
  }

  // Only allow API forwarding when the branch is exactly "main".
  // All other branches (e.g. "development" preview) receive 503.
  if (DEPLOYMENT_BRANCH !== "main") {
    return fail(503, "API disabled for preview deployments");
  }

  if (!env.BACKEND_URL) return fail(500, "Missing BACKEND_URL");
  if (!env.VERCERTA_PROXY_SECRET) return fail(500, "Missing VERCERTA_PROXY_SECRET");

  try {
    const url = new URL(request.url);

    // Only forward API routes to the backend; other paths are served
    // by the React app so the login page appears at "/".
    if (!isApiPath(url.pathname)) {
      return serveReactApp();
    }

    const target = new URL(env.BACKEND_URL);
    target.pathname = url.pathname;
    target.search = url.search;

    // Only these headers are passed on, so a visitor cannot fake ours.
    const headers = new Headers();
    for (const name of ["content-type", "cookie", "x-csrf-token"]) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    headers.set("x-vercerta-proxy", env.VERCERTA_PROXY_SECRET);
    headers.set("x-vercerta-runtime", "production");
    headers.set("x-vercerta-client-ip", request.headers.get("cf-connecting-ip") || "unknown");

    const hasBody = request.method !== "GET" && request.method !== "HEAD";
    const response = await fetch(target.toString(), {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: "manual",
    });
    // Build response with backend headers, then overlay security headers.
    const responseHeaders = new Headers(response.headers);
    for (const [key, value] of Object.entries(securityHeaders)) {
      responseHeaders.set(key, value);
    }
    // Copying the response this way keeps every Set-Cookie header separate,
    // and ensures security headers are present on API responses.
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch {
    return fail(502, "Backend unreachable");
  }
};
