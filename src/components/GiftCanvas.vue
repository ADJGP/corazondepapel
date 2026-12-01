<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { KIND_MAP, TEMPLATE_MAP, THEMES } from '@/data/kinds'

const props = defineProps({
  gift: { type: Object, required: true },
  preview: { type: Boolean, default: false },
})

const kind = computed(() => KIND_MAP[props.gift.kind] || KIND_MAP.romantic)
const themeName = computed(() =>
  THEMES[props.gift.theme] ? props.gift.theme : kind.value.defaultTheme,
)
const theme = computed(() => THEMES[themeName.value])
const template = computed(() => TEMPLATE_MAP[props.gift.template] || null)
const layout = computed(() => template.value?.layout || 'classic')
const variant = computed(() => template.value?.variant || '')
const albumPhotos = computed(() => (props.gift.photos || []).slice(0, 3))
const salutation = computed(() => {
  if (variant.value === 'santa') return 'Querido Papá Noel:'
  if (variant.value === 'jesus') return 'Querido Niño Jesús:'
  return `Para ${recipient.value}:`
})

const styleVars = computed(() => ({
  '--bg': theme.value.bg,
  '--bg2': theme.value.bg2,
  '--ink': theme.value.ink,
  '--muted': theme.value.muted,
  '--accent': theme.value.accent,
  '--card': theme.value.card,
  '--line': theme.value.line,
  '--glow': theme.value.glow,
  '--display': theme.value.display,
}))

const headline = computed(() => props.gift.headline?.trim() || kind.value.headlineDefault)
const hasTo = computed(() => Boolean(props.gift.to?.trim()))
const recipient = computed(() => props.gift.to?.trim() || 'ti')
const sender = computed(() => props.gift.from?.trim() || '')
const cover = computed(() => props.gift.photos?.[0] || '')

/* ---------- reloj ---------- */

const now = ref(new Date())
let timer = null
const rootEl = ref(null)
let observer = null

function observeReveals() {
  if (props.preview || !rootEl.value) return
  observer?.disconnect()
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -8% 0px' },
  )
  rootEl.value.querySelectorAll('.reveal').forEach((el) => observer.observe(el))
}

onMounted(() => {
  timer = setInterval(() => (now.value = new Date()), 1000)
  nextTick(observeReveals)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  observer?.disconnect()
})
watch(
  () => props.gift,
  () => nextTick(observeReveals),
  { deep: true },
)

