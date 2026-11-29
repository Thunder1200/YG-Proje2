<script setup>
import { ref, reactive, onMounted } from 'vue';
import { api } from '../api.js';
import { notify, notifyError } from '../toast.js';

const items = ref([]);
const categories = ref([]);
const filters = reactive({ q: '', category: '' });
const empty = () => ({ id: null, name: '', category: '' });
const form = reactive(empty());
const errors = reactive({});

async function load() {
  try { items.value = (await api.get('/api/skills', filters)).data; } catch (e) { notifyError(e); }
  try { categories.value = (await api.get('/api/skills/categories')).data; } catch { /* yoksay */ }
}
onMounted(load);

function validate() {
  errors.name = form.name.trim() ? '' : 'Yetkinlik adı zorunludur.';
  errors.category = form.category.trim() ? '' : 'Kategori zorunludur.';
  return !errors.name && !errors.category;
}
function edit(s) { Object.assign(form, { id: s.id, name: s.name, category: s.category }); }
function reset() { Object.assign(form, empty()); Object.keys(errors).forEach((k) => delete errors[k]); }

async function save() {
  if (!validate()) return;
  try {
    const body = { name: form.name, category: form.category };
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
      <label>Kategori <input v-model="form.category" list="cats" :class="{ invalid: errors.category }" /><span class="field-error">{{ errors.category }}</span></label>
      <datalist id="cats"><option v-for="c in categories" :key="c" :value="c" /></datalist>
      <button type="submit">{{ form.id ? 'Güncelle' : 'Ekle' }}</button>
      <button v-if="form.id" type="button" class="secondary" @click="reset">Vazgeç</button>
    </form>
  </div>

  <div class="card">
    <div class="row" style="margin-bottom:12px">
      <label>Ara <input v-model="filters.q" @input="load" placeholder="yetkinlik adı" /></label>
      <label>Kategori
        <select v-model="filters.category" @change="load"><option value="">Tümü</option><option v-for="c in categories" :key="c">{{ c }}</option></select>
      </label>
    </div>
    <table>
      <thead><tr><th>Ad</th><th>Kategori</th><th>Pozisyonlarda</th><th>Öğrencilerde</th><th></th></tr></thead>
      <tbody>
        <tr v-for="s in items" :key="s.id">
          <td>{{ s.name }}</td><td><span class="badge">{{ s.category }}</span></td><td>{{ s.position_count }}</td><td>{{ s.student_count }}</td>
          <td class="actions"><button class="secondary" @click="edit(s)">Düzenle</button><button class="danger" @click="remove(s)">Sil</button></td>
        </tr>
        <tr v-if="!items.length"><td colspan="5" class="empty">Kayıt bulunamadı.</td></tr>
      </tbody>
    </table>
  </div>
</template>

