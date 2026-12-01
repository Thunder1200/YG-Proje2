<script setup>
import { ref, reactive, onMounted } from 'vue';
import { api } from '../api.js';
import { notify, notifyError } from '../toast.js';
import { SIZES, label, debounce } from '../lib.js';

const items = ref([]);
const sectors = ref([]);
const filters = reactive({ q: '', sector_id: '', city: '', company_size: '' });
const empty = () => ({ id: null, name: '', sector_id: '', city: '', company_size: 'medium', website: '' });
const form = reactive(empty());
const errors = reactive({});

async function load() {
  try { items.value = (await api.get('/api/companies', filters)).data; } catch (e) { notifyError(e); }
}
const debouncedLoad = debounce(load, 200);
onMounted(async () => {
  try { sectors.value = (await api.get('/api/reports/options')).data.sectors; } catch (e) { notifyError(e); }
  load();
});

function validate() {
  errors.name = form.name.trim() ? '' : 'Firma adı zorunludur.';
  errors.sector_id = form.sector_id ? '' : 'Sektör seçiniz.';
  errors.city = form.city.trim() ? '' : 'Şehir zorunludur.';
  return !errors.name && !errors.sector_id && !errors.city;
}
function edit(c) { Object.assign(form, { id: c.id, name: c.name, sector_id: c.sector_id, city: c.city, company_size: c.company_size, website: c.website || '' }); }
function reset() { Object.assign(form, empty()); Object.keys(errors).forEach((k) => delete errors[k]); }

async function save() {
  if (!validate()) return;
  try {
    const body = { name: form.name, sector_id: +form.sector_id, city: form.city, company_size: form.company_size, website: form.website || null };
    if (form.id) await api.put(`/api/companies/${form.id}`, body); else await api.post('/api/companies', body);
    notify(form.id ? 'Firma güncellendi.' : 'Firma eklendi.');
    reset(); await load();
  } catch (e) { notifyError(e); }
}
async function remove(c) {
  if (!confirm(`"${c.name}" silinsin mi?`)) return;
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
      <label>Sektör
        <select v-model="form.sector_id" :class="{ invalid: errors.sector_id }"><option value="">Seçiniz</option><option v-for="s in sectors" :key="s.id" :value="s.id">{{ s.name }}</option></select>
        <span class="field-error">{{ errors.sector_id }}</span></label>
      <label>Şehir <input v-model="form.city" :class="{ invalid: errors.city }" /><span class="field-error">{{ errors.city }}</span></label>
      <label>Ölçek <select v-model="form.company_size"><option v-for="(t, k) in SIZES" :key="k" :value="k">{{ t }}</option></select></label>
      <label>Web sitesi <input v-model="form.website" placeholder="https://..." /></label>
      <button type="submit">{{ form.id ? 'Güncelle' : 'Ekle' }}</button>
      <button v-if="form.id" type="button" class="secondary" @click="reset">Vazgeç</button>
    </form>
  </div>

  <div class="card">
    <div class="row" style="margin-bottom:12px">
      <label>Ara <input v-model="filters.q" @input="debouncedLoad" placeholder="firma adı" /></label>
      <label>Sektör <select v-model="filters.sector_id" @change="load"><option value="">Tümü</option><option v-for="s in sectors" :key="s.id" :value="s.id">{{ s.name }}</option></select></label>
      <label>Şehir <input v-model="filters.city" @input="debouncedLoad" placeholder="şehir adı" /></label>
      <label>Ölçek <select v-model="filters.company_size" @change="load"><option value="">Tümü</option><option v-for="(t, k) in SIZES" :key="k" :value="k">{{ t }}</option></select></label>
    </div>
    <table>
      <thead><tr><th>Firma</th><th>Sektör</th><th>Şehir</th><th>Ölçek</th><th></th></tr></thead>
      <tbody>
        <tr v-for="c in items" :key="c.id">
          <td>{{ c.name }}<div style="font-size:12px;color:var(--muted)">{{ c.website }}</div></td><td><span class="badge">{{ c.sector_name }}</span></td><td>{{ c.city }}</td><td>{{ label(SIZES, c.company_size) }}</td>
          <td class="actions"><button class="secondary" @click="edit(c)">Düzenle</button><button class="danger" @click="remove(c)">Sil</button></td>
        </tr>
        <tr v-if="!items.length"><td colspan="5" class="empty">Kayıt bulunamadı.</td></tr>
      </tbody>
    </table>
  </div>
</template>
