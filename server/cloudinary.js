/**
 * Subida de imágenes a Cloudinary.
 *
 * Las fotos de los regalos y los comprobantes de pago se suben desde el servidor con
 * `upload_stream`, así la API secret nunca llega al navegador. Devuelve la URL segura
 * (`secure_url`) que se guarda en Supabase.
 */

import { v2 as cloudinary } from 'cloudinary'

export function imagesConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
  )
}

let configured = false

function ensureConfigured() {
  if (!configured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    })
    configured = true
  }
}

/**
 * Sube un buffer de imagen y resuelve con `{ url, publicId }`.
 * Lanza un error 503 si faltan credenciales, o 502 si Cloudinary falla.
 */
export async function uploadImage(buffer, { folder = 'corazon-de-papel' } = {}) {
  if (!imagesConfigured()) {
    const err = new Error(
      'El almacenamiento de imágenes no está configurado: define CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET en el .env.',
    )
    err.status = 503
    throw err
  }

  ensureConfigured()

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image', overwrite: false },
      (error, result) => {
        if (error || !result) {
          const err = new Error(
            `Cloudinary rechazó la imagen: ${error?.message || 'respuesta vacía'}`,
          )
          err.status = 502
          reject(err)
          return
        }
        resolve({ url: result.secure_url, publicId: result.public_id })
      },
    )
    stream.end(buffer)
  })
}

/** Borra una imagen por su public_id. No falla si ya no existe. */
export async function deleteImage(publicId) {
  if (!publicId || !imagesConfigured()) return
  ensureConfigured()
  try {
    await cloudinary.uploader.destroy(publicId)
  } catch (err) {
    console.warn(`✦ No se pudo borrar ${publicId} en Cloudinary:`, err.message)
  }
}
