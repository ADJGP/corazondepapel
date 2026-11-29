<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import SiteNav from '@/components/SiteNav.vue'

const loading = ref(true)
const account = ref(null)
const gifts = ref([])
const error = ref('')
const login = reactive({ email: '', password: '' })
const loggingIn = ref(false)
const loginError = ref('')

const STATUS = {
  review: { label: 'En validación', tone: 'bg-[#fdf3e2] text-[#8a6a2f]' },
  approved: { label: 'Listo', tone: 'bg-[#eaf3e4] text-[#4f6b40]' },
  rejected: { label: 'Pago no validado', tone: 'bg-[#fdf1f2] text-[var(--rose-deep)]' },
}

const sortGifts = computed(() => gifts.value)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await fetch('/api/cartera')
    if (res.status === 401) {
      account.value = null
      gifts.value = []
      return
    }
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'No pudimos abrir tu cartera.')
    account.value = data.account
    gifts.value = data.gifts
    document.title = 'Mi cartera · Corazón de Papel'
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

async function signIn() {
  loginError.value = ''
  loggingIn.value = true
  try {
    const res = await fetch('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(login),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'No pudimos iniciar sesión.')
    await load()
  } catch (err) {
    loginError.value = err.message
  } finally {
    loggingIn.value = false
  }
}

async function signOut() {
  await fetch('/api/session', { method: 'DELETE' })
  account.value = null
  gifts.value = []
}

function editLink(gift) {
  return `/editar/${gift.id}?t=${encodeURIComponent(gift.editToken || '')}`
}

function formatDate(value) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('es', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

onMounted(load)
</script>

<template>
  <SiteNav quiet />

  <main class="mx-auto max-w-4xl px-5 py-12 md:py-16">
    <div v-if="loading" class="animate-pulse">
      <div class="h-3 w-24 rounded bg-[var(--sand)]"></div>
      <div class="mt-5 h-10 w-2/3 rounded bg-[var(--sand)]"></div>
      <div class="mt-8 h-40 rounded-2xl bg-[var(--sand)]"></div>
    </div>

    <!-- sin sesión -->
    <div v-else-if="!account" class="mx-auto max-w-md">
      <p class="eyebrow text-center">Tu cuenta</p>
      <h1 class="display mt-3 text-center text-4xl md:text-5xl">Mi cartera de regalos</h1>
      <p class="lede mt-3 text-center text-sm">
        Entra con el correo y la contraseña que usaste al pagar para ver tus regalos, el
        estado del pago y descargar el QR.
      </p>

      <form class="surface mt-8 space-y-4 p-6" @submit.prevent="signIn">
        <label class="field">
          <span class="field-label">Correo electrónico</span>
          <input
            v-model="login.email"
            type="email"
            class="input"
            placeholder="tu@correo.com"
            autocomplete="email"
          />
        </label>
        <label class="field">
          <span class="field-label">Contraseña</span>
          <input
            v-model="login.password"
            type="password"
            class="input"
            placeholder="Tu contraseña"
            autocomplete="current-password"
          />
        </label>

        <p
          v-if="loginError"
          class="rounded-xl border border-[var(--rose)]/30 bg-[#fdf1f2] px-4 py-3 text-sm text-[var(--rose-deep)]"
        >
          {{ loginError }}
        </p>

        <button class="btn btn-primary w-full" type="submit" :disabled="loggingIn">
          {{ loggingIn ? 'Entrando…' : 'Entrar a mi cartera' }}
        </button>
        <p class="field-hint text-center">
          ¿Todavía no tienes regalos?
          <a class="underline decoration-dotted underline-offset-4" href="/crear">
            Crea el primero
          </a>
          .
        </p>
      </form>
    </div>

    <!-- cartera -->
    <div v-else>
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="eyebrow">Tu cuenta</p>
          <h1 class="display mt-2 text-4xl md:text-5xl">Mi cartera de regalos</h1>
          <p class="mt-2 text-[0.82rem] text-[var(--muted)]">{{ account.email }}</p>
        </div>
        <button class="btn btn-outline btn-sm" type="button" @click="signOut">
          Cerrar sesión
        </button>
      </div>

      <p
        v-if="error"
        class="mt-6 rounded-xl border border-[var(--rose)]/30 bg-[#fdf1f2] px-4 py-3 text-sm text-[var(--rose-deep)]"
      >
        {{ error }}
      </p>

      <div v-if="!sortGifts.length" class="surface mt-8 p-10 text-center">
        <p class="text-3xl">🎁</p>
        <p class="display mt-3 text-2xl">Todavía no hay regalos aquí</p>
        <p class="lede mx-auto mt-2 max-w-sm text-sm">
          Cuando crees uno y enviemos tu comprobante, aparecerá en esta cartera con su QR.
        </p>
        <a class="btn btn-rose mt-6" href="/crear">Crear mi regalo</a>
      </div>

      <ul v-else class="mt-8 space-y-4">
        <li
          v-for="gift in sortGifts"
          :key="gift.id"
          class="surface flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span
                class="rounded-full px-2.5 py-0.5 text-[0.6rem] uppercase tracking-[0.14em]"
                :class="(STATUS[gift.status] || STATUS.review).tone"
              >
                {{ (STATUS[gift.status] || STATUS.review).label }}
              </span>
              <span class="text-[0.68rem] text-[var(--muted)]">
                {{ formatDate(gift.createdAt) }}
              </span>
            </div>
            <p class="display mt-2 text-2xl">Para {{ gift.to }}</p>
            <p class="mt-1 text-[0.75rem] text-[var(--muted)]">
              {{ gift.payment?.method === 'binance' ? 'Binance Pay' : 'Pago Móvil' }}
              <template v-if="gift.payment?.reference">
                · Ref. {{ gift.payment.reference }}
              </template>
            </p>
            <p
              v-if="gift.status === 'review'"
              class="mt-2 max-w-md text-[0.75rem] leading-relaxed text-[var(--muted)]"
            >
              Estamos validando tu comprobante. Al aprobarlo te enviamos el QR por correo.
            </p>
            <p
              v-else-if="gift.status === 'rejected'"
              class="mt-2 max-w-md text-[0.75rem] leading-relaxed text-[var(--rose-deep)]"
            >
              {{ gift.payment?.note || 'No pudimos validar el pago. Escríbenos para resolverlo.' }}
            </p>
            <p
              v-else-if="gift.qrSentAt"
              class="mt-2 text-[0.75rem] text-[var(--muted)]"
            >
              QR enviado a {{ account.email }}.
            </p>
          </div>

          <div class="flex flex-wrap gap-2">
            <template v-if="gift.status === 'approved'">
              <a class="btn btn-primary btn-sm" :href="`/g/${gift.id}`" target="_blank">
                Ver regalo
              </a>
              <a
                class="btn btn-outline btn-sm"
                :href="`/api/gifts/${gift.id}/qr?frame=1`"
                :download="`qr-${gift.to || 'regalo'}.svg`"
              >
                Descargar QR
              </a>
              <a
                class="btn btn-outline btn-sm"
                :href="`/api/gifts/${gift.id}/card.pdf`"
                :download="`tarjeta-${gift.to || 'regalo'}.pdf`"
              >
                Tarjeta imprimible
              </a>
            </template>
            <a
              v-if="gift.editToken"
              class="btn btn-outline btn-sm"
              :href="editLink(gift)"
            >
              Editar
            </a>
          </div>
        </li>
      </ul>

      <div class="mt-10 text-center">
        <a class="btn btn-rose" href="/crear">Crear otro regalo</a>
      </div>
    </div>
  </main>
</template>
