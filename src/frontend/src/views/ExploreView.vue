<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { api } from '../api.js';
import { studentsRevision } from '../studentModal.js';
import { notifyError } from '../toast.js';
import {
  ACQUIRED_VIA,
  CATEGORIES,
  IMPORTANCE,
  SENIORITY,
  STATUSES,
  WORK_MODES,
  companyInitials,
  companyLogo,
  debounce,
  label,
  userAvatar,
} from '../lib.js';

const activeTab = ref('role-skills');
const loading = ref(true);
const meta = reactive({ sectors: [], companies: [], skills: [], departments: [] });

const roleRows = ref([]);
const studentRows = ref([]);
const internshipRows = ref([]);
let requestSeq = 0;

const roleFilters = reactive({
  q: '',
  sector_id: '',
  skill_id: '',
  category: '',
  seniority_target: '',
  importance: '',
  min_level: '',
});

const studentFilters = reactive({
  q: '',
  department: '',
  skill_id: '',
  category: '',
  acquired_via: '',
  min_level: '',
});

const internshipFilters = reactive({
  q: '',
  sector_id: '',
  company_id: '',
  skill_id: '',
  category: '',
  work_mode: '',
  status: '',
  min_level: '',
});

const filteredCompanies = computed(() => {
  if (!internshipFilters.sector_id) return meta.companies;
  return meta.companies.filter((c) => Number(c.sector_id) === Number(internshipFilters.sector_id));
});

function onInternshipSectorChange() {
  if (
    internshipFilters.company_id &&
    !filteredCompanies.value.some((c) => Number(c.id) === Number(internshipFilters.company_id))
  ) {
    internshipFilters.company_id = '';
  }
  loadInternshipSkills();
}

async function loadRoleSkills() {
  const seq = ++requestSeq;
  loading.value = true;
  try {
    const res = await api.get('/api/explore/role-skills', roleFilters);
    if (seq === requestSeq) roleRows.value = res.data;
  } catch (e) {
    if (seq === requestSeq) notifyError(e);
  } finally {
    if (seq === requestSeq) loading.value = false;
  }
}

async function loadStudentSkills() {
  const seq = ++requestSeq;
  loading.value = true;
  try {
    const res = await api.get('/api/explore/student-skills', studentFilters);
    if (seq === requestSeq) studentRows.value = res.data;
  } catch (e) {
    if (seq === requestSeq) notifyError(e);
  } finally {
    if (seq === requestSeq) loading.value = false;
  }
}

async function loadInternshipSkills() {
  const seq = ++requestSeq;
  loading.value = true;
  try {
    const res = await api.get('/api/explore/internship-skills', internshipFilters);
    if (seq === requestSeq) internshipRows.value = res.data;
  } catch (e) {
    if (seq === requestSeq) notifyError(e);
  } finally {
    if (seq === requestSeq) loading.value = false;
  }
}

const debouncedLoadRoleSkills = debounce(loadRoleSkills, 200);
const debouncedLoadStudentSkills = debounce(loadStudentSkills, 200);
const debouncedLoadInternshipSkills = debounce(loadInternshipSkills, 200);

function cancelAllDebounces() {
  debouncedLoadRoleSkills.cancel();
  debouncedLoadStudentSkills.cancel();
  debouncedLoadInternshipSkills.cancel();
}

function switchTab(tab) {
  cancelAllDebounces();
  activeTab.value = tab;
  if (tab === 'role-skills') loadRoleSkills();
  else if (tab === 'student-skills') loadStudentSkills();
  else loadInternshipSkills();
}

function resetFilters(target, loader) {
  cancelAllDebounces();
  Object.keys(target).forEach((k) => {
    target[k] = '';
  });
  loader();
}

let isMounted = true;

async function loadMeta() {
  try {
    const res = await api.get('/api/explore/meta');
    if (isMounted) Object.assign(meta, res.data);
  } catch (e) {
    if (isMounted) notifyError(e);
  }
}

watch(studentsRevision, () => {
  loadMeta();
});

onMounted(() => {
  loadMeta();
  loadRoleSkills();
});

onBeforeUnmount(() => {
  isMounted = false;
  cancelAllDebounces();
});
</script>

