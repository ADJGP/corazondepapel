<script setup>
defineProps({ quiet: { type: Boolean, default: false } })
</script>

<template>
  <header class="site-nav">
    <a class="brand" href="/">
      <span class="brand-mark">♥</span>
      <span class="brand-name">Corazón <em>de</em> Papel</span>
    </a>
    <nav class="flex items-center gap-2 sm:gap-5">
      <a
        v-if="!quiet"
        href="/#como-funciona"
        class="hidden text-[0.78rem] text-[var(--muted)] transition hover:text-[var(--ink)] sm:block"
      >
        Cómo funciona
      </a>
      <a
        v-if="!quiet"
        href="/ejemplo"
        class="hidden text-[0.78rem] text-[var(--muted)] transition hover:text-[var(--ink)] sm:block"
      >
        Ver ejemplo
      </a>
      <a
        class="text-[0.78rem] text-[var(--muted)] transition hover:text-[var(--ink)]"
        href="/cartera"
      >
        Mi cartera
      </a>
      <a class="btn btn-primary btn-sm" href="/crear">
        Crear mi regalo
        <span aria-hidden="true">✦</span>
      </a>
    </nav>
  </header>
</template>
