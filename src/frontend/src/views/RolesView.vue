<script setup>
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { api } from '../api.js';
import { notify, notifyError } from '../toast.js';
import { SENIORITY, label, debounce, sectorCover } from '../lib.js';

const props = defineProps({ mode: { type: String, default: 'manage' } }); // browse | manage
const manage = computed(() => props.mode === 'manage');

const formCard = ref(null);
const items = ref([]);
const sectors = ref([]);
const loading = ref(true);
const saving = ref(false);
const deletingId = ref(null);
let loadSeq = 0;

const filters = reactive({ q: '', sector_id: '', seniority_target: '' });
const empty = () => ({ id: null, sector_id: '', title: '', description: '', seniority_target: 'intern' });
const form = reactive(empty());
const errors = reactive({});

const hasFilters = computed(() => Boolean(filters.q || filters.sector_id || filters.seniority_target));

async function load() {
  const seq = ++loadSeq;
  loading.value = true;
  try {
    const res = await api.get('/api/roles', filters);
    if (seq === loadSeq) items.value = res.data;
  } catch (e) {
    if (seq === loadSeq) notifyError(e);
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}
let isMounted = true;
const debouncedLoad = debounce(load, 200);
onBeforeUnmount(() => {
  isMounted = false;
  debouncedLoad.cancel();
});

watch(
  () => props.mode,
  () => {
    reset();
  }
);

onMounted(async () => {
  try {
    const res = await api.get('/api/reports/options');
    if (!isMounted) return;
    sectors.value = res.data.sectors;
  } catch (e) {
    if (!isMounted) return;
    notifyError(e);
  }
  if (isMounted) load();
});

function clearErrors() {
  Object.keys(errors).forEach((k) => delete errors[k]);
}

function validate() {
  errors.sector_id = form.sector_id ? '' : 'Sektör seçiniz.';
  errors.title = form.title.trim() ? '' : 'Pozisyon başlığı zorunludur.';
  return !errors.sector_id && !errors.title;
}

function edit(r) {
  clearErrors();
  Object.assign(form, {
    id: r.id,
    sector_id: r.sector_id,
    title: r.title,
    description: r.description || '',
    seniority_target: r.seniority_target,
  });
  formCard.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function reset() {
  Object.assign(form, empty());
  clearErrors();
}

function resetFilters() {
  debouncedLoad.cancel();
  filters.q = '';
  filters.sector_id = '';
  filters.seniority_target = '';
  load();
}

async function save() {
  if (saving.value || !validate()) return;
  saving.value = true;
  try {
    const body = {
      sector_id: +form.sector_id,
      title: form.title.trim(),
      description: form.description.trim() || null,
      seniority_target: form.seniority_target,
    };
    const isEdit = Boolean(form.id);
    if (isEdit) await api.put(`/api/roles/${form.id}`, body);
    else await api.post('/api/roles', body);
    notify(isEdit ? 'Pozisyon güncellendi.' : 'Pozisyon eklendi.');
    reset();
    await load();
  } catch (e) {
    notifyError(e);
  } finally {
    saving.value = false;
  }
}

async function remove(r) {
  if (deletingId.value !== null) return;
  if (!confirm(`"${r.title}" pozisyonu silinsin mi?`)) return;
  deletingId.value = r.id;
  try {
    await api.del(`/api/roles/${r.id}`);
    if (form.id === r.id) reset();
    notify('Pozisyon silindi.');
    await load();
  } catch (e) {
    notifyError(e);
  } finally {
    deletingId.value = null;
  }
}
</script>

<template>
  <div class="page-header">
    <h2 class="page">{{ manage ? 'Pozisyonlar' : 'Pozisyonları Keşfet' }}</h2>
    <p class="sub">{{ manage ? 'Sektörlere bağlı staj/kariyer pozisyonlarını tanımlayın.' : 'Sektör ve kıdem seviyesine göre pozisyonları filtreleyin ve yetkinlik kıyaslaması başlatın.' }}</p>
  </div>

  <div v-if="manage" ref="formCard" class="card">
    <h3>{{ form.id ? 'Pozisyonu Düzenle' : 'Yeni Pozisyon' }}</h3>
    <form class="form-grid" @submit.prevent="save" novalidate>
      <label>Sektör
        <select v-model="form.sector_id" :class="{ invalid: errors.sector_id }">
          <option value="">Seçiniz</option>
          <option v-for="s in sectors" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>
        <span class="field-error">{{ errors.sector_id }}</span>
      </label>
      <label>Başlık
        <input v-model="form.title" maxlength="120" :class="{ invalid: errors.title }" placeholder="Örn. Frontend Geliştirici" />
        <span class="field-error">{{ errors.title }}</span>
      </label>
      <label>Kıdem
        <select v-model="form.seniority_target">
          <option v-for="(t, k) in SENIORITY" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <label class="span-2">Açıklama
        <input v-model="form.description" maxlength="500" placeholder="Kısa pozisyon tanımı..." />
      </label>
      <div class="form-actions">
        <button type="submit" :disabled="saving">{{ saving ? 'Kaydediliyor...' : form.id ? 'Güncelle' : 'Ekle' }}</button>
        <button v-if="form.id" type="button" class="secondary" :disabled="saving" @click="reset">Vazgeç</button>
      </div>
    </form>
  </div>

  <div v-if="sectors.length" class="sector-strip">
    <button
      v-for="s in sectors"
      :key="s.id"
      type="button"
      :class="['sector-tile', Number(filters.sector_id) === Number(s.id) ? 'active' : '']"
      @click="filters.sector_id = Number(filters.sector_id) === Number(s.id) ? '' : s.id; load()"
    >
      <img :src="sectorCover(s.id)" :alt="s.name" @error="(e) => (e.target.style.display = 'none')" />
      <div class="sector-tile-body">
        <div class="sector-tile-name">{{ s.name }}</div>
      </div>
    </button>
  </div>

  <div class="card">
    <div class="filter-bar">
      <label>Ara <input v-model="filters.q" @input="debouncedLoad" placeholder="Pozisyon başlığı..." /></label>
      <label>Sektör
        <select v-model="filters.sector_id" @change="load">
          <option value="">Tümü</option>
          <option v-for="s in sectors" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>
      </label>
      <label>Kıdem
        <select v-model="filters.seniority_target" @change="load">
          <option value="">Tümü</option>
          <option v-for="(t, k) in SENIORITY" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <div v-if="hasFilters" class="filter-actions">
        <button type="button" class="secondary" @click="resetFilters">Sıfırla</button>
      </div>
    </div>

    <div class="card-meta">
      <p class="sub">{{ loading ? 'Yükleniyor...' : `Toplam ${items.length} pozisyon` }}</p>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Pozisyon</th>
            <th>Sektör</th>
            <th class="center">Kıdem</th>
            <th class="col-actions">{{ manage ? 'İşlemler' : 'Analiz' }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td colspan="4">
              <div class="skeleton-row">
                <div class="skeleton-line" style="width:68%"></div>
                <div class="skeleton-line" style="width:45%"></div>
              </div>
            </td>
          </tr>
          <template v-else>
            <tr v-for="r in items" :key="r.id">
              <td>
                <div class="cell-title">{{ r.title }}</div>
                <div v-if="r.description" class="cell-sub">{{ r.description }}</div>
              </td>
              <td><span class="badge">{{ r.sector_name }}</span></td>
              <td class="center"><span class="badge neutral">{{ label(SENIORITY, r.seniority_target) }}</span></td>
              <td class="actions">
                <div v-if="manage" class="action-group">
                  <button class="secondary btn-sm" @click="edit(r)">Düzenle</button>
                  <button class="danger btn-sm" :disabled="deletingId === r.id" @click="remove(r)">
                    {{ deletingId === r.id ? 'Siliniyor...' : 'Sil' }}
                  </button>
                </div>
                <router-link
                  v-else
                  :to="{ path: '/ogrenci/kiyasla', query: { role_id: r.id } }"
                  class="badge badge-link"
                >
                  Kıyasla &rarr;
                </router-link>
              </td>
            </tr>
            <tr v-if="!items.length">
              <td colspan="4">
                <div class="empty-state">
                  <img src="/assets/images/empty-search.jpg" alt="" class="empty-illu" />
                  <span class="empty-title">Pozisyon kaydı bulunamadı</span>
                  <span class="empty-desc">Sektör veya kıdem filtresini değiştirerek tekrar deneyin.</span>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>
</template>