const startDate = computed(() => {
  const raw = props.gift.date
  if (!raw) return null
  const date = new Date(`${raw}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
})

const isCountdown = computed(
  () => props.gift.kind === 'birthday' || props.gift.kind === 'christmas',
)

const pad = (n) => String(n).padStart(2, '0')

const dateFmt = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const shortDateFmt = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long' })

function elapsedParts(start) {
  const nowDate = now.value
  if (start > nowDate) return null
  let years = nowDate.getFullYear() - start.getFullYear()
  let months = nowDate.getMonth() - start.getMonth()
  let days = nowDate.getDate() - start.getDate()
  let hours = nowDate.getHours() - start.getHours()
  let minutes = nowDate.getMinutes() - start.getMinutes()
  let seconds = nowDate.getSeconds() - start.getSeconds()

  if (seconds < 0) {
    seconds += 60
    minutes -= 1
  }
  if (minutes < 0) {
    minutes += 60
    hours -= 1
  }
  if (hours < 0) {
    hours += 24
    days -= 1
  }
  if (days < 0) {
    days += new Date(nowDate.getFullYear(), nowDate.getMonth(), 0).getDate()
    months -= 1
  }
  if (months < 0) {
    months += 12
    years -= 1
  }
  return { years, months, days, hours, minutes, seconds }
}

function nextOccurrence(month, day) {
  const current = now.value
  let target = new Date(current.getFullYear(), month - 1, day, 0, 0, 0)
  if (target.getTime() <= current.getTime()) {
    target = new Date(current.getFullYear() + 1, month - 1, day, 0, 0, 0)
  }
  return target
}

function breakdown(target) {
  const total = Math.max(0, target.getTime() - now.value.getTime())
  return {
    days: Math.floor(total / 86400000),
    hours: Math.floor((total % 86400000) / 3600000),
    minutes: Math.floor((total % 3600000) / 60000),
    seconds: Math.floor((total % 60000) / 1000),
  }
}

const counter = computed(() => {
  if (props.gift.kind === 'romantic') {
    if (!startDate.value) return null
    const parts = elapsedParts(startDate.value)
    if (!parts) return null
    return {
      units: [
        { value: parts.years, label: 'años' },
        { value: parts.months, label: 'meses' },
        { value: parts.days, label: 'días' },
        { value: pad(parts.hours), label: 'horas' },
        { value: pad(parts.minutes), label: 'min' },
        { value: pad(parts.seconds), label: 'seg' },
      ],
      heading: 'Juntos desde entonces',
      note: `${dateFmt.format(startDate.value)} · ${Math.floor(
        (now.value.getTime() - startDate.value.getTime()) / 86400000,
      ).toLocaleString('es-ES')} días de historias`,
    }
  }

  if (props.gift.kind === 'birthday') {
    const birth = startDate.value
    const month = birth ? birth.getMonth() + 1 : 12
    const day = birth ? birth.getDate() : 31
    const target = nextOccurrence(month, day)
    const parts = breakdown(target)
    let age = null
    if (birth) {
      age = target.getFullYear() - birth.getFullYear()
      const isToday = now.value.getMonth() + 1 === month && now.value.getDate() === day
      if (isToday) age -= 1
    }
    return {
      units: [
        { value: parts.days, label: 'días' },
        { value: pad(parts.hours), label: 'horas' },
        { value: pad(parts.minutes), label: 'min' },
        { value: pad(parts.seconds), label: 'seg' },
      ],
      heading: 'Cuenta atrás para su día',
      note: age
        ? `${recipient.value} cumple ${age} años el ${shortDateFmt.format(target)}`
        : shortDateFmt.format(target),
    }
  }

  const target = nextOccurrence(12, 25)
  const parts = breakdown(target)
  return {
    units: [
      { value: parts.days, label: 'días' },
      { value: pad(parts.hours), label: 'horas' },
      { value: pad(parts.minutes), label: 'min' },
      { value: pad(parts.seconds), label: 'seg' },
    ],
    heading: 'Faltan para Navidad',
    note: startDate.value
      ? `Juntos desde el ${dateFmt.format(startDate.value)}`
      : `${shortDateFmt.format(target)} · guarda este regalo`,
  }
})

/* ---------- partículas decorativas ---------- */

const particles = computed(() => {
  const count = kind.value.id === 'christmas' ? 30 : kind.value.id === 'birthday' ? 26 : 12
  return Array.from({ length: count }, (_, i) => {
    const size = 8 + Math.random() * 14
    const style = {
      left: `${Math.random() * 100}%`,
      animationDelay: `${-Math.random() * 20}s`,
      animationDuration: `${14 + Math.random() * 16}s`,
      fontSize: `${size}px`,
      '--spin': `${Math.random() * 360}deg`,
      '--sway': `${(Math.random() - 0.5) * 80}px`,
      '--hue': i % 5,
    }
    return { style, char: '' }
  })
})

/* ---------- música ---------- */

const playing = ref(false)
const ytSrc = computed(
  () =>
    `https://www.youtube-nocookie.com/embed/${props.gift.music}?autoplay=1&loop=1&playlist=${props.gift.music}&controls=0&modestbranding=1&rel=0`,
)

function toggleMusic() {
  playing.value = !playing.value
}

/* ---------- galería ---------- */

const lightbox = ref(null)
function openPhoto(index) {
  if (!props.preview) lightbox.value = index
}
</script>

<template>
  <div
    ref="rootEl"
    class="gift"
    :class="[
      `kind-${gift.kind}`,
      `theme-${themeName}`,
      `layout-${layout}`,
      variant ? `variant-${variant}` : '',
      { 'is-preview': preview, 'is-dark': theme.mode === 'dark' },
    ]"
    :style="styleVars"
  >
    <div class="backdrop" aria-hidden="true">
      <div class="grain"></div>
      <div class="glow glow-a"></div>
      <div class="glow glow-b"></div>
      <div class="particles">
        <span
          v-for="(particle, i) in particles"
          :key="i"
          class="particle"
          :style="particle.style"
        >
          {{ particle.char }}
        </span>
      </div>
    </div>

    <main>
      <section v-if="layout !== 'letter'" class="hero" :class="`hero-${layout}`">
        <div
          v-if="layout === 'poster' && cover"
          class="poster-media"
          :style="{ backgroundImage: `url(${cover})` }"
          aria-hidden="true"
        ></div>

        <div
          v-if="layout === 'album' && albumPhotos.length"
          class="album-collage reveal"
          aria-hidden="true"
        >
          <figure
            v-for="(photo, i) in albumPhotos"
            :key="photo"
            class="polaroid"
            :class="`p${i}`"
          >
            <img :src="photo" :alt="`Recuerdo ${i + 1}`" />
          </figure>
        </div>

        <p class="eyebrow reveal">{{ kind.eyebrow }}</p>

        <h1 class="title reveal">{{ headline }}</h1>

        <div class="ornament reveal" aria-hidden="true">
          <span class="rule"></span>
          <svg viewBox="0 0 24 24" class="mark"><path d="M12 21s-7.2-4.5-9.4-9A5.4 5.4 0 0 1 12 6.4 5.4 5.4 0 0 1 21.4 12C19.2 16.5 12 21 12 21Z" /></svg>
          <span class="rule"></span>
        </div>

        <p class="dedication reveal">
          <template v-if="hasTo">Para <em>{{ recipient }}</em></template>
          <template v-else>Hecho para ti</template>
          <template v-if="sender"> · de {{ sender }}</template>
        </p>

        <div v-if="layout === 'card'" class="card-corners" aria-hidden="true">
          <span>✦</span>
          <span>✦</span>
          <span>✦</span>
          <span>✦</span>
        </div>

        <figure
          v-if="cover && layout !== 'album' && layout !== 'poster'"
          class="cover reveal"
        >
          <div class="cover-frame">
            <img :src="cover" :alt="`Un recuerdo de ${recipient}`" />
          </div>
          <figcaption v-if="gift.place">{{ gift.place }}</figcaption>
        </figure>

        <blockquote v-if="layout === 'card' && gift.message" class="card-message reveal">
          {{ gift.message }}
        </blockquote>
        <p v-if="layout === 'card' && sender" class="card-signature reveal">— {{ sender }}</p>

        <div class="hero-foot reveal">
          <span class="scroll-cue" aria-hidden="true"></span>
          <span class="hint">Desliza</span>
        </div>
      </section>

      <section v-else class="letter-hero">
        <article class="letter-sheet reveal">
          <header class="sheet-top">
            <span>Corazón de Papel</span>
            <span v-if="gift.place">{{ gift.place }}</span>
          </header>
          <p class="sheet-meta">
            Para {{ recipient }}<template v-if="sender"> · de {{ sender }}</template>
          </p>

          <div v-if="variant === 'santa'" class="letter-stamp" aria-hidden="true">
            <span class="stamp-star">✷</span>
            <span>Polo Norte</span>
            <small>25 · 12</small>
          </div>
          <div v-else-if="variant === 'jesus'" class="letter-seal" aria-hidden="true">
            <span>★</span>
            <small>Belén</small>
          </div>

          <p class="salutation">{{ salutation }}</p>
          <h1 v-if="headline" class="sheet-title">{{ headline }}</h1>
          <div v-if="gift.message" class="sheet-body">{{ gift.message }}</div>
          <p v-if="sender" class="sheet-signature">— {{ sender }}</p>
          <p v-else class="sheet-signature">{{ kind.closing }}</p>
        </article>

        <div class="hero-foot">
          <span class="scroll-cue" aria-hidden="true"></span>
          <span class="hint">Desliza</span>
        </div>
      </section>

      <section v-if="counter" class="counter-section">
        <p class="section-eyebrow reveal">{{ counter.heading }}</p>
        <div class="units reveal" :class="`units-${counter.units.length}`">
          <div v-for="unit in counter.units" :key="unit.label" class="unit">
            <span class="num">{{ unit.value }}</span>
            <span class="unit-label">{{ unit.label }}</span>
          </div>
        </div>
        <p class="counter-note reveal">{{ counter.note }}</p>
      </section>

      <section
        v-if="gift.message && layout !== 'letter' && layout !== 'card'"
        class="letter-section"
      >
        <p class="section-eyebrow reveal">Una carta para ti</p>
        <blockquote class="letter reveal">{{ gift.message }}</blockquote>
        <p v-if="sender" class="signature reveal">— {{ sender }}</p>
      </section>

      <section v-if="gift.photos?.length" class="gallery-section">
        <p class="section-eyebrow reveal">
          {{ gift.photos.length > 1 ? 'Nuestros momentos' : 'Un momento guardado' }}
        </p>
        <div class="shots">
          <figure
            v-for="(photo, index) in gift.photos"
            :key="photo"
            class="shot reveal"
            :class="{ wide: gift.photos.length % 2 === 1 && index === 0 }"
            :style="{ transitionDelay: `${(index % 4) * 90}ms` }"
            @click="openPhoto(index)"
          >
            <img :src="photo" :alt="`Recuerdo ${index + 1}`" loading="lazy" />
          </figure>
        </div>
      </section>

      <footer class="closing">
        <div class="ornament reveal" aria-hidden="true">
          <span class="rule"></span>
          <svg viewBox="0 0 24 24" class="mark"><path d="M12 21s-7.2-4.5-9.4-9A5.4 5.4 0 0 1 12 6.4 5.4 5.4 0 0 1 21.4 12C19.2 16.5 12 21 12 21Z" /></svg>
          <span class="rule"></span>
        </div>
        <p class="closing-line reveal">{{ kind.closing }}</p>
        <p v-if="sender" class="closing-name reveal">{{ sender }}</p>
        <p v-if="gift.place" class="closing-place reveal">{{ gift.place }}</p>
        <a v-if="!preview" class="stamp" href="/">Hecho con Corazón de Papel</a>
      </footer>
    </main>

    <button
      v-if="gift.music"
      class="heart-dock"
      :class="{ playing }"
      type="button"
      :aria-label="playing ? 'Pausar música' : 'Reproducir música'"
      :aria-pressed="playing"
      :title="playing ? 'Silenciar' : 'Nuestra canción'"
      @click="toggleMusic"
    >
      <span class="heart" aria-hidden="true"></span>
      <span class="heart-label">Nuestra canción</span>
    </button>

    <iframe
      v-if="playing"
      class="yt"
      :src="ytSrc"
      title="Música de fondo"
      allow="autoplay; encrypted-media"
      referrerpolicy="strict-origin-when-cross-origin"
    ></iframe>

    <div v-if="lightbox !== null" class="lightbox" @click="lightbox = null">
      <img :src="gift.photos[lightbox]" alt="Recuerdo ampliado" />
    </div>
  </div>
</template>

<style scoped>
.gift {
  --pad: clamp(1.35rem, 5vw, 3rem);
  position: relative;
  overflow-x: hidden;
  background: linear-gradient(170deg, var(--bg) 0%, var(--bg2) 55%, var(--bg) 100%);
  color: var(--ink);
  font-family: 'Inter', system-ui, -apple-system, sans-serif;
  -webkit-font-smoothing: antialiased;
  isolation: isolate;
}

.backdrop {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
}
.is-preview .backdrop {
  position: absolute;
}
.grain {
  position: absolute;
  inset: -50%;
  opacity: 0.32;
  mix-blend-mode: soft-light;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.78' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E");
}
.glow {
  position: absolute;
  width: 70vw;
  height: 70vw;
  border-radius: 50%;
  filter: blur(70px);
  background: var(--glow);
  opacity: 0.75;
}
.glow-a {
  top: -22vw;
  left: -20vw;
}
.glow-b {
  bottom: -25vw;
  right: -22vw;
  opacity: 0.5;
}

.particles {
  position: absolute;
  inset: 0;
}
.particle {
  position: absolute;
  top: -12%;
  color: var(--accent);
  opacity: 0;
  animation-name: drift;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
  will-change: transform, opacity;
}
.kind-birthday .particle {
  width: 0.42em;
  height: 0.85em;
  border-radius: 2px;
  animation-name: confetti;
  background: var(--accent);
  font-size: 14px;
}
.kind-birthday .particle:nth-child(5n + 1) { background: #f0b429; }
.kind-birthday .particle:nth-child(5n + 2) { background: #e2683f; }
.kind-birthday .particle:nth-child(5n + 3) { background: #7ea86b; }
.kind-birthday .particle:nth-child(5n + 4) { background: #5e83a8; }
.kind-christmas .particle {
  color: #eef4ee;
  text-shadow: 0 0 12px rgba(255, 255, 255, 0.45);
}
.kind-christmas:not(.is-dark) .particle {
  color: var(--accent);
  text-shadow: none;
}
.kind-christmas .particle::before {
  content: '❄';
}
.kind-christmas .particle {
  font-size: 12px;
}
.kind-romantic .particle::before {
  content: '♥';
}

@keyframes drift {
  0% {
    transform: translate3d(0, -8vh, 0) scale(0.85);
    opacity: 0;
  }
  8% { opacity: 0.5; }
  50% { transform: translate3d(var(--sway), 55vh, 0) scale(1.05); }
  92% { opacity: 0.35; }
  100% {
    transform: translate3d(calc(var(--sway) * -0.6), 112vh, 0) scale(0.9);
    opacity: 0;
  }
}

@keyframes confetti {
  0% {
    transform: translate3d(0, -6vh, 0) rotate(0deg);
    opacity: 0;
  }
  10% { opacity: 0.9; }
  100% {
    transform: translate3d(var(--sway), 110vh, 0) rotate(720deg);
    opacity: 0;
  }
}

main {
  position: relative;
  z-index: 1;
  max-width: 62rem;
  margin: 0 auto;
  padding: 0 var(--pad);
}

/* ---------- revelado ---------- */

.reveal {
  opacity: 0;
  transform: translateY(22px);
  transition:
    opacity 1s cubic-bezier(0.22, 1, 0.36, 1),
    transform 1s cubic-bezier(0.22, 1, 0.36, 1);
}
.reveal.is-visible,
.is-preview .reveal {
  opacity: 1;
  transform: none;
}

/* ---------- hero ---------- */

.hero {
  min-height: 100svh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: clamp(4rem, 12vh, 7rem) 0 clamp(3rem, 9vh, 5rem);
  gap: 0.35rem;
}

.eyebrow {
  font-size: 0.7rem;
  letter-spacing: 0.42em;
  text-transform: uppercase;
  color: var(--muted);
  margin: 0 0 0.4rem;
}

.title {
  font-family: var(--display);
  font-weight: 400;
  font-size: clamp(2.6rem, 8.5vw, 5.1rem);
  line-height: 1.04;
  letter-spacing: -0.015em;
  white-space: pre-line;
  margin: 0.4rem 0 0;
  text-wrap: balance;
  max-width: 16ch;
}
.title::first-letter {
  color: var(--accent);
}

.ornament {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: min(14rem, 60%);
  margin: 1.15rem auto 0.6rem;
}
.rule {
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--line), transparent);
}
.mark {
  width: 15px;
  height: 15px;
  fill: var(--accent);
  opacity: 0.85;
  flex: none;
}

.dedication {
  font-size: clamp(0.95rem, 2.6vw, 1.1rem);
  color: var(--muted);
  letter-spacing: 0.02em;
  margin: 0;
}
.dedication em {
  font-family: var(--display);
  font-style: italic;
  font-size: 1.35em;
  color: var(--ink);
}

.cover {
  margin: clamp(1.6rem, 5vh, 2.6rem) 0 0;
  width: min(17rem, 74%);
}
.cover-frame {
  padding: 0.55rem;
  background: color-mix(in srgb, var(--card) 92%, transparent);
  border: 1px solid var(--line);
  border-radius: 999px 999px 10px 10px;
  box-shadow: 0 30px 60px -30px color-mix(in srgb, var(--ink) 45%, transparent);
  transform: rotate(-1.6deg);
  transition: transform 0.7s cubic-bezier(0.22, 1, 0.36, 1);
}
.cover-frame:hover {
  transform: rotate(0deg) scale(1.015);
}
.kind-birthday .cover-frame,
.kind-christmas .cover-frame {
  border-radius: 14px;
}
.cover-frame img {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 5;
  object-fit: cover;
  border-radius: 999px 999px 6px 6px;
}
.kind-birthday .cover-frame img,
.kind-christmas .cover-frame img {
  border-radius: 9px;
}
.cover figcaption {
  margin-top: 0.85rem;
  font-size: 0.68rem;
  letter-spacing: 0.3em;
  text-transform: uppercase;
  color: var(--muted);
}

.hero-foot {
  margin-top: clamp(2rem, 6vh, 3.2rem);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.55rem;
}
.scroll-cue {
  width: 1px;
  height: 46px;
  background: linear-gradient(var(--accent), transparent);
  animation: cue 2.6s ease-in-out infinite;
}
.hint {
  font-size: 0.58rem;
  letter-spacing: 0.34em;
  text-transform: uppercase;
  color: var(--muted);
}
@keyframes cue {
  0%, 100% { opacity: 0.25; transform: scaleY(0.6); }
  50% { opacity: 1; transform: scaleY(1); }
}

/* ---------- secciones ---------- */

.section-eyebrow {
  font-size: 0.62rem;
  letter-spacing: 0.36em;
  text-transform: uppercase;
  color: var(--muted);
  text-align: center;
  margin: 0 0 1.6rem;
}

.counter-section,
.letter-section,
.gallery-section {
  padding: clamp(3rem, 9vh, 5rem) 0;
  border-top: 1px solid var(--line);
}

.units {
  display: grid;
  gap: 0.5rem 0.25rem;
  text-align: center;
}
.units-6 { grid-template-columns: repeat(6, 1fr); }
.units-4 { grid-template-columns: repeat(4, 1fr); }
.unit {
  display: flex;
  flex-direction: column;
  align-items: baseline;
  gap: 0.15rem;
}
.num {
  font-family: var(--display);
  font-size: clamp(1.7rem, 6vw, 3.4rem);
  line-height: 1;
  font-variant-numeric: tabular-nums;
  font-feature-settings: 'tnum';
}
.unit-label {
  font-size: 0.55rem;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: var(--muted);
}
.counter-note {
  margin: 1.8rem 0 0;
  text-align: center;
  font-family: var(--display);
  font-size: 1.02rem;
  font-style: italic;
  color: var(--muted);
}

.letter {
  margin: 0 auto;
  max-width: 38rem;
  font-family: var(--display);
  font-size: clamp(1.18rem, 3.4vw, 1.6rem);
  line-height: 1.62;
  white-space: pre-line;
  text-align: center;
  text-wrap: pretty;
  color: var(--ink);
}
.letter::before {
  content: '“';
  display: block;
  font-size: 3.4rem;
  line-height: 0.6;
  color: var(--accent);
  opacity: 0.65;
  margin-bottom: 0.9rem;
}
.signature {
  margin: 1.8rem 0 0;
  text-align: center;
  font-family: var(--display);
  font-style: italic;
  font-size: 1.1rem;
  color: var(--muted);
}

.shots {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: clamp(0.6rem, 2vw, 1.1rem);
}
.shot {
  margin: 0;
  overflow: hidden;
  border-radius: 4px;
  border: 1px solid var(--line);
  background: var(--card);
  cursor: zoom-in;
  box-shadow: 0 20px 40px -32px color-mix(in srgb, var(--ink) 60%, transparent);
}
.shot.wide {
  grid-column: span 2;
}
.shot img {
  display: block;
  width: 100%;
  height: 100%;
  aspect-ratio: 1 / 1;
  object-fit: cover;
  transition: transform 1.1s cubic-bezier(0.22, 1, 0.36, 1);
}
.shot.wide img {
  aspect-ratio: 16 / 9;
}
.shot:hover img {
  transform: scale(1.045);
}

.closing {
  padding: clamp(3rem, 9vh, 5rem) 0 clamp(4rem, 10vh, 6rem);
  text-align: center;
  border-top: 1px solid var(--line);
}
.closing-line {
  font-family: var(--display);
  font-size: clamp(1.5rem, 5vw, 2.3rem);
  line-height: 1.25;
  margin: 0.9rem 0 0.4rem;
  text-wrap: balance;
}
.closing-name {
  font-family: var(--display);
  font-style: italic;
  font-size: clamp(1.4rem, 4.4vw, 2rem);
  color: var(--accent);
  margin: 0;
}
.closing-place {
  margin: 0.9rem 0 0;
  font-size: 0.6rem;
  letter-spacing: 0.3em;
  text-transform: uppercase;
  color: var(--muted);
}
.stamp {
  display: inline-block;
  margin-top: 2.6rem;
  font-size: 0.56rem;
  letter-spacing: 0.26em;
  text-transform: uppercase;
  color: var(--muted);
  text-decoration: none;
  opacity: 0.65;
  transition: opacity 0.3s;
}
.stamp:hover {
  opacity: 1;
}

/* ---------- música ---------- */

.heart-dock {
  position: fixed;
  right: clamp(0.9rem, 3vw, 1.8rem);
  bottom: clamp(0.9rem, 3vw, 1.8rem);
  z-index: 5;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 0.6rem;
  border: 0;
  background: transparent;
  cursor: pointer;
  transition: transform 0.35s ease;
}
.is-preview .heart-dock {
  position: absolute;
  right: 0.8rem;
  bottom: 0.8rem;
  gap: 0.35rem;
  padding: 0.2rem 0.4rem;
}
.heart-dock:hover {
  transform: translateY(-2px) scale(1.04);
}
.heart-dock:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 4px;
  border-radius: 14px;
}
.heart {
  position: relative;
  display: block;
  width: 30px;
  height: 30px;
  transform: rotate(-45deg);
  background: var(--accent);
  border-radius: 3px 3px 3px 6px;
  opacity: 0.82;
  transition: opacity 0.3s ease, box-shadow 0.3s ease;
  box-shadow: 0 12px 24px -14px color-mix(in srgb, var(--accent) 85%, transparent);
}
.heart::before,
.heart::after {
  content: '';
  position: absolute;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: inherit;
}
.heart::before {
  top: -15px;
  left: 0;
}
.heart::after {
  top: 0;
  left: 15px;
}
.heart-label {
  font-size: 0.56rem;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--muted);
  white-space: nowrap;
  pointer-events: none;
}
.is-preview .heart-label {
  font-size: 0.48rem;
  letter-spacing: 0.14em;
}
.heart-dock.playing .heart-label {
  color: var(--accent);
}
.heart-dock.playing .heart {
  opacity: 1;
  animation: heartbeat 1.8s ease-in-out infinite;
}
@keyframes heartbeat {
  0%, 100% { transform: rotate(-45deg) scale(1); }
  10% { transform: rotate(-45deg) scale(1.14); }
  20% { transform: rotate(-45deg) scale(1); }
  30% { transform: rotate(-45deg) scale(1.09); }
  45% { transform: rotate(-45deg) scale(1); }
}
@media (prefers-reduced-motion: reduce) {
  .heart-dock.playing .heart {
    animation: none;
  }
}

.yt {
  position: fixed;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
  border: 0;
  bottom: 0;
  right: 0;
  z-index: -1;
}
.is-preview .yt {
  position: absolute;
}

/* ---------- lightbox ---------- */

.lightbox {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  background: color-mix(in srgb, var(--bg) 82%, #000 18%);
  backdrop-filter: blur(18px);
  cursor: zoom-out;
  animation: fade 0.35s ease;
}
.lightbox img {
  max-width: min(92vw, 54rem);
  max-height: 86vh;
  object-fit: contain;
  border-radius: 6px;
  box-shadow: 0 40px 80px -40px rgba(0, 0, 0, 0.7);
}
@keyframes fade {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* la previsualización vive en un marco de ~370px: fijamos la escala */
.is-preview {
  --pad: 1.1rem;
}
.is-preview .hero {
  min-height: 0;
  padding: 3.4rem 0 2.6rem;
}
.is-preview .eyebrow {
  font-size: 0.55rem;
  letter-spacing: 0.32em;
}
.is-preview .title {
  font-size: 1.95rem;
  max-width: 18ch;
}
.is-preview .ornament {
  width: 9rem;
  margin: 0.9rem auto 0.5rem;
}
.is-preview .dedication {
  font-size: 0.78rem;
}
.is-preview .cover {
  width: 60%;
  margin-top: 1.5rem;
}
.is-preview .cover figcaption {
  font-size: 0.5rem;
  margin-top: 0.5rem;
}
.is-preview .hero-foot {
  display: none;
}
.is-preview .glow {
  width: 260px;
  height: 260px;
}
.is-preview .counter-section,
.is-preview .letter-section,
.is-preview .gallery-section {
  padding: 2.3rem 0;
}
.is-preview .section-eyebrow {
  font-size: 0.5rem;
  letter-spacing: 0.28em;
  margin-bottom: 1.1rem;
}
.is-preview .units {
  gap: 0.9rem 0.15rem;
}
.is-preview .units-6 {
  grid-template-columns: repeat(3, 1fr);
}
.is-preview .units-4 {
  grid-template-columns: repeat(2, 1fr);
}
.is-preview .num {
  font-size: 1.5rem;
}
.is-preview .unit-label {
  font-size: 0.45rem;
}
.is-preview .counter-note {
  font-size: 0.8rem;
  margin-top: 1.2rem;
}
.is-preview .letter {
  font-size: 0.98rem;
  line-height: 1.6;
}
.is-preview .letter::before {
  font-size: 2.2rem;
  margin-bottom: 0.5rem;
}
.is-preview .signature {
  font-size: 0.9rem;
  margin-top: 1.2rem;
}
.is-preview .shots {
  gap: 0.45rem;
}
.is-preview .closing {
  padding: 2.4rem 0 3.4rem;
}
.is-preview .closing-line {
  font-size: 1.3rem;
}
.is-preview .closing-name {
  font-size: 1.2rem;
}
.is-preview .stamp {
  margin-top: 1.6rem;
  font-size: 0.48rem;
}

/* ---------- plantillas: estructuras ---------- */

/* Póster: portada a sangre con el título encima. */
.layout-poster .hero {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  color: #fdf8f2;
}
.poster-media {
  position: absolute;
  inset: 0;
  z-index: 0;
  background-size: cover;
  background-position: center;
  filter: saturate(0.92) brightness(0.62);
  transform: scale(1.02);
}
.layout-poster .hero::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(
    180deg,
    rgba(8, 6, 5, 0.35),
    rgba(8, 6, 5, 0.12) 45%,
    rgba(8, 6, 5, 0.78)
  );
}
.layout-poster .hero > *:not(.poster-media) {
  position: relative;
  z-index: 2;
}
.layout-poster .hero .eyebrow,
.layout-poster .hero .dedication,
.layout-poster .hero .hint {
  color: rgba(255, 250, 244, 0.82);
}
.layout-poster .title {
  color: #fffdf8;
  text-shadow: 0 24px 70px rgba(0, 0, 0, 0.45);
}
.layout-poster .ornament .rule {
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.4), transparent);
}
.layout-poster .ornament .mark {
  fill: var(--accent);
}

