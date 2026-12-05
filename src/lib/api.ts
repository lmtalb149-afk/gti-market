// In-memory session token only (no localStorage or sessionStorage used anywhere)
let memoryToken: string | null = null;

export function setMemoryToken(token: string | null) {
  memoryToken = token;
}

export function getMemoryToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  setupRequired?: boolean;
  sql?: string;

  constructor(message: string, status: number, setupRequired?: boolean, sql?: string) {
    super(message);
    this.status = status;
    this.setupRequired = setupRequired;
    this.sql = sql;
  }
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'XMLHttpRequest');

  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const fallbackMessage =
      response.status === 413
        ? 'حجم الملف كبير جداً على الخادم السحابي (الحد الأقصى 4.5 ميجابايت). يرجى تصغير الملف والمحاولة مجدداً.'
        : 'حدث خطأ في الاتصال بالخادم.';
    throw new ApiError(
      data?.error || fallbackMessage,
      response.status,
      Boolean(data?.setupRequired),
      data?.sql
    );
  }

  return data as T;
}

export async function uploadFileToStorage(file: File): Promise<{
  url: string;
  path: string;
  name: string;
  size: number;
  mimeType: string;
}> {
  const formData = new FormData();
  formData.append('file', file);
  return apiFetch('/api/upload', {
    method: 'POST',
    body: formData,
  });
}
