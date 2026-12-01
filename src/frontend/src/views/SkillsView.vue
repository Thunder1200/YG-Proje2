<script setup>
import { ref, reactive, onMounted } from 'vue';
import { api } from '../api.js';
import { notify, notifyError } from '../toast.js';
import { CATEGORIES, label, debounce } from '../lib.js';

const items = ref([]);
const filters = reactive({ q: '', category: '' });
const empty = () => ({ id: null, name: '', category: 'technical', description: '' });
const form = reactive(empty());
const errors = reactive({});

async function load() {
  try { items.value = (await api.get('/api/skills', filters)).data; } catch (e) { notifyError(e); }
}
const debouncedLoad = debounce(load, 200);
onMounted(load);

function validate() {
  errors.name = form.name.trim() ? '' : 'Yetkinlik adı zorunludur.';
  errors.category = form.category ? '' : 'Kategori seçiniz.';
  return !errors.name && !errors.category;
}
function edit(s) { Object.assign(form, { id: s.id, name: s.name, category: s.category, description: s.description || '' }); }
function reset() { Object.assign(form, empty()); Object.keys(errors).forEach((k) => delete errors[k]); }

async function save() {
  if (!validate()) return;
  try {
    const body = { name: form.name, category: form.category, description: form.description.trim() || null };
    if (form.id) await api.put(`/api/skills/${form.id}`, body); else await api.post('/api/skills', body);
    notify(form.id ? 'Yetkinlik güncellendi.' : 'Yetkinlik eklendi.');
    reset(); await load();
  } catch (e) { notifyError(e); }
}
async function remove(s) {
  if (!confirm(`"${s.name}" silinsin mi?`)) return;
  try { await api.del(`/api/skills/${s.id}`); notify('Yetkinlik silindi.'); await load(); } catch (e) { notifyError(e); }
}
</script>

<template>
  <div class="page-header">
    <h2 class="page">Yetkinlik Sözlüğü</h2>
    <p class="sub">Sistemde kullanılan teknoloji ve yetkinlikleri tanımlayın.</p>
  </div>

  <div class="card">
    <h3>{{ form.id ? 'Yetkinliği Düzenle' : 'Yeni Yetkinlik' }}</h3>
    <form class="form-grid" @submit.prevent="save" novalidate>
      <label>Ad <input v-model="form.name" :class="{ invalid: errors.name }" placeholder="Örn. TypeScript" /><span class="field-error">{{ errors.name }}</span></label>
      <label>Kategori
        <select v-model="form.category" :class="{ invalid: errors.category }"><option v-for="(t, k) in CATEGORIES" :key="k" :value="k">{{ t }}</option></select>
        <span class="field-error">{{ errors.category }}</span></label>
      <label class="span-2">Açıklama <input v-model="form.description" placeholder="Kısa yetkinlik açıklaması..." /></label>
      <div class="form-actions">
        <button type="submit">{{ form.id ? 'Güncelle' : 'Ekle' }}</button>
        <button v-if="form.id" type="button" class="secondary" @click="reset">Vazgeç</button>
      </div>
    </form>
  </div>

  <div class="card">
    <div class="filter-bar">
      <label>Ara <input v-model="filters.q" @input="debouncedLoad" placeholder="Yetkinlik adı..." /></label>
      <label>Kategori
        <select v-model="filters.category" @change="load"><option value="">Tümü</option><option v-for="(t, k) in CATEGORIES" :key="k" :value="k">{{ t }}</option></select>
      </label>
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
          <tr v-for="s in items" :key="s.id">
            <td class="cell-title">{{ s.name }}</td>
            <td class="center"><span class="badge">{{ label(CATEGORIES, s.category) }}</span></td>
            <td>{{ s.description || '-' }}</td>
            <td class="actions">
              <div class="action-group">
                <button class="secondary btn-sm" @click="edit(s)">Düzenle</button>
                <button class="danger btn-sm" @click="remove(s)">Sil</button>
              </div>
            </td>
          </tr>
          <tr v-if="!items.length">
            <td colspan="4">
              <div class="empty-state">
                <span class="empty-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></span>
                <span class="empty-title">Yetkinlik kaydı bulunamadı</span>
                <span class="empty-desc">Farklı bir kategori seçebilir veya yeni yetkinlik ekleyebilirsiniz.</span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
