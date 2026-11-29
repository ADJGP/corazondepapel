/**
 * Cliente de Supabase (Postgres) para regalos, cuentas y sesiones.
 *
 * La app usa el `service_role key`: el servidor Node es el único que habla con la
 * base de datos y nunca expone esa clave al navegador. Por eso las tablas tienen RLS
 * activado y sin políticas públicas: solo el service role puede leer o escribir.
 */

import { createClient } from '@supabase/supabase-js'

export function databaseConfigured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY)
}

let client = null

function notConfigured() {
  const err = new Error(
    'La base de datos no está configurada: define SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en el .env.',
  )
  err.status = 503
  return err
}

/** Devuelve el cliente de Supabase o lanza un error 503 si faltan las variables. */
export function supabase() {
  if (!databaseConfigured()) throw notConfigured()
  if (!client) {
    client = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { 'X-Client-Info': 'corazon-de-papel' } },
      },
    )
  }
  return client
}

/** Convierte un error de Supabase/Postgrest en un Error legible para la API. */
export function dbError(error, fallback = 'No se pudo guardar en la base de datos.') {
  const err = new Error(error?.message ? `${fallback} (${error.message})` : fallback)
  err.status = 500
  return err
}
