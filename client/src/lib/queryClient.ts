import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest<T = any>(
  url: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
    data?: any;
    headers?: Record<string, string>;
    multipart?: boolean;
  } = {}
): Promise<T> {
  const { method = 'GET', data, headers = {}, multipart = false } = options;
  
  const opts: RequestInit = {
    method,
    credentials: 'include',
    headers: {}
  };

  // Add auth token if available
  const token = localStorage.getItem('auth_token');
  if (token) {
    (opts.headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }

  if (data !== undefined) {
    if (multipart && data instanceof FormData) {
      // IMPORTANT: DO NOT set Content-Type for FormData - let browser handle boundary
      opts.body = data;
    } else {
      (opts.headers as Record<string, string>)['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(data);
    }
  }

  // Merge additional headers
  Object.assign(opts.headers || {}, headers || {});

  // Avoid logging FormData via postMessage to prevent cloning errors
  try {
    if (!(data instanceof FormData)) {
      window.postMessage({ type: "api-call", url, method }, "*");
    } else {
      window.postMessage({ type: "api-call", url, method, note: "multipart" }, "*");
    }
  } catch { 
    // Ignore logging errors 
  }

  const res = await fetch(url, opts);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(text || `HTTP ${res.status} ${res.statusText}`);
  }
  
  const contentType = res.headers.get('content-type') || '';
  return contentType.includes('application/json') ? (await res.json()) : (await res.text() as any);
}

// Legacy method signature for backwards compatibility
export async function apiRequestLegacy<T = any>(
  url: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' = 'GET',
  data?: any
): Promise<T> {
  return apiRequest<T>(url, { method, data });
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const headers: Record<string, string> = {};
    
    // Add auth token if available
    const token = localStorage.getItem('auth_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(queryKey.join("/") as string, {
      credentials: "include",
      headers,
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