<template>
  <div class="page-header">
    <h2 class="page">Çoklu Tablo Sorguları ve Filtreleme (JOIN)</h2>
    <p class="sub">
      İlişkili tabloları birleştiren çoklu JOIN görünümleri üzerinden sektör, firma, teknoloji/yetkinlik ve seviyeye göre filtreleme yapın.
    </p>
  </div>

  <div class="tabs">
    <button
      :class="activeTab === 'role-skills' ? '' : 'secondary'"
      @click="switchTab('role-skills')"
    >
      Sektör – Pozisyon – Yetkinlik
    </button>
    <button
      :class="activeTab === 'student-skills' ? '' : 'secondary'"
      @click="switchTab('student-skills')"
    >
      Öğrenci – Yetkinlik
    </button>
    <button
      :class="activeTab === 'internship-skills' ? '' : 'secondary'"
      @click="switchTab('internship-skills')"
    >
      Firma – Staj – Yetkinlik
    </button>
  </div>

  <!-- SEKME 1: SEKTÖR - POZİSYON - YETKİNLİK -->
  <div v-if="activeTab === 'role-skills'" class="card">
    <div class="filter-bar">
      <label>Ara <input v-model="roleFilters.q" @input="debouncedLoadRoleSkills" placeholder="Pozisyon, yetkinlik..." /></label>
      <label>Sektör
        <select v-model="roleFilters.sector_id" @change="loadRoleSkills">
          <option value="">Tümü</option>
          <option v-for="s in meta.sectors" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>
      </label>
      <label>Yetkinlik / Teknoloji
        <select v-model="roleFilters.skill_id" @change="loadRoleSkills">
          <option value="">Tümü</option>
          <option v-for="sk in meta.skills" :key="sk.id" :value="sk.id">{{ sk.name }}</option>
        </select>
      </label>
      <label>Kategori
        <select v-model="roleFilters.category" @change="loadRoleSkills">
          <option value="">Tümü</option>
          <option v-for="(t, k) in CATEGORIES" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <label>Kıdem
        <select v-model="roleFilters.seniority_target" @change="loadRoleSkills">
          <option value="">Tümü</option>
          <option v-for="(t, k) in SENIORITY" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <label>Önem
        <select v-model="roleFilters.importance" @change="loadRoleSkills">
          <option value="">Tümü</option>
          <option v-for="(t, k) in IMPORTANCE" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <label>Min. Seviye
        <select v-model="roleFilters.min_level" @change="loadRoleSkills">
          <option value="">Tümü</option>
          <option v-for="lvl in [1, 2, 3, 4, 5]" :key="lvl" :value="lvl">{{ lvl }}+</option>
        </select>
      </label>
      <div class="filter-actions">
        <button type="button" class="secondary" @click="resetFilters(roleFilters, loadRoleSkills)">Sıfırla</button>
      </div>
    </div>

    <div class="card-meta">
      <p class="sub">
        {{ loading ? 'Yükleniyor...' : `Toplam ${roleRows.length} kayıt` }}
      </p>
      <span class="badge neutral sql-badge">sectors ⋈ career_roles ⋈ role_skills ⋈ skills</span>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Sektör</th>
            <th>Pozisyon</th>
            <th class="center">Kıdem</th>
            <th>Yetkinlik</th>
            <th class="center">Kategori</th>
            <th class="num">Beklenen Seviye</th>
            <th class="center">Önem</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td colspan="7"><div class="skeleton-row"><div class="skeleton-line" style="width:72%"></div><div class="skeleton-line" style="width:48%"></div></div></td>
          </tr>
          <template v-else>
            <tr v-for="r in roleRows" :key="`${r.role_id}-${r.skill_id}`">
              <td><span class="badge">{{ r.sector_name }}</span></td>
              <td class="cell-title">{{ r.role_title }}</td>
              <td class="center"><span class="badge neutral">{{ label(SENIORITY, r.seniority_target) }}</span></td>
              <td class="cell-title">{{ r.skill_name }}</td>
              <td class="center"><span class="badge neutral">{{ label(CATEGORIES, r.category) }}</span></td>
              <td class="num">
                <div class="level-meter">
                  <span class="level-track"><span class="level-fill" :style="{ width: (r.required_level * 20) + '%' }"></span></span>
                  <span>{{ r.required_level }} / 5</span>
                </div>
              </td>
              <td class="center">
                <span :class="['badge', r.importance === 'must_have' ? 'warn' : 'neutral']">
                  {{ label(IMPORTANCE, r.importance) }}
                </span>
              </td>
            </tr>
            <tr v-if="!roleRows.length">
              <td colspan="7">
                <div class="empty-state">
                  <img src="/assets/images/empty-search.jpg" alt="" class="empty-illu" />
                  <span class="empty-title">Eşleşen kayıt bulunamadı</span>
                  <span class="empty-desc">Filtreleri gevşeterek veya sıfırlayarak tekrar deneyin.</span>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>

  <!-- SEKME 2: ÖĞRENCİ - YETKİNLİK -->
  <div v-else-if="activeTab === 'student-skills'" class="card">
    <div class="filter-bar">
      <label>Ara <input v-model="studentFilters.q" @input="debouncedLoadStudentSkills" placeholder="Öğrenci, yetkinlik..." /></label>
      <label>Bölüm
        <select v-model="studentFilters.department" @change="loadStudentSkills">
          <option value="">Tümü</option>
          <option v-for="d in meta.departments" :key="d" :value="d">{{ d }}</option>
        </select>
      </label>
      <label>Yetkinlik / Teknoloji
        <select v-model="studentFilters.skill_id" @change="loadStudentSkills">
          <option value="">Tümü</option>
          <option v-for="sk in meta.skills" :key="sk.id" :value="sk.id">{{ sk.name }}</option>
        </select>
      </label>
      <label>Kategori
        <select v-model="studentFilters.category" @change="loadStudentSkills">
          <option value="">Tümü</option>
          <option v-for="(t, k) in CATEGORIES" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <label>Kazanım Kaynağı
        <select v-model="studentFilters.acquired_via" @change="loadStudentSkills">
          <option value="">Tümü</option>
          <option v-for="(t, k) in ACQUIRED_VIA" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <label>Min. Seviye
        <select v-model="studentFilters.min_level" @change="loadStudentSkills">
          <option value="">Tümü</option>
          <option v-for="lvl in [1, 2, 3, 4, 5]" :key="lvl" :value="lvl">{{ lvl }}+</option>
        </select>
      </label>
      <div class="filter-actions">
        <button type="button" class="secondary" @click="resetFilters(studentFilters, loadStudentSkills)">Sıfırla</button>
      </div>
    </div>

    <div class="card-meta">
      <p class="sub">
        {{ loading ? 'Yükleniyor...' : `Toplam ${studentRows.length} kayıt` }}
      </p>
      <span class="badge neutral sql-badge">users ⋈ student_skills ⋈ skills</span>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Öğrenci</th>
            <th>Bölüm</th>
            <th class="center">Sınıf</th>
            <th>Yetkinlik</th>
            <th class="center">Kategori</th>
            <th class="center">Seviye</th>
            <th class="center">Kazanım</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td colspan="7"><div class="skeleton-row"><div class="skeleton-line" style="width:72%"></div><div class="skeleton-line" style="width:48%"></div></div></td>
          </tr>
          <template v-else>
            <tr v-for="r in studentRows" :key="`${r.student_id}-${r.skill_id}`">
              <td>
                <div class="entity-cell">
                  <img :src="userAvatar()" :alt="r.student_name" class="entity-avatar" @error="(e) => (e.target.style.display = 'none')" />
                  <span class="cell-title">{{ r.student_name }}</span>
                </div>
              </td>
              <td>{{ r.department || '-' }}</td>
              <td class="center">{{ r.grade_level ? `${r.grade_level}. Sınıf` : '-' }}</td>
              <td class="cell-title">{{ r.skill_name }}</td>
              <td class="center"><span class="badge neutral">{{ label(CATEGORIES, r.category) }}</span></td>
              <td class="center">
                <div class="level-meter">
                  <span class="level-track"><span :class="['level-fill', r.proficiency_level >= 4 ? 'ok' : r.proficiency_level <= 2 ? 'warn' : '']" :style="{ width: (r.proficiency_level * 20) + '%' }"></span></span>
                  <span>{{ r.proficiency_level }} / 5</span>
                </div>
              </td>
              <td class="center"><span class="badge neutral">{{ label(ACQUIRED_VIA, r.acquired_via) }}</span></td>
            </tr>
            <tr v-if="!studentRows.length">
              <td colspan="7">
                <div class="empty-state">
                  <img src="/assets/images/empty-search.jpg" alt="" class="empty-illu" />
                  <span class="empty-title">Eşleşen öğrenci yetkinliği bulunamadı</span>
                  <span class="empty-desc">Farklı bir kategori, seviye veya bölüm seçmeyi deneyin.</span>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>

  <!-- SEKME 3: FİRMA - STAJ - YETKİNLİK -->
  <div v-else class="card">
    <div class="filter-bar">
      <label>Ara <input v-model="internshipFilters.q" @input="debouncedLoadInternshipSkills" placeholder="Firma, öğrenci, yetkinlik..." /></label>
      <label>Sektör
        <select v-model="internshipFilters.sector_id" @change="onInternshipSectorChange">
          <option value="">Tümü</option>
          <option v-for="s in meta.sectors" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>
      </label>
      <label>Firma
        <select v-model="internshipFilters.company_id" @change="loadInternshipSkills">
          <option value="">Tümü</option>
          <option v-for="c in filteredCompanies" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </label>
      <label>Yetkinlik / Teknoloji
        <select v-model="internshipFilters.skill_id" @change="loadInternshipSkills">
          <option value="">Tümü</option>
          <option v-for="sk in meta.skills" :key="sk.id" :value="sk.id">{{ sk.name }}</option>
        </select>
      </label>
      <label>Kategori
        <select v-model="internshipFilters.category" @change="loadInternshipSkills">
          <option value="">Tümü</option>
          <option v-for="(t, k) in CATEGORIES" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <label>Çalışma Modeli
        <select v-model="internshipFilters.work_mode" @change="loadInternshipSkills">
          <option value="">Tümü</option>
          <option v-for="(t, k) in WORK_MODES" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <label>Durum
        <select v-model="internshipFilters.status" @change="loadInternshipSkills">
          <option value="">Tümü</option>
          <option v-for="(t, k) in STATUSES" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <label>Min. Kullanım Seviyesi
        <select v-model="internshipFilters.min_level" @change="loadInternshipSkills">
          <option value="">Tümü</option>
          <option v-for="lvl in [1, 2, 3, 4, 5]" :key="lvl" :value="lvl">{{ lvl }}+</option>
        </select>
      </label>
      <div class="filter-actions">
        <button type="button" class="secondary" @click="resetFilters(internshipFilters, loadInternshipSkills)">Sıfırla</button>
      </div>
    </div>

    <div class="card-meta">
      <p class="sub">
        {{ loading ? 'Yükleniyor...' : `Toplam ${internshipRows.length} kayıt` }}
      </p>
      <span class="badge neutral sql-badge">internships ⋈ users ⋈ companies ⋈ sectors ⟕ career_roles ⋈ internship_skills ⋈ skills</span>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Firma</th>
            <th>Sektör</th>
            <th>Pozisyon</th>
            <th>Öğrenci</th>
            <th class="center">Çalışma / Durum</th>
            <th>Yetkinlik</th>
            <th class="center">Kategori</th>
            <th class="center">Kullanım</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td colspan="8"><div class="skeleton-row"><div class="skeleton-line" style="width:72%"></div><div class="skeleton-line" style="width:48%"></div></div></td>
          </tr>
          <template v-else>
            <tr v-for="r in internshipRows" :key="`${r.internship_id}-${r.skill_id}`">
              <td>
                <div class="entity-cell">
                  <img
                    v-if="companyLogo(r.company_id)"
                    :key="r.company_id"
                    :src="companyLogo(r.company_id)"
                    :alt="r.company_name"
                    class="entity-logo sm"
                    @error="(e) => (e.target.style.display = 'none')"
                  />
                  <span v-else class="entity-monogram sm" aria-hidden="true">{{ companyInitials(r.company_name) }}</span>
                  <div>
                    <div class="cell-title">{{ r.company_name }}</div>
                    <div class="cell-sub">{{ r.company_city }}</div>
                  </div>
                </div>
              </td>
              <td><span class="badge">{{ r.sector_name }}</span></td>
              <td>{{ r.role_title || '-' }}</td>
              <td>{{ r.student_name }}</td>
              <td class="center">
                <span class="badge neutral">{{ label(WORK_MODES, r.work_mode) }}</span>
                <span :class="['badge', r.status === 'completed' ? 'ok' : r.status === 'ongoing' ? 'warn' : '']" style="margin-left:4px">
                  {{ label(STATUSES, r.status) }}
                </span>
              </td>
              <td class="cell-title">{{ r.skill_name }}</td>
              <td class="center"><span class="badge neutral">{{ label(CATEGORIES, r.category) }}</span></td>
              <td class="center">
                <div class="level-meter">
                  <span class="level-track"><span :class="['level-fill', r.usage_level >= 4 ? 'ok' : '']" :style="{ width: (r.usage_level * 20) + '%' }"></span></span>
                  <span>{{ r.usage_level }} / 5</span>
                </div>
              </td>
            </tr>
            <tr v-if="!internshipRows.length">
              <td colspan="8">
                <div class="empty-state">
                  <img src="/assets/images/empty-search.jpg" alt="" class="empty-illu" />
                  <span class="empty-title">Eşleşen staj yetkinliği bulunamadı</span>
                  <span class="empty-desc">Seçili filtreleri temizleyerek tüm kayıtları görebilirsiniz.</span>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>
</template>
