export class HttpError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function parsePositiveInt(value, fieldName = 'id') {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new HttpError(400, `Geçersiz ${fieldName} değeri: pozitif tam sayı bekleniyor.`);
  }
  return parsed;
}

/**
 * Zorunlu metin alanını doğrular: yalnızca boşluktan oluşan değerleri reddeder.
 * @returns {string} kırpılmış (trim) değer
 */
export function requireText(value, fieldName) {
  const text = value === undefined || value === null ? '' : String(value).trim();
  if (text === '') {
    throw new HttpError(400, `${fieldName} alanı boş bırakılamaz.`);
  }
  return text;
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: 'Kaynak bulunamadı.',
    path: req.originalUrl,
  });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof HttpError) {
    return res.status(err.status).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  // Geçersiz JSON gövdesi
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Geçersiz JSON gövdesi gönderildi.' });
  }

  // PostgreSQL hata kodlarını anlamlı HTTP yanıtlarına çevir
  if (err?.code) {
    switch (err.code) {
      case '23505':
        return res.status(409).json({
          error: 'Aynı benzersiz değere sahip bir kayıt zaten mevcut.',
          constraint: err.constraint,
        });
      case '23001': // PostgreSQL 18+ ON DELETE RESTRICT ihlali (restrict_violation)
      case '23503': {
        // Silme/güncelleme sırasında başka kayıtlar bu kaydı referans alıyorsa çakışmadır.
        if (err.code === '23001' || /^update or delete on table/.test(err.message || '')) {
          return res.status(409).json({
            error: 'Bu kayıt başka kayıtlar tarafından kullanıldığı için silinemez veya değiştirilemez.',
            constraint: err.constraint,
          });
        }
        // Eklenen/güncellenen kayıt var olmayan bir kaydı gösteriyor: Key (sector_id)=(999) ...
        const field = /Key \(([^)]+)\)=\(([^)]*)\)/.exec(err.detail || '');
        return res.status(400).json({
          error: field
            ? `Geçersiz referans: ${field[1]} = ${field[2]} değerine sahip bir kayıt bulunamadı.`
            : 'Geçersiz referans: ilişkili kayıt bulunamadı.',
          constraint: err.constraint,
        });
      }
      case '23514':
        return res.status(400).json({
          error: 'Gönderilen alan değerleri veritabanı kısıtlarına uymuyor.',
          constraint: err.constraint,
        });
      case '23502':
        return res.status(400).json({
          error: `Zorunlu alan boş bırakılamaz: ${err.column || 'bilinmiyor'}.`,
        });
      case '22P02':
      case '22007':
        return res.status(400).json({
          error: 'Geçersiz veri tipi veya tarih biçimi gönderildi.',
        });
      default:
        break;
    }
  }

  console.error('Sunucu hatası:', err);
  return res.status(500).json({ error: 'Beklenmeyen bir sunucu hatası oluştu.' });
}
