/**
 * Cloudflare Pages Function that forwards /api/* requests to the backend
 * and adds the x-vercerta-proxy header from the environment.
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

    // Return the response from the backend
    const contentType = backendResponse.headers.get("content-type");
    const responseBody = await backendResponse.clone().text();

    const initResponse: ResponseInit = {
      status: backendResponse.status,
      statusText: backendResponse.statusText,
    };

    if (contentType) {
      initResponse.headers = { "content-type": contentType };
    }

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