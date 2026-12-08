<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '../api.js';
import { authState, currentRole } from '../auth.js';
import { fetchUpdatedStudents, studentsRevision } from '../studentModal.js';
import { notifyError } from '../toast.js';
import GapResult from '../components/GapResult.vue';

const route = useRoute();
const students = ref([]);
const roles = ref([]);
const sectors = ref([]);
const isStudent = computed(() => currentRole.value === 'student');
const studentId = ref(
  currentRole.value === 'student'
    ? authState.user?.id || ''
    : localStorage.getItem('studentId') || ''
);
const target = ref('role'); // role | sector
const targetId = ref('');
const result = ref(null);
const loading = ref(false);
const error = ref('');
let requestSeq = 0;

function applyQueryAndAnalyze() {
  const q = route.query;
  let shouldRun = false;

  if (isStudent.value) {
    studentId.value = authState.user?.id || '';
  } else if (q.student_id && students.value.some((s) => String(s.id) === String(q.student_id))) {
    studentId.value = Number(q.student_id);
  }
  if (q.role_id && roles.value.some((r) => String(r.id) === String(q.role_id))) {
    target.value = 'role';
    targetId.value = Number(q.role_id);
    shouldRun = true;
  } else if (q.sector_id && sectors.value.some((s) => String(s.id) === String(q.sector_id))) {
    target.value = 'sector';
    targetId.value = Number(q.sector_id);
    shouldRun = true;
  }

  if (shouldRun && !studentId.value && students.value.length) {
    studentId.value = students.value[0].id;
  }
  if (shouldRun && studentId.value && targetId.value) {
    analyze();
  }
}

let isMounted = true;
onBeforeUnmount(() => {
  isMounted = false;
});

onMounted(async () => {
  try {
    const o = (await api.get('/api/reports/options')).data;
    if (!isMounted) return;
    students.value = o.students;
    roles.value = o.roles;
    sectors.value = o.sectors;
    if (isStudent.value) {
      studentId.value = authState.user?.id || '';
    } else if (studentId.value && !students.value.some((s) => String(s.id) === String(studentId.value))) {
      studentId.value = '';
      localStorage.removeItem('studentId');
    }
    applyQueryAndAnalyze();
  } catch (e) {
    if (!isMounted) return;
    notifyError(e);
  }
});

watch(studentsRevision, async () => {
  if (isStudent.value) return;
  try {
    students.value = await fetchUpdatedStudents();
  } catch (e) {
    notifyError(e);
  }
});

watch(
  () => route.query,
  () => {
    if (roles.value.length || sectors.value.length) applyQueryAndAnalyze();
  }
);

async function analyze() {
  error.value = '';
  if (isStudent.value && authState.user?.id) {
    studentId.value = authState.user.id;
  }
  if (!studentId.value) {
    error.value = 'Lütfen öğrenci seçin.';
    return;
  }
  if (!targetId.value) {
    error.value = target.value === 'role' ? 'Lütfen pozisyon seçin.' : 'Lütfen sektör seçin.';
    return;
  }
  if (!isStudent.value) {
    localStorage.setItem('studentId', String(studentId.value));
  }

  const seq = ++requestSeq;
  loading.value = true;
  try {
    const res = await api.get('/api/reports/skill-gap', {
      student_id: studentId.value,
      [target.value === 'role' ? 'role_id' : 'sector_id']: targetId.value,
    });
    if (seq === requestSeq) {
      result.value = res.data;
    }
  } catch (e) {
    if (seq === requestSeq) {
      error.value = e?.message || String(e);
      result.value = null;
    }
  } finally {
    if (seq === requestSeq) {
      loading.value = false;
    }
  }
}
</script>

<template>
  <div class="page-header">
    <h2 class="page">Yetkinlik Boşluğu Analizi</h2>
    <p class="sub">Yetkinlik seviyelerinizi bir pozisyonun veya sektörün beklentileriyle kıyaslayın.</p>
  </div>
  <div class="card">
    <form class="form-grid" @submit.prevent="analyze">
      <label v-if="isStudent">Öğrenci
        <input
          type="text"
          :value="`${authState.user?.full_name || ''}${authState.user?.department ? ` (${authState.user.department})` : ''}`"
          disabled
        />
      </label>
      <label v-else>Öğrenci
        <select v-model="studentId">
          <option value="">Seçiniz</option>
          <option v-for="s in students" :key="s.id" :value="s.id">
            {{ s.full_name }}{{ s.department ? ` (${s.department})` : '' }}
          </option>
        </select>
      </label>
      <label>Hedef türü
        <select v-model="target" @change="targetId = ''">
          <option value="role">Pozisyon</option>
          <option value="sector">Sektör</option>
        </select>
      </label>
      <label>{{ target === 'role' ? 'Pozisyon' : 'Sektör' }}
        <select v-model="targetId">
          <option value="">Seçiniz</option>
          <template v-if="target === 'role'">
            <option v-for="r in roles" :key="r.id" :value="r.id">{{ r.title }} ({{ r.sector_name }})</option>
          </template>
          <template v-else>
            <option v-for="s in sectors" :key="s.id" :value="s.id">{{ s.name }}</option>
          </template>
        </select>
      </label>
      <div class="form-actions">
        <button type="submit" :disabled="loading">{{ loading ? 'Analiz Ediliyor...' : 'Analiz Et' }}</button>
      </div>
    </form>
    <p v-if="error" class="field-error" style="margin-top:10px">{{ error }}</p>
  </div>

  <div v-if="loading" class="card">
    <div class="skeleton-row">
      <div class="skeleton-line" style="width:45%;height:18px"></div>
      <div class="skeleton-line" style="width:85%"></div>
      <div class="skeleton-line" style="width:65%"></div>
    </div>
  </div>
  <GapResult v-else-if="result" :result="result" />
  <div v-else class="card hero-card">
    <div class="hero-copy">
      <h3>Öğrenci Yetkinlikleri &amp; Sektör Beklentileri</h3>
      <p>
        Yukarıdan bir öğrenci ve hedef pozisyon ya da sektör seçerek eşleşen yetkinlikleri,
        seviye açıklarını ve kişiselleştirilmiş hazırlık skorunu anında görüntüleyin.
      </p>
      <div class="hero-points">
        <span class="badge ok">Eşleşen Yetkinlikler</span>
        <span class="badge warn">Seviye Boşluğu Analizi</span>
        <span class="badge">Hazırlık Yüzdesi (%)</span>
      </div>
    </div>
    <div class="hero-visual">
      <img src="/assets/images/hero-skill-map.jpg" alt="Yetkinlik eşleştirme ve analiz görseli" />
    </div>
  </div>
</template>
