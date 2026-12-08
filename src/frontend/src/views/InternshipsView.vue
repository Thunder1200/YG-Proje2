<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { api } from '../api.js';
import { authState, currentRole } from '../auth.js';
import { fetchUpdatedStudents, openAddStudentModal, studentsRevision } from '../studentModal.js';
import { notify, notifyError } from '../toast.js';
import {
  STATUSES,
  WORK_MODES,
  companyInitials,
  companyLogo,
  fmtDate,
  inputDate,
  label,
  userAvatar,
} from '../lib.js';

const props = defineProps({ mode: { type: String, default: 'student' } }); // student | all
const isStudent = computed(() => currentRole.value === 'student');

const formCard = ref(null);
const items = ref([]);
const students = ref([]);
const roles = ref([]);
const companies = ref([]);
const loading = ref(true);
const saving = ref(false);
const deletingId = ref(null);
let loadSeq = 0;

const filters = reactive({
  student_id: '',
  company_id: '',
  role_id: '',
  status: '',
  work_mode: '',
});
const empty = () => ({
  id: null,
  student_id: isStudent.value
    ? authState.user?.id || ''
    : props.mode === 'student'
      ? filters.student_id
      : '',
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

const hasFilters = computed(() =>
  Boolean(
    (!isStudent.value && filters.student_id) ||
      filters.company_id ||
      filters.role_id ||
      filters.status ||
      filters.work_mode
  )
);

// Seçilen firmanın sektörüne ait pozisyonları filtrele (DB domain kuralıyla uyumlu)
const availableRoles = computed(() => {
  if (!form.company_id) return roles.value;
  const comp = companies.value.find((c) => Number(c.id) === Number(form.company_id));
  if (!comp) return roles.value;
  return roles.value.filter((r) => Number(r.sector_id) === Number(comp.sector_id));
});

function validStoredStudentId() {
  if (isStudent.value) return authState.user?.id || '';
  const stored = localStorage.getItem('studentId') || '';
  if (!stored) return '';
  const match = students.value.find((s) => String(s.id) === String(stored));
  if (!match) {
    localStorage.removeItem('studentId');
    return '';
  }
  return match.id;
}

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
    filters.company_id = '';
    filters.role_id = '';
    filters.status = '';
    filters.work_mode = '';
    filters.student_id = m === 'all' ? '' : validStoredStudentId();
    reset();
    load();
  }
);

function onStudentFilterChange() {
  if (props.mode === 'student' && !form.id) {
    form.student_id = filters.student_id;
  }
  load();
}

