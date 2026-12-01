<script setup>
import { onMounted, reactive, ref } from 'vue'
import SiteNav from '@/components/SiteNav.vue'

const token = ref('')
const payments = ref([])
const mailReady = ref(true)
const loading = ref(false)
const error = ref('')
const notice = ref('')
const notes = reactive({})
const busy = ref('')

const STATUS = {
  review: { label: 'Por validar', tone: 'bg-[#fdf3e2] text-[#8a6a2f]' },
  approved: { label: 'Aprobado', tone: 'bg-[#eaf3e4] text-[#4f6b40]' },
  rejected: { label: 'Rechazado', tone: 'bg-[#fdf1f2] text-[var(--rose-deep)]' },
}

async function load() {
  error.value = ''
  notice.value = ''
  loading.value = true
  try {
    const res = await fetch('/api/admin/payments', {
      headers: { 'x-admin-token': token.value },
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'No pudimos cargar los pagos.')
    payments.value = data.payments
    mailReady.value = data.mailConfigured
    sessionStorage.setItem('corazon:admin', token.value)
  } catch (err) {
    error.value = err.message
    payments.value = []
  } finally {
    loading.value = false
  }
}

function mailErrorText(reason) {
  const messages = {
    missing_key: 'falta RESEND_API_KEY en el servidor',
    missing_email: 'el regalo no tiene correo de contacto',
    resend_403:
      'Resend rechazó el destinatario: con el remitente de pruebas solo se puede enviar al correo dueño de la cuenta. Verifica un dominio propio o cambia de remitente',
    resend_422: 'Resend rechazó los datos del envío',
    smtp: 'Gmail rechazó el envío (revisa GMAIL_USER y la contraseña de aplicación)',
    network: 'no hubo conexión con el servidor de correo',
  }
  return messages[reason] || reason
}

async function review(gift, action) {
  busy.value = gift.id
  error.value = ''
  notice.value = ''
  try {
    const res = await fetch(`/api/admin/payments/${gift.id}/${action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-token': token.value },
      body: JSON.stringify({ note: notes[gift.id] || '' }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'No pudimos actualizar el pago.')
    const message =
      action === 'approve'
        ? data.emailed
          ? `Pago aprobado y QR enviado a ${gift.email}.`
          : `Pago aprobado. No se pudo enviar el correo: ${mailErrorText(data.mailReason)}. El QR ya está en la cartera.`
        : 'Pago rechazado. El regalo queda bloqueado.'
    await load()
    notice.value = message
  } catch (err) {
    error.value = err.message
  } finally {
    busy.value = ''
  }
}

function methodLabel(method) {
  return method === 'binance' ? 'Binance Pay' : 'Pago Móvil'
}

function formatDate(value) {
  if (!value) return ''
  return new Date(value).toLocaleString('es', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

onMounted(() => {
  token.value = sessionStorage.getItem('corazon:admin') || ''
  if (token.value) load()
})
</script>

<template>
  <SiteNav quiet />

  <main class="mx-auto max-w-4xl px-5 py-12 md:py-16">
    <p class="eyebrow">Administración</p>
    <h1 class="display mt-2 text-4xl md:text-5xl">Validación de pagos</h1>
    <p class="lede mt-3 max-w-xl text-sm">
      Revisa el comprobante de cada pedido. Al aprobarlo, el regalo se abre y el QR se
      envía al correo del cliente (si el envío está configurado).
    </p>

    <form class="surface mt-8 flex flex-col gap-3 p-5 sm:flex-row sm:items-end" @submit.prevent="load">
      <label class="field flex-1">
        <span class="field-label">Clave de administración</span>
        <input
          v-model="token"
          type="password"
          class="input"
          placeholder="ADMIN_TOKEN"
          autocomplete="off"
        />
      </label>
      <button class="btn btn-primary" type="submit" :disabled="loading">
        {{ loading ? 'Cargando…' : 'Ver pagos' }}
      </button>
    </form>

    <p
      v-if="!mailReady && payments.length"
      class="mt-4 rounded-xl border border-dashed border-[var(--line)] px-4 py-3 text-[0.74rem] leading-relaxed text-[var(--muted)]"
    >
      El envío de correos no está configurado: define <code>RESEND_API_KEY</code> y
      <code>MAIL_FROM</code>. Los regalos se aprueban igual y el QR queda en la cartera.
    </p>

    <p
      v-if="error"
      class="mt-4 rounded-xl border border-[var(--rose)]/30 bg-[#fdf1f2] px-4 py-3 text-sm text-[var(--rose-deep)]"
    >
      {{ error }}
    </p>
    <p
      v-if="notice"
      class="mt-4 rounded-xl border border-[#7ea86b]/40 bg-[#f1f7ec] px-4 py-3 text-sm text-[#4f6b40]"
    >
      {{ notice }}
    </p>

    <div v-if="payments.length" class="mt-8 space-y-4">
      <article
        v-for="payment in payments"
        :key="payment.id"
        class="surface flex flex-col gap-5 p-5 sm:flex-row"
      >
        <a
          :href="payment.proof"
          target="_blank"
          rel="noopener"
          class="block w-full flex-none overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--sand)] sm:w-40"
        >
          <img
            :src="payment.proof"
            alt="Comprobante de pago"
            class="h-40 w-full object-cover"
          />
        </a>

        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <span
              class="rounded-full px-2.5 py-0.5 text-[0.6rem] uppercase tracking-[0.14em]"
              :class="(STATUS[payment.status] || STATUS.review).tone"
            >
              {{ (STATUS[payment.status] || STATUS.review).label }}
            </span>
            <span class="text-[0.68rem] text-[var(--muted)]">
              {{ formatDate(payment.payment?.submittedAt) }}
            </span>
          </div>

          <p class="display mt-2 text-2xl">Para {{ payment.to }}</p>
          <p class="mt-1 text-[0.78rem] text-[var(--muted)]">
            {{ payment.email }} · {{ methodLabel(payment.payment?.method) }}
            <template v-if="payment.payment?.reference">
              · Ref. {{ payment.payment.reference }}
            </template>
          </p>

          <div class="mt-3 flex flex-wrap gap-2">
            <a
              class="btn btn-outline btn-sm"
              :href="`/editar/${payment.id}?t=${encodeURIComponent(payment.editToken)}`"
              target="_blank"
            >
              Ver contenido
            </a>
            <a
              class="btn btn-outline btn-sm"
              :href="`/api/gifts/${payment.id}/qr?frame=1&t=${encodeURIComponent(payment.editToken)}`"
              target="_blank"
            >
              Ver QR
            </a>
          </div>

          <div v-if="payment.status === 'review'" class="mt-4">
            <input
              v-model="notes[payment.id]"
              class="input"
              maxlength="200"
              placeholder="Nota interna o motivo del rechazo (opcional)"
            />
            <div class="mt-3 flex flex-wrap gap-2">
              <button
                class="btn btn-primary btn-sm"
                type="button"
                :disabled="busy === payment.id"
                @click="review(payment, 'approve')"
              >
                {{ busy === payment.id ? 'Guardando…' : 'Aprobar y enviar QR' }}
              </button>
              <button
                class="btn btn-outline btn-sm"
                type="button"
                :disabled="busy === payment.id"
                @click="review(payment, 'reject')"
              >
                Rechazar
              </button>
            </div>
          </div>

          <p
            v-else-if="payment.payment?.note"
            class="mt-3 text-[0.75rem] text-[var(--muted)]"
          >
            Nota: {{ payment.payment.note }}
          </p>
        </div>
      </article>
    </div>

    <p
      v-else-if="!loading && token && !error"
      class="mt-10 rounded-2xl border border-dashed border-[var(--line)] p-10 text-center text-sm text-[var(--muted)]"
    >
      No hay pagos registrados todavía.
    </p>
  </main>
</template>
