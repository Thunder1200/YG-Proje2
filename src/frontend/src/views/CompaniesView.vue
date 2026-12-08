<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue';
import { api } from '../api.js';
import { notify, notifyError } from '../toast.js';
import {
  SIZES,
  companyInitials,
  companyLogo,
  debounce,
  label,
  safeWebsiteUrl,
} from '../lib.js';

const formCard = ref(null);
const items = ref([]);
const sectors = ref([]);
const loading = ref(true);
const saving = ref(false);
const deletingId = ref(null);
let loadSeq = 0;

const filters = reactive({ q: '', sector_id: '', city: '', company_size: '' });
const empty = () => ({ id: null, name: '', sector_id: '', city: '', company_size: 'medium', website: '' });
const form = reactive(empty());
const errors = reactive({});

const hasFilters = computed(() =>
  Boolean(filters.q || filters.sector_id || filters.city || filters.company_size)
);

async function load() {
  const seq = ++loadSeq;
  loading.value = true;
  try {
    const res = await api.get('/api/companies', filters);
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
  errors.name = form.name.trim() ? '' : 'Firma adı zorunludur.';
  errors.sector_id = form.sector_id ? '' : 'Sektör seçiniz.';
  errors.city = form.city.trim() ? '' : 'Şehir zorunludur.';
  const w = form.website.trim();
  errors.website = !w || safeWebsiteUrl(w) ? '' : 'Web sitesi http:// veya https:// ile başlamalıdır.';
  return !errors.name && !errors.sector_id && !errors.city && !errors.website;
}

function edit(c) {
  clearErrors();
  Object.assign(form, {
    id: c.id,
    name: c.name,
    sector_id: c.sector_id,
    city: c.city,
    company_size: c.company_size,
    website: c.website || '',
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
  filters.city = '';
  filters.company_size = '';
  load();
}

async function save() {
  if (saving.value || !validate()) return;
  saving.value = true;
  try {
    const body = {
      name: form.name.trim(),
      sector_id: +form.sector_id,
      city: form.city.trim(),
      company_size: form.company_size,
      website: form.website.trim() || null,
    };
    const isEdit = Boolean(form.id);
    if (isEdit) await api.put(`/api/companies/${form.id}`, body);
    else await api.post('/api/companies', body);
    notify(isEdit ? 'Firma güncellendi.' : 'Firma eklendi.');
    reset();
    await load();
  } catch (e) {
    notifyError(e);
  } finally {
    saving.value = false;
  }
}

async function remove(c) {
  if (deletingId.value !== null) return;
  if (!confirm(`"${c.name}" firması silinsin mi?`)) return;
  deletingId.value = c.id;
  try {
    await api.del(`/api/companies/${c.id}`);
    if (form.id === c.id) reset();
    notify('Firma silindi.');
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
    <h2 class="page">Firmalar</h2>
    <p class="sub">Staj veren firmaları ve sektörlerini yönetin.</p>
  </div>

  <div ref="formCard" class="card">
    <h3>{{ form.id ? 'Firmayı Düzenle' : 'Yeni Firma' }}</h3>
    <form class="form-grid" @submit.prevent="save" novalidate>
      <label>Firma adı
        <input v-model="form.name" maxlength="160" :class="{ invalid: errors.name }" placeholder="Örn. Alfa Teknoloji A.Ş." />
        <span class="field-error">{{ errors.name }}</span>
      </label>
      <label>Sektör
        <select v-model="form.sector_id" :class="{ invalid: errors.sector_id }">
          <option value="">Seçiniz</option>
          <option v-for="s in sectors" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>
        <span class="field-error">{{ errors.sector_id }}</span>
      </label>
      <label>Şehir
        <input v-model="form.city" maxlength="80" :class="{ invalid: errors.city }" placeholder="Örn. İstanbul" />
        <span class="field-error">{{ errors.city }}</span>
      </label>
      <label>Ölçek
        <select v-model="form.company_size">
          <option v-for="(t, k) in SIZES" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <label>Web sitesi
        <input v-model="form.website" maxlength="255" :class="{ invalid: errors.website }" placeholder="https://..." />
        <span class="field-error">{{ errors.website }}</span>
      </label>
      <div class="form-actions">
        <button type="submit" :disabled="saving">{{ saving ? 'Kaydediliyor...' : form.id ? 'Güncelle' : 'Ekle' }}</button>
        <button v-if="form.id" type="button" class="secondary" :disabled="saving" @click="reset">Vazgeç</button>
      </div>
    </form>
  </div>

  <div class="card">
    <div class="filter-bar">
      <label>Ara <input v-model="filters.q" @input="debouncedLoad" placeholder="Firma adı..." /></label>
      <label>Sektör
        <select v-model="filters.sector_id" @change="load">
          <option value="">Tümü</option>
          <option v-for="s in sectors" :key="s.id" :value="s.id">{{ s.name }}</option>
        </select>
      </label>
      <label>Şehir <input v-model="filters.city" @input="debouncedLoad" placeholder="Şehir adı..." /></label>
      <label>Ölçek
        <select v-model="filters.company_size" @change="load">
          <option value="">Tümü</option>
          <option v-for="(t, k) in SIZES" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <div v-if="hasFilters" class="filter-actions">
        <button type="button" class="secondary" @click="resetFilters">Sıfırla</button>
      </div>
    </div>

    <div class="card-meta">
      <p class="sub">{{ loading ? 'Yükleniyor...' : `Toplam ${items.length} firma` }}</p>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Firma</th>
            <th>Sektör</th>
            <th>Şehir</th>
            <th class="center">Ölçek</th>
            <th class="col-actions">İşlemler</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="loading">
            <td colspan="5">
              <div class="skeleton-row">
                <div class="skeleton-line" style="width:68%"></div>
                <div class="skeleton-line" style="width:45%"></div>
              </div>
            </td>
          </tr>
          <template v-else>
            <tr v-for="c in items" :key="c.id">
              <td>
                <div class="entity-cell">
                  <img
                    v-if="companyLogo(c.id)"
                    :key="c.id"
                    :src="companyLogo(c.id)"
                    :alt="c.name"
                    class="entity-logo"
                    @error="(e) => (e.target.style.display = 'none')"
                  />
                  <span v-else class="entity-monogram" aria-hidden="true">{{ companyInitials(c.name) }}</span>
                  <div>
                    <div class="cell-title">{{ c.name }}</div>
                    <a
                      v-if="safeWebsiteUrl(c.website)"
                      :href="safeWebsiteUrl(c.website)"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="cell-sub cell-link"
                    >
                      {{ c.website }}
                    </a>
                    <div v-else-if="c.website" class="cell-sub">{{ c.website }}</div>
                  </div>
                </div>
              </td>
              <td><span class="badge">{{ c.sector_name }}</span></td>
              <td>{{ c.city }}</td>
              <td class="center"><span class="badge neutral">{{ label(SIZES, c.company_size) }}</span></td>
              <td class="actions">
                <div class="action-group">
                  <button class="secondary btn-sm" @click="edit(c)">Düzenle</button>
                  <button class="danger btn-sm" :disabled="deletingId === c.id" @click="remove(c)">
                    {{ deletingId === c.id ? 'Siliniyor...' : 'Sil' }}
                  </button>
                </div>
              </td>
            </tr>
            <tr v-if="!items.length">
              <td colspan="5">
                <div class="empty-state">
                  <img src="/assets/images/empty-search.jpg" alt="" class="empty-illu" />
                  <span class="empty-title">Firma kaydı bulunamadı</span>
                  <span class="empty-desc">Arama veya filtre kriterlerini değiştirip tekrar deneyin.</span>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>
</template>
