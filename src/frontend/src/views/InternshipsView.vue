<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue';
import { api } from '../api.js';
import { notify, notifyError } from '../toast.js';
import { WORK_MODES, STATUSES, label, fmtDate, inputDate } from '../lib.js';

const props = defineProps({ mode: { type: String, default: 'student' } }); // student | all

const items = ref([]);
const students = ref([]);
const roles = ref([]);
const companies = ref([]);
const filters = reactive({
  student_id: props.mode === 'all' ? '' : (localStorage.getItem('studentId') || ''),
  company_id: '',
  role_id: '',
  status: '',
  work_mode: '',
});
const empty = () => ({
  id: null,
  student_id: filters.student_id,
  company_id: '',
  role_id: '',
  start_date: '',
  end_date: '',
  work_mode: 'onsite',
  status: 'planned',
  overall_rating: '',
  summary: '',
});
const form = reactive(empty());
const errors = reactive({});

// Seçilen firmanın sektörüne ait pozisyonları filtrele (P2-02 kuralı)
const availableRoles = computed(() => {
  if (!form.company_id) return roles.value;
  const comp = companies.value.find((c) => Number(c.id) === Number(form.company_id));
  if (!comp) return roles.value;
  return roles.value.filter((r) => Number(r.sector_id) === Number(comp.sector_id));
});

watch(
  () => form.company_id,
  () => {
    if (form.role_id && !availableRoles.value.some((r) => Number(r.id) === Number(form.role_id))) {
      form.role_id = '';
    }
  }
);

watch(
  () => props.mode,
  (m) => {
    filters.student_id = m === 'all' ? '' : (localStorage.getItem('studentId') || '');
    if (!form.id) form.student_id = filters.student_id;
    load();
  }
);

async function load() {
  if (props.mode === 'student') {
    if (filters.student_id) localStorage.setItem('studentId', filters.student_id);
    else localStorage.removeItem('studentId');
  }
  try { items.value = (await api.get('/api/internships', filters)).data; } catch (e) { notifyError(e); }
}
onMounted(async () => {
  try {
    const o = (await api.get('/api/reports/options')).data;
    students.value = o.students; roles.value = o.roles;
    companies.value = (await api.get('/api/companies')).data;
  } catch (e) { notifyError(e); }
  load();
});

function validate() {
  errors.student_id = form.student_id ? '' : 'Öğrenci seçiniz.';
  errors.company_id = form.company_id ? '' : 'Firma seçiniz.';
  errors.role_id = form.role_id ? '' : 'Pozisyon seçiniz.';
  errors.start_date = form.start_date ? '' : 'Başlangıç tarihi zorunludur.';
  if (form.status === 'completed' && !form.end_date) {
    errors.end_date = 'Tamamlanan staj için bitiş tarihi zorunludur.';
  } else if (form.end_date && form.end_date < form.start_date) {
    errors.end_date = 'Bitiş tarihi başlangıçtan önce olamaz.';
  } else {
    errors.end_date = '';
  }
  const r = form.overall_rating;
  errors.overall_rating = r === '' || r === null || (Number.isInteger(+r) && +r >= 1 && +r <= 5) ? '' : 'Puan 1-5 arasında olmalıdır.';
  return !errors.student_id && !errors.company_id && !errors.role_id && !errors.start_date && !errors.end_date && !errors.overall_rating;
}
function edit(i) {
  Object.assign(form, {
    id: i.id, student_id: i.student_id, company_id: i.company_id, role_id: i.role_id || '',
    start_date: inputDate(i.start_date), end_date: inputDate(i.end_date), work_mode: i.work_mode, status: i.status,
    overall_rating: i.overall_rating ?? '', summary: i.summary || '',
  });
}
function reset() { Object.assign(form, empty()); Object.keys(errors).forEach((k) => delete errors[k]); }

async function save() {
  if (!validate()) return;
  try {
    const body = {
      student_id: +form.student_id, company_id: +form.company_id, role_id: +form.role_id,
      start_date: form.start_date, end_date: form.end_date || null, work_mode: form.work_mode, status: form.status,
      overall_rating: form.overall_rating === '' ? null : +form.overall_rating, summary: form.summary.trim() || null,
    };
    if (form.id) await api.put(`/api/internships/${form.id}`, body); else await api.post('/api/internships', body);
    notify(form.id ? 'Staj kaydı güncellendi.' : 'Staj kaydı eklendi.');
    reset(); await load();
  } catch (e) { notifyError(e); }
}
async function remove(i) {
  if (!confirm('Bu staj kaydı silinsin mi?')) return;
  try { await api.del(`/api/internships/${i.id}`); notify('Staj kaydı silindi.'); await load(); } catch (e) { notifyError(e); }
}
</script>

