<script setup>
import { ref, reactive, onMounted } from 'vue';
import { api } from '../api.js';
import { notifyError } from '../toast.js';
import { CATEGORIES, SENIORITY, WORK_MODES, STATUSES, IMPORTANCE, label, debounce } from '../lib.js';

const ACQUIRED_VIA = {
  course: 'Ders',
  internship: 'Staj',
  project: 'Proje',
  self_study: 'Bireysel',
};

const activeTab = ref('role-skills');
const loading = ref(false);
const meta = reactive({ sectors: [], companies: [], skills: [], departments: [] });

const roleRows = ref([]);
const studentRows = ref([]);
const internshipRows = ref([]);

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

async function loadRoleSkills() {
  loading.value = true;
  try {
    roleRows.value = (await api.get('/api/explore/role-skills', roleFilters)).data;
  } catch (e) {
    notifyError(e);
  } finally {
    loading.value = false;
  }
}

async function loadStudentSkills() {
  loading.value = true;
  try {
    studentRows.value = (await api.get('/api/explore/student-skills', studentFilters)).data;
  } catch (e) {
    notifyError(e);
  } finally {
    loading.value = false;
  }
}

async function loadInternshipSkills() {
  loading.value = true;
  try {
    internshipRows.value = (await api.get('/api/explore/internship-skills', internshipFilters)).data;
  } catch (e) {
    notifyError(e);
  } finally {
    loading.value = false;
  }
}

const debouncedLoadRoleSkills = debounce(loadRoleSkills, 200);
const debouncedLoadStudentSkills = debounce(loadStudentSkills, 200);
const debouncedLoadInternshipSkills = debounce(loadInternshipSkills, 200);

function switchTab(tab) {
  activeTab.value = tab;
  if (tab === 'role-skills') loadRoleSkills();
  else if (tab === 'student-skills') loadStudentSkills();
  else loadInternshipSkills();
}

function resetFilters(target, loader) {
  Object.keys(target).forEach((k) => {
    target[k] = '';
  });
  loader();
}

onMounted(async () => {
  try {
    const res = await api.get('/api/explore/meta');
    Object.assign(meta, res.data);
  } catch (e) {
    notifyError(e);
  }
  loadRoleSkills();
});
</script>

