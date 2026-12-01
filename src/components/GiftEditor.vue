<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import GiftCanvas from '@/components/GiftCanvas.vue'
import { KINDS, KIND_MAP, TEMPLATE_MAP, TEMPLATES, THEMES, emptyGift } from '@/data/kinds'

const props = defineProps({
  initial: { type: Object, default: null },
  editId: { type: String, default: '' },
  editToken: { type: String, default: '' },
  wizard: { type: Boolean, default: true },
})

const form = reactive({ ...emptyGift, ...(props.initial || {}) })
form.photos = Array.isArray(form.photos) ? [...form.photos] : []
if (!form.template) {
  const match = TEMPLATES.find(
    (template) => template.theme === form.theme && template.kind === form.kind,
  )
  form.template = match?.id || KIND_MAP[form.kind]?.defaultTemplate || 'rubor'
}

const step = ref(0)
const saving = ref(false)
const uploading = ref(0)
const error = ref('')
const result = ref(null)
const copied = ref('')
const previewOpen = ref(false)

const paymentInfo = ref(null)
const payOpen = ref(false)
const paying = ref(false)
const payError = ref('')
const proofUploading = ref(false)
const payForm = reactive({
  email: '',
  password: '',
  method: 'binance',
  reference: '',
  proof: '',
})

const ROMANTIC_KIND = 'romantic'

const kind = computed(() => {
  if (form.kind === ROMANTIC_KIND) return KIND_MAP['romantic']
  return KINDS[0]
})

// Temas del regalo romántico: mismo diseño, solo cambian los colores.
const themeOptions = computed(() => {
  const options = [
    { id: 'blush', theme: 'blush', label: 'Clásico', mood: 'Colores claros' },
    { id: 'terciopelo', theme: 'terciopelo', label: 'Rojo intenso', mood: 'Burdeos y romance' },
    { id: 'pastel', theme: 'pastel', label: 'Rosa', mood: 'Rosa y menta' },
  ]
  // Regalos antiguos con otro tema: lo mantenemos visible para no cambiarlo sin querer.
  if (THEMES[form.theme] && !options.some((option) => option.theme === form.theme)) {
    options.push({
      id: form.theme,
      theme: form.theme,
      label: THEMES[form.theme].label,
      mood: THEMES[form.theme].mood || 'Tema actual',
    })
  }
  return options
})

function selectTheme(option) {
  // Solo cambia el color: la estructura de la página se mantiene.
  form.theme = option.theme
}

const steps = ['Tipo de regalo', 'Los detalles', 'Mensaje y diseño', 'Pago']
const LAST_STEP = steps.length - 1
const isEditing = computed(() => Boolean(props.editId))

const previewGift = computed(() => ({
  ...form,
  photos: form.photos,
}))

function selectKind(nextKind) {
  if (form.kind !== nextKind.id) {
    const nextTemplate = TEMPLATE_MAP[nextKind.defaultTemplate]
    form.template = nextTemplate.id
    form.theme = nextTemplate.theme
  }
  form.kind = nextKind.id
  // Si no es romantic, forzamos a romantic
  if (form.kind !== ROMANTIC_KIND) form.kind = ROMANTIC_KIND
}

function show(index) {
  if (index === LAST_STEP) return props.wizard && step.value === LAST_STEP
  return !props.wizard || step.value === index
}

function next() {
  error.value = ''
  if (step.value === 1 && !form.to.trim()) {
    error.value = 'Escribe el nombre de quien recibe el regalo.'
    return
  }
  step.value = Math.min(LAST_STEP, step.value + 1)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function back() {
  error.value = ''
  step.value = Math.max(0, step.value - 1)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

/* ---------- fotos ---------- */

async function onFiles(event) {
  const files = [...(event.target.files || [])].slice(0, 12 - form.photos.length)
  event.target.value = ''
  if (!files.length) return
  error.value = ''
  for (const file of files) {
    uploading.value += 1
    try {
      const body = new FormData()
      body.append('photo', file)
      const res = await fetch('/api/upload', { method: 'POST', body })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'No se pudo subir la foto.')
      form.photos.push(data.url)
    } catch (err) {
      error.value = err.message
    } finally {
      uploading.value -= 1
    }
  }
}

function removePhoto(index) {
  form.photos.splice(index, 1)
}

function makeCover(index) {
  const [photo] = form.photos.splice(index, 1)
  form.photos.unshift(photo)
}

/* ---------- pago ---------- */

const paymentsReady = computed(() => {
  const info = paymentInfo.value
  if (!info) return false
  return Boolean(
    info.binance?.pay_id ||
      (info.pagoMovil?.phone && info.pagoMovil?.id && info.pagoMovil?.bank),
  )
})

onMounted(async () => {
  if (!props.wizard) return
  try {
    const res = await fetch('/api/payment-info')
    if (res.ok) paymentInfo.value = await res.json()
  } catch {
    /* si falla, el paso de pago muestra los datos sin configurar */
  }
})

async function onProof(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  payError.value = ''
  proofUploading.value = true
  try {
    const body = new FormData()
    body.append('photo', file)
    const res = await fetch('/api/upload', { method: 'POST', body })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'No se pudo subir el comprobante.')
    payForm.proof = data.url
  } catch (err) {
    payError.value = err.message
  } finally {
    proofUploading.value = false
  }
}

