/**
 * Cloudflare Pages Function that forwards /api/* requests to the backend
 * and adds the x-vercerta-proxy header from the environment.
 *
 * Forwards ALL backend response headers (including Set-Cookie) so that
 * login sessions, CSRF tokens, and other cookies are preserved.
 * Each Set-Cookie header is forwarded separately; they are never
 * comma-joined, because browsers rely on receiving each cookie directive
 * independently (e.g., for Secure, HttpOnly, SameSite attributes).
 *
 * @see https://developers.cloudflare.com/pages/functions/
 */
export const onRequest = async ({ request, env }: any): Promise<Response> => {
  const url = new URL(request.url);

  // Only forward /api/* paths
  if (!url.pathname.startsWith("/api/")) {
    return new Response("Not Found", { status: 404 });
  }

  // Require BACKEND_URL - no default
  if (!env.BACKEND_URL) {
    return new Response(
      JSON.stringify({ error: "Missing BACKEND_URL environment variable" }),
      { status: 500, headers: { "content-type": "application/json" } }
    );
  }

  // Require VERCERTA_PROXY_SECRET - no default
  if (!env.VERCERTA_PROXY_SECRET) {
    return new Response(
      JSON.stringify({ error: "Missing VERCERTA_PROXY_SECRET environment variable" }),
      { status: 500, headers: { "content-type": "application/json" } }
    );
  }

  const proxySecret = env.VERCERTA_PROXY_SECRET;
  const method = request.method;
  const pathname = url.pathname;
  const search = url.search;
  const body = await request.clone().text();

  // Construct the backend URL from env.BACKEND_URL plus request path and query
  const backendUrl = new URL(env.BACKEND_URL);
  backendUrl.pathname = pathname;
  backendUrl.search = search;

  const init: RequestInit = {
    method,
    headers: new Headers(request.headers),
  };

  // Add the proxy secret header
  init.headers.set("x-vercerta-proxy", proxySecret);

  // Include body for POST/PUT/PATCH requests
  if (body && method !== "GET" && method !== "HEAD") {
    init.body = body;
    init.headers.set("content-type", request.headers.get("content-type") || "application/json");
  }

  try {
    const backendResponse = await fetch(backendUrl.toString(), init);

    // Build the response headers from the backend response.
    // We must forward ALL headers, especially Set-Cookie (which can be
    // multiple values).  Each Set-Cookie is forwarded separately; they
    // are never comma-joined because browsers rely on receiving each
    # Cookie directive independently (e.g., for Secure, HttpOnly,
    # SameSite attributes).
    const backendHeaders = backendResponse.headers;
    const initResponse: ResponseInit = {
      status: backendResponse.status,
      statusText: backendResponse.statusText,
    };

    // Forward every header the backend sent, one by one.
    // We iterate over the iterator of [name, value] pairs.
    // Each Set-Cookie value is set as a separate header; they are NOT
    # joined with ", " because browsers rely on receiving each Set-Cookie
    # header independently.
    for (const [name, value] of backendHeaders.entries()) {
      // Skip the proxy header we just added, to avoid overwriting.
      if (name.toLowerCase() === "x-vercerta-proxy") {
        continue;
      }
      // Set-Cookie: forward each value as a separate header entry.
      // We do NOT comma-join them; each value becomes its own Set-Cookie header.
      if (name.toLowerCase() === "set-cookie") {
        // value can be a string or an array of strings from the fetch API.
        // Ensure we always iterate over individual values.
        const cookieValues = Array.isArray(value) ? value : [value];
        for (const cookie of cookieValues) {
          // Ensure the value is a string (it should be from the fetch response)
          const cookieStr = String(cookie);
          // Append this Set-Cookie value as a new header.
          // If initResponse.headers already has Set-Cookie, we create a new
          // entry by setting the header name to a string that will be
          // interpreted as multiple headers by the Response constructor.
          // Cloudflare's Response constructor treats each occurrence of
          // "Set-Cookie" as a separate header.
          initResponse.headers = {
            ...initResponse.headers,
            "Set-Cookie": cookieStr,
          };
        }
      } else {
        initResponse.headers = {
          ...initResponse.headers,
          [name]: value,
        };
      }
    }

    // If Set-Cookie wasn't in the original response, ensure it's not
    # set blank.
    if (!initResponse.headers["Set-Cookie"]) {
      delete initResponse.headers["Set-Cookie"];
    }

    const responseBody = await backendResponse.clone().text();
    return new Response(responseBody, initResponse);
  } catch (err) {
    // Return 502 on any failure during URL building or fetch
    // Do not include secrets or stack traces
    return new Response(
      JSON.stringify({ error: "Backend unreachable" }),
      { status: 502, headers: { "content-type": "application/json" } }
    );
  }
};