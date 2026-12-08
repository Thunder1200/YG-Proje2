export class HttpError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const PG_INT4_MAX = 2147483647;

export const ALLOWED_COMPANY_SIZES = new Set(['startup', 'small', 'medium', 'large']);
export const ALLOWED_SKILL_CATEGORIES = new Set([
  'technical',
  'tool',
  'soft_skill',
  'language',
  'methodology',
]);
export const ALLOWED_SENIORITY_TARGETS = new Set(['intern', 'junior', 'mid']);
export const ALLOWED_WORK_MODES = new Set(['onsite', 'hybrid', 'remote']);
export const ALLOWED_INTERNSHIP_STATUSES = new Set(['planned', 'ongoing', 'completed']);
export const ALLOWED_ACQUIRED_VIA = new Set(['course', 'internship', 'project', 'self_study']);
export const ALLOWED_IMPORTANCE = new Set(['must_have', 'nice_to_have']);

export function parsePositiveInt(value, fieldName = 'id') {
  let parsed;
  if (typeof value === 'number') {
    parsed = value;
  } else if (typeof value === 'string' && /^\s*[1-9]\d*\s*$/.test(value)) {
    parsed = Number(value.trim());
  } else {
    throw new HttpError(400, `Geçersiz ${fieldName} değeri: pozitif tam sayı bekleniyor.`);
  }

  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > PG_INT4_MAX) {
    throw new HttpError(
      400,
      `Geçersiz ${fieldName} değeri: 1 ile ${PG_INT4_MAX} arasında pozitif tam sayı bekleniyor.`
    );
  }
  return parsed;
}

/**
 * Zorunlu metin alanını doğrular: metin tipinde olmalı, boşluklardan ibaret olmamalı
 * ve tanımlıysa maksimum karakter sınırını aşmamalıdır.
 */
export function requireText(value, fieldName, maxLength = null) {
  if (typeof value !== 'string') {
    throw new HttpError(400, `${fieldName} alanı geçerli bir metin olmalıdır.`);
  }
  if (value.includes('\0')) {
    throw new HttpError(400, `${fieldName} alanı geçersiz kontrol karakteri içeremez.`);
  }
  const text = value.trim();
  if (text === '') {
    throw new HttpError(400, `${fieldName} alanı boş bırakılamaz.`);
  }
  if (maxLength !== null && text.length > maxLength) {
    throw new HttpError(400, `${fieldName} alanı en fazla ${maxLength} karakter olabilir.`);
  }
  return text;
}

/**
 * Opsiyonel metin gövde alanını doğrular; null/undefined/boşluk -> null döner.
 */
export function parseOptionalText(value, fieldName, maxLength = null) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new HttpError(400, `${fieldName} alanı geçerli bir metin olmalıdır.`);
  }
  if (value.includes('\0')) {
    throw new HttpError(400, `${fieldName} alanı geçersiz kontrol karakteri içeremez.`);
  }
  const text = value.trim();
  if (text === '') return null;
  if (maxLength !== null && text.length > maxLength) {
    throw new HttpError(400, `${fieldName} alanı en fazla ${maxLength} karakter olabilir.`);
  }
  return text;
}

/**
 * Query string metin filtresini doğrular (tekrarlı dizi parametrelerini reddeder).
 */
export function parseOptionalQueryText(value, fieldName, maxLength = 120) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new HttpError(400, `${fieldName} filtresi tekil bir metin olmalıdır.`);
  }
  if (value.includes('\0')) {
    throw new HttpError(400, `${fieldName} filtresi geçersiz kontrol karakteri içeremez.`);
  }
  const text = value.trim();
  if (text === '') return null;
  if (text.length > maxLength) {
    throw new HttpError(400, `${fieldName} filtresi en fazla ${maxLength} karakter olabilir.`);
  }
  return text;
}

export function parseEnum(value, allowedSet, fieldName) {
  if (typeof value !== 'string') {
    throw new HttpError(400, `Geçersiz ${fieldName} değeri.`);
  }
  const v = value.trim();
  if (!allowedSet.has(v)) {
    throw new HttpError(
      400,
      `Geçersiz ${fieldName} değeri. İzin verilenler: ${[...allowedSet].join(', ')}.`
    );
  }
  return v;
}

/**
 * Sıkı YYYY-MM-DD takvim tarihi doğrulaması (örn. 2026-02-31 veya 'infinity' reddedilir).
 */