async function submitPayment() {
  payError.value = ''
  if (!payForm.email.trim()) {
    payError.value = 'Escribe el correo donde quieres recibir tu QR.'
    return
  }
  if (payForm.password.length < 6) {
    payError.value = 'La contraseña debe tener al menos 6 caracteres.'
    return
  }
  if (payForm.method === 'pago_movil' && payForm.reference.trim().length < 4) {
    payError.value = 'Escribe el número de referencia del Pago Móvil.'
    return
  }
  if (!payForm.proof) {
    payError.value = 'Adjunta el capture del comprobante de pago.'
    return
  }
  paying.value = true
  try {
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gift: form,
        email: payForm.email,
        password: payForm.password,
        payment: {
          method: payForm.method,
          reference: payForm.reference,
          proof: payForm.proof,
        },
      }),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'No pudimos registrar tu pago.')
    result.value = data
    rememberGift(data)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } catch (err) {
    payError.value = err.message
  } finally {
    paying.value = false
  }
}

/* ---------- publicar ---------- */

function rememberGift(data) {
  try {
    const stored = JSON.parse(localStorage.getItem('corazon:regalos') || '[]')
    const entry = {
      id: data.gift.id,
      token: data.editToken || props.editToken,
      to: data.gift.to,
      kind: data.gift.kind,
      url: data.url,
      savedAt: new Date().toISOString(),
    }
    const rest = stored.filter((item) => item.id !== entry.id)
    localStorage.setItem('corazon:regalos', JSON.stringify([entry, ...rest].slice(0, 20)))
  } catch {
    /* el navegador puede bloquear el almacenamiento: no es crítico */
  }
}

