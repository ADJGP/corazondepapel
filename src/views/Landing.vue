<script setup>
import { computed, onMounted, ref } from 'vue'
import GiftCanvas from '@/components/GiftCanvas.vue'
import SiteNav from '@/components/SiteNav.vue'
import { KINDS, THEMES, demoGift } from '@/data/kinds'

const origin = ref('')
onMounted(() => (origin.value = window.location.origin))
const demoQr = computed(() =>
  origin.value
    ? `/api/qr?text=${encodeURIComponent(`${origin.value}/ejemplo`)}`
    : '',
)

const typeCards = KINDS.map((kind) => ({
  ...kind,
  theme: THEMES[kind.defaultTheme],
  sample:
    kind.id === 'romantic'
      ? 'Para Camila · de Andrés'
      : kind.id === 'birthday'
        ? 'Hoy el mundo celebra'
        : 'La Navidad sabe a ti',
}))

const steps = [
  {
    n: '01',
    title: 'Elige y escribe',
    text: 'Escoge el tipo de regalo y completa el formulario: nombres, fechas, mensaje, fotos y canción.',
  },
  {
    n: '02',
    title: 'Mira cómo toma forma',
    text: 'La página se arma en vivo mientras escribes. Cambia la paleta hasta que se sienta tuya.',
  },
  {
    n: '03',
    title: 'Paga y recibe tu QR',
    text: 'Paga con Binance Pay o Pago Móvil, envía el comprobante y te enviamos el QR por correo.',
  },
]

const features = [
  {
    title: 'Contador en vivo',
    text: 'Años, meses, días, horas, minutos y segundos que avanzan en tiempo real.',
  },
  {
    title: 'Galería con luz de película',
    text: 'Hasta 12 fotos con transiciones suaves y visor a pantalla completa.',
  },
  {
    title: 'Su canción',
    text: 'Pega un enlace de YouTube y la música los acompaña mientras leen.',
  },
  {
    title: 'QR listo para imprimir',
    text: 'Descárgalo en alta resolución para tarjetas, cuadros o cajas de regalo.',
  },
]
</script>

