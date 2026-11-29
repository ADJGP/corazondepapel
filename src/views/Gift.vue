<script setup>
import { onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import GiftCanvas from '@/components/GiftCanvas.vue'

const route = useRoute()
const gift = ref(null)
const error = ref('')
const status = ref('')

async function load() {
  gift.value = null
  error.value = ''
  status.value = ''
  try {
    const res = await fetch(`/api/gifts/${route.params.id}`)
    const data = await res.json()
    if (!res.ok) {
      status.value = data.status || ''
      throw new Error(data.error || 'No encontramos este regalo.')
    }
    gift.value = data.gift
    document.title = `Un regalo para ${data.gift.to} · Corazón de Papel`
  } catch (err) {
    error.value = err.message
    document.title = 'Regalo en preparación · Corazón de Papel'
  }
}

onMounted(load)
watch(() => route.params.id, load)
</script>

<template>
  <div v-if="error" class="mx-auto max-w-md px-5 py-28 text-center">
    <p v-if="status === 'review'" class="text-4xl">💌</p>
    <p v-else class="display text-6xl text-[var(--rose)]">✦</p>
    <h1 class="display mt-4 text-4xl">
      {{ status === 'review' ? 'Este regalo se está preparando' : 'Este regalo no está aquí' }}
    </h1>
    <p class="lede mt-3 text-sm">{{ error }}</p>
    <p v-if="status === 'review'" class="field-hint mt-2">
      Vuelve a escanear el QR cuando el pago esté validado.
    </p>
    <a class="btn btn-primary mt-7" href="/crear">Crear uno nuevo</a>
  </div>

  <div v-else-if="!gift" class="mx-auto max-w-3xl animate-pulse px-5 py-24">
    <div class="mx-auto h-3 w-28 rounded-full bg-[var(--sand)]"></div>
    <div class="mx-auto mt-8 h-12 w-3/4 rounded-lg bg-[var(--sand)]"></div>
    <div class="mx-auto mt-3 h-12 w-1/2 rounded-lg bg-[var(--sand)]"></div>
    <div class="mx-auto mt-12 h-56 w-56 rounded-t-full bg-[var(--sand)]"></div>
  </div>

  <GiftCanvas v-else :gift="gift" />
</template>
