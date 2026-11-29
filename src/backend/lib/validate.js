import { HttpError } from '../middleware/errorHandler.js';

export function str(body, field, label, { max = 160, required = true } = {}) {
  const v = body?.[field];
  if (v === undefined || v === null || String(v).trim() === '') {
    if (required) throw new HttpError(400, `${label} alanı zorunludur.`);
    return null;
  }
  const s = String(v).trim();
  if (s.length > max) throw new HttpError(400, `${label} en fazla ${max} karakter olabilir.`);
  return s;
}

export function intIn(value, label, min, max) {
  const n = typeof value === 'string' && value.trim() === '' ? NaN : Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, `${label} ${min} ile ${max} arasında bir tam sayı olmalıdır.`);
  }
  return n;
}

export const level = (v, label = 'Seviye') => intIn(v, label, 1, 5);

export function email(body) {
  const s = str(body, 'email', 'E-posta');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new HttpError(400, 'Geçerli bir e-posta adresi giriniz.');
  return s.toLowerCase();
}

export function id(value, label = 'id') {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `Geçersiz ${label}: pozitif tam sayı bekleniyor.`);
  return n;
}

// Opsiyonel sorgu parametresi (boşsa null)
export function optId(value, label) {
  return value === undefined || value === '' ? null : id(value, label);
}
export function optStr(value) {
  return value === undefined || String(value).trim() === '' ? null : String(value).trim();
}
export function optLevel(value, label) {
  return value === undefined || value === '' ? null : level(value, label);
}

export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