<template>
  <h2 class="page">{{ props.mode === 'all' ? 'Tüm Staj Kayıtları' : 'Staj Kayıtlarım' }}</h2>
  <p class="sub">Öğrencilerin staj kayıtlarını yönetin ve filtreleyin.</p>

  <div class="card">
    <h3>{{ form.id ? 'Staj Kaydını Düzenle' : 'Yeni Staj Kaydı' }}</h3>
    <form class="row" @submit.prevent="save" novalidate>
      <label>Öğrenci
        <select v-model="form.student_id" :class="{ invalid: errors.student_id }"><option value="">Seçiniz</option><option v-for="s in students" :key="s.id" :value="s.id">{{ s.full_name }}</option></select>
        <span class="field-error">{{ errors.student_id }}</span></label>
      <label>Firma
        <select v-model="form.company_id" :class="{ invalid: errors.company_id }"><option value="">Seçiniz</option><option v-for="c in companies" :key="c.id" :value="c.id">{{ c.name }}</option></select>
        <span class="field-error">{{ errors.company_id }}</span></label>
      <label>Pozisyon
        <select v-model="form.role_id" :class="{ invalid: errors.role_id }"><option value="">Seçiniz</option><option v-for="r in availableRoles" :key="r.id" :value="r.id">{{ r.title }}</option></select>
        <span class="field-error">{{ errors.role_id }}</span></label>
      <label>Başlangıç <input v-model="form.start_date" type="date" :class="{ invalid: errors.start_date }" /><span class="field-error">{{ errors.start_date }}</span></label>
      <label>Bitiş <input v-model="form.end_date" type="date" :class="{ invalid: errors.end_date }" /><span class="field-error">{{ errors.end_date }}</span></label>
      <label>Çalışma şekli <select v-model="form.work_mode"><option v-for="(t, k) in WORK_MODES" :key="k" :value="k">{{ t }}</option></select></label>
      <label>Durum <select v-model="form.status"><option v-for="(t, k) in STATUSES" :key="k" :value="k">{{ t }}</option></select></label>
      <label>Puan (1-5) <input v-model="form.overall_rating" type="number" min="1" max="5" style="min-width:80px" :class="{ invalid: errors.overall_rating }" /><span class="field-error">{{ errors.overall_rating }}</span></label>
      <label style="flex:1">Özet <input v-model="form.summary" /></label>
      <button type="submit">{{ form.id ? 'Güncelle' : 'Ekle' }}</button>
      <button v-if="form.id" type="button" class="secondary" @click="reset">Vazgeç</button>
    </form>
  </div>

  <div class="card">
    <div class="row" style="margin-bottom:12px">
      <label>Öğrenci <select v-model="filters.student_id" @change="load"><option value="">Tümü</option><option v-for="s in students" :key="s.id" :value="s.id">{{ s.full_name }}</option></select></label>
      <label>Firma <select v-model="filters.company_id" @change="load"><option value="">Tümü</option><option v-for="c in companies" :key="c.id" :value="c.id">{{ c.name }}</option></select></label>
      <label>Pozisyon <select v-model="filters.role_id" @change="load"><option value="">Tümü</option><option v-for="r in roles" :key="r.id" :value="r.id">{{ r.title }}</option></select></label>
      <label>Durum <select v-model="filters.status" @change="load"><option value="">Tümü</option><option v-for="(t, k) in STATUSES" :key="k" :value="k">{{ t }}</option></select></label>
      <label>Çalışma şekli <select v-model="filters.work_mode" @change="load"><option value="">Tümü</option><option v-for="(t, k) in WORK_MODES" :key="k" :value="k">{{ t }}</option></select></label>
    </div>
    <table>
      <thead><tr><th>Öğrenci</th><th>Firma / Pozisyon</th><th>Tarih</th><th>Şekil</th><th>Durum</th><th>Puan</th><th></th></tr></thead>
      <tbody>
        <tr v-for="i in items" :key="i.id">
          <td>{{ i.student_name }}</td>
          <td>{{ i.company_name }}<div style="font-size:12px;color:var(--muted)">{{ i.role_title || '-' }}</div></td>
          <td>{{ fmtDate(i.start_date) }} – {{ fmtDate(i.end_date) }}</td>
          <td>{{ label(WORK_MODES, i.work_mode) }}</td><td><span class="badge">{{ label(STATUSES, i.status) }}</span></td><td>{{ i.overall_rating ?? '-' }}</td>
          <td class="actions"><button class="secondary" @click="edit(i)">Düzenle</button><button class="danger" @click="remove(i)">Sil</button></td>
        </tr>
        <tr v-if="!items.length"><td colspan="7" class="empty">Kayıt bulunamadı.</td></tr>
      </tbody>
    </table>
  </div>
</template>
