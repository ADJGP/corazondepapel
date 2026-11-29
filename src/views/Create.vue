<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import GiftEditor from '@/components/GiftEditor.vue'
import SiteNav from '@/components/SiteNav.vue'
import { KIND_MAP } from '@/data/kinds'

const route = useRoute()

const initial = computed(() => {
  const kind = KIND_MAP[route.query.tipo]
  if (!kind) return undefined
  return { kind: kind.id, theme: kind.defaultTheme }
})
</script>

<template>
  <SiteNav quiet />
  <GiftEditor :initial="initial" />
</template>