async function load() {
  if (isStudent.value) {
    filters.student_id = authState.user?.id || '';
  } else if (props.mode === 'student') {
    if (filters.student_id) localStorage.setItem('studentId', String(filters.student_id));
    else localStorage.removeItem('studentId');
  }
  const seq = ++loadSeq;
  loading.value = true;
  try {
    const res = await api.get('/api/internships', filters);
    if (seq === loadSeq) items.value = res.data;
  } catch (e) {
    if (seq === loadSeq) notifyError(e);
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}

watch(studentsRevision, async () => {
  try {
    students.value = await fetchUpdatedStudents();
  } catch (e) {
    notifyError(e);
  }
});

let isMounted = true;
onBeforeUnmount(() => {
  isMounted = false;
});

onMounted(async () => {
  try {
    const [optRes, compRes] = await Promise.all([
      api.get('/api/reports/options'),
      api.get('/api/companies'),
    ]);
    if (!isMounted) return;
    students.value = optRes.data.students;
    roles.value = optRes.data.roles;
    companies.value = compRes.data;
    if (isStudent.value) {
      filters.student_id = authState.user?.id || '';
      if (!form.id) form.student_id = filters.student_id;
    } else if (props.mode === 'student') {
      filters.student_id = validStoredStudentId();
      if (!form.id) form.student_id = filters.student_id;
    }
  } catch (e) {
    if (!isMounted) return;
    notifyError(e);
  }
  if (isMounted) load();
});

function clearErrors() {
  Object.keys(errors).forEach((k) => delete errors[k]);
}

function validate() {
  errors.student_id = form.student_id ? '' : 'Öğrenci seçiniz.';
  errors.company_id = form.company_id ? '' : 'Firma seçiniz.';
  errors.start_date = form.start_date ? '' : 'Başlangıç tarihi zorunludur.';
  if (form.status === 'completed' && !form.end_date) {
    errors.end_date = 'Tamamlanan staj için bitiş tarihi zorunludur.';
  } else if (form.end_date && form.start_date && form.end_date < form.start_date) {
    errors.end_date = 'Bitiş tarihi başlangıçtan önce olamaz.';
  } else {
    errors.end_date = '';
  }
  const r = form.overall_rating;
  errors.overall_rating =
    r === '' || r === null || (Number.isInteger(+r) && +r >= 1 && +r <= 5)
      ? ''
      : 'Puan 1-5 arasında olmalıdır.';
  return !errors.student_id && !errors.company_id && !errors.start_date && !errors.end_date && !errors.overall_rating;
}

function edit(i) {
  clearErrors();
  Object.assign(form, {
    id: i.id,
    student_id: i.student_id,
    company_id: i.company_id,
    role_id: i.role_id || '',
    start_date: inputDate(i.start_date),
    end_date: inputDate(i.end_date),
    work_mode: i.work_mode,
    status: i.status,
    overall_rating: i.overall_rating ?? '',
    summary: i.summary || '',
  });
  formCard.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function reset() {
  Object.assign(form, empty());
  clearErrors();
}

function resetFilters() {
  filters.student_id = isStudent.value ? authState.user?.id || '' : '';
  filters.company_id = '';
  filters.role_id = '';
  filters.status = '';
  filters.work_mode = '';
  load();
}

function formatEndDate(i) {
  if (i.end_date) return fmtDate(i.end_date);
  return i.status === 'ongoing' ? 'Devam ediyor' : 'Belirtilmedi';
}

async function save() {
  if (saving.value || !validate()) return;
  saving.value = true;
  try {
    const body = {
      student_id: +form.student_id,
      company_id: +form.company_id,
      role_id: form.role_id ? +form.role_id : null,
      start_date: form.start_date,
      end_date: form.end_date || null,
      work_mode: form.work_mode,
      status: form.status,
      overall_rating: form.overall_rating === '' ? null : +form.overall_rating,
      summary: form.summary.trim() || null,
    };
    const isEdit = Boolean(form.id);
    if (isEdit) await api.put(`/api/internships/${form.id}`, body);
    else await api.post('/api/internships', body);
    notify(isEdit ? 'Staj kaydı güncellendi.' : 'Staj kaydı eklendi.');
    reset();
    await load();
  } catch (e) {
    notifyError(e);
  } finally {
    saving.value = false;
  }
}

async function remove(i) {
  if (deletingId.value !== null) return;
  if (!confirm(`${i.student_name} – ${i.company_name} staj kaydı silinsin mi?`)) return;
  deletingId.value = i.id;
  try {
    await api.del(`/api/internships/${i.id}`);
    if (form.id === i.id) reset();
    notify('Staj kaydı silindi.');
    await load();
  } catch (e) {
    notifyError(e);
  } finally {
    deletingId.value = null;
  }
}
</script>

<template>
  <div class="page-header-row">
    <div class="page-header">
      <h2 class="page">{{ props.mode === 'all' ? 'Tüm Staj Kayıtları' : 'Staj Kayıtlarım' }}</h2>
      <p class="sub">
        {{
          props.mode === 'all'
            ? 'Tüm öğrencilerin staj geçmişini ve değerlendirmelerini inceleyin ve yönetin.'
            : 'Kendi staj kayıtlarınızı ekleyin, güncelleyin ve durumlarına göre takip edin.'
        }}
      </p>
    </div>
    <button v-if="props.mode === 'all' && !isStudent" type="button" @click="openAddStudentModal">
      + Yeni Öğrenci Ekle
    </button>
  </div>

  <div ref="formCard" class="card">
    <h3>{{ form.id ? 'Staj Kaydını Düzenle' : 'Yeni Staj Kaydı' }}</h3>
    <form class="form-grid" @submit.prevent="save" novalidate>
      <label v-if="isStudent">Öğrenci
        <input type="text" :value="authState.user?.full_name || ''" disabled />
      </label>
      <label v-else>Öğrenci
        <select v-model="form.student_id" :class="{ invalid: errors.student_id }">
          <option value="">Seçiniz</option>
          <option v-for="s in students" :key="s.id" :value="s.id">{{ s.full_name }}</option>
        </select>
        <span class="field-error">{{ errors.student_id }}</span>
      </label>
      <label>Firma
        <select v-model="form.company_id" :class="{ invalid: errors.company_id }">
          <option value="">Seçiniz</option>
          <option v-for="c in companies" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
        <span class="field-error">{{ errors.company_id }}</span>
      </label>
      <label>Pozisyon (opsiyonel)
        <select v-model="form.role_id">
          <option value="">Seçilmedi</option>
          <option v-for="r in availableRoles" :key="r.id" :value="r.id">{{ r.title }}</option>
        </select>
        <span v-if="form.company_id && !availableRoles.length" class="cell-sub">Bu firmanın sektöründe tanımlı pozisyon yok.</span>
      </label>
      <label>Başlangıç
        <input v-model="form.start_date" type="date" :class="{ invalid: errors.start_date }" />
        <span class="field-error">{{ errors.start_date }}</span>
      </label>
      <label>Bitiş
        <input v-model="form.end_date" type="date" :class="{ invalid: errors.end_date }" />
        <span class="field-error">{{ errors.end_date }}</span>
      </label>
      <label>Çalışma Modeli
        <select v-model="form.work_mode">
          <option v-for="(t, k) in WORK_MODES" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <label>Durum
        <select v-model="form.status">
          <option v-for="(t, k) in STATUSES" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <label>Puan (1–5)
        <input v-model="form.overall_rating" type="number" min="1" max="5" placeholder="Opsiyonel" :class="{ invalid: errors.overall_rating }" />
        <span class="field-error">{{ errors.overall_rating }}</span>
      </label>
      <label class="span-2">Özet
        <input v-model="form.summary" maxlength="500" placeholder="Kısa staj değerlendirmesi (opsiyonel)..." />
      </label>
      <div class="form-actions">
        <button type="submit" :disabled="saving">{{ saving ? 'Kaydediliyor...' : form.id ? 'Güncelle' : 'Ekle' }}</button>
        <button v-if="form.id" type="button" class="secondary" :disabled="saving" @click="reset">Vazgeç</button>
      </div>
    </form>
  </div>

  <div class="card">
    <div class="filter-bar">
      <label v-if="!isStudent">Öğrenci
        <select v-model="filters.student_id" @change="onStudentFilterChange">
          <option value="">Tümü</option>
          <option v-for="s in students" :key="s.id" :value="s.id">{{ s.full_name }}</option>
        </select>
      </label>
      <label>Firma
        <select v-model="filters.company_id" @change="load">
          <option value="">Tümü</option>
          <option v-for="c in companies" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </label>
      <label>Pozisyon
        <select v-model="filters.role_id" @change="load">
          <option value="">Tümü</option>
          <option v-for="r in roles" :key="r.id" :value="r.id">{{ r.title }}</option>
        </select>
      </label>
      <label>Durum
        <select v-model="filters.status" @change="load">
          <option value="">Tümü</option>
          <option v-for="(t, k) in STATUSES" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <label>Çalışma Modeli
        <select v-model="filters.work_mode" @change="load">
          <option value="">Tümü</option>
          <option v-for="(t, k) in WORK_MODES" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <div v-if="hasFilters" class="filter-actions">
        <button type="button" class="secondary" @click="resetFilters">Sıfırla</button>
      </div>
    </div>

    <div class="card-meta">
      <p class="sub">{{ loading ? 'Yükleniyor...' : `Toplam ${items.length} staj kaydı` }}</p>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Öğrenci</th>
            <th>Firma / Pozisyon</th>
            <th>Tarih Aralığı</th>
            <th class="center">Çalışma Modeli</th>
            <th class="center">Durum</th>
            <th class="num">Puan</th>
            <th class="col-actions">İşlemler</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td colspan="7">
              <div class="skeleton-row">
                <div class="skeleton-line" style="width:72%"></div>
                <div class="skeleton-line" style="width:48%"></div>
              </div>
            </td>
          </tr>
          <template v-else>
            <tr v-for="i in items" :key="i.id">
              <td>
                <div class="entity-cell">
                  <img :src="userAvatar()" :alt="i.student_name" class="entity-avatar" @error="(e) => (e.target.style.display = 'none')" />
                  <span class="cell-title">{{ i.student_name }}</span>
                </div>
              </td>
              <td>
                <div class="entity-cell">
                  <img
                    v-if="companyLogo(i.company_id)"
                    :key="i.company_id"
                    :src="companyLogo(i.company_id)"
                    :alt="i.company_name"
                    class="entity-logo sm"
                    @error="(e) => (e.target.style.display = 'none')"
                  />
                  <span v-else class="entity-monogram sm" aria-hidden="true">{{ companyInitials(i.company_name) }}</span>
                  <div>
                    <div class="cell-title">{{ i.company_name }}</div>
                    <div class="cell-sub">{{ i.role_title || 'Pozisyon belirtilmedi' }}</div>
                    <div v-if="i.summary" class="cell-sub summary-line" :title="i.summary">{{ i.summary }}</div>
                  </div>
                </div>
              </td>
              <td style="white-space:nowrap;font-variant-numeric:tabular-nums">
                {{ fmtDate(i.start_date) }} – {{ formatEndDate(i) }}
              </td>
              <td class="center"><span class="badge neutral">{{ label(WORK_MODES, i.work_mode) }}</span></td>
              <td class="center">
                <span :class="['badge', i.status === 'completed' ? 'ok' : i.status === 'ongoing' ? 'warn' : '']">
                  {{ label(STATUSES, i.status) }}
                </span>
              </td>
              <td class="num">
                <div v-if="i.overall_rating" class="level-meter">
                  <span class="level-track"><span :class="['level-fill', i.overall_rating >= 4 ? 'ok' : i.overall_rating <= 2 ? 'warn' : '']" :style="{ width: (i.overall_rating * 20) + '%' }"></span></span>
                  <span>{{ i.overall_rating }} / 5</span>
                </div>
                <span v-else>-</span>
              </td>
              <td class="actions">
                <div class="action-group">
                  <button class="secondary btn-sm" @click="edit(i)">Düzenle</button>
                  <button class="danger btn-sm" :disabled="deletingId === i.id" @click="remove(i)">
                    {{ deletingId === i.id ? 'Siliniyor...' : 'Sil' }}
                  </button>
                </div>
              </td>
            </tr>
            <tr v-if="!items.length">
              <td colspan="7">
                <div class="empty-state">
                  <img src="/assets/images/empty-search.jpg" alt="" class="empty-illu" />
                  <span class="empty-title">Staj kaydı bulunamadı</span>
                  <span class="empty-desc">Filtreleri temizleyebilir veya yukarıdan yeni staj kaydı ekleyebilirsiniz.</span>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>
</template>
