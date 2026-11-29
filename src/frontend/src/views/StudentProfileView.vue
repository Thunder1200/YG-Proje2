<script setup>
import { ref, reactive, onMounted, watch } from 'vue';
import { api } from '../api.js';
import { notify, notifyError } from '../toast.js';
import GapResult from '../components/GapResult.vue';

const students = ref([]);
const allSkills = ref([]);
const positions = ref([]);
const studentId = ref(localStorage.getItem('studentId') || '');
const mine = ref([]);
const form = reactive({ skill_id: '', level: 3 });
const formError = ref('');
const comparePos = ref('');
const gap = ref(null);

onMounted(async () => {
  try {
    students.value = (await api.get('/api/students')).data;
    allSkills.value = (await api.get('/api/skills')).data;
    positions.value = (await api.get('/api/positions')).data;
    if (studentId.value && !students.value.some((s) => s.id == studentId.value)) studentId.value = '';
    if (studentId.value) await loadMine();
  } catch (e) { notifyError(e); }
});

async function loadMine() {
  gap.value = null;
  if (!studentId.value) { mine.value = []; return; }
  localStorage.setItem('studentId', studentId.value);
  try { mine.value = (await api.get(`/api/students/${studentId.value}/skills`)).data; } catch (e) { notifyError(e); }
}
watch(studentId, loadMine);

async function add() {
  formError.value = '';
  if (!form.skill_id) { formError.value = 'Lütfen bir yetkinlik seçin.'; return; }
  if (!(form.level >= 1 && form.level <= 5)) { formError.value = 'Seviye 1 ile 5 arasında olmalıdır.'; return; }
  try {
    await api.post(`/api/students/${studentId.value}/skills`, { skill_id: +form.skill_id, level: +form.level });
    notify('Yetkinlik profile eklendi.'); form.skill_id = ''; await loadMine();
  } catch (e) { formError.value = e.message; }
}
async function setLevel(s, level) {
  try { await api.put(`/api/students/${studentId.value}/skills/${s.skill_id}`, { level: +level }); notify('Seviye güncellendi.'); await loadMine(); }
  catch (e) { notifyError(e); await loadMine(); }
}
async function remove(s) {
  try { await api.del(`/api/students/${studentId.value}/skills/${s.skill_id}`); notify('Yetkinlik kaldırıldı.'); await loadMine(); } catch (e) { notifyError(e); }
}
async function compare() {
  gap.value = null;
  if (!comparePos.value) { notifyError(new Error('Kıyaslamak için bir pozisyon seçin.')); return; }
  try { gap.value = await api.get('/api/analysis/gap', { student_id: studentId.value, position_id: comparePos.value }); } catch (e) { notifyError(e); }
}
const available = () => allSkills.value.filter((k) => !mine.value.some((m) => m.skill_id === k.id));
</script>

<template>
  <h2 class="page">Yetkinlik Profilim</h2>
  <p class="sub">Kendinizi seçin, yetkinliklerinizi (1-5) yönetin ve bir pozisyonla kıyaslayın.</p>

  <div class="card">
    <label>Ben kimim?
      <select v-model="studentId"><option value="">Öğrenci seçiniz</option><option v-for="s in students" :key="s.id" :value="s.id">{{ s.full_name }} ({{ s.department }})</option></select>
    </label>
  </div>

  <template v-if="studentId">
    <div class="card">
      <h3>Yetkinlik ekle</h3>
      <form class="row" @submit.prevent="add" novalidate>
        <label>Yetkinlik
          <select v-model="form.skill_id"><option value="">Seçiniz</option><option v-for="k in available()" :key="k.id" :value="k.id">{{ k.name }} ({{ k.category }})</option></select>
        </label>
        <label>Seviye (1-5) <input v-model="form.level" type="number" min="1" max="5" style="min-width:80px" /></label>
        <button type="submit">Ekle</button>
      </form>
      <p v-if="formError" class="field-error">{{ formError }}</p>
    </div>

    <div class="card">
      <h3>Yetkinliklerim</h3>
      <table>
        <thead><tr><th>Yetkinlik</th><th>Kategori</th><th>Seviye</th><th></th></tr></thead>
        <tbody>
          <tr v-for="s in mine" :key="s.skill_id">
            <td>{{ s.name }}</td><td>{{ s.category }}</td>
            <td><select :value="s.level" @change="setLevel(s, $event.target.value)" style="min-width:70px"><option v-for="n in 5" :key="n" :value="n">{{ n }}</option></select></td>
            <td class="actions"><button class="danger" @click="remove(s)">Kaldır</button></td>
          </tr>
          <tr v-if="!mine.length"><td colspan="4" class="empty">Henüz yetkinlik eklenmedi.</td></tr>
        </tbody>
      </table>
    </div>

    <div class="card">
      <h3>Pozisyonla kıyasla</h3>
      <form class="row" @submit.prevent="compare">
        <label>Pozisyon
          <select v-model="comparePos"><option value="">Seçiniz</option><option v-for="p in positions" :key="p.id" :value="p.id">{{ p.company_name }} - {{ p.title }}</option></select>
        </label>
        <button type="submit">Kıyasla</button>
      </form>
    </div>
    <GapResult v-if="gap" :result="gap" />
  </template>
</template>

