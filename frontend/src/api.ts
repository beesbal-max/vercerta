/**
 * API utility functions for the VERCERTA frontend.
 * Makes calls to the Cloudflare Pages Function.
 */

const API_BASE = "/api";

// Check the health endpoint
export async function checkHealth() {
  const response = await fetch(`${API_BASE}/health`);

  if (!response.ok) {
    throw new Error(`Health check failed: ${response.status}`);
  }

  return response.json();
}