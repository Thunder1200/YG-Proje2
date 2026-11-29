<script setup>
import { ref, reactive, onMounted } from 'vue';
import { api } from '../api.js';
import { notify, notifyError } from '../toast.js';

const props = defineProps({ mode: { type: String, default: 'manage' } }); // browse: salt okunur
const manage = props.mode === 'manage';

const items = ref([]);
const companies = ref([]);
const sectors = ref([]);
const areas = ref([]);
const skills = ref([]);
const categories = ref([]);
const filters = reactive({ q: '', company_id: '', sector: '', area: '', category: '', skill_id: '', min_level: '' });
const empty = () => ({ id: null, company_id: '', title: '', area: '', description: '' });
const form = reactive(empty());
const errors = reactive({});

// Beklenen yetkinlik düzenleyici
const selected = ref(null);
const reqs = ref([]);
const reqForm = reactive({ skill_id: '', min_level: 3 });
const reqError = ref('');

async function load() {
  try {
    items.value = (await api.get('/api/positions', filters)).data;
    areas.value = (await api.get('/api/positions/areas')).data;
  } catch (e) { notifyError(e); }
}
onMounted(async () => {
  try {
    companies.value = (await api.get('/api/companies')).data;
    sectors.value = (await api.get('/api/companies/sectors')).data;
    skills.value = (await api.get('/api/skills')).data;
    categories.value = (await api.get('/api/skills/categories')).data;
  } catch (e) { notifyError(e); }
  load();
});

function validate() {
  errors.company_id = form.company_id ? '' : 'Firma seçiniz.';
  errors.title = form.title.trim() ? '' : 'Pozisyon başlığı zorunludur.';
  errors.area = form.area.trim() ? '' : 'Alan zorunludur.';
  return !errors.company_id && !errors.title && !errors.area;
}
function edit(p) { Object.assign(form, { id: p.id, company_id: p.company_id, title: p.title, area: p.area, description: p.description || '' }); }
function reset() { Object.assign(form, empty()); Object.keys(errors).forEach((k) => delete errors[k]); }

async function save() {
  if (!validate()) return;
  try {
    const body = { company_id: +form.company_id, title: form.title, area: form.area, description: form.description };
    if (form.id) await api.put(`/api/positions/${form.id}`, body); else await api.post('/api/positions', body);
    notify(form.id ? 'Pozisyon güncellendi.' : 'Pozisyon eklendi.');
    reset(); await load();
  } catch (e) { notifyError(e); }
}
async function remove(p) {
  if (!confirm(`"${p.title}" silinsin mi?`)) return;
  try {
    await api.del(`/api/positions/${p.id}`); notify('Pozisyon silindi.');
    if (selected.value?.id === p.id) selected.value = null;
    await load();
  } catch (e) { notifyError(e); }
}

async function openReqs(p) {
  selected.value = p; reqError.value = '';
  try { reqs.value = (await api.get(`/api/positions/${p.id}/skills`)).data; } catch (e) { notifyError(e); }
}
async function addReq() {
  reqError.value = '';
  if (!reqForm.skill_id) { reqError.value = 'Lütfen bir yetkinlik seçin.'; return; }
  if (!(reqForm.min_level >= 1 && reqForm.min_level <= 5)) { reqError.value = 'Seviye 1 ile 5 arasında olmalıdır.'; return; }
  try {
    await api.post(`/api/positions/${selected.value.id}/skills`, { skill_id: +reqForm.skill_id, min_level: +reqForm.min_level });
    notify('Beklenen yetkinlik eklendi.'); reqForm.skill_id = '';
    await openReqs(selected.value); await load();
  } catch (e) { reqError.value = e.message; }
}
async function setReq(r, v) {
  try { await api.put(`/api/positions/${selected.value.id}/skills/${r.skill_id}`, { min_level: +v }); notify('Seviye güncellendi.'); await openReqs(selected.value); }
  catch (e) { notifyError(e); }
}
async function removeReq(r) {
  try { await api.del(`/api/positions/${selected.value.id}/skills/${r.skill_id}`); notify('Beklenti kaldırıldı.'); await openReqs(selected.value); await load(); }
  catch (e) { notifyError(e); }
}
const availableSkills = () => skills.value.filter((k) => !reqs.value.some((r) => r.skill_id === k.id));
</script>

