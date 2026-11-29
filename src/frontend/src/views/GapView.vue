<script setup>
import { ref, reactive, onMounted } from 'vue';
import { api } from '../api.js';
import { notifyError } from '../toast.js';
import GapResult from '../components/GapResult.vue';

const students = ref([]);
const positions = ref([]);
const studentId = ref('');
const positionId = ref('');
const result = ref(null);
const error = ref('');

onMounted(async () => {
  try {
    students.value = (await api.get('/api/students')).data;
    positions.value = (await api.get('/api/positions')).data;
  } catch (e) { notifyError(e); }
});

async function analyze() {
  error.value = '';
  result.value = null;
  if (!studentId.value || !positionId.value) { error.value = 'Lütfen öğrenci ve pozisyon seçin.'; return; }
  try {
    result.value = await api.get('/api/analysis/gap', { student_id: studentId.value, position_id: positionId.value });
  } catch (e) { error.value = e.message; }
}
</script>

<template>
  <h2 class="page">Yetkinlik Boşluğu Analizi</h2>
  <p class="sub">Bir öğrencinin seviyelerini pozisyonun beklediği minimum seviyelerle kıyaslayın.</p>
  <div class="card">
    <form class="row" @submit.prevent="analyze">
      <label>Öğrenci
        <select v-model="studentId"><option value="">Seçiniz</option><option v-for="s in students" :key="s.id" :value="s.id">{{ s.full_name }}</option></select>
      </label>
      <label>Pozisyon
        <select v-model="positionId"><option value="">Seçiniz</option><option v-for="p in positions" :key="p.id" :value="p.id">{{ p.company_name }} - {{ p.title }}</option></select>
      </label>
      <button type="submit">Analiz Et</button>
    </form>
    <p v-if="error" class="field-error">{{ error }}</p>
  </div>
  <GapResult v-if="result" :result="result" />
</template>

