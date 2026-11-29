<script setup>
import { toastState } from './toast.js';
</script>

<template>
  <div class="layout">
    <nav class="sidebar">
      <h1>Staj ve Sektör<br />Yetkinlik Haritası</h1>
      <h2>Öğrenci</h2>
      <router-link to="/ogrenci/profil">Yetkinlik Profilim</router-link>
      <router-link to="/ogrenci/pozisyonlar">Pozisyonları Keşfet</router-link>
      <router-link to="/gap">Pozisyonla Kıyasla</router-link>
      <h2>Firma / Sektör</h2>
      <router-link to="/firma/firmalar">Firmalar</router-link>
      <router-link to="/firma/pozisyonlar">Pozisyonlar ve Beklentiler</router-link>
      <router-link to="/firma/yetkinlikler">Yetkinlik Sözlüğü</router-link>
      <h2>Staj Koordinatörü</h2>
      <router-link to="/koordinator/raporlar">Raporlar</router-link>
      <router-link to="/koordinator/ogrenciler">Öğrenciler</router-link>
    </nav>
    <main><router-view /></main>
    <div v-if="toastState.message" :class="['toast', toastState.type]">{{ toastState.message }}</div>
  </div>
</template>

