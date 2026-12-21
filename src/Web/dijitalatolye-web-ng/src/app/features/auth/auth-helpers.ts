/** API hata gövdesinden (ProblemDetails) okunabilir mesaj çıkarır. */
export function extractApiError(err: unknown): string | null {
  const r = (err as { error?: { detail?: string; title?: string; message?: string } })?.error;
  return r?.detail ?? r?.title ?? r?.message ?? null;
}

/**
 * Giriş hatası için kullanıcı mesajı. Sunucunun açıklaması varsa o gösterilir; ağ hatası, hız sınırı ve
 * açıklamasız 401 için anlaşılır bir karşılık verilir.
 */
export function loginError(err: unknown): string {
  const status = (err as { status?: number })?.status;
  if (status === 0) return 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.';
  if (status === 429) return 'Çok fazla deneme yapıldı. Lütfen bir dakika sonra tekrar deneyin.';
  const detail = (err as { error?: { detail?: string } })?.error?.detail;
  if (detail) return detail;
  if (status === 401) return 'E-posta adresi veya şifre hatalı.';
  return 'Giriş yapılamadı. Lütfen biraz sonra tekrar deneyin.';
}

export type ExternalProvider = 'google' | 'microsoft';

/**
 * Google / Microsoft ile giriş: Identity servisindeki OAuth akışını başlatır. Akış bittiğinde sunucu
 * refresh token'ı HttpOnly çereze yazar ve tarayıcıyı /login?external=… adresine döndürür.
 */
export function startExternalSignIn(provider: ExternalProvider): void {
  window.location.href = `/api/auth/${provider}`;
}

const PROVIDER_NAMES: Record<string, string> = { google: 'Google', microsoft: 'Microsoft' };

/** /login?external=… dönüşündeki hata için kullanıcı mesajı. */
export function externalSignInError(result: string, provider: string | null, reason: string | null): string {
  const name = PROVIDER_NAMES[provider ?? ''] ?? 'Dış hesap';
  if (result === 'unavailable') return `${name} ile giriş henüz yapılandırılmadı. Lütfen e-posta ve şifrenizle giriş yapın.`;
  switch (reason) {
    case 'exists': return `Bu e-posta adresiyle kayıtlı bir hesap var. Lütfen e-posta ve şifrenizle giriş yapın.`;
    case 'no-email': return `${name} hesabınızdan e-posta adresi alınamadı.`;
    case 'locked': return 'Hesabınız geçici olarak kilitlendi. Lütfen daha sonra tekrar deneyin.';
    default: return `${name} ile giriş tamamlanamadı. Lütfen tekrar deneyin.`;
  }
}
