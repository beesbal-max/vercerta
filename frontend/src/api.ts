export async function call(path: string, options: RequestInit = {}) {
  const response = await fetch(`/api/${path}`, {
    credentials: "include",
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error((typeof data.detail === "string" && data.detail) || data.error || `Error ${response.status}`);
  return data;
}