/* Álbum: collage de polaroids antes del título. */
.hero-album {
  min-height: 92svh;
  gap: 0.5rem;
  padding-top: clamp(5rem, 14vh, 8rem);
}
.album-collage {
  position: relative;
  width: min(24rem, 86%);
  height: clamp(11rem, 30vh, 16rem);
  margin: 0 0 1.4rem;
}
.album-collage .polaroid {
  position: absolute;
  width: 46%;
  margin: 0;
  padding: 0.5rem 0.5rem 1.5rem;
  background: color-mix(in srgb, var(--card) 94%, #fff);
  border: 1px solid var(--line);
  box-shadow: 0 26px 55px -35px color-mix(in srgb, var(--ink) 60%, transparent);
}
.album-collage .polaroid img {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 5;
  object-fit: cover;
}
.album-collage .p0 { left: 0; top: 4%; transform: rotate(-7deg); }
.album-collage .p1 { right: 0; top: 0; transform: rotate(6deg); }
.album-collage .p2 { left: 27%; top: 16%; transform: rotate(-1deg); }
.album-collage .polaroid:only-child {
  left: 50%;
  top: 50%;
  width: 56%;
  transform: translate(-50%, -50%) rotate(-3deg);
}

/* Tarjeta: una pieza centrada con doble marco y el mensaje dentro. */
.layout-card main {
  padding-top: clamp(2rem, 6vh, 4rem);
}
.layout-card .hero {
  position: relative;
  max-width: 46rem;
  min-height: 0;
  margin: 0 auto;
  padding: clamp(3rem, 8vw, 5rem) clamp(1.6rem, 6vw, 3.6rem);
  background: color-mix(in srgb, var(--card) 95%, transparent);
  border: 1px solid var(--line);
  border-radius: 8px;
  outline: 1px solid color-mix(in srgb, var(--accent) 40%, transparent);
  outline-offset: 10px;
  box-shadow: 0 50px 90px -60px color-mix(in srgb, var(--ink) 70%, transparent);
}
.layout-card .hero::before {
  content: '';
  position: absolute;
  inset: 16px;
  border: 1px solid var(--line);
  border-radius: 4px;
  pointer-events: none;
}
.layout-card .title {
  position: relative;
  font-size: clamp(2.2rem, 6vw, 3.6rem);
}
.layout-card .cover {
  width: min(13rem, 58%);
  margin-top: 1.7rem;
}
.layout-card .cover-frame {
  border-radius: 12px;
  transform: none;
  box-shadow: 0 24px 50px -35px color-mix(in srgb, var(--ink) 50%, transparent);
}
.layout-card .cover-frame img {
  border-radius: 8px;
  aspect-ratio: 4 / 5;
}
.card-message {
  position: relative;
  max-width: 33rem;
  margin: 1.9rem auto 0;
  font-family: var(--display);
  font-size: clamp(1.02rem, 2.6vw, 1.3rem);
  line-height: 1.72;
  text-align: center;
  white-space: pre-line;
  color: var(--ink);
}
.card-signature {
  margin: 1.1rem 0 0;
  font-family: var(--display);
  font-style: italic;
  font-size: 1.05rem;
  color: var(--muted);
}
.card-corners span {
  position: absolute;
  font-size: 0.8rem;
  color: var(--accent);
  opacity: 0.75;
}
.card-corners span:nth-child(1) { top: 22px; left: 26px; }
.card-corners span:nth-child(2) { top: 22px; right: 26px; }
.card-corners span:nth-child(3) { bottom: 22px; left: 26px; }
.card-corners span:nth-child(4) { bottom: 22px; right: 26px; }
.variant-christmas-card .hero {
  background: color-mix(in srgb, var(--card) 88%, #08120d);
}
.variant-christmas-card .card-corners span {
  font-size: 1rem;
}

/* Carta: hoja de papel con salutación, cuerpo y firma. */
.letter-hero {
  padding: clamp(2.5rem, 8vh, 5rem) 0 clamp(1.5rem, 5vh, 3rem);
}
.letter-sheet {
  position: relative;
  max-width: 44rem;
  margin: 0 auto;
  padding: clamp(2rem, 6vw, 3.6rem) clamp(1.8rem, 6vw, 3.6rem);
  background: color-mix(in srgb, var(--card) 96%, transparent);
  border: 1px solid var(--line);
  box-shadow: 0 60px 100px -70px color-mix(in srgb, var(--ink) 75%, transparent);
}
.letter-sheet::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: clamp(0.9rem, 3.4vw, 2rem);
  width: 1px;
  background: color-mix(in srgb, var(--accent) 30%, transparent);
}
.sheet-top {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  font-size: 0.55rem;
  letter-spacing: 0.3em;
  text-transform: uppercase;
  color: var(--muted);
}
.sheet-meta {
  margin: 0.55rem 0 0;
  font-size: 0.55rem;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: var(--muted);
}
.salutation {
  margin: 2.2rem 0 0.8rem;
  font-family: var(--display);
  font-size: clamp(1.35rem, 4vw, 1.8rem);
  color: var(--accent);
}
.sheet-title {
  margin: 0 0 1.1rem;
  font-family: var(--display);
  font-size: clamp(1.45rem, 4.2vw, 2.1rem);
  line-height: 1.3;
  white-space: pre-line;
  color: var(--ink);
}
.sheet-body {
  font-family: var(--display);
  font-size: clamp(1.08rem, 2.9vw, 1.32rem);
  line-height: 1.85;
  white-space: pre-line;
  color: var(--ink);
}
.sheet-signature {
  clear: both;
  margin: 2rem 0 0;
  font-family: var(--display);
  font-style: italic;
  font-size: 1.15rem;
  color: var(--muted);
}
.letter-stamp,
.letter-seal {
  float: right;
  margin: 0.2rem 0 1rem 1.6rem;
  color: var(--accent);
  text-align: center;
  text-transform: uppercase;
  letter-spacing: 0.14em;
}
.letter-stamp {
  width: 86px;
  padding: 0.6rem 0.3rem 0.5rem;
  border: 1px dashed color-mix(in srgb, var(--accent) 55%, transparent);
  background: color-mix(in srgb, var(--accent) 6%, transparent);
  transform: rotate(3deg);
  font-size: 0.45rem;
}
.letter-stamp .stamp-star {
  display: block;
  font-size: 1.2rem;
  line-height: 1;
  margin-bottom: 0.2rem;
}
.letter-stamp small {
  display: block;
  margin-top: 0.2rem;
  font-size: 0.45rem;
  letter-spacing: 0.2em;
}
.letter-seal {
  display: grid;
  place-items: center;
  gap: 0.15rem;
  width: 78px;
  height: 78px;
  border-radius: 50%;
  border: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
  background: color-mix(in srgb, var(--accent) 6%, transparent);
  font-size: 0.42rem;
}
.letter-seal span {
  font-size: 1.3rem;
  line-height: 1;
}

/* La vista previa vive en un marco de ~370px: escalamos las plantillas nuevas. */
.is-preview .layout-card .hero {
  padding: 2rem 1.15rem;
  outline-offset: 6px;
}
.is-preview .layout-card .title {
  font-size: 1.55rem;
}
.is-preview .card-message {
  font-size: 0.95rem;
  margin-top: 1.2rem;
}
.is-preview .card-signature {
  font-size: 0.85rem;
}
.is-preview .card-corners span {
  font-size: 0.6rem;
}
.is-preview .card-corners span:nth-child(1) { top: 14px; left: 16px; }
.is-preview .card-corners span:nth-child(2) { top: 14px; right: 16px; }
.is-preview .card-corners span:nth-child(3) { bottom: 14px; left: 16px; }
.is-preview .card-corners span:nth-child(4) { bottom: 14px; right: 16px; }
.is-preview .letter-hero {
  padding: 1.3rem 0;
}
.is-preview .letter-sheet {
  padding: 1.6rem 1.2rem;
}
.is-preview .salutation {
  font-size: 1.05rem;
  margin-top: 1.1rem;
}
.is-preview .sheet-title {
  font-size: 1.15rem;
}
.is-preview .sheet-body {
  font-size: 0.95rem;
  line-height: 1.7;
}
.is-preview .sheet-signature {
  font-size: 0.9rem;
  margin-top: 1.2rem;
}
.is-preview .letter-stamp,
.is-preview .letter-seal {
  display: none;
}
.is-preview .album-collage {
  height: 9rem;
  margin-bottom: 0.9rem;
}
.is-preview .hero-album {
  padding-top: 3.2rem;
}

@media (max-width: 560px) {
  .units-6 { grid-template-columns: repeat(3, 1fr); gap: 1rem 0.25rem; }
  .letter-stamp,
  .letter-seal { float: none; margin: 1rem 0 1.4rem; }
  .units-4 { grid-template-columns: repeat(2, 1fr); gap: 1rem 0.25rem; }
  .shot.wide { grid-column: span 2; }
  .title { max-width: 20ch; }
}

@media (prefers-reduced-motion: reduce) {
  .particle,
  .scroll-cue { animation: none; opacity: 0.2; }
  .reveal { transition: none; opacity: 1; transform: none; }
}
</style>
