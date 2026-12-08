<script setup>
import { ref, reactive, watch, onMounted, onBeforeUnmount } from 'vue';
import { api } from '../api.js';
import { openAddStudentModal, studentsRevision } from '../studentModal.js';
import { notifyError } from '../toast.js';
import { CATEGORIES, label, scoreTone, sectorCover, userAvatar } from '../lib.js';

const top = ref(null);
const gaps = ref(null);
const sectors = ref([]);
const loadingTop = ref(true);
const loadingGaps = ref(true);
const f = reactive({ sector_id: '', category: '' });
let topSeq = 0;
let gapsSeq = 0;

async function loadTop() {
  const seq = ++topSeq;
  loadingTop.value = true;
  try {
    const res = await api.get('/api/reports/top-skills', {
      sector_id: f.sector_id,
      category: f.category,
      limit: 15,
    });
    if (seq === topSeq) top.value = res.data;
  } catch (e) {
    if (seq === topSeq) notifyError(e);
  } finally {
    if (seq === topSeq) loadingTop.value = false;
  }
}

async function loadGaps() {
  const seq = ++gapsSeq;
  loadingGaps.value = true;
  try {
    const res = await api.get('/api/reports/student-gaps', {
      sector_id: f.sector_id,
    });
    if (seq === gapsSeq) gaps.value = res.data;
  } catch (e) {
    if (seq === gapsSeq) notifyError(e);
  } finally {
    if (seq === gapsSeq) loadingGaps.value = false;
  }
}

function loadAll() {
  return Promise.all([loadTop(), loadGaps()]);
}

function resetFilters() {
  f.sector_id = '';
  f.category = '';
  loadAll();
}

let isMounted = true;
onBeforeUnmount(() => {
  isMounted = false;
});

onMounted(async () => {
  try {
    const res = await api.get('/api/reports/options');
    if (!isMounted) return;
    sectors.value = res.data.sectors;
  } catch (e) {
    if (!isMounted) return;
    notifyError(e);
  }
  if (isMounted) loadAll();
});

watch(studentsRevision, () => {
  loadAll();
});

const prio = { critical: 'bad', high: 'warn', balanced: 'ok' };
const prioLabels = { critical: 'Kritik', high: 'Yüksek', balanced: 'Dengeli' };
</script>