<template>
  <SiteNav />

  <main class="overflow-hidden">
    <!-- hero -->
    <section class="relative">
      <div class="pointer-events-none absolute inset-0 -z-10">
        <div
          class="absolute -left-40 -top-52 h-[38rem] w-[38rem] rounded-full bg-[#f6ded7] opacity-70 blur-[110px]"
        ></div>
        <div
          class="absolute -right-52 top-24 h-[34rem] w-[34rem] rounded-full bg-[#efe3d3] opacity-70 blur-[120px]"
        ></div>
      </div>

      <div
        class="mx-auto grid max-w-[80rem] items-center gap-14 px-5 pb-16 pt-12 md:px-8 md:pb-24 md:pt-16 lg:grid-cols-[1.05fr_420px] lg:gap-8"
      >
        <div class="rise">
          <p class="eyebrow flex items-center gap-3">
            <span class="h-px w-8 bg-[var(--rose)]"></span>
            Regalos digitales con QR
          </p>

          <h1
            class="display mt-5 text-[2.9rem] leading-[1.02] tracking-[-0.02em] sm:text-6xl lg:text-[4.4rem]"
          >
            Un regalo que<br />
            <em class="italic text-[var(--rose-deep)]">cabe</em> en un código.
          </h1>

          <p class="lede mt-6 max-w-md text-[0.95rem]">
            Crea una página para alguien que quieres: su historia, sus fotos, su canción y
            un contador que no se detiene. Se abre escaneando un QR, en cualquier celular, para
            siempre.
          </p>

          <div class="mt-8 flex flex-wrap items-center gap-3">
            <a class="btn btn-primary" href="/crear">
              Crear mi regalo
              <span aria-hidden="true">✦</span>
            </a>
            <a class="btn btn-outline" href="/ejemplo">Ver un ejemplo</a>
          </div>

          <ul
            class="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.72rem] text-[var(--muted)]"
          >
            <li class="flex items-center gap-2">
              <span class="text-[var(--rose)]">✓</span> Listo en 5 minutos
            </li>
            <li class="flex items-center gap-2">
              <span class="text-[var(--rose)]">✓</span> Sin instalar nada
            </li>
            <li class="flex items-center gap-2">
              <span class="text-[var(--rose)]">✓</span> Editable cuando quieras
            </li>
          </ul>
        </div>

        <div class="relative mx-auto w-full max-w-[360px] rise" style="animation-delay: 0.15s">
          <div class="phone-shell h-[568px]">
            <div class="phone-notch"></div>
            <div class="phone-screen thin-scroll">
              <GiftCanvas :gift="demoGift" preview />
            </div>
          </div>

          <div
            class="absolute -left-8 bottom-10 w-[142px] rotate-[-7deg] rounded-xl border border-[var(--line)] bg-white p-2.5 shadow-[0_22px_45px_-25px_rgba(34,26,23,0.6)] sm:-left-12"
          >
            <img v-if="demoQr" :src="demoQr" alt="QR de ejemplo" class="w-full" />
            <p
              class="mt-1.5 text-center text-[0.5rem] uppercase tracking-[0.18em] text-[var(--muted)]"
            >
              Escanea y mira
            </p>
          </div>

          <div
            class="absolute -right-3 top-14 rotate-[6deg] rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 py-1.5 text-[0.6rem] uppercase tracking-[0.2em] text-[var(--muted)] shadow-sm sm:-right-6"
          >
            12 · 05 · 2019
          </div>
        </div>
      </div>
    </section>

    <!-- tipos -->
    <section id="tipos" class="border-y border-[var(--line)] bg-white/45">
      <div class="mx-auto max-w-[80rem] px-5 py-16 md:px-8 md:py-24">
        <div class="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p class="eyebrow">Tres formas de decirlo</p>
            <h2 class="display mt-3 max-w-xl text-3xl leading-tight md:text-[2.6rem]">
              Un mismo detalle,<br />tres maneras de sentir.
            </h2>
          </div>
          <p class="max-w-xs text-[0.82rem] leading-relaxed text-[var(--muted)]">
            Cada plantilla tiene su paleta, su contador y sus animaciones propias. Ninguna
            se parece a la anterior.
          </p>
        </div>

        <div class="mt-10 grid gap-5 md:grid-cols-3">
          <a
            v-for="card in typeCards"
            :key="card.id"
            :href="`/crear?tipo=${card.id}`"
            class="group relative overflow-hidden rounded-3xl border border-[var(--line)] p-6 transition duration-500 hover:-translate-y-1"
            :style="{
              background: `linear-gradient(160deg, ${card.theme.bg}, ${card.theme.bg2})`,
              color: card.theme.ink,
              boxShadow: `0 30px 60px -50px ${card.theme.ink}`,
            }"
          >
            <div class="flex items-start justify-between">
              <span class="text-2xl">{{ card.emoji }}</span>
              <span
                class="rounded-full border px-2.5 py-1 text-[0.55rem] uppercase tracking-[0.2em]"
                :style="{ borderColor: card.theme.line, color: card.theme.muted }"
              >
                {{ card.theme.label }}
              </span>
            </div>

            <p
              class="mt-14 text-[1.65rem] leading-tight"
              :style="{ fontFamily: card.theme.display }"
            >
              <template v-if="card.id === 'romantic'">
                Para <em>Camila</em><br />de Andrés
              </template>
              <template v-else>{{ card.sample }}</template>
            </p>

            <div class="my-5 h-px" :style="{ background: card.theme.line }"></div>

            <div class="flex items-center justify-between">
              <div>
                <p class="text-[0.95rem] font-medium">{{ card.name }}</p>
                <p class="mt-0.5 text-[0.72rem]" :style="{ color: card.theme.muted }">
                  {{ card.tagline }}
                </p>
              </div>
              <span
                class="grid h-9 w-9 place-items-center rounded-full text-sm transition duration-300 group-hover:scale-110"
                :style="{ background: card.theme.accent, color: card.theme.bg }"
              >
                →
              </span>
            </div>
          </a>
        </div>
      </div>
    </section>

    <!-- features -->
    <section class="mx-auto max-w-[80rem] px-5 py-16 md:px-8 md:py-24">
      <div class="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
        <div>
          <p class="eyebrow">Lo que incluye</p>
          <h2 class="display mt-3 text-3xl leading-tight md:text-[2.7rem]">
            Pequeños detalles<br />que se sienten enormes.
          </h2>
          <p class="lede mt-5 max-w-sm text-[0.9rem]">
            No es una tarjeta genérica: es una página que sigue viva después de la fecha
            especial.
          </p>
          <a class="btn btn-rose mt-7" href="/crear">Empezar ahora</a>
        </div>

        <div class="grid gap-px overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--line)] sm:grid-cols-2">
          <div
            v-for="feature in features"
            :key="feature.title"
            class="bg-[var(--paper)] p-6 transition hover:bg-white"
          >
            <h3 class="font-medium">{{ feature.title }}</h3>
            <p class="mt-2 text-[0.8rem] leading-relaxed text-[var(--muted)]">
              {{ feature.text }}
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- cómo funciona -->
    <section id="como-funciona" class="border-y border-[var(--line)] bg-[#f7f1e9]">
      <div class="mx-auto max-w-[80rem] px-5 py-16 md:px-8 md:py-24">
        <p class="eyebrow text-center">Cómo funciona</p>
        <h2 class="display mx-auto mt-3 max-w-lg text-center text-3xl leading-tight md:text-[2.6rem]">
          Del formulario al QR<br />en tres pasos.
        </h2>

        <div class="mt-12 grid gap-8 md:grid-cols-3 md:gap-12">
          <div v-for="step in steps" :key="step.n" class="relative">
            <div class="flex items-baseline gap-4">
              <span class="display text-5xl text-[var(--rose)]/45">{{ step.n }}</span>
              <span class="h-px flex-1 bg-[var(--line)]"></span>
            </div>
            <h3 class="display mt-4 text-2xl">{{ step.title }}</h3>
            <p class="mt-2 text-[0.82rem] leading-relaxed text-[var(--muted)]">
              {{ step.text }}
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- cta -->
    <section class="mx-auto max-w-[80rem] px-5 py-16 md:px-8 md:py-24">
      <div
        class="relative overflow-hidden rounded-[2rem] bg-[#1c1512] px-7 py-14 text-center text-[#f8f0e6] md:px-16 md:py-20"
      >
        <div
          class="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[#b85762] opacity-30 blur-[80px]"
        ></div>
        <div
          class="pointer-events-none absolute -bottom-28 -right-20 h-80 w-80 rounded-full bg-[#d8b56b] opacity-20 blur-[90px]"
        ></div>
        <p class="text-[0.62rem] uppercase tracking-[0.36em] text-[#c8b6a5]">
          Hay regalos que no se gastan
        </p>
        <h2 class="display mx-auto mt-4 max-w-2xl text-[2.1rem] leading-[1.1] md:text-[3.2rem]">
          Hazle un regalo que pueda<br /><em class="italic text-[#e3b7a5]">volver a abrir</em> cada mañana.
        </h2>
        <a class="btn btn-rose mt-8" href="/crear">Crear mi regalo ahora</a>
      </div>
    </section>
  </main>

  <footer class="border-t border-[var(--line)]">
    <div
      class="mx-auto flex max-w-[80rem] flex-col items-center justify-between gap-4 px-5 py-8 text-[0.7rem] text-[var(--muted)] sm:flex-row md:px-8"
    >
      <a class="brand" href="/">
        <span class="brand-mark">♥</span>
        <span class="brand-name text-base">Corazón <em>de</em> Papel</span>
      </a>
      <p>Regalos digitales que se abren con un QR · Hecho con cariño</p>
    </div>
  </footer>
</template>
