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
  <h2 class="page">Yetkinlik Sözlüğü</h2>
  <p class="sub">Sistemde kullanılan teknoloji ve yetkinlikleri tanımlayın.</p>

  <div class="card">
    <h3>{{ form.id ? 'Yetkinliği Düzenle' : 'Yeni Yetkinlik' }}</h3>
    <form class="row" @submit.prevent="save" novalidate>
      <label>Ad <input v-model="form.name" :class="{ invalid: errors.name }" /><span class="field-error">{{ errors.name }}</span></label>
      <label>Kategori
        <select v-model="form.category" :class="{ invalid: errors.category }"><option v-for="(t, k) in CATEGORIES" :key="k" :value="k">{{ t }}</option></select>
        <span class="field-error">{{ errors.category }}</span></label>
      <label style="flex:1">Açıklama <input v-model="form.description" /></label>
      <button type="submit">{{ form.id ? 'Güncelle' : 'Ekle' }}</button>
      <button v-if="form.id" type="button" class="secondary" @click="reset">Vazgeç</button>
    </form>
  </div>

  <div class="card">
    <div class="row" style="margin-bottom:12px">
      <label>Ara <input v-model="filters.q" @input="debouncedLoad" placeholder="yetkinlik adı" /></label>
      <label>Kategori
        <select v-model="filters.category" @change="load"><option value="">Tümü</option><option v-for="(t, k) in CATEGORIES" :key="k" :value="k">{{ t }}</option></select>
      </label>
    </div>
    <table>
      <thead><tr><th>Ad</th><th>Kategori</th><th>Açıklama</th><th></th></tr></thead>
      <tbody>
        <tr v-for="s in items" :key="s.id">
          <td>{{ s.name }}</td><td><span class="badge">{{ label(CATEGORIES, s.category) }}</span></td><td>{{ s.description }}</td>
          <td class="actions"><button class="secondary" @click="edit(s)">Düzenle</button><button class="danger" @click="remove(s)">Sil</button></td>
        </tr>
        <tr v-if="!items.length"><td colspan="4" class="empty">Kayıt bulunamadı.</td></tr>
      </tbody>
    </table>
  </div>
</template>
