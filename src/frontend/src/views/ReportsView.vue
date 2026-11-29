<script setup>
import { ref, reactive, onMounted } from 'vue';
import { api } from '../api.js';
import { notifyError } from '../toast.js';

const top = ref([]);
const fit = ref([]);
const readiness = ref([]);
const sectors = ref([]);
const categories = ref([]);
const f = reactive({ sector: '', category: '' });

async function load() {
  try {
    top.value = (await api.get('/api/reports/top-skills', { sector: f.sector, category: f.category, limit: 15 })).data;
    fit.value = (await api.get('/api/reports/sector-fit', { sector: f.sector })).data;
    readiness.value = (await api.get('/api/reports/readiness', { limit: 15 })).data;
  } catch (e) { notifyError(e); }
}
onMounted(async () => {
  try {
    sectors.value = (await api.get('/api/companies/sectors')).data;
    categories.value = (await api.get('/api/skills/categories')).data;
  } catch (e) { notifyError(e); }
  load();
});
const maxCount = () => Math.max(1, ...top.value.map((t) => t.position_count));
const gapClass = (g) => (g >= 2 ? 'bad' : g > 0 ? 'warn' : 'ok');
</script>

<template>
  <h2 class="page">Koordinatör Raporları</h2>
  <p class="sub">Sektör talebi ve öğrenci yetkinlikleri arasındaki boşlukları izleyin.</p>

  <div class="card">
    <div class="row">
      <label>Sektör <select v-model="f.sector" @change="load"><option value="">Tüm sektörler</option><option v-for="s in sectors" :key="s">{{ s }}</option></select></label>
      <label>Yetkinlik kategorisi <select v-model="f.category" @change="load"><option value="">Tümü</option><option v-for="c in categories" :key="c">{{ c }}</option></select></label>
    </div>
  </div>

  <div class="card">
    <h3>1. En çok talep edilen yetkinlikler</h3>
    <table>
      <thead><tr><th>#</th><th>Yetkinlik</th><th>Kategori</th><th>Pozisyon sayısı</th><th>Firma</th><th>Ort. beklenen seviye</th></tr></thead>
      <tbody>
        <tr v-for="(t, i) in top" :key="t.skill_id">
          <td>{{ i + 1 }}</td><td>{{ t.name }}</td><td>{{ t.category }}</td>
          <td><div class="row" style="align-items:center;flex-wrap:nowrap"><div class="bar" style="width:100px"><span :style="{ width: (100 * t.position_count / maxCount()) + '%' }"></span></div>{{ t.position_count }}</div></td>
          <td>{{ t.company_count }}</td><td>{{ t.avg_min_level }}</td>
        </tr>
        <tr v-if="!top.length"><td colspan="6" class="empty">Veri yok.</td></tr>
      </tbody>
    </table>
  </div>

  <div class="card">
    <h3>2. Sektör uyum özeti: talep ve öğrenci yetkinlikleri</h3>
    <table>
      <thead><tr><th>Yetkinlik</th><th>Talep (pozisyon)</th><th>Ort. beklenen</th><th>Yetkin öğrenci</th><th>Öğrenci ort. seviye</th><th>Kapsama</th><th>Seviye boşluğu</th></tr></thead>
      <tbody>
        <tr v-for="r in fit" :key="r.skill_id">
          <td>{{ r.name }}</td><td>{{ r.position_count }}</td><td>{{ r.avg_required_level }}</td><td>{{ r.student_count }}</td><td>{{ r.student_avg_level }}</td>
          <td>%{{ r.student_coverage_percent }}</td>
          <td><span :class="['badge', gapClass(r.level_gap)]">{{ r.level_gap > 0 ? '+' + r.level_gap : r.level_gap }}</span></td>
        </tr>
        <tr v-if="!fit.length"><td colspan="7" class="empty">Veri yok.</td></tr>
      </tbody>
    </table>
  </div>

  <div class="card">
    <h3>3. En yüksek öğrenci-pozisyon uyumları</h3>
    <table>
      <thead><tr><th>Öğrenci</th><th>Pozisyon</th><th>Eşleşen</th><th>Seviye eksiği</th><th>Eksik</th><th>Uyum</th></tr></thead>
      <tbody>
        <tr v-for="r in readiness" :key="r.student_id + '-' + r.position_id">
          <td>{{ r.full_name }}</td><td>{{ r.title }} <span style="color:var(--muted)">({{ r.company_name }})</span></td>
          <td>{{ r.matched_count }}/{{ r.total_required }}</td><td>{{ r.insufficient_count }}</td><td>{{ r.missing_count }}</td>
          <td><div class="bar"><span :style="{ width: r.match_percent + '%' }"></span></div>%{{ r.match_percent }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