<template>
  <div class="page-header-row">
    <div class="page-header">
      <h2 class="page">Koordinatör Raporları</h2>
      <p class="sub">Sektör talebi ve öğrenci yetkinlikleri arasındaki boşlukları karar destek özetleriyle izleyin.</p>
    </div>
    <button type="button" @click="openAddStudentModal">+ Yeni Öğrenci Ekle</button>
  </div>

  <div class="filter-bar">
    <label>Sektör
      <select v-model="f.sector_id" @change="loadAll">
        <option value="">Tüm sektörler</option>
        <option v-for="s in sectors" :key="s.id" :value="s.id">{{ s.name }}</option>
      </select>
    </label>
    <div v-if="f.sector_id || f.category" class="filter-actions">
      <button type="button" class="secondary" @click="resetFilters">Filtreleri Sıfırla</button>
    </div>
  </div>

  <div v-if="f.sector_id" class="sector-banner">
    <img :key="f.sector_id" :src="sectorCover(f.sector_id)" alt="" @error="(e) => (e.target.style.display = 'none')" />
    <div>
      <div class="cell-title">{{ sectors.find((s) => Number(s.id) === Number(f.sector_id))?.name }}</div>
      <div class="cell-sub">Raporlar seçili sektör kapsamında filtreleniyor.</div>
    </div>
  </div>

  <!-- Yönetici KPI Özet Kartları -->
  <div v-if="top && gaps" class="grid4">
    <div class="kpi-box">
      <div class="stat">
        {{ top.summary.total_roles_analyzed }}
        <small>İncelenen Pozisyon · {{ top.summary.total_internships_analyzed }} staj</small>
      </div>
    </div>
    <div class="kpi-box">
      <div class="stat" :style="{ color: top.summary.critical_skill_count > 0 ? 'var(--danger)' : 'var(--ok)' }">
        {{ top.summary.critical_skill_count }}
        <small>Kritik Yetkinlik Açığı</small>
      </div>
    </div>
    <div class="kpi-box">
      <div class="stat">
        %{{ gaps.summary.avg_best_fit_readiness_pct }}
        <small>Ort. En Uygun Hazırlık</small>
      </div>
      <div class="bar">
        <span
          :class="scoreTone(gaps.summary.avg_best_fit_readiness_pct)"
          :style="{ width: gaps.summary.avg_best_fit_readiness_pct + '%' }"
        ></span>
      </div>
    </div>
    <div class="kpi-box">
      <div class="stat" style="color:var(--ok)">
        {{ gaps.summary.students_ready_above_70_count }} / {{ gaps.summary.total_students }}
        <small>%70 ve Üzeri Hazır Öğrenci</small>
      </div>
    </div>
  </div>

  <!-- RAPOR 1 -->
  <div class="card">
    <div class="card-header-row">
      <h3 style="margin:0">1. En Çok Talep Edilen Yetkinlikler</h3>
      <label class="inline-filter">
        Kategori
        <select v-model="f.category" @change="loadTop">
          <option value="">Tümü</option>
          <option v-for="(t, k) in CATEGORIES" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
    </div>

    <div v-if="loadingTop && !top" class="skeleton-row">
      <div class="skeleton-line" style="width:72%"></div>
      <div class="skeleton-line" style="width:50%"></div>
    </div>

    <template v-else-if="top">
      <div class="insight-box">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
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
              <th class="num">Yetkin Öğrenci (Seviye ≥ 3)</th>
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
              <td class="num">
                <div>{{ t.proficient_student_count }} / {{ top.summary.total_students }} (%{{ t.student_coverage_pct }})</div>
                <div class="cell-sub">{{ t.student_count }} öğrencide kayıtlı</div>
              </td>
              <td class="center"><span :class="['badge', prio[t.priority_status]]">{{ label(prioLabels, t.priority_status) }}</span></td>
            </tr>
            <tr v-if="!top.items.length">
              <td colspan="7">
                <div class="empty-state">
                  <img src="/assets/images/empty-search.jpg" alt="" class="empty-illu" />
                  <span class="empty-title">Eşleşen talep verisi bulunamadı</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>

  <!-- RAPOR 2 -->
  <div v-if="loadingGaps && !gaps" class="card">
    <div class="skeleton-row">
      <div class="skeleton-line" style="width:70%"></div>
      <div class="skeleton-line" style="width:45%"></div>
    </div>
  </div>
  <template v-else-if="gaps">
    <div class="card">
      <h3>2. Öğrenci Yetkinlik Boşlukları: En Yaygın Eksikler</h3>
      <div class="insight-box">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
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
              <td>
                <div class="entity-cell">
                  <img :src="userAvatar()" :alt="s.full_name" class="entity-avatar" @error="(e) => (e.target.style.display = 'none')" />
                  <div>
                    <div class="cell-title">{{ s.full_name }}</div>
                    <div v-if="s.grade_level" class="cell-sub">{{ s.grade_level }}. Sınıf</div>
                  </div>
                </div>
              </td>
              <td>{{ s.department || '-' }}</td>
              <td>
                <div class="bar-cell">
                  <div class="bar">
                    <span :class="scoreTone(s.avg_readiness_pct)" :style="{ width: s.avg_readiness_pct + '%' }"></span>
                  </div>
                  <span>%{{ s.avg_readiness_pct }}</span>
                </div>
              </td>
              <td>
                <router-link
                  v-if="s.best_fit_role"
                  :to="{ path: '/ogrenci/kiyasla', query: { student_id: s.student_id, role_id: s.best_fit_role.role_id } }"
                  :class="['badge badge-link', scoreTone(s.best_fit_role.readiness_pct)]"
                  title="Yetkinlik boşluğu detayını incele"
                >
                  {{ s.best_fit_role.role_title }} (%{{ s.best_fit_role.readiness_pct }}) &rarr;
                </router-link>
                <span v-else>-</span>
              </td>
              <td>{{ s.best_fit_role?.priority_gaps?.join(', ') || 'Eksik yok' }}</td>
            </tr>
            <tr v-if="!gaps.student_readiness.length"><td colspan="5" class="empty">Veri yok.</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  </template>
</template>
