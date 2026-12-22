/** Sunucudaki şifre kuralı (Identity): en az 8 karakter, bir büyük harf, bir küçük harf, bir rakam. */
export function passwordRuleError(password: string): string | null {
  if (!password) return 'Yeni şifreyi girin.';
  if (password.length < 8) return 'Şifre en az 8 karakter olmalı.';
  if (!/[A-Z]/.test(password)) return 'Şifre en az bir büyük harf (A-Z) içermeli.';
  if (!/[a-z]/.test(password)) return 'Şifre en az bir küçük harf (a-z) içermeli.';
  if (!/\d/.test(password)) return 'Şifre en az bir rakam içermeli.';
  return null;
}

// Telefonda/kâğıtta karışan karakterler (0/O, 1/l/I) kullanılmaz.
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnpqrstuvwxyz';
const DIGITS = '23456789';

/** Kriptografik rastgele sayı üreteciyle [0, max) aralığında yansız tam sayı. */
function randomInt(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
  return buf[0] % max;
}

/** Kurala uyan rastgele şifre (her karakter sınıfından en az bir tane). */
export function generatePassword(length = 14): string {
  const all = UPPER + LOWER + DIGITS;
  const chars = [UPPER, LOWER, DIGITS].map((set) => set[randomInt(set.length)]);
  while (chars.length < length) chars.push(all[randomInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}
