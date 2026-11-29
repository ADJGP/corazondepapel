<script setup>
import GiftCanvas from '@/components/GiftCanvas.vue'
import { demoGift } from '@/data/kinds'
</script>

<template>
  <div class="relative">
    <div
      class="fixed left-1/2 top-4 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-black/10 bg-black/55 px-2 py-1.5 pl-4 text-[0.7rem] text-white/90 backdrop-blur-md"
    >
      <span class="hidden sm:inline">Ejemplo de regalo</span>
      <a class="rounded-full bg-white px-3 py-1.5 font-medium text-[var(--ink)]" href="/crear">
        Crear el mío
      </a>
    </div>

    <GiftCanvas :gift="demoGift" />

    <a
      class="fixed bottom-5 left-5 z-30 rounded-full border border-white/25 bg-black/40 px-3.5 py-2 text-[0.65rem] uppercase tracking-[0.18em] text-white/85 backdrop-blur-md transition hover:bg-black/60"
      href="/"
    >
      ← Volver
    </a>
  </div>
</template>
