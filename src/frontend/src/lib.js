// Backend'deki enum değerlerinin Türkçe karşılıkları ve küçük yardımcılar
export const CATEGORIES = { technical: 'Teknik', tool: 'Araç', soft_skill: 'Sosyal', language: 'Dil', methodology: 'Metodoloji' };
export const SENIORITY = { intern: 'Stajyer', junior: 'Junior', mid: 'Mid' };
export const SIZES = { startup: 'Startup', small: 'Küçük', medium: 'Orta', large: 'Büyük' };
export const WORK_MODES = { onsite: 'Ofiste', hybrid: 'Hibrit', remote: 'Uzaktan' };
export const STATUSES = { planned: 'Planlandı', ongoing: 'Devam ediyor', completed: 'Tamamlandı' };
export const IMPORTANCE = { must_have: 'Zorunlu', nice_to_have: 'Artı' };
export const ACQUIRED_VIA = { course: 'Ders', internship: 'Staj', project: 'Proje', self_study: 'Bireysel' };

export const label = (map, key) => map[key] || key || '-';

// Saat diliminden bağımsız YYYY-MM-DD -> DD.MM.YYYY dönüşümü
export function fmtDate(d) {
  if (!d) return '-';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d));
  if (m) return `${m[3]}.${m[2]}.${m[1]}`;
  return new Date(d).toLocaleDateString('tr-TR');
}

// <input type="date"> için saat diliminden bağımsız yyyy-mm-dd
export function inputDate(d) {
  if (!d) return '';
  const s = String(d);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return new Date(d).toLocaleDateString('sv-SE');
}

// Hızlı metin girişinde gereksiz istekleri ve yarış durumlarını önler (.cancel() destekli)
export function debounce(fn, delay = 200) {
  let timer;
  const wrapped = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
  wrapped.cancel = () => clearTimeout(timer);
  return wrapped;
}

// Hazırlık yüzdesine göre renk tonu (ok / warn / bad)
export function scoreTone(pct) {
  const n = Number(pct) || 0;
  if (n >= 75) return 'ok';
  if (n >= 50) return 'warn';
  return 'bad';
}

// Güvenli HTTP/HTTPS URL kontrolü (Stored XSS önlemi)
export function safeWebsiteUrl(url) {
  if (!url) return null;
  const trimmed = String(url).trim();
  return /^https?:\/\/[^\s]+$/i.test(trimmed) ? trimmed : null;
}

// Firma monogramı (hazır logosu olmayan 7.+ yeni firmalar için)
export function companyInitials(name) {
  const words = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return 'F';
  if (words.length === 1) return words[0].slice(0, 2).toLocaleUpperCase('tr-TR');
  return (words[0][0] + words[1][0]).toLocaleUpperCase('tr-TR');
}

// Görsel varlık yardımcıları: ID 1-6 için özel firma logoları, 7+ için null (monogram fallback)
export function companyLogo(id) {
  const n = Math.trunc(Number(id));
  if (Number.isInteger(n) && n >= 1 && n <= 6) {
    return `/assets/images/companies/company-${n}.jpg`;
  }
  return null;
}

export function sectorCover(id) {
  const n = Math.trunc(Math.abs(Number(id) || 1));
  return `/assets/images/sectors/sector-${((n - 1) % 5) + 1}.jpg`;
}

export const userAvatar = () => '/assets/images/avatars/user-default.jpg';
