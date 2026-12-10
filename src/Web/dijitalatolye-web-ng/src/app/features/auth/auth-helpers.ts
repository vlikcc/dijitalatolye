/** API hata gövdesinden (ProblemDetails) okunabilir mesaj çıkarır. */
export function extractApiError(err: unknown): string | null {
  const r = (err as { error?: { detail?: string; title?: string; message?: string } })?.error;
  return r?.detail ?? r?.title ?? r?.message ?? null;
}

/** Google ile giriş: Identity servisindeki OAuth akışını başlatır (/api/auth/google). */
export function startGoogleSignIn(): void {
  window.location.href = '/api/auth/google';
}
