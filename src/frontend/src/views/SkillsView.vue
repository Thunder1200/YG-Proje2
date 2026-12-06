<script setup>
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue';
import { api } from '../api.js';
import { notify, notifyError } from '../toast.js';
import { CATEGORIES, label, debounce } from '../lib.js';

const formCard = ref(null);
const items = ref([]);
const loading = ref(true);
const saving = ref(false);
const deletingId = ref(null);
let loadSeq = 0;

const filters = reactive({ q: '', category: '' });
const empty = () => ({ id: null, name: '', category: 'technical', description: '' });
const form = reactive(empty());
const errors = reactive({});

const hasFilters = computed(() => Boolean(filters.q || filters.category));

async function load() {
  const seq = ++loadSeq;
  loading.value = true;
  try {
    const res = await api.get('/api/skills', filters);
    if (seq === loadSeq) items.value = res.data;
  } catch (e) {
    if (seq === loadSeq) notifyError(e);
  } finally {
    if (seq === loadSeq) loading.value = false;
  }
}
const debouncedLoad = debounce(load, 200);
onBeforeUnmount(() => debouncedLoad.cancel());
onMounted(load);

function clearErrors() {
  Object.keys(errors).forEach((k) => delete errors[k]);
}

function validate() {
  errors.name = form.name.trim() ? '' : 'Yetkinlik adı zorunludur.';
  errors.category = form.category ? '' : 'Kategori seçiniz.';
  return !errors.name && !errors.category;
}

function edit(s) {
  clearErrors();
  Object.assign(form, {
    id: s.id,
    name: s.name,
    category: s.category,
    description: s.description || '',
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
  filters.category = '';
  load();
}

async function save() {
  if (saving.value || !validate()) return;
  saving.value = true;
  try {
    const body = {
      name: form.name.trim(),
      category: form.category,
      description: form.description.trim() || null,
    };
    const isEdit = Boolean(form.id);
    if (isEdit) await api.put(`/api/skills/${form.id}`, body);
    else await api.post('/api/skills', body);
    notify(isEdit ? 'Yetkinlik güncellendi.' : 'Yetkinlik eklendi.');
    reset();
    await load();
  } catch (e) {
    notifyError(e);
  } finally {
    saving.value = false;
  }
}

async function remove(s) {
  if (deletingId.value !== null) return;
  if (!confirm(`"${s.name}" yetkinliği silinsin mi?`)) return;
  deletingId.value = s.id;
  try {
    await api.del(`/api/skills/${s.id}`);
    if (form.id === s.id) reset();
    notify('Yetkinlik silindi.');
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
    <h2 class="page">Yetkinlik Sözlüğü</h2>
    <p class="sub">Sistemde kullanılan teknoloji ve yetkinlikleri tanımlayın.</p>
  </div>

  <div ref="formCard" class="card">
    <h3>{{ form.id ? 'Yetkinliği Düzenle' : 'Yeni Yetkinlik' }}</h3>
    <form class="form-grid" @submit.prevent="save" novalidate>
      <label>Ad
        <input v-model="form.name" maxlength="120" :class="{ invalid: errors.name }" placeholder="Örn. TypeScript" />
        <span class="field-error">{{ errors.name }}</span>
      </label>
      <label>Kategori
        <select v-model="form.category" :class="{ invalid: errors.category }">
          <option v-for="(t, k) in CATEGORIES" :key="k" :value="k">{{ t }}</option>
        </select>
        <span class="field-error">{{ errors.category }}</span>
      </label>
      <label class="span-2">Açıklama
        <input v-model="form.description" maxlength="500" placeholder="Kısa yetkinlik açıklaması..." />
      </label>
      <div class="form-actions">
        <button type="submit" :disabled="saving">{{ saving ? 'Kaydediliyor...' : form.id ? 'Güncelle' : 'Ekle' }}</button>
        <button v-if="form.id" type="button" class="secondary" :disabled="saving" @click="reset">Vazgeç</button>
      </div>
    </form>
  </div>

  <div class="card">
    <div class="filter-bar">
      <label>Ara <input v-model="filters.q" @input="debouncedLoad" placeholder="Yetkinlik adı..." /></label>
      <label>Kategori
        <select v-model="filters.category" @change="load">
          <option value="">Tümü</option>
          <option v-for="(t, k) in CATEGORIES" :key="k" :value="k">{{ t }}</option>
        </select>
      </label>
      <div v-if="hasFilters" class="filter-actions">
        <button type="button" class="secondary" @click="resetFilters">Sıfırla</button>
      </div>
    </div>

    <div class="card-meta">
      <p class="sub">{{ loading ? 'Yükleniyor...' : `Toplam ${items.length} yetkinlik` }}</p>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Yetkinlik</th>
            <th class="center">Kategori</th>
            <th>Açıklama</th>
            <th class="col-actions">İşlemler</th>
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
            <tr v-for="s in items" :key="s.id">
              <td class="cell-title">{{ s.name }}</td>
              <td class="center"><span class="badge">{{ label(CATEGORIES, s.category) }}</span></td>
              <td>{{ s.description || '-' }}</td>
              <td class="actions">
                <div class="action-group">
                  <button class="secondary btn-sm" @click="edit(s)">Düzenle</button>
                  <button class="danger btn-sm" :disabled="deletingId === s.id" @click="remove(s)">
                    {{ deletingId === s.id ? 'Siliniyor...' : 'Sil' }}
                  </button>
                </div>
              </td>
            </tr>
            <tr v-if="!items.length">
              <td colspan="4">
                <div class="empty-state">
                  <img src="/assets/images/empty-search.jpg" alt="" class="empty-illu" />
                  <span class="empty-title">Yetkinlik kaydı bulunamadı</span>
                  <span class="empty-desc">Farklı bir kategori seçebilir veya yeni yetkinlik ekleyebilirsiniz.</span>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>
</template>
