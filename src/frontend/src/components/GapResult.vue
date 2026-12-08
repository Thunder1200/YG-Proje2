<script setup>
// /api/reports/skill-gap sonucunu gösterir (data nesnesi)
import { computed } from 'vue';
import {
  ACQUIRED_VIA,
  CATEGORIES,
  IMPORTANCE,
  label,
  scoreTone,
  sectorCover,
  userAvatar,
} from '../lib.js';

const props = defineProps({ result: { type: Object, required: true } });

function clampPct(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

const matchedList = computed(() => (Array.isArray(props.result?.matched_skills) ? props.result.matched_skills : []));
const missingList = computed(() => (Array.isArray(props.result?.missing_skills) ? props.result.missing_skills : []));
const readinessPct = computed(() => clampPct(props.result?.summary?.readiness_score_pct));
const hasRequirements = computed(() => Number(props.result?.summary?.total_required || 0) > 0);
const below = computed(() => missingList.value.filter((r) => r.status === 'below_target'));
const missing = computed(() => missingList.value.filter((r) => r.status === 'missing'));
const readinessTone = computed(() => scoreTone(readinessPct.value));
const coverKey = computed(() => props.result?.target?.sector_id || props.result?.target?.id);
</script>

<template>
  <div class="card">
    <div class="entity-cell" style="margin-bottom:16px">
      <img :src="userAvatar()" :alt="result.student.full_name" class="entity-avatar lg" @error="(e) => (e.target.style.display = 'none')" />
      <div>
        <h3 style="margin:0">
          {{ result.student.full_name }} &rarr; {{ result.target.title || result.target.name }}
          <span class="badge neutral" style="font-weight:500">
            {{ result.mode === 'role' ? result.target.sector_name : 'Sektör geneli · ' + result.target.role_count + ' pozisyon' }}
          </span>
        </h3>
        <div class="cell-sub">
          {{ result.student.department || 'Öğrenci Profili' }}{{ result.student.grade_level ? ` · ${result.student.grade_level}. Sınıf` : '' }}
        </div>
      </div>
      <img
        :key="coverKey"
        :src="sectorCover(coverKey)"
        alt=""
        style="margin-left:auto;width:88px;height:50px;object-fit:cover;border-radius:7px;border:1px solid var(--line-solid)"
        @error="(e) => (e.target.style.display = 'none')"
      />
    </div>

    <div class="grid3">
      <div class="kpi-box">
        <div class="stat">
          {{ hasRequirements ? `%${readinessPct}` : '—' }}
          <small>{{ hasRequirements ? 'Hazırlık Skoru' : 'Yetkinlik Tanımlı Değil' }}</small>
        </div>
        <div v-if="hasRequirements" class="bar">
          <span :class="readinessTone" :style="{ width: readinessPct + '%' }"></span>
        </div>
      </div>
      <div class="kpi-box">
        <div class="stat" style="color:var(--ok)">
          {{ result.summary.matched_count }} / {{ result.summary.total_required }}
          <small>Eşleşen Yetkinlik</small>
        </div>
      </div>
      <div class="kpi-box">
        <div class="stat" style="color:var(--danger)">
          {{ result.summary.must_have_gap_count }}
          <small>Kritik (Zorunlu) Eksik</small>
        </div>
      </div>
    </div>

    <div class="insight-box">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
      <span>{{ result.summary.recommendation }}</span>
    </div>

    <div v-if="!hasRequirements" class="empty-state" style="margin-top:14px">
      <img src="/assets/images/empty-select.jpg" alt="" class="empty-illu" />
      <span class="empty-title">Bu hedef için henüz yetkinlik haritası tanımlanmamış</span>
      <span class="empty-desc">
        Analiz hesaplanabilmesi için bu pozisyona veya sektöre ait en az bir yetkinlik beklentisi tanımlı olmalıdır.
      </span>
    </div>

    <template v-else>
      <h4 class="section-title"><span class="dot ok"></span>Eşleşen Yetkinlikler ({{ matchedList.length }})</h4>
      <div v-if="matchedList.length" class="table-wrap">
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
            <tr v-for="r in matchedList" :key="r.skill_id">
              <td>
                <div class="cell-title">{{ r.skill_name }}</div>
                <div v-if="r.acquired_via || r.demanded_by_role_count" class="cell-sub">
                  <span v-if="r.acquired_via">Kazanım: {{ label(ACQUIRED_VIA, r.acquired_via) }}</span>
                  <span v-if="r.acquired_via && r.demanded_by_role_count"> · </span>
                  <span v-if="r.demanded_by_role_count">{{ r.demanded_by_role_count }} pozisyonda isteniyor</span>
                </div>
              </td>
              <td><span class="badge neutral">{{ label(CATEGORIES, r.category) }}</span></td>
              <td class="center"><span :class="['badge', r.importance === 'must_have' ? 'warn' : 'neutral']">{{ label(IMPORTANCE, r.importance) }}</span></td>
              <td>
                <div class="level-meter">
                  <span class="level-track"><span class="level-fill ok" :style="{ width: clampPct(r.current_level * 20) + '%' }"></span></span>
                  <span>{{ r.current_level }} / 5</span>
                </div>
              </td>
              <td class="num">{{ r.required_level }} / 5</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="empty-state">
        <img src="/assets/images/empty-select.jpg" alt="" class="empty-illu" />
        <span class="empty-title">Eşleşen yetkinlik bulunamadı</span>
      </div>

      <h4 class="section-title"><span class="dot warn"></span>Seviye Eksiği Olanlar ({{ below.length }})</h4>
      <div v-if="below.length" class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Yetkinlik</th>
              <th>Kategori</th>
              <th class="center">Önem</th>
              <th>Mevcut Seviye</th>
              <th class="num">Beklenen</th>
              <th class="num">Eksik Seviye</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in below" :key="r.skill_id">
              <td>
                <div class="cell-title">{{ r.skill_name }}</div>
                <div v-if="r.acquired_via || r.demanded_by_role_count" class="cell-sub">
                  <span v-if="r.acquired_via">Kazanım: {{ label(ACQUIRED_VIA, r.acquired_via) }}</span>
                  <span v-if="r.acquired_via && r.demanded_by_role_count"> · </span>
                  <span v-if="r.demanded_by_role_count">{{ r.demanded_by_role_count }} pozisyonda isteniyor</span>
                </div>
              </td>
              <td><span class="badge neutral">{{ label(CATEGORIES, r.category) }}</span></td>
              <td class="center"><span :class="['badge', r.importance === 'must_have' ? 'warn' : 'neutral']">{{ label(IMPORTANCE, r.importance) }}</span></td>
              <td>
                <div class="level-meter">
                  <span class="level-track"><span class="level-fill warn" :style="{ width: clampPct(r.current_level * 20) + '%' }"></span></span>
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
        <img src="/assets/images/empty-complete.jpg" alt="" class="empty-illu" />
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
              <th>Beklenen Seviye</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in missing" :key="r.skill_id">
              <td>
                <div class="cell-title">{{ r.skill_name }}</div>
                <div v-if="r.demanded_by_role_count" class="cell-sub">{{ r.demanded_by_role_count }} pozisyonda isteniyor</div>
              </td>
              <td><span class="badge neutral">{{ label(CATEGORIES, r.category) }}</span></td>
              <td class="center"><span :class="['badge', r.importance === 'must_have' ? 'bad' : 'neutral']">{{ label(IMPORTANCE, r.importance) }}</span></td>
              <td>
                <div class="level-meter">
                  <span class="level-track"><span class="level-fill bad" :style="{ width: clampPct(r.required_level * 20) + '%' }"></span></span>
                  <span>{{ r.required_level }} / 5</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="empty-state">
        <img src="/assets/images/empty-complete.jpg" alt="" class="empty-illu" />
        <span class="empty-title">Eksik yetkinlik bulunmuyor</span>
        <span class="empty-desc">Öğrenci bu hedef için tanımlı tüm yetkinliklere sahip.</span>
      </div>
    </template>
  </div>
</template>
