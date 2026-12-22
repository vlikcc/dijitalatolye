import { generatePassword, passwordRuleError } from './password-rules';

describe('password-rules', () => {
  it('kurala uyan şifreyi kabul eder', () => {
    expect(passwordRuleError('Yeni5678Bb')).toBeNull();
  });

  it('eksik kuralı söyler', () => {
    expect(passwordRuleError('')).toBe('Yeni şifreyi girin.');
    expect(passwordRuleError('Ab1')).toContain('en az 8 karakter');
    expect(passwordRuleError('kucukharf1')).toContain('büyük harf');
    expect(passwordRuleError('BUYUKHARF1')).toContain('küçük harf');
    expect(passwordRuleError('RakamYokBurada')).toContain('rakam');
  });

  it('üretilen şifre her zaman kurala uyar ve tekrar etmez', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const pw = generatePassword();
      expect(pw.length).toBe(14);
      expect(passwordRuleError(pw)).toBeNull();
      seen.add(pw);
    }
    expect(seen.size).toBe(200);
  });
});
