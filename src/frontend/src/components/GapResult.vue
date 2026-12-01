<script setup>
// /api/reports/skill-gap sonucunu gösterir (data nesnesi)
import { CATEGORIES, IMPORTANCE, label } from '../lib.js';
import { computed } from 'vue';
const props = defineProps({ result: { type: Object, required: true } });
const below = computed(() => props.result.missing_skills.filter((r) => r.status === 'below_target'));
const missing = computed(() => props.result.missing_skills.filter((r) => r.status === 'missing'));
</script>

<template>
  <div class="card">
    <h3>
      {{ result.student.full_name }} &rarr; {{ result.target.title || result.target.name }}
      <span class="badge neutral" style="margin-left:8px;font-weight:500">
        {{ result.mode === 'role' ? result.target.sector_name : 'Sektör geneli · ' + result.target.role_count + ' pozisyon' }}
      </span>
    </h3>

    <div class="grid3">
      <div class="kpi-box">
        <div class="stat">%{{ result.summary.readiness_score_pct }}<small>Hazırlık Skoru</small></div>
        <div class="bar"><span :style="{ width: result.summary.readiness_score_pct + '%' }"></span></div>
      </div>
      <div class="kpi-box">
        <div class="stat" style="color:var(--ok)">{{ result.summary.matched_count }} / {{ result.summary.total_required }}<small>Eşleşen Yetkinlik</small></div>
      </div>
      <div class="kpi-box">
        <div class="stat" style="color:var(--danger)">{{ result.summary.must_have_gap_count }}<small>Kritik (Zorunlu) Eksik</small></div>
      </div>
    </div>

    <div class="insight-box">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
      <span>{{ result.summary.recommendation }}</span>
    </div>

    <h4 class="section-title"><span class="dot ok"></span>Eşleşen Yetkinlikler ({{ result.matched_skills.length }})</h4>
    <div v-if="result.matched_skills.length" class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Yetkinlik</th>
            <th>Kategori</th>
            <th class="center">Önem</th>
            <th>Mevcut Seviye</th>
            <th class="num">Beklenen</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in result.matched_skills" :key="r.skill_id">
            <td class="cell-title">{{ r.skill_name }}</td>
            <td><span class="badge neutral">{{ label(CATEGORIES, r.category) }}</span></td>
            <td class="center"><span :class="['badge', r.importance === 'must_have' ? 'warn' : 'neutral']">{{ label(IMPORTANCE, r.importance) }}</span></td>
            <td>
              <div class="level-meter">
                <span class="level-track"><span class="level-fill ok" :style="{ width: (r.current_level * 20) + '%' }"></span></span>
                <span>{{ r.current_level }} / 5</span>
              </div>
            </td>
            <td class="num">{{ r.required_level }} / 5</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="empty-state">
      <span class="empty-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><circle cx="12" cy="12" r="10"/><path d="M8 12h8"/></svg></span>
      <span class="empty-title">Eşleşen yetkinlik bulunamadı</span>
    </div>

    <h4 class="section-title"><span class="dot warn"></span>Seviye Eksiği Olanlar ({{ below.length }})</h4>
    <div v-if="below.length" class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Yetkinlik</th>
            <th class="center">Önem</th>
            <th>Mevcut Seviye</th>
            <th class="num">Beklenen</th>
            <th class="num">Eksik Seviye</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in below" :key="r.skill_id">
            <td class="cell-title">{{ r.skill_name }}</td>
            <td class="center"><span :class="['badge', r.importance === 'must_have' ? 'warn' : 'neutral']">{{ label(IMPORTANCE, r.importance) }}</span></td>
            <td>
              <div class="level-meter">
                <span class="level-track"><span class="level-fill warn" :style="{ width: (r.current_level * 20) + '%' }"></span></span>
                <span>{{ r.current_level }} / 5</span>
              </div>
            </td>
            <td class="num">{{ r.required_level }} / 5</td>
            <td class="num"><span class="badge warn">+{{ r.gap_level }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="empty-state">
      <span class="empty-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M20 6 9 17l-5-5"/></svg></span>
      <span class="empty-title">Seviye eksiği yok</span>
    </div>

    <h4 class="section-title"><span class="dot bad"></span>Tamamen Eksik Yetkinlikler ({{ missing.length }})</h4>
    <div v-if="missing.length" class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Yetkinlik</th>
            <th>Kategori</th>
            <th class="center">Önem</th>
            <th class="num">Beklenen Seviye</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in missing" :key="r.skill_id">
            <td class="cell-title">{{ r.skill_name }}</td>
            <td><span class="badge neutral">{{ label(CATEGORIES, r.category) }}</span></td>
            <td class="center"><span :class="['badge', r.importance === 'must_have' ? 'bad' : 'neutral']">{{ label(IMPORTANCE, r.importance) }}</span></td>
            <td class="num">
              <div class="level-meter">
                <span class="level-track"><span class="level-fill bad" :style="{ width: (r.required_level * 20) + '%' }"></span></span>
                <span>{{ r.required_level }} / 5</span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="empty-state">
      <span class="empty-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"><path d="M20 6 9 17l-5-5"/></svg></span>
      <span class="empty-title">Eksik yetkinlik bulunmuyor</span>
    </div>
  </div>
</template>
