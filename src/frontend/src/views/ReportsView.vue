<script setup>
import { ref, reactive, onMounted } from 'vue';
import { api } from '../api.js';
import { notifyError } from '../toast.js';
import { CATEGORIES, label } from '../lib.js';

const top = ref(null);
const gaps = ref(null);
const sectors = ref([]);
const f = reactive({ sector_id: '', category: '' });

async function load() {
  try {
    top.value = (await api.get('/api/reports/top-skills', { sector_id: f.sector_id, category: f.category, limit: 15 })).data;
    gaps.value = (await api.get('/api/reports/student-gaps', { sector_id: f.sector_id })).data;
  } catch (e) { notifyError(e); }
}
onMounted(async () => {
  try { sectors.value = (await api.get('/api/reports/options')).data.sectors; } catch (e) { notifyError(e); }
  load();
});
const prio = { critical: 'bad', high: 'warn', balanced: 'ok' };
const prioLabels = { critical: 'Kritik', high: 'Yüksek', balanced: 'Dengeli' };
</script>

<template>
  <h2 class="page">Koordinatör Raporları</h2>
  <p class="sub">Sektör talebi ve öğrenci yetkinlikleri arasındaki boşlukları izleyin.</p>

  <div class="card">
    <div class="row">
      <label>Sektör <select v-model="f.sector_id" @change="load"><option value="">Tüm sektörler</option><option v-for="s in sectors" :key="s.id" :value="s.id">{{ s.name }}</option></select></label>
      <label>Yetkinlik kategorisi (Rapor 1) <select v-model="f.category" @change="load"><option value="">Tümü</option><option v-for="(t, k) in CATEGORIES" :key="k" :value="k">{{ t }}</option></select></label>
    </div>
  </div>

  <div v-if="top" class="card">
    <h3>1. En çok talep edilen yetkinlikler</h3>
    <p>{{ top.summary.insight }}</p>
    <table>
      <thead><tr><th>#</th><th>Yetkinlik</th><th>Kategori</th><th>Talep eden pozisyon</th><th>Ort. beklenen seviye</th><th>Yetkin öğrenci</th><th>Öncelik</th></tr></thead>
      <tbody>
        <tr v-for="(t, i) in top.items" :key="t.skill_id">
          <td>{{ i + 1 }}</td><td>{{ t.skill_name }}</td><td>{{ label(CATEGORIES, t.category) }}</td>
          <td><div class="row" style="align-items:center;flex-wrap:nowrap"><div class="bar" style="width:100px"><span :style="{ width: t.role_demand_pct + '%' }"></span></div>{{ t.role_demand_count }} (%{{ t.role_demand_pct }})</div></td>
          <td>{{ t.avg_required_level }}</td><td>{{ t.proficient_student_count }}/{{ t.student_count }} (%{{ t.student_coverage_pct }})</td>
          <td><span :class="['badge', prio[t.priority_status]]">{{ label(prioLabels, t.priority_status) }}</span></td>
        </tr>
        <tr v-if="!top.items.length"><td colspan="7" class="empty">Veri yok.</td></tr>
      </tbody>
    </table>
  </div>

  <template v-if="gaps">
    <div class="card">
      <h3>2. Öğrenci yetkinlik boşlukları: en yaygın eksikler</h3>
      <p>{{ gaps.summary.insight }}</p>
      <table>
        <thead><tr><th>Yetkinlik</th><th>Kategori</th><th>Etkilenen öğrenci</th><th>Etkilenen pozisyon</th><th>Ort. seviye boşluğu</th></tr></thead>
        <tbody>
          <tr v-for="g in gaps.most_common_gaps" :key="g.skill_id">
            <td>{{ g.skill_name }}</td><td>{{ label(CATEGORIES, g.category) }}</td>
            <td>{{ g.affected_student_count }} (%{{ g.affected_student_pct }})</td><td>{{ g.affected_role_count }}</td><td>{{ g.avg_gap_level }}</td>
          </tr>
          <tr v-if="!gaps.most_common_gaps.length"><td colspan="5" class="empty">Veri yok.</td></tr>
        </tbody>
      </table>
    </div>

    <div class="card">
      <h3>Öğrenci hazırlık durumu</h3>
      <table>
        <thead><tr><th>Öğrenci</th><th>Bölüm</th><th>Ort. hazırlık</th><th>En uygun pozisyon</th><th>Öncelikli eksikler</th></tr></thead>
        <tbody>
          <tr v-for="s in gaps.student_readiness" :key="s.student_id">
            <td>{{ s.full_name }}</td><td>{{ s.department }}</td>
            <td><div class="bar"><span :style="{ width: s.avg_readiness_pct + '%' }"></span></div>%{{ s.avg_readiness_pct }}</td>
            <td>{{ s.best_fit_role ? `${s.best_fit_role.role_title} (%${s.best_fit_role.readiness_pct})` : '-' }}</td>
            <td>{{ s.best_fit_role?.priority_gaps?.join(', ') || '-' }}</td>
          </tr>
          <tr v-if="!gaps.student_readiness.length"><td colspan="5" class="empty">Veri yok.</td></tr>
        </tbody>
      </table>
    </div>
  </template>
</template>
