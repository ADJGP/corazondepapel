import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'

import App from './App.vue'
import './style.css'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: () => import('./views/Landing.vue') },
    { path: '/crear', name: 'create', component: () => import('./views/Create.vue') },
    { path: '/g/:id', name: 'gift', component: () => import('./views/Gift.vue') },
    { path: '/editar/:id', name: 'edit', component: () => import('./views/Edit.vue') },
    { path: '/cartera', name: 'wallet', component: () => import('./views/Cartera.vue') },
    { path: '/admin', name: 'admin', component: () => import('./views/Admin.vue') },
    { path: '/ejemplo', name: 'demo', component: () => import('./views/Demo.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior(to, _from, saved) {
    if (saved) return saved
    if (to.hash) return { el: to.hash, behavior: 'smooth' }
    return { top: 0 }
  },
})

createApp(App).use(router).mount('#app')
