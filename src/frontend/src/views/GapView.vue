<script setup>
import { ref, onMounted } from 'vue';
import { api } from '../api.js';
import { notifyError } from '../toast.js';
import GapResult from '../components/GapResult.vue';

const students = ref([]);
const roles = ref([]);
const sectors = ref([]);
const studentId = ref(localStorage.getItem('studentId') || '');
const target = ref('role'); // role | sector
const targetId = ref('');
const result = ref(null);
const error = ref('');

onMounted(async () => {
  try {
    const o = (await api.get('/api/reports/options')).data;
    students.value = o.students; roles.value = o.roles; sectors.value = o.sectors;
    if (studentId.value && !students.value.some((s) => s.id == studentId.value)) studentId.value = '';
  } catch (e) { notifyError(e); }
});

async function analyze() {
  error.value = ''; result.value = null;
  if (!studentId.value) { error.value = 'Lütfen öğrenci seçin.'; return; }
  if (!targetId.value) { error.value = target.value === 'role' ? 'Lütfen pozisyon seçin.' : 'Lütfen sektör seçin.'; return; }
  localStorage.setItem('studentId', studentId.value);
  try {
    result.value = (await api.get('/api/reports/skill-gap', {
      student_id: studentId.value, [target.value === 'role' ? 'role_id' : 'sector_id']: targetId.value,
    })).data;
  } catch (e) { error.value = e.message; }
}
</script>

<template>
  <div class="page-header">
    <h2 class="page">Yetkinlik Boşluğu Analizi</h2>
    <p class="sub">Yetkinlik seviyelerinizi bir pozisyonun veya sektörün beklentileriyle kıyaslayın.</p>
  </div>
  <div class="card">
    <form class="form-grid" @submit.prevent="analyze">
      <label>Öğrenci
        <select v-model="studentId"><option value="">Seçiniz</option><option v-for="s in students" :key="s.id" :value="s.id">{{ s.full_name }} ({{ s.department }})</option></select>
      </label>
      <label>Hedef türü
        <select v-model="target" @change="targetId = ''"><option value="role">Pozisyon</option><option value="sector">Sektör</option></select>
      </label>
      <label>{{ target === 'role' ? 'Pozisyon' : 'Sektör' }}
        <select v-model="targetId">
          <option value="">Seçiniz</option>
          <template v-if="target === 'role'"><option v-for="r in roles" :key="r.id" :value="r.id">{{ r.title }} ({{ r.sector_name }})</option></template>
          <template v-else><option v-for="s in sectors" :key="s.id" :value="s.id">{{ s.name }}</option></template>
        </select>
      </label>
      <div class="form-actions">
        <button type="submit">Analiz Et</button>
      </div>
    </form>
    <p v-if="error" class="field-error" style="margin-top:10px">{{ error }}</p>
  </div>
  <GapResult v-if="result" :result="result" />
</template>
