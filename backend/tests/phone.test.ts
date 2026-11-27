import { describe, it, expect } from 'vitest';
import { normalizePeruPhone, toMetaPhone } from '../src/utils/phone';

describe('normalizePeruPhone', () => {
  it('acepta número nacional de 9 dígitos', () => {
    expect(normalizePeruPhone('987654321')).toBe('+51987654321');
  });
  it('acepta con prefijo 51', () => {
    expect(normalizePeruPhone('51987654321')).toBe('+51987654321');
  });
  it('acepta formato E.164', () => {
    expect(normalizePeruPhone('+51 987 654 321')).toBe('+51987654321');
  });
  it('rechaza números inválidos', () => {
    expect(normalizePeruPhone('12345')).toBeNull();
    expect(normalizePeruPhone('')).toBeNull();
  });
  it('convierte a formato Meta sin símbolos', () => {
    expect(toMetaPhone('+51987654321')).toBe('51987654321');
  });
});
