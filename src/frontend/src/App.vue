<script setup>
import { toastState } from './toast.js';
</script>

<template>
  <div class="layout">
    <nav class="sidebar">
      <h1>Staj ve Sektör<br />Yetkinlik Haritası</h1>
      <h2>Öğrenci</h2>
      <router-link to="/ogrenci/kiyasla">Pozisyonla Kıyasla</router-link>
      <router-link to="/ogrenci/pozisyonlar">Pozisyonları Keşfet</router-link>
      <router-link to="/ogrenci/stajlar">Staj Kayıtlarım</router-link>
      <h2>Admin (Katalog)</h2>
      <router-link to="/firma/firmalar">Firmalar</router-link>
      <router-link to="/firma/pozisyonlar">Pozisyonlar</router-link>
      <router-link to="/firma/yetkinlikler">Yetkinlik Sözlüğü</router-link>
      <h2>Danışman / Koordinatör</h2>
      <router-link to="/koordinator/raporlar">Raporlar</router-link>
      <router-link to="/koordinator/stajlar">Tüm Stajlar</router-link>
      <router-link to="/kesfet/sorgular">Çoklu Filtreleme (JOIN)</router-link>
    </nav>
    <main><router-view /></main>
    <div v-if="toastState.message" :class="['toast', toastState.type]">{{ toastState.message }}</div>
  </div>
</template>
