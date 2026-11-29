<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import GiftEditor from '@/components/GiftEditor.vue'
import SiteNav from '@/components/SiteNav.vue'

const route = useRoute()
const gift = ref(null)
const error = ref('')
const loading = ref(true)

const token = computed(() => String(route.query.t || ''))

onMounted(async () => {
  if (!token.value) {
    error.value =
      'Falta la clave de edición. Abre el enlace privado que recibiste al publicar el regalo.'
    loading.value = false
    return
  }
  try {
    const res = await fetch(
      `/api/gifts/${route.params.id}?t=${encodeURIComponent(token.value)}`,
    )
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'No encontramos este regalo.')
    gift.value = data.gift
    document.title = `Editar regalo para ${data.gift.to} · Corazón de Papel`
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <SiteNav quiet />

  <div v-if="loading" class="mx-auto max-w-3xl animate-pulse px-5 py-24">
    <div class="h-3 w-24 rounded bg-[var(--sand)]"></div>
    <div class="mt-6 h-10 w-2/3 rounded bg-[var(--sand)]"></div>
  </div>

  <div v-else-if="error" class="mx-auto max-w-md px-5 py-28 text-center">
    <h1 class="display text-4xl">No podemos abrir el editor</h1>
    <p class="lede mt-3 text-sm">{{ error }}</p>
    <a class="btn btn-primary mt-7" href="/">Volver al inicio</a>
  </div>

  <div v-else>
    <div class="mx-auto max-w-[86rem] px-4 pt-8 md:px-8">
      <p class="eyebrow">Editando el regalo de {{ gift.to }}</p>
      <h1 class="display mt-2 text-3xl md:text-4xl">
        Ajusta los detalles
        <a
          class="ml-2 align-middle text-[0.7rem] uppercase tracking-[0.18em] text-[var(--muted)] underline decoration-dotted underline-offset-4 hover:text-[var(--rose-deep)]"
          :href="`/g/${gift.id}`"
          target="_blank"
        >
          ver página
        </a>
      </h1>
    </div>
    <GiftEditor
      :initial="gift"
      :edit-id="gift.id"
      :edit-token="token"
      :wizard="false"
    />
  </div>
</template>