<template>
  <h2 class="page">{{ manage ? 'Pozisyonlar ve Beklenen Yetkinlikler' : 'Pozisyonları Keşfet' }}</h2>
  <p class="sub">{{ manage ? 'Pozisyon tanımlayın ve her pozisyon için beklenen minimum yetkinlik seviyelerini belirleyin.' : 'Teknoloji, alan, firma ve seviyeye göre staj pozisyonlarını filtreleyin.' }}</p>

  <div v-if="manage" class="card">
    <h3>{{ form.id ? 'Pozisyonu Düzenle' : 'Yeni Pozisyon' }}</h3>
    <form class="row" @submit.prevent="save" novalidate>
      <label>Firma
        <select v-model="form.company_id" :class="{ invalid: errors.company_id }"><option value="">Seçiniz</option><option v-for="c in companies" :key="c.id" :value="c.id">{{ c.name }}</option></select>
        <span class="field-error">{{ errors.company_id }}</span></label>
      <label>Başlık <input v-model="form.title" :class="{ invalid: errors.title }" /><span class="field-error">{{ errors.title }}</span></label>
      <label>Alan <input v-model="form.area" list="areas" :class="{ invalid: errors.area }" /><span class="field-error">{{ errors.area }}</span></label>
      <datalist id="areas"><option v-for="a in areas" :key="a" :value="a" /></datalist>
      <label style="flex:1">Açıklama <input v-model="form.description" /></label>
      <button type="submit">{{ form.id ? 'Güncelle' : 'Ekle' }}</button>
      <button v-if="form.id" type="button" class="secondary" @click="reset">Vazgeç</button>
    </form>
  </div>

  <div class="card">
    <div class="row" style="margin-bottom:12px">
      <label>Ara <input v-model="filters.q" @input="load" placeholder="başlık / açıklama" /></label>
      <label>Firma <select v-model="filters.company_id" @change="load"><option value="">Tümü</option><option v-for="c in companies" :key="c.id" :value="c.id">{{ c.name }}</option></select></label>
      <label>Sektör <select v-model="filters.sector" @change="load"><option value="">Tümü</option><option v-for="s in sectors" :key="s">{{ s }}</option></select></label>
      <label>Alan <select v-model="filters.area" @change="load"><option value="">Tümü</option><option v-for="a in areas" :key="a">{{ a }}</option></select></label>
      <label>Teknoloji kategorisi <select v-model="filters.category" @change="load"><option value="">Tümü</option><option v-for="c in categories" :key="c">{{ c }}</option></select></label>
      <label>Yetkinlik <select v-model="filters.skill_id" @change="load"><option value="">Tümü</option><option v-for="k in skills" :key="k.id" :value="k.id">{{ k.name }}</option></select></label>
      <label>Min. seviye <select v-model="filters.min_level" @change="load"><option value="">-</option><option v-for="n in 5" :key="n" :value="n">{{ n }}+</option></select></label>
    </div>
    <table>
      <thead><tr><th>Pozisyon</th><th>Firma</th><th>Sektör</th><th>Alan</th><th>Yetkinlik</th><th></th></tr></thead>
      <tbody>
        <tr v-for="p in items" :key="p.id">
          <td>{{ p.title }}<div style="color:var(--muted);font-size:12px">{{ p.description }}</div></td>
          <td>{{ p.company_name }} <span style="color:var(--muted)">· {{ p.city }}</span></td><td>{{ p.sector }}</td><td>{{ p.area }}</td><td>{{ p.skill_count }}</td>
          <td class="actions">
            <button class="secondary" @click="openReqs(p)">Beklentiler</button>
            <template v-if="manage"><button class="secondary" @click="edit(p)">Düzenle</button><button class="danger" @click="remove(p)">Sil</button></template>
          </td>
        </tr>
        <tr v-if="!items.length"><td colspan="6" class="empty">Kayıt bulunamadı.</td></tr>
      </tbody>
    </table>
  </div>

  <div v-if="selected" class="card">
    <h3>Beklenen yetkinlikler: {{ selected.title }} ({{ selected.company_name }})</h3>
    <form v-if="manage" class="row" style="margin-bottom:12px" @submit.prevent="addReq" novalidate>
      <label>Yetkinlik
        <select v-model="reqForm.skill_id"><option value="">Seçiniz</option><option v-for="k in availableSkills()" :key="k.id" :value="k.id">{{ k.name }} ({{ k.category }})</option></select></label>
      <label>Min. seviye (1-5) <input v-model="reqForm.min_level" type="number" min="1" max="5" style="min-width:80px" /></label>
      <button type="submit">Ekle</button>
    </form>
    <p v-if="reqError" class="field-error">{{ reqError }}</p>
    <table>
      <thead><tr><th>Yetkinlik</th><th>Kategori</th><th>Min. seviye</th><th v-if="manage"></th></tr></thead>
      <tbody>
        <tr v-for="r in reqs" :key="r.skill_id">
          <td>{{ r.name }}</td><td>{{ r.category }}</td>
          <td v-if="manage"><select :value="r.min_level" @change="setReq(r, $event.target.value)" style="min-width:70px"><option v-for="n in 5" :key="n" :value="n">{{ n }}</option></select></td>
          <td v-else><span class="badge">{{ r.min_level }}</span></td>
          <td v-if="manage" class="actions"><button class="danger" @click="removeReq(r)">Kaldır</button></td>
        </tr>
        <tr v-if="!reqs.length"><td colspan="4" class="empty">Bu pozisyon için beklenen yetkinlik tanımlanmamış.</td></tr>
      </tbody>
    </table>
  </div>
</template>

