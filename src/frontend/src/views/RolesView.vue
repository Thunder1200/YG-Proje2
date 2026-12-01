<script setup>
import { ref, reactive, onMounted } from 'vue';
import { api } from '../api.js';
import { notify, notifyError } from '../toast.js';
import { SENIORITY, label, debounce } from '../lib.js';

const props = defineProps({ mode: { type: String, default: 'manage' } }); // browse: salt okunur
const manage = props.mode === 'manage';

const items = ref([]);
const sectors = ref([]);
const filters = reactive({ q: '', sector_id: '', seniority_target: '' });
const empty = () => ({ id: null, sector_id: '', title: '', description: '', seniority_target: 'intern' });
const form = reactive(empty());
const errors = reactive({});

async function load() {
  try { items.value = (await api.get('/api/roles', filters)).data; } catch (e) { notifyError(e); }
}
const debouncedLoad = debounce(load, 200);
onMounted(async () => {
  try { sectors.value = (await api.get('/api/reports/options')).data.sectors; } catch (e) { notifyError(e); }
  load();
});

function validate() {
  errors.sector_id = form.sector_id ? '' : 'Sektör seçiniz.';
  errors.title = form.title.trim() ? '' : 'Pozisyon başlığı zorunludur.';
  return !errors.sector_id && !errors.title;
}
function edit(r) { Object.assign(form, { id: r.id, sector_id: r.sector_id, title: r.title, description: r.description || '', seniority_target: r.seniority_target }); }
function reset() { Object.assign(form, empty()); Object.keys(errors).forEach((k) => delete errors[k]); }

async function save() {
  if (!validate()) return;
  try {
    const body = { sector_id: +form.sector_id, title: form.title, description: form.description.trim() || null, seniority_target: form.seniority_target };
    if (form.id) await api.put(`/api/roles/${form.id}`, body); else await api.post('/api/roles', body);
    notify(form.id ? 'Pozisyon güncellendi.' : 'Pozisyon eklendi.');
    reset(); await load();
  } catch (e) { notifyError(e); }
}
async function remove(r) {
  if (!confirm(`"${r.title}" silinsin mi?`)) return;
  try { await api.del(`/api/roles/${r.id}`); notify('Pozisyon silindi.'); await load(); } catch (e) { notifyError(e); }
}
</script>

<template>
  <div class="page-header">
    <h2 class="page">{{ manage ? 'Pozisyonlar' : 'Pozisyonları Keşfet' }}</h2>
    <p class="sub">{{ manage ? 'Sektörlere bağlı staj/kariyer pozisyonlarını tanımlayın.' : 'Sektör ve kıdem seviyesine göre pozisyonları filtreleyin.' }}</p>
  </div>

  <div v-if="manage" class="card">
    <h3>{{ form.id ? 'Pozisyonu Düzenle' : 'Yeni Pozisyon' }}</h3>
    <form class="form-grid" @submit.prevent="save" novalidate>
      <label>Sektör
        <select v-model="form.sector_id" :class="{ invalid: errors.sector_id }"><option value="">Seçiniz</option><option v-for="s in sectors" :key="s.id" :value="s.id">{{ s.name }}</option></select>
        <span class="field-error">{{ errors.sector_id }}</span></label>
      <label>Başlık <input v-model="form.title" :class="{ invalid: errors.title }" placeholder="Örn. Frontend Geliştirici" /><span class="field-error">{{ errors.title }}</span></label>
      <label>Kıdem <select v-model="form.seniority_target"><option v-for="(t, k) in SENIORITY" :key="k" :value="k">{{ t }}</option></select></label>
      <label class="span-2">Açıklama <input v-model="form.description" placeholder="Kısa pozisyon tanımı..." /></label>
      <div class="form-actions">
        <button type="submit">{{ form.id ? 'Güncelle' : 'Ekle' }}</button>
        <button v-if="form.id" type="button" class="secondary" @click="reset">Vazgeç</button>
      </div>
    </form>
  </div>

  <div class="card">
    <div class="filter-bar">
      <label>Ara <input v-model="filters.q" @input="debouncedLoad" placeholder="Pozisyon başlığı..." /></label>
      <label>Sektör <select v-model="filters.sector_id" @change="load"><option value="">Tümü</option><option v-for="s in sectors" :key="s.id" :value="s.id">{{ s.name }}</option></select></label>
      <label>Kıdem <select v-model="filters.seniority_target" @change="load"><option value="">Tümü</option><option v-for="(t, k) in SENIORITY" :key="k" :value="k">{{ t }}</option></select></label>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Pozisyon</th>
            <th>Sektör</th>
            <th class="center">Kıdem</th>
            <th v-if="manage" class="col-actions">İşlemler</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in items" :key="r.id">
            <td>
              <div class="cell-title">{{ r.title }}</div>
              <div v-if="r.description" class="cell-sub">{{ r.description }}</div>
            </td>
            <td><span class="badge">{{ r.sector_name }}</span></td>
            <td class="center"><span class="badge neutral">{{ label(SENIORITY, r.seniority_target) }}</span></td>
            <td v-if="manage" class="actions">
              <div class="action-group">
                <button class="secondary btn-sm" @click="edit(r)">Düzenle</button>
                <button class="danger btn-sm" @click="remove(r)">Sil</button>
              </div>
            </td>
          </tr>
          <tr v-if="!items.length">
            <td :colspan="manage ? 4 : 3">
              <div class="empty-state">
                <span class="empty-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg></span>
                <span class="empty-title">Pozisyon kaydı bulunamadı</span>
                <span class="empty-desc">Sektör veya kıdem filtresini değiştirerek tekrar deneyin.</span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
