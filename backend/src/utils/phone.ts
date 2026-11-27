/**
 * Normalización de teléfonos para Perú (+51).
 * Acepta: 9XXXXXXXX, 519XXXXXXXX, +519XXXXXXXX, con espacios, guiones o paréntesis.
 * Devuelve E.164 (+519XXXXXXXX) o null si no es válido.
 */
export function normalizePeruPhone(raw: string): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;

  let national = '';
  if (digits.length === 9 && digits.startsWith('9')) national = digits;
  else if (digits.length === 11 && digits.startsWith('51') && digits[2] === '9') national = digits.slice(2);
  else if (digits.length === 12 && digits.startsWith('051') && digits[3] === '9') national = digits.slice(3);
  else return null;

  return `+51${national}`;
}

/** Formato legible: +51 987 654 321 */
export function formatPhone(e164: string): string {
  const digits = e164.replace(/\D/g, '');
  if (digits.startsWith('51') && digits.length === 11) {
    const n = digits.slice(2);
    return `+51 ${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
  }
  return e164;
}

/** Meta requiere el número sin '+' ni separadores. */
export function toMetaPhone(e164: string): string {
  return e164.replace(/\D/g, '');
}