async function submit() {
  error.value = ''
  if (!isEditing.value) return
  if (!form.to.trim()) {
    error.value = 'Escribe el nombre de quien recibe el regalo.'
    step.value = 1
    return
  }
  saving.value = true
  try {
    const res = await fetch(`/api/gifts/${props.editId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(props.editToken ? { 'x-edit-token': props.editToken } : {}),
      },
      body: JSON.stringify(form),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'No se pudo publicar el regalo.')
    result.value = data
    if (!isEditing.value) rememberGift(data)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } catch (err) {
    error.value = err.message
  } finally {
    saving.value = false
  }
}

/* ---------- compartir ---------- */

async function copy(value, key) {
  try {
    await navigator.clipboard.writeText(value)
  } catch {
    const input = document.createElement('input')
    input.value = value
    document.body.appendChild(input)
    input.select()
    document.execCommand('copy')
    input.remove()
  }
  copied.value = key
  setTimeout(() => (copied.value = ''), 2200)
}

const editLink = computed(() =>
  result.value
    ? `${window.location.origin}/editar/${result.value.gift.id}?t=${result.value.editToken}`
    : '',
)
const publicLink = computed(() => result.value?.url || '')
</script>

<template>
  <!-- ==================== comprobante recibido ==================== -->
  <div
    v-if="result && result.gift.status === 'review'"
    class="mx-auto max-w-2xl px-5 py-12 md:py-20"
  >
    <div class="text-center rise">
      <span
        class="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[var(--sand)] text-2xl"
      >
        ✉️
      </span>
      <p class="eyebrow mt-6">Comprobante recibido</p>
      <h1 class="display mt-3 text-4xl md:text-5xl">
        Gracias, estamos validando tu pago
      </h1>
      <p class="lede mx-auto mt-5 max-w-lg text-sm md:text-base">
        Apenas confirmemos el pago te enviaremos el código QR a
        <strong class="font-medium text-[var(--ink)]">{{ result.gift.email }}</strong>
        para abrir el regalo de {{ result.gift.to }}. También quedará guardado en tu
        cartera de regalos.
      </p>
    </div>

    <ol class="surface mt-9 divide-y divide-[var(--line)] p-2">
      <li class="flex items-start gap-4 p-4">
        <span class="mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-full bg-[var(--sand)] text-[0.7rem]">1</span>
        <div>
          <p class="text-[0.9rem] font-medium">Revisamos tu comprobante</p>
          <p class="mt-1 text-[0.78rem] leading-relaxed text-[var(--muted)]">
            Validamos el monto y la referencia del pago. Suele tomar menos de un día.
          </p>
        </div>
      </li>
      <li class="flex items-start gap-4 p-4">
        <span class="mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-full bg-[var(--sand)] text-[0.7rem]">2</span>
        <div>
          <p class="text-[0.9rem] font-medium">Recibes el QR por correo</p>
          <p class="mt-1 text-[0.78rem] leading-relaxed text-[var(--muted)]">
            Te llega a {{ result.gift.email }}, junto con el enlace para imprimirlo.
          </p>
        </div>
      </li>
      <li class="flex items-start gap-4 p-4">
        <span class="mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-full bg-[var(--sand)] text-[0.7rem]">3</span>
        <div>
          <p class="text-[0.9rem] font-medium">El regalo aparece en tu cartera</p>
          <p class="mt-1 text-[0.78rem] leading-relaxed text-[var(--muted)]">
            Entra con tu correo y contraseña para ver el estado, el QR y seguir editando.
          </p>
        </div>
      </li>
    </ol>

    <p
      v-if="result.emailConfigured === false"
      class="mt-4 rounded-xl border border-dashed border-[var(--line)] px-4 py-3 text-[0.74rem] leading-relaxed text-[var(--muted)]"
    >
      Este servidor todavía no tiene configurado el envío de correos. Mientras tanto,
      encontrarás tu QR en la cartera en cuanto se valide el pago.
    </p>

    <div class="mt-8 flex flex-wrap items-center justify-center gap-3">
      <a class="btn btn-rose" href="/cartera">Ir a mi cartera</a>
      <a
        v-if="editLink"
        class="btn btn-outline"
        :href="`/editar/${result.gift.id}?t=${result.editToken}`"
      >
        Seguir editando
      </a>
      <button
        v-if="editLink"
        class="btn btn-outline"
        type="button"
        @click="copy(editLink, 'edit')"
      >
        {{ copied === 'edit' ? '¡Copiado!' : 'Copiar enlace de edición' }}
      </button>
    </div>
  </div>

  <!-- ==================== resultado ==================== -->
  <div v-else-if="result" class="mx-auto max-w-3xl px-5 py-10 md:py-16">
    <div class="text-center rise">
      <p class="eyebrow">Regalo {{ isEditing ? 'actualizado' : 'publicado' }}</p>
      <h1 class="display mt-3 text-4xl md:text-5xl">
        {{ isEditing ? 'Tus cambios ya están en línea' : 'Tu regalo está listo' }}
        <span class="text-[var(--rose)]">✦</span>
      </h1>
      <p class="lede mx-auto mt-4 max-w-md text-sm md:text-base">
        Escanea el código desde el celular de quien lo recibe, o imprímelo en una tarjeta
        para acompañar el regalo.
      </p>
    </div>

    <div class="surface mt-9 grid gap-8 p-6 md:grid-cols-[220px_1fr] md:p-8">
      <div class="mx-auto w-full max-w-[220px]">
        <div class="overflow-hidden rounded-2xl shadow-[0_18px_40px_-30px_rgba(34,26,23,0.7)]">
          <img
            :src="`/api/gifts/${result.gift.id}/qr?frame=1`"
            alt="Código QR del regalo"
            class="block w-full"
          />
        </div>
        <p class="mt-3 text-center text-[0.6rem] uppercase tracking-[0.22em] text-[var(--muted)]">
          Escanea para abrir
        </p>
      </div>

      <div class="flex min-w-0 flex-col justify-center gap-5">
        <div>
          <p class="eyebrow">Enlace del regalo</p>
          <p class="mt-1.5 break-all font-medium text-[0.92rem]">{{ publicLink }}</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button class="btn btn-primary btn-sm" @click="copy(publicLink, 'link')">
            {{ copied === 'link' ? '¡Copiado!' : 'Copiar enlace' }}
          </button>
          <a class="btn btn-outline btn-sm" :href="`/g/${result.gift.id}`" target="_blank">
            Ver regalo
          </a>
          <a
            class="btn btn-outline btn-sm"
            :href="`/api/gifts/${result.gift.id}/qr?frame=1`"
            :download="`qr-${result.gift.to || 'regalo'}.svg`"
          >
            Descargar QR
          </a>
        </div>

        <div v-if="editLink" class="rounded-xl border border-dashed border-[var(--line)] p-3.5">
          <p class="text-[0.62rem] uppercase tracking-[0.2em] text-[var(--muted)]">
            Enlace privado de edición
          </p>
          <p class="mt-1 text-[0.72rem] leading-relaxed text-[var(--muted)]">
            Guárdalo: con él puedes cambiar textos, fotos y colores cuando quieras.
          </p>
          <button
            class="btn btn-outline btn-sm mt-3"
            @click="copy(editLink, 'edit')"
          >
            {{ copied === 'edit' ? '¡Copiado!' : 'Copiar enlace de edición' }}
          </button>
        </div>
      </div>
    </div>

    <div class="mt-8 flex flex-wrap items-center justify-center gap-3">
      <a class="btn btn-rose" href="/crear">Crear otro regalo</a>
      <a class="btn btn-outline" href="/">Volver al inicio</a>
    </div>
  </div>

  <!-- ==================== editor ==================== -->
  <div v-else class="mx-auto max-w-[86rem] px-4 pb-24 pt-6 md:px-8 md:pt-10">
    <div class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-14">
      <!-- formulario -->
      <div>
        <div v-if="wizard" class="mb-8">
          <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
            <button
              v-for="(label, index) in steps"
              :key="label"
              type="button"
              class="group flex items-center gap-2.5 text-left"
              @click="index <= step && (step = index)"
            >
              <span
                class="grid h-6 w-6 place-items-center rounded-full border text-[0.65rem] transition"
                :class="
                  index <= step
                    ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                    : 'border-[var(--line)] text-[var(--muted)]'
                "
              >
                {{ index + 1 }}
              </span>
              <span
                class="text-[0.74rem] uppercase tracking-[0.14em]"
                :class="index <= step ? 'text-[var(--ink)]' : 'text-[var(--muted)]'"
              >
                {{ label }}
              </span>
            </button>
          </div>
          <div class="mt-4 h-px w-full bg-[var(--line)]">
            <div
              class="h-px bg-[var(--rose)] transition-all duration-500"
              :style="{ width: `${((step + 1) / steps.length) * 100}%` }"
            />
          </div>
        </div>

        <div class="space-y-9">
          <!-- paso 1: tipo -->
          <section v-show="show(0)" class="rise">
            <p v-if="wizard" class="eyebrow">Paso 1</p>
            <h2 class="display mt-2 text-3xl md:text-4xl">¿Qué vas a celebrar?</h2>
            <p class="lede mt-2 max-w-lg text-sm">
              Cada tipo tiene su propio contador, sus animaciones y su paleta. Puedes
              cambiarlo todo después.
            </p>

            <div class="mt-6 grid gap-3 sm:grid-cols-3">
              <button
                v-for="option in KINDS"
                :key="option.id"
                type="button"
                class="group relative overflow-hidden rounded-2xl border p-4 text-left transition duration-300"
                :class="
                  form.kind === option.id
                    ? 'border-[var(--ink)] bg-white shadow-[0_20px_40px_-32px_rgba(34,26,23,0.9)]'
                    : 'border-[var(--line)] bg-white/40 hover:-translate-y-0.5 hover:bg-white/80'
                "
                @click="selectKind(option)"
              >
                <div
                  class="mb-3 flex h-24 items-center justify-center rounded-xl transition"
                  :class="{
                    'bg-gradient-to-br from-[#fbe7e4] to-[#eccfc9]': option.id === 'romantic',
                    'bg-gradient-to-br from-[#ffe7cf] to-[#ffcfa8]': option.id === 'birthday',
                    'bg-gradient-to-br from-[#17332b] to-[#0f1a16]': option.id === 'christmas',
                  }"
                >
                  <span class="text-3xl">{{ option.emoji }}</span>
                </div>
                <p class="font-medium">{{ option.name }}</p>
                <p class="mt-1 text-[0.72rem] leading-snug text-[var(--muted)]">
                  {{ option.tagline }}
                </p>
                <span
                  v-if="form.kind === option.id"
                  class="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-[var(--ink)] text-[0.6rem] text-white"
                >
                  ✓
                </span>
              </button>
            </div>
          </section>

          <!-- paso 2: detalles -->
          <section v-show="show(1)" class="rise">
            <p v-if="wizard" class="eyebrow">Paso 2</p>
            <h2 class="display mt-2 text-3xl md:text-4xl">Lo que hace único a este regalo</h2>

            <div class="mt-6 grid gap-5 sm:grid-cols-2">
              <label class="field">
                <span class="field-label">Para quién <span>*</span></span>
                <input
                  v-model="form.to"
                  class="input"
                  maxlength="60"
                  placeholder="Camila"
                  autocomplete="off"
                />
              </label>
              <label class="field">
                <span class="field-label">De parte de</span>
                <input
                  v-model="form.from"
                  class="input"
                  maxlength="60"
                  placeholder="Andrés"
                  autocomplete="off"
                />
              </label>

              <label class="field sm:col-span-2">
                <span class="field-label">{{ kind.dateLabel }}</span>
                <input v-model="form.date" type="date" class="input" />
                <span class="field-hint">{{ kind.dateHint }}</span>
              </label>

              <label class="field sm:col-span-2">
                <span class="field-label">Titular del regalo</span>
                <textarea
                  v-model="form.headline"
                  class="input"
                  rows="2"
                  maxlength="120"
                  :placeholder="kind.headlineDefault"
                />
                <span class="field-hint">
                  Es la frase grande de la portada. Deja una línea vacía si quieres
                  separar dos versos. Si lo dejas vacío usamos la frase por defecto.
                </span>
              </label>

              <label class="field sm:col-span-2">
                <span class="field-label">{{ kind.placeLabel }}</span>
                <input
                  v-model="form.place"
                  class="input"
                  maxlength="80"
                  placeholder="Cartagena, 2024"
                />
              </label>
            </div>
          </section>

          <!-- paso 3: mensaje y diseño -->
          <section v-show="show(2)" class="rise">
            <p v-if="wizard" class="eyebrow">Paso 3</p>
            <h2 class="display mt-2 text-3xl md:text-4xl">Tu carta, tus fotos, tu música</h2>

            <div class="mt-6 space-y-6">
              <label class="field">
                <span class="field-label">Mensaje</span>
                <textarea
                  v-model="form.message"
                  class="input"
                  rows="7"
                  maxlength="2500"
                  :placeholder="kind.messagePlaceholder"
                />
                <span class="field-hint text-right">{{ form.message.length }} / 2500</span>
              </label>

              <div class="field">
                <span class="field-label">
                  Fotos
                  <span>{{ form.photos.length }} / 12</span>
                </span>

                <div v-if="form.photos.length" class="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  <div
                    v-for="(photo, index) in form.photos"
                    :key="photo"
                    class="group relative aspect-square overflow-hidden rounded-xl border border-[var(--line)] bg-white"
                  >
                    <img :src="photo" alt="" class="h-full w-full object-cover" />
                    <span
                      v-if="index === 0"
                      class="absolute left-1.5 top-1.5 rounded-full bg-black/65 px-2 py-0.5 text-[0.55rem] uppercase tracking-wider text-white"
                    >
                      Portada
                    </span>
                    <div
                      class="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/55 opacity-0 transition group-hover:opacity-100"
                    >
                      <button
                        v-if="index > 0"
                        type="button"
                        class="rounded-full bg-white/90 px-2 py-1 text-[0.6rem] text-[var(--ink)]"
                        @click="makeCover(index)"
                      >
                        Portada
                      </button>
                      <button
                        type="button"
                        class="rounded-full bg-white/90 px-2 py-1 text-[0.6rem] text-[var(--ink)]"
                        @click="removePhoto(index)"
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                </div>

                <label
                  v-if="form.photos.length < 12"
                  class="mt-2.5 flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--line)] bg-white/40 py-7 text-center transition hover:border-[var(--rose)] hover:bg-white/70"
                >
                  <span class="text-xl">🖼️</span>
                  <span class="text-[0.82rem] font-medium">
                    {{ uploading ? 'Subiendo…' : 'Añadir fotos' }}
                  </span>
                  <span class="text-[0.68rem] text-[var(--muted)]">
                    JPG, PNG, WEBP o AVIF · hasta 8 MB
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    class="hidden"
                    :disabled="uploading > 0"
                    @change="onFiles"
                  />
                </label>
                <p class="field-hint">
                  La primera foto es la portada. Toca una miniatura para cambiar el orden.
                </p>
              </div>

              <label class="field">
                <span class="field-label">Canción (YouTube)</span>
                <input
                  v-model="form.music"
                  class="input"
                  placeholder="https://www.youtube.com/watch?v=…"
                />
                <span class="field-hint">
                  Pega el enlace del video. Quien recibe el regalo podrá activar la música
                  con un botón flotante.
                </span>
              </label>

              <div class="field">
                <span class="field-label">Tema</span>
                <div class="grid grid-cols-2 gap-2.5">
                  <button
                    v-for="option in themeOptions"
                    :key="option.id"
                    type="button"
                    class="flex items-start gap-3 rounded-xl border p-2.5 text-left transition"
                    :class="
                      form.theme === option.theme
                        ? 'border-[var(--ink)] bg-white'
                        : 'border-[var(--line)] hover:bg-white/60'
                    "
                    @click="selectTheme(option)"
                  >
                    <span
                      class="template-thumb is-classic"
                      :style="{
                        background: THEMES[option.theme].bg,
                        borderColor: THEMES[option.theme].line,
                        '--tp-ink': THEMES[option.theme].ink,
                        '--tp-accent': THEMES[option.theme].accent,
                        '--tp-photo': THEMES[option.theme].bg2,
                      }"
                      aria-hidden="true"
                    >
                      <i class="tp-photo" />
                      <i class="tp-photo tp-b" />
                      <i class="tp-photo tp-c" />
                      <i class="tp-title" />
                      <i class="tp-line" />
                    </span>
                    <span class="min-w-0">
                      <span class="block truncate text-[0.8rem] font-medium">
                        {{ option.label }}
                      </span>
                      <span class="mt-0.5 block text-[0.65rem] leading-snug text-[var(--muted)]">
                        {{ option.mood }}
                      </span>
                    </span>
                  </button>
                </div>
                <span class="field-hint">
                  Cada tema cambia los colores de la página.
                </span>
              </div>
            </div>
          </section>

          <!-- paso 4: pago -->
          <section v-show="show(3)" class="rise">
            <p v-if="wizard" class="eyebrow">Paso 4</p>
            <h2 class="display mt-2 text-3xl md:text-4xl">Reserva tu regalo</h2>
            <p class="lede mt-2 max-w-lg text-sm">
              {{ paymentInfo?.price.note || 'Elige un medio de pago y envíanos el comprobante.' }}
            </p>

            <div class="surface mt-6 p-5 md:p-6">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p class="eyebrow">Total</p>
                  <p class="display mt-1 text-3xl">
                    {{ paymentInfo?.price.label || '—' }}
                  </p>
                </div>
                <span
                  class="rounded-full bg-[var(--sand)] px-3 py-1 text-[0.62rem] uppercase tracking-[0.16em] text-[var(--muted)]"
                >
                  Pago único
                </span>
              </div>

              <hr class="hairline my-5" />

              <p class="text-[0.8rem] leading-relaxed text-[var(--muted)]">
                Paga con cualquiera de estos dos medios y guarda el capture. Después pulsa
                «Ya pagué» para enviarnos el comprobante.
              </p>

              <div class="mt-4 grid gap-3 sm:grid-cols-2">
                <div class="rounded-xl border border-[var(--line)] bg-white/70 p-4">
                  <div class="flex items-center justify-between gap-2">
                    <p class="flex items-center gap-2 text-[0.82rem] font-medium">
                      <span
                        class="grid h-7 w-7 place-items-center rounded-full bg-[#f3ba2f] text-[0.7rem] font-bold text-[#1b1b1b]"
                      >
                        B
                      </span>
                      Binance Pay
                    </p>
                    <button
                      v-if="paymentInfo?.binance?.pay_id"
                      type="button"
                      class="text-[0.65rem] uppercase tracking-[0.12em] text-[var(--muted)] underline decoration-dotted underline-offset-4 hover:text-[var(--rose-deep)]"
                      @click="copy(paymentInfo.binance.pay_id, 'binance')"
                    >
                      {{ copied === 'binance' ? '¡Copiado!' : 'Copiar' }}
                    </button>
                  </div>
                  <dl class="mt-3 space-y-1.5 text-[0.78rem]">
                    <div class="flex justify-between gap-3">
                      <dt class="text-[var(--muted)]">Pay ID</dt>
                      <dd class="text-right font-medium">
                        {{ paymentInfo?.binance?.pay_id || 'Por confirmar' }}
                      </dd>
                    </div>
                    <div
                      v-if="paymentInfo?.binance?.holder"
                      class="flex justify-between gap-3"
                    >
                      <dt class="text-[var(--muted)]">Titular</dt>
                      <dd class="text-right">{{ paymentInfo.binance.holder }}</dd>
                    </div>
                  </dl>
                </div>

                <div class="rounded-xl border border-[var(--line)] bg-white/70 p-4">
                  <div class="flex items-center justify-between gap-2">
                    <p class="flex items-center gap-2 text-[0.82rem] font-medium">
                      <span
                        class="grid h-7 w-7 place-items-center rounded-full bg-[#1f5fbf] text-[0.7rem] text-white"
                      >
                        ₱
                      </span>
                      Pago Móvil
                    </p>
                    <button
                      v-if="paymentInfo?.pagoMovil?.phone"
                      type="button"
                      class="text-[0.65rem] uppercase tracking-[0.12em] text-[var(--muted)] underline decoration-dotted underline-offset-4 hover:text-[var(--rose-deep)]"
                      @click="copy(paymentInfo.pagoMovil.phone, 'pm')"
                    >
                      {{ copied === 'pm' ? '¡Copiado!' : 'Copiar' }}
                    </button>
                  </div>
                  <dl class="mt-3 space-y-1.5 text-[0.78rem]">
                    <div class="flex justify-between gap-3">
                      <dt class="text-[var(--muted)]">Banco</dt>
                      <dd class="text-right">{{ paymentInfo?.pagoMovil?.bank || '—' }}</dd>
                    </div>
                    <div class="flex justify-between gap-3">
                      <dt class="text-[var(--muted)]">Teléfono</dt>
                      <dd class="text-right font-medium">
                        {{ paymentInfo?.pagoMovil?.phone || '—' }}
                      </dd>
                    </div>
                    <div class="flex justify-between gap-3">
                      <dt class="text-[var(--muted)]">Cédula / RIF</dt>
                      <dd class="text-right">{{ paymentInfo?.pagoMovil?.id || '—' }}</dd>
                    </div>
                    <div
                      v-if="paymentInfo?.pagoMovil?.amount"
                      class="flex justify-between gap-3"
                    >
                      <dt class="text-[var(--muted)]">Monto</dt>
                      <dd class="text-right font-medium">
                        {{ paymentInfo.pagoMovil.amount }}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>

              <p
                v-if="!paymentsReady"
                class="mt-4 text-[0.72rem] leading-relaxed text-[var(--muted)]"
              >
                Los datos de pago aún no están configurados en el servidor. Escríbenos para
                completar el pago.
              </p>
            </div>

            <div v-if="!payOpen" class="mt-6">
              <button type="button" class="btn btn-rose" @click="payOpen = true">
                Ya pagué
              </button>
              <p class="field-hint mt-2">
                Te pediremos el medio de pago y el comprobante para reservar el regalo.
              </p>
            </div>

            <div v-else class="surface mt-6 p-5 md:p-6">
              <p class="eyebrow">Confirmar pago</p>
              <h3 class="display mt-1 text-2xl">Cuéntanos cómo pagaste</h3>

              <form class="mt-5 space-y-5" @submit.prevent="submitPayment">
                <div class="grid gap-4 sm:grid-cols-2">
                  <label class="field">
                    <span class="field-label">Correo electrónico <span>*</span></span>
                    <input
                      v-model="payForm.email"
                      type="email"
                      class="input"
                      placeholder="tu@correo.com"
                      autocomplete="email"
                    />
                    <span class="field-hint">Ahí te enviaremos el QR del regalo.</span>
                  </label>
                  <label class="field">
                    <span class="field-label">Contraseña <span>*</span></span>
                    <input
                      v-model="payForm.password"
                      type="password"
                      class="input"
                      placeholder="Mínimo 6 caracteres"
                      autocomplete="new-password"
                    />
                    <span class="field-hint">Para entrar a tu cartera de regalos.</span>
                  </label>
                </div>

                <div class="field">
                  <span class="field-label">Medio de pago <span>*</span></span>
                  <div class="grid gap-2.5 sm:grid-cols-2">
                    <button
                      v-for="option in [
                        { id: 'binance', label: 'Binance Pay' },
                        { id: 'pago_movil', label: 'Pago Móvil' },
                      ]"
                      :key="option.id"
                      type="button"
                      class="flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left text-[0.82rem] transition"
                      :class="
                        payForm.method === option.id
                          ? 'border-[var(--ink)] bg-white'
                          : 'border-[var(--line)] hover:bg-white/60'
                      "
                      @click="payForm.method = option.id"
                    >
                      {{ option.label }}
                      <span v-if="payForm.method === option.id" class="text-[var(--rose)]">✓</span>
                    </button>
                  </div>
                </div>

                <label v-if="payForm.method === 'pago_movil'" class="field">
                  <span class="field-label">Número de referencia <span>*</span></span>
                  <input
                    v-model="payForm.reference"
                    class="input"
                    maxlength="40"
                    placeholder="Ej. 004512"
                  />
                  <span class="field-hint">
                    Aparece en el mensaje de tu banco al confirmar el Pago Móvil.
                  </span>
                </label>

                <div class="field">
                  <span class="field-label">Comprobante de pago <span>*</span></span>
                  <div
                    v-if="payForm.proof"
                    class="relative overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--sand)]"
                  >
                    <img
                      :src="payForm.proof"
                      alt="Comprobante de pago"
                      class="mx-auto max-h-64 w-full object-contain"
                    />
                    <button
                      type="button"
                      class="absolute right-2 top-2 rounded-full bg-white/90 px-3 py-1 text-[0.65rem] text-[var(--ink)]"
                      @click="payForm.proof = ''"
                    >
                      Quitar
                    </button>
                  </div>
                  <label
                    v-else
                    class="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--line)] bg-white/40 py-7 text-center transition hover:border-[var(--rose)] hover:bg-white/70"
                  >
                    <span class="text-xl">🧾</span>
                    <span class="text-[0.82rem] font-medium">
                      {{ proofUploading ? 'Subiendo…' : 'Subir capture del comprobante' }}
                    </span>
                    <span class="text-[0.68rem] text-[var(--muted)]">
                      JPG, PNG, WEBP o AVIF · hasta 8 MB
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      class="hidden"
                      :disabled="proofUploading"
                      @change="onProof"
                    />
                  </label>
                  <span class="field-hint">
                    {{ payForm.method === 'binance'
                      ? 'Capture de la transferencia en Binance Pay.'
                      : 'Capture del Pago Móvil donde se vea la referencia.' }}
                  </span>
                </div>

                <p
                  v-if="payError"
                  class="rounded-xl border border-[var(--rose)]/30 bg-[#fdf1f2] px-4 py-3 text-sm text-[var(--rose-deep)]"
                >
                  {{ payError }}
                </p>

                <div class="flex flex-wrap items-center gap-4">
                  <button
                    type="submit"
                    class="btn btn-rose"
                    :disabled="paying || proofUploading"
                  >
                    {{ paying ? 'Enviando…' : 'Enviar comprobante' }}
                  </button>
                  <p class="field-hint max-w-[18rem]">
                    Al validar el pago recibirás tu QR por correo y el regalo aparecerá en
                    tu cartera.
                  </p>
                </div>
              </form>
            </div>
          </section>
        </div>

        <p
          v-if="error"
          class="mt-7 rounded-xl border border-[var(--rose)]/30 bg-[#fdf1f2] px-4 py-3 text-sm text-[var(--rose-deep)]"
        >
          {{ error }}
        </p>

        <div class="mt-8 flex flex-wrap items-center gap-3">
          <template v-if="wizard">
            <button
              v-if="step > 0"
              type="button"
              class="btn btn-outline"
              @click="back"
            >
              Atrás
            </button>
            <button
              v-if="step < LAST_STEP"
              type="button"
              class="btn btn-primary"
              @click="next"
            >
              {{ step === 2 ? 'Ir al pago' : 'Continuar' }}
            </button>
          </template>
          <button
            v-else
            type="button"
            class="btn btn-rose"
            :disabled="saving"
            @click="submit"
          >
            {{ saving ? 'Guardando…' : 'Guardar cambios' }}
          </button>

          <button
            type="button"
            class="btn btn-outline lg:hidden"
            @click="previewOpen = true"
          >
            Ver vista previa
          </button>
          <span class="text-[0.72rem] text-[var(--muted)]">
            {{ wizard ? `Paso ${step + 1} de ${steps.length}` : 'Puedes editar cuando quieras' }}
          </span>
        </div>
      </div>

      <!-- previsualización -->
      <aside class="hidden lg:block">
        <div class="sticky top-24">
          <div class="mb-3 flex items-center justify-between">
            <p class="eyebrow">Vista previa en vivo</p>
            <span class="flex items-center gap-1.5 text-[0.62rem] text-[var(--muted)]">
              <span class="h-1.5 w-1.5 rounded-full bg-[#7ea86b]"></span>
              en tiempo real
            </span>
          </div>
          <div class="phone-shell h-[640px]">
            <div class="phone-notch"></div>
            <div class="phone-screen thin-scroll">
              <GiftCanvas :gift="previewGift" preview />
            </div>
          </div>
          <p class="mt-3 text-center text-[0.68rem] text-[var(--muted)]">
            Lo que ves es exactamente lo que se abrirá al escanear el QR.
          </p>
        </div>
      </aside>
    </div>

    <!-- vista previa móvil -->
    <div
      v-if="previewOpen"
      class="fixed inset-0 z-50 bg-[var(--paper)] lg:hidden"
    >
      <button
        type="button"
        class="fixed right-4 top-4 z-10 rounded-full border border-[var(--line)] bg-white/90 px-4 py-2 text-[0.72rem] backdrop-blur"
        @click="previewOpen = false"
      >
        Cerrar ✕
      </button>
      <div class="h-full overflow-y-auto">
        <GiftCanvas :gift="previewGift" preview />
      </div>
    </div>
  </div>
</template>

<style scoped>
.template-thumb {
  --tp-ink: #221a17;
  --tp-accent: #b85762;
  --tp-photo: #efe6db;
  position: relative;
  display: block;
  flex: none;
  width: 46px;
  height: 56px;
  overflow: hidden;
  border: 1px solid;
  border-radius: 6px;
}
.template-thumb i {
  position: absolute;
  display: block;
  border-radius: 2px;
}
.tp-title {
  top: 9px;
  left: 50%;
  width: 18px;
  height: 3px;
  background: var(--tp-ink);
  opacity: 0.7;
  transform: translateX(-50%);
}
.tp-line {
  top: 16px;
  left: 50%;
  width: 12px;
  height: 2px;
  background: var(--tp-accent);
  transform: translateX(-50%);
}
.tp-photo {
  top: 23px;
  left: 50%;
  width: 24px;
  height: 20px;
  border-radius: 10px 10px 3px 3px;
  background: var(--tp-photo);
  transform: translateX(-50%);
}
.tp-b,
.tp-c {
  display: none;
}

.is-poster .tp-photo {
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: 0;
  opacity: 0.95;
  transform: none;
}
.is-poster .tp-title {
  top: auto;
  bottom: 13px;
  background: #fff;
  opacity: 0.9;
}
.is-poster .tp-line {
  top: auto;
  bottom: 8px;
  background: #fff;
  opacity: 0.55;
}

.is-card::after {
  content: '';
  position: absolute;
  inset: 3px;
  border: 1px solid var(--tp-accent);
  border-radius: 3px;
  opacity: 0.35;
  pointer-events: none;
}
.is-card .tp-photo {
  top: 24px;
  width: 20px;
  height: 16px;
  border-radius: 3px;
}
.is-card .tp-title {
  top: 11px;
}
.is-card .tp-line {
  top: 18px;
}

.is-letter .tp-title {
  left: 7px;
  width: 20px;
  transform: none;
}
.is-letter .tp-photo {
  top: 18px;
  left: 7px;
  width: 30px;
  height: 18px;
  border-radius: 0;
  background: repeating-linear-gradient(var(--tp-ink) 0 1px, transparent 1px 4px);
  opacity: 0.28;
  transform: none;
}
.is-letter .tp-line {
  top: 41px;
  left: 7px;
  width: 14px;
  transform: none;
  opacity: 0.7;
}

.is-album .tp-title {
  top: 7px;
}
.is-album .tp-line {
  top: 14px;
}
.is-album .tp-photo {
  top: 24px;
  width: 19px;
  height: 16px;
  border-radius: 2px;
  transform: translateX(-50%) rotate(-6deg);
}
.is-album .tp-b,
.is-album .tp-c {
  display: block;
  width: 19px;
  height: 16px;
  border-radius: 2px;
  opacity: 0.75;
}
.is-album .tp-b {
  top: 22px;
  left: 10px;
  transform: rotate(-14deg);
}
.is-album .tp-c {
  top: 26px;
  right: 4px;
  left: auto;
  transform: rotate(12deg);
}
</style>
