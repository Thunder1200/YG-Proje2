// Backend'deki enum değerlerinin Türkçe karşılıkları ve küçük yardımcılar
export const CATEGORIES = { technical: 'Teknik', tool: 'Araç', soft_skill: 'Sosyal', language: 'Dil', methodology: 'Metodoloji' };
export const SENIORITY = { intern: 'Stajyer', junior: 'Junior', mid: 'Mid' };
export const SIZES = { startup: 'Startup', small: 'Küçük', medium: 'Orta', large: 'Büyük' };
export const WORK_MODES = { onsite: 'Ofiste', hybrid: 'Hibrit', remote: 'Uzaktan' };
export const STATUSES = { planned: 'Planlandı', ongoing: 'Devam ediyor', completed: 'Tamamlandı' };
export const IMPORTANCE = { must_have: 'Zorunlu', nice_to_have: 'Artı' };

export const label = (map, key) => map[key] || key || '-';
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('tr-TR') : '-');
// <input type="date"> için yyyy-mm-dd
export const inputDate = (d) => (d ? new Date(d).toLocaleDateString('sv-SE') : '');
