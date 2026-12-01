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
  <div class="page-header">
    <h2 class="page">Koordinatör Raporları</h2>
    <p class="sub">Sektör talebi ve öğrenci yetkinlikleri arasındaki boşlukları karar destek özetleriyle izleyin.</p>
  </div>

  <div class="filter-bar">
    <label>Sektör <select v-model="f.sector_id" @change="load"><option value="">Tüm sektörler</option><option v-for="s in sectors" :key="s.id" :value="s.id">{{ s.name }}</option></select></label>
    <label>Yetkinlik kategorisi (Rapor 1) <select v-model="f.category" @change="load"><option value="">Tümü</option><option v-for="(t, k) in CATEGORIES" :key="k" :value="k">{{ t }}</option></select></label>
  </div>

  <div v-if="top" class="card">
    <h3>1. En Çok Talep Edilen Yetkinlikler</h3>
    <div class="insight-box">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
      <span>{{ top.summary.insight }}</span>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th class="center">#</th>
            <th>Yetkinlik</th>
            <th class="center">Kategori</th>
            <th>Talep Eden Pozisyon</th>
            <th class="num">Ort. Beklenen</th>
            <th class="num">Yetkin Öğrenci</th>
            <th class="center">Öncelik</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(t, i) in top.items" :key="t.skill_id">
            <td class="center" style="color:var(--muted);font-weight:600">{{ i + 1 }}</td>
            <td class="cell-title">{{ t.skill_name }}</td>
            <td class="center"><span class="badge neutral">{{ label(CATEGORIES, t.category) }}</span></td>
            <td>
              <div class="bar-cell">
                <div class="bar"><span :style="{ width: t.role_demand_pct + '%' }"></span></div>
                <span>{{ t.role_demand_count }} (%{{ t.role_demand_pct }})</span>
              </div>
            </td>
            <td class="num">{{ t.avg_required_level }} / 5</td>
            <td class="num">{{ t.proficient_student_count }}/{{ t.student_count }} (%{{ t.student_coverage_pct }})</td>
            <td class="center"><span :class="['badge', prio[t.priority_status]]">{{ label(prioLabels, t.priority_status) }}</span></td>
          </tr>
          <tr v-if="!top.items.length"><td colspan="7" class="empty">Veri yok.</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <template v-if="gaps">
    <div class="card">
      <h3>2. Öğrenci Yetkinlik Boşlukları: En Yaygın Eksikler</h3>
      <div class="insight-box">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
        <span>{{ gaps.summary.insight }}</span>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Yetkinlik</th>
              <th class="center">Kategori</th>
              <th class="num">Etkilenen Öğrenci</th>
              <th class="num">Etkilenen Pozisyon</th>
              <th class="num">Ort. Seviye Boşluğu</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="g in gaps.most_common_gaps" :key="g.skill_id">
              <td class="cell-title">{{ g.skill_name }}</td>
              <td class="center"><span class="badge neutral">{{ label(CATEGORIES, g.category) }}</span></td>
              <td class="num">{{ g.affected_student_count }} (%{{ g.affected_student_pct }})</td>
              <td class="num">{{ g.affected_role_count }}</td>
              <td class="num"><strong>{{ g.avg_gap_level }}</strong></td>
            </tr>
            <tr v-if="!gaps.most_common_gaps.length"><td colspan="5" class="empty">Veri yok.</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <h3>Öğrenci Hazırlık Durumu</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Öğrenci</th>
              <th>Bölüm</th>
              <th>Ort. Hazırlık</th>
              <th>En Uygun Pozisyon</th>
              <th>Öncelikli Eksikler</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in gaps.student_readiness" :key="s.student_id">
              <td class="cell-title">{{ s.full_name }}</td>
              <td>{{ s.department || '-' }}</td>
              <td>
                <div class="bar-cell">
                  <div class="bar"><span :style="{ width: s.avg_readiness_pct + '%' }"></span></div>
                  <span>%{{ s.avg_readiness_pct }}</span>
                </div>
              </td>
              <td>
                <span v-if="s.best_fit_role" class="badge ok">
                  {{ s.best_fit_role.role_title }} (%{{ s.best_fit_role.readiness_pct }})
                </span>
                <span v-else>-</span>
              </td>
              <td>{{ s.best_fit_role?.priority_gaps?.join(', ') || '-' }}</td>
            </tr>
            <tr v-if="!gaps.student_readiness.length"><td colspan="5" class="empty">Veri yok.</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </template>
</template>
