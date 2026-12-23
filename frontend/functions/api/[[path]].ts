/**
 * Cloudflare Pages Function that forwards /api/* requests to the backend
 * and adds the x-vercerta-proxy header from the environment.
 *
 * @see https://developers.cloudflare.com/pages/functions/
 */
export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);

    // Only forward /api/* paths
    if (!url.pathname.startsWith("/api/")) {
      return new Response("Not Found", { status: 404 });
    }

    // Get the proxy secret from environment variables
    // The owner sets VERCERTA_PROXY_SECRET in ~/.config/vercerta/secrets.env
    const proxySecret = env.VERCERTA_PROXY_SECRET || "test-proxy-secret";

    // Extract the original request details
    const method = request.method;
    const pathname = url.pathname;
    const search = url.search;
    const body = await request.clone().text();

    // Construct the backend URL
    // The owner sets BACKEND_URL in their environment
    const backendUrl = env.BACKEND_URL || "http://127.0.0.1:8000";

    // Forward the request to the backend
    const backendUrlObj = new URL(backendUrl);
    backendUrlObj.pathname = pathname;
    backendUrlObj.search = search;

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

    const backendResponse = await fetch(backendUrlObj.toString(), init);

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
  },
};