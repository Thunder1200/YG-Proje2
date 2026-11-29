<script setup>
import { ref, reactive, onMounted } from 'vue';
import { api } from '../api.js';
import { notify, notifyError } from '../toast.js';

const items = ref([]);
const sectors = ref([]);
const filters = reactive({ q: '', sector: '', city: '' });
const empty = () => ({ id: null, name: '', sector: '', city: '' });
const form = reactive(empty());
const errors = reactive({});

async function load() {
  try { items.value = (await api.get('/api/companies', filters)).data; } catch (e) { notifyError(e); }
  try { sectors.value = (await api.get('/api/companies/sectors')).data; } catch { /* yoksay */ }
}
onMounted(load);

function validate() {
  errors.name = form.name.trim() ? '' : 'Firma adı zorunludur.';
  errors.sector = form.sector.trim() ? '' : 'Sektör zorunludur.';
  errors.city = form.city.trim() ? '' : 'Şehir zorunludur.';
  return !errors.name && !errors.sector && !errors.city;
}
function edit(c) { Object.assign(form, { id: c.id, name: c.name, sector: c.sector, city: c.city }); }
function reset() { Object.assign(form, empty()); Object.keys(errors).forEach((k) => delete errors[k]); }

async function save() {
  if (!validate()) return;
  try {
    const body = { name: form.name, sector: form.sector, city: form.city };
    if (form.id) await api.put(`/api/companies/${form.id}`, body); else await api.post('/api/companies', body);
    notify(form.id ? 'Firma güncellendi.' : 'Firma eklendi.');
    reset(); await load();
  } catch (e) { notifyError(e); }
}
async function remove(c) {
  if (!confirm(`"${c.name}" ve tüm pozisyonları silinsin mi?`)) return;
  try { await api.del(`/api/companies/${c.id}`); notify('Firma silindi.'); await load(); } catch (e) { notifyError(e); }
}
</script>

<template>
  <h2 class="page">Firmalar</h2>
  <p class="sub">Staj veren firmaları ve sektörlerini yönetin.</p>

  <div class="card">
    <h3>{{ form.id ? 'Firmayı Düzenle' : 'Yeni Firma' }}</h3>
    <form class="row" @submit.prevent="save" novalidate>
      <label>Firma adı <input v-model="form.name" :class="{ invalid: errors.name }" /><span class="field-error">{{ errors.name }}</span></label>
      <label>Sektör <input v-model="form.sector" list="sectors" :class="{ invalid: errors.sector }" /><span class="field-error">{{ errors.sector }}</span></label>
      <datalist id="sectors"><option v-for="s in sectors" :key="s" :value="s" /></datalist>
      <label>Şehir <input v-model="form.city" :class="{ invalid: errors.city }" /><span class="field-error">{{ errors.city }}</span></label>
      <button type="submit">{{ form.id ? 'Güncelle' : 'Ekle' }}</button>
      <button v-if="form.id" type="button" class="secondary" @click="reset">Vazgeç</button>
    </form>
  </div>

  <div class="card">
    <div class="row" style="margin-bottom:12px">
      <label>Ara <input v-model="filters.q" @input="load" placeholder="firma adı" /></label>
      <label>Sektör <select v-model="filters.sector" @change="load"><option value="">Tümü</option><option v-for="s in sectors" :key="s">{{ s }}</option></select></label>
      <label>Şehir <input v-model="filters.city" @input="load" placeholder="tam şehir adı" /></label>
    </div>
    <table>
      <thead><tr><th>Firma</th><th>Sektör</th><th>Şehir</th><th>Pozisyon</th><th></th></tr></thead>
      <tbody>
        <tr v-for="c in items" :key="c.id">
          <td>{{ c.name }}</td><td><span class="badge">{{ c.sector }}</span></td><td>{{ c.city }}</td><td>{{ c.position_count }}</td>
          <td class="actions"><button class="secondary" @click="edit(c)">Düzenle</button><button class="danger" @click="remove(c)">Sil</button></td>
        </tr>
        <tr v-if="!items.length"><td colspan="5" class="empty">Kayıt bulunamadı.</td></tr>
      </tbody>
    </table>
  </div>
</template>