<template>
  <h2 class="page">Çoklu Tablo Sorguları ve Filtreleme (JOIN)</h2>
  <p class="sub">
    İlişkili tabloları birleştiren çoklu JOIN görünümleri üzerinden sektör, firma, teknoloji/yetkinlik ve düzeye göre filtreleme yapın.
  </p>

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
    <div class="row" style="margin-bottom:12px">
      <label>Ara <input v-model="roleFilters.q" @input="debouncedLoadRoleSkills" placeholder="pozisyon, yetkinlik..." /></label>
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
      <label>Min. Düzey
        <select v-model="roleFilters.min_level" @change="loadRoleSkills">
          <option value="">Tümü</option>
          <option v-for="lvl in [1, 2, 3, 4, 5]" :key="lvl" :value="lvl">{{ lvl }}+</option>
        </select>
      </label>
      <button type="button" class="secondary" @click="resetFilters(roleFilters, loadRoleSkills)">Sıfırla</button>
    </div>

    <p class="sub" style="margin-bottom:8px">
      {{ loading ? 'Yükleniyor...' : `Toplam ${roleRows.length} kayıt (sectors ⋈ career_roles ⋈ role_skills ⋈ skills)` }}
    </p>
    <table>
      <thead>
        <tr>
          <th>Sektör</th>
          <th>Pozisyon</th>
          <th>Kıdem</th>
          <th>Yetkinlik</th>
          <th>Kategori</th>
          <th>Beklenen Düzey</th>
          <th>Önem</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in roleRows" :key="`${r.role_id}-${r.skill_id}`">
          <td><span class="badge">{{ r.sector_name }}</span></td>
          <td>{{ r.role_title }}</td>
          <td>{{ label(SENIORITY, r.seniority_target) }}</td>
          <td><strong>{{ r.skill_name }}</strong></td>
          <td>{{ label(CATEGORIES, r.category) }}</td>
          <td>{{ r.required_level }} / 5</td>
          <td>
            <span :class="['badge', r.importance === 'must_have' ? 'warn' : '']">
              {{ label(IMPORTANCE, r.importance) }}
            </span>
          </td>
        </tr>
        <tr v-if="!loading && !roleRows.length">
          <td colspan="7" class="empty">Seçilen filtrelere uygun kayıt bulunamadı.</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- SEKME 2: ÖĞRENCİ - YETKİNLİK -->
  <div v-else-if="activeTab === 'student-skills'" class="card">
    <div class="row" style="margin-bottom:12px">
      <label>Ara <input v-model="studentFilters.q" @input="debouncedLoadStudentSkills" placeholder="öğrenci, yetkinlik..." /></label>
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
      <label>Min. Düzey
        <select v-model="studentFilters.min_level" @change="loadStudentSkills">
          <option value="">Tümü</option>
          <option v-for="lvl in [1, 2, 3, 4, 5]" :key="lvl" :value="lvl">{{ lvl }}+</option>
        </select>
      </label>
      <button type="button" class="secondary" @click="resetFilters(studentFilters, loadStudentSkills)">Sıfırla</button>
    </div>

    <p class="sub" style="margin-bottom:8px">
      {{ loading ? 'Yükleniyor...' : `Toplam ${studentRows.length} kayıt (users ⋈ student_skills ⋈ skills)` }}
    </p>
    <table>
      <thead>
        <tr>
          <th>Öğrenci</th>
          <th>Bölüm</th>
          <th>Sınıf</th>
          <th>Yetkinlik</th>
          <th>Kategori</th>
          <th>Düzey</th>
          <th>Kazanım</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in studentRows" :key="`${r.student_id}-${r.skill_id}`">
          <td><strong>{{ r.student_name }}</strong></td>
          <td>{{ r.department || '-' }}</td>
          <td>{{ r.grade_level ? `${r.grade_level}. Sınıf` : '-' }}</td>
          <td>{{ r.skill_name }}</td>
          <td><span class="badge">{{ label(CATEGORIES, r.category) }}</span></td>
          <td>
            <span :class="['badge', r.proficiency_level >= 4 ? 'ok' : r.proficiency_level <= 2 ? 'warn' : '']">
              {{ r.proficiency_level }} / 5
            </span>
          </td>
          <td>{{ label(ACQUIRED_VIA, r.acquired_via) }}</td>
        </tr>
        <tr v-if="!loading && !studentRows.length">
          <td colspan="7" class="empty">Seçilen filtrelere uygun kayıt bulunamadı.</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- SEKME 3: FİRMA - STAJ - YETKİNLİK -->
  <div v-else class="card">
    <div class="row" style="margin-bottom:12px">
      <label>Ara <input v-model="internshipFilters.q" @input="debouncedLoadInternshipSkills" placeholder="firma, öğrenci, yetkinlik..." /></label>
      <label>Sektör
        <select v-model="internshipFilters.sector_id" @change="loadInternshipSkills">
          <option value="">Tümü</option>
          <option v-for="s in meta.sectors" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>
      </label>
      <label>Firma
        <select v-model="internshipFilters.company_id" @change="loadInternshipSkills">
          <option value="">Tümü</option>
          <option v-for="c in meta.companies" :key="c.id" :value="c.id">{{ c.name }}</option>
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
      <label>Min. Kullanım Düzeyi
        <select v-model="internshipFilters.min_level" @change="loadInternshipSkills">
          <option value="">Tümü</option>
          <option v-for="lvl in [1, 2, 3, 4, 5]" :key="lvl" :value="lvl">{{ lvl }}+</option>
        </select>
      </label>
      <button type="button" class="secondary" @click="resetFilters(internshipFilters, loadInternshipSkills)">Sıfırla</button>
    </div>

    <p class="sub" style="margin-bottom:8px">
      {{ loading ? 'Yükleniyor...' : `Toplam ${internshipRows.length} kayıt (internships ⋈ users ⋈ companies ⋈ sectors ⟕ career_roles ⋈ internship_skills ⋈ skills)` }}
    </p>
    <table>
      <thead>
        <tr>
          <th>Firma</th>
          <th>Sektör</th>
          <th>Pozisyon</th>
          <th>Öğrenci</th>
          <th>Çalışma / Durum</th>
          <th>Yetkinlik</th>
          <th>Kullanım Düzeyi</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in internshipRows" :key="`${r.internship_id}-${r.skill_id}`">
          <td>
            <strong>{{ r.company_name }}</strong>
            <div style="color:var(--muted);font-size:12px">{{ r.company_city }}</div>
          </td>
          <td><span class="badge">{{ r.sector_name }}</span></td>
          <td>{{ r.role_title || '-' }}</td>
          <td>{{ r.student_name }}</td>
          <td>{{ label(WORK_MODES, r.work_mode) }} · {{ label(STATUSES, r.status) }}</td>
          <td><strong>{{ r.skill_name }}</strong></td>
          <td>
            <span :class="['badge', r.usage_level >= 4 ? 'ok' : '']">
              {{ r.usage_level }} / 5
            </span>
          </td>
        </tr>
        <tr v-if="!loading && !internshipRows.length">
          <td colspan="7" class="empty">Seçilen filtrelere uygun kayıt bulunamadı.</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