export function parseIsoDate(value, fieldName) {
  if (typeof value !== 'string') {
    throw new HttpError(400, `${fieldName} alanı YYYY-MM-DD biçiminde geçerli bir tarih olmalıdır.`);
  }
  const text = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) {
    throw new HttpError(400, `${fieldName} alanı YYYY-MM-DD biçiminde geçerli bir tarih olmalıdır.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    throw new HttpError(400, `${fieldName} alanı geçerli bir takvim tarihi değildir.`);
  }
  return text;
}

/**
 * Opsiyonel web sitesi doğrulaması: yalnızca http:// veya https:// şemasına izin verir.
 */
export function parseOptionalWebsite(value) {
  const text = parseOptionalText(value, 'website', 255);
  if (text === null) return null;
  if (/\s/.test(text)) {
    throw new HttpError(400, 'website alanı boşluk karakteri içeremez.');
  }
  let parsed;
  try {
    parsed = new URL(text);
  } catch {
    throw new HttpError(400, 'website alanı http:// veya https:// ile başlayan geçerli bir URL olmalıdır.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new HttpError(400, 'website alanı yalnızca http:// veya https:// protokolünü destekler.');
  }
  return text;
}

/**
 * PostgreSQL ILIKE desenleri için %, _ ve \ joker karakterlerini kaçırır.
 */
export function escapeLikePattern(str) {
  return String(str).replace(/[\\%_]/g, '\\$&');
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: 'Kaynak bulunamadı.',
    path: req.originalUrl,
  });
}

const DOMAIN_CONSTRAINT_MESSAGES = {
  chk_internships_completed_end_date: 'Tamamlanan staj kaydı için bitiş tarihi (end_date) zorunludur.',
  chk_internships_dates: 'Bitiş tarihi başlangıç tarihinden önce olamaz.',
  chk_internships_student_role: 'Staj kaydı yalnızca öğrenci (student) rolündeki kullanıcılara atanabilir.',
  chk_internships_sector_match: 'Seçilen pozisyon, firmanın bağlı olduğu sektöre ait olmalıdır.',
  chk_student_skills_student_role: 'Yetkinlik profili yalnızca öğrenci (student) rolündeki kullanıcılara atanabilir.',
  chk_users_grade_role: 'Sınıf seviyesi (grade_level) yalnızca öğrenci (student) rolündeki kullanıcılara atanabilir.',
  chk_users_student_number_role: 'Öğrenci numarası yalnızca öğrenci (student) rolündeki kullanıcılara atanabilir.',
};

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const nodeEnv = String(process.env.NODE_ENV || '').trim().toLowerCase();
  const exposeConstraint = nodeEnv !== 'production' && nodeEnv !== 'prod' && nodeEnv !== 'staging';
  const withConstraint = (body) =>
    exposeConstraint && err?.constraint ? { ...body, constraint: err.constraint } : body;

  if (err instanceof HttpError) {
    return res.status(err.status).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  // Geçersiz veya boyut sınırını aşan JSON gövdesi
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Geçersiz JSON gövdesi gönderildi.' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'İstek gövdesi izin verilen boyut sınırını (100KB) aşıyor.' });
  }

  // PostgreSQL hata kodlarını anlamlı HTTP yanıtlarına çevir
  if (err?.code) {
    switch (err.code) {
      case '23505':
        return res.status(409).json(
          withConstraint({
            error: 'Aynı benzersiz değere sahip bir kayıt zaten mevcut.',
          })
        );
      case '23001': // PostgreSQL 18+ ON DELETE RESTRICT ihlali (restrict_violation)
      case '23503': {
        // Silme/güncelleme sırasında başka kayıtlar bu kaydı referans alıyorsa çakışmadır (dil bağımsız).
        if (
          err.code === '23001' ||
          req.method === 'DELETE' ||
          /^update or delete on table/i.test(err.message || '')
        ) {
          return res.status(409).json(
            withConstraint({
              error: 'Bu kayıt başka kayıtlar tarafından kullanıldığı için silinemez veya değiştirilemez.',
            })
          );
        }
        const field = /Key \(([^)]+)\)=\(([^)]*)\)/.exec(err.detail || '');
        return res.status(400).json(
          withConstraint({
            error: field
              ? `Geçersiz referans: ${field[1]} = ${field[2]} değerine sahip bir kayıt bulunamadı.`
              : 'Geçersiz referans: ilişkili kayıt bulunamadı.',
          })
        );
      }
      case '23514':
        return res.status(400).json(
          withConstraint({
            error:
              DOMAIN_CONSTRAINT_MESSAGES[err.constraint] ||
              'Gönderilen alan değerleri veritabanı kısıtlarına uymuyor.',
          })
        );
      case '23502':
        return res.status(400).json({
          error: `Zorunlu alan boş bırakılamaz: ${err.column || 'bilinmiyor'}.`,
        });
      case '22001':
        return res.status(400).json({
          error: 'Gönderilen metin alanı izin verilen maksimum uzunluğu aşıyor.',
        });
      case '22003':
        return res.status(400).json({
          error: 'Sayısal değer izin verilen aralığın dışında.',
        });
      case '22P02':
      case '22007':
      case '22008':
      case '22021':
        return res.status(400).json({
          error: 'Geçersiz veri tipi, karakter veya tarih biçimi gönderildi.',
        });
      default:
        break;
    }
  }

  console.error('Sunucu hatası:', err);
  return res.status(500).json({ error: 'Beklenmeyen bir sunucu hatası oluştu.' });
}
