import { createRouter, createWebHistory } from 'vue-router';
import RolesView from './views/RolesView.vue';
import InternshipsView from './views/InternshipsView.vue';
import SkillsView from './views/SkillsView.vue';
import CompaniesView from './views/CompaniesView.vue';
import GapView from './views/GapView.vue';
import ReportsView from './views/ReportsView.vue';
import ExploreView from './views/ExploreView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/ogrenci/kiyasla' },
    // Öğrenci
    {
      path: '/ogrenci/kiyasla',
      component: GapView,
      meta: { section: 'Öğrenci', title: 'Pozisyonla Kıyasla' },
    },
    {
      path: '/ogrenci/pozisyonlar',
      component: RolesView,
      props: { mode: 'browse' },
      meta: { section: 'Öğrenci', title: 'Pozisyonları Keşfet' },
    },
    {
      path: '/ogrenci/stajlar',
      component: InternshipsView,
      props: { mode: 'student' },
      meta: { section: 'Öğrenci', title: 'Staj Kayıtlarım' },
    },
    // Admin (Katalog)
    {
      path: '/firma/firmalar',
      component: CompaniesView,
      meta: { section: 'Admin (Katalog)', title: 'Firmalar' },
    },
    {
      path: '/firma/pozisyonlar',
      component: RolesView,
      props: { mode: 'manage' },
      meta: { section: 'Admin (Katalog)', title: 'Pozisyonlar' },
    },
    {
      path: '/firma/yetkinlikler',
      component: SkillsView,
      meta: { section: 'Admin (Katalog)', title: 'Yetkinlik Sözlüğü' },
    },
    // Danışman / Koordinatör
    {
      path: '/koordinator/raporlar',
      component: ReportsView,
      meta: { section: 'Danışman / Koordinatör', title: 'Raporlar' },
    },
    {
      path: '/koordinator/stajlar',
      component: InternshipsView,
      props: { mode: 'all' },
      meta: { section: 'Danışman / Koordinatör', title: 'Tüm Stajlar' },
    },
    // Çoklu tablo sorgu & filtreleme (JOIN)
    {
      path: '/kesfet/sorgular',
      component: ExploreView,
      meta: { section: 'Danışman / Koordinatör', title: 'Çoklu Filtreleme (JOIN)' },
    },
    // Bilinmeyen yollar için ana ekrana yönlendir
    { path: '/:pathMatch(.*)*', redirect: '/ogrenci/kiyasla' },
  ],
});

router.afterEach((to) => {
  document.title = to.meta?.title
    ? `${to.meta.title} · Staj ve Sektör Yetkinlik Haritası`
    : 'Staj ve Sektör Yetkinlik Haritası';
});

export default router;
