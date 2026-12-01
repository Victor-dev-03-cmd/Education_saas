import type { ApiErrorDto } from "@education-os/contracts";

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let code = "REQUEST_FAILED";
    let message = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as Partial<ApiErrorDto> & { message?: string };
      if (data.error?.code) code = data.error.code;
      if (data.error?.message) message = data.error.message;
      else if (data.message) message = data.message;
    } catch {
      // ignore non-json error bodies
    }
    throw new ApiRequestError(res.status, code, message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}
