# Corazón de Papel

Regalos digitales que se abren con un código QR. La persona completa un formulario,
ve su página armarse en vivo, paga con Binance Pay o Pago Móvil, envía el comprobante
y —cuando se valida el pago— recibe el QR por correo y el regalo aparece en su cartera.

Inspirado en la dinámica de [tiempojuntos.com](https://tiempojuntos.com): página única
por regalo, contador en tiempo real, galería, música de YouTube y QR imprimible.

## Arrancar

```bash
cd regalos
node server/serve.js --dev                    # http://localhost:5173 (Express + Vite)
node node_modules/vite/bin/vite.js build      # compila el frontend a dist/
node server/serve.js                          # sirve dist/ + API en producción
```

En un entorno con npm normal también valen `npm run dev`, `npm run build` y `npm start`
(son los mismos comandos). Aquí se invoca Node directamente porque el `npm` de Windows no
puede ejecutar scripts dentro de una ruta WSL/UNC.

Variables de entorno (se cargan desde `.env`; lo que venga del shell tiene prioridad):

| Variable             | Uso                                                                 |
| -------------------- | ------------------------------------------------------------------- |
| `PORT`               | Puerto del servidor (por defecto `5173`).                           |
| `PUBLIC_URL`         | URL pública usada dentro del QR y los enlaces (se deduce del request si falta). |
| `PRICE_LABEL`        | Precio mostrado en el paso de pago (por defecto `5 USD`).           |
| `PRICE_NOTE`         | Texto bajo el precio (qué incluye el pago).                         |
| `BINANCE_PAY_ID`     | Pay ID de Binance Pay (por defecto `gonzalezalexis034@gmail.com`).  |
| `BINANCE_PAY_NAME`   | Titular de la cuenta de Binance (opcional; si falta no se muestra). |
| `PAGO_MOVIL_BANK`    | Banco del Pago Móvil (por defecto `Banco Mercantil 0105`).          |
| `PAGO_MOVIL_PHONE`   | Teléfono del Pago Móvil (por defecto `04165469068`).                |
| `PAGO_MOVIL_ID`      | Cédula o RIF del titular (por defecto `V-23520344`).                |
| `PAGO_MOVIL_HOLDER`  | Nombre del titular (opcional; si falta no se muestra).              |
| `PAGO_MOVIL_AMOUNT`  | Monto en bolívares que se muestra al cliente (opcional).            |
| `ADMIN_TOKEN`        | Clave del panel `/admin` para aprobar o rechazar pagos. Sin ella el panel queda desactivado. |
| `GMAIL_USER`         | Correo de Gmail desde el que se envían el QR y los avisos.          |
| `GMAIL_APP_PASSWORD` | Contraseña de aplicación de Gmail (16 caracteres, requiere 2FA).     |
| `RESEND_API_KEY`     | Clave de [Resend](https://resend.com); alternativa a Gmail.          |
| `MAIL_FROM`          | Remitente del correo (por defecto `Corazón de Papel <GMAIL_USER>`). |
| `ADMIN_EMAIL`        | Correo que recibe un aviso con cada comprobante nuevo (opcional).    |
| `SUPABASE_URL`       | URL del proyecto de Supabase (Project Settings → API).               |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave `service_role` de Supabase. **Secreta: solo en el servidor.** |
| `CLOUDINARY_CLOUD_NAME` | Cloud name de la cuenta de Cloudinary.                            |
| `CLOUDINARY_API_KEY` | API key de Cloudinary.                                              |
| `CLOUDINARY_API_SECRET` | API secret de Cloudinary. **Secreta: solo en el servidor.**       |

El `.env` incluido ya define `ADMIN_TOKEN=clave-demo` y deja vacías las claves de
Supabase, Cloudinary y Resend. Hay una plantilla completa en `.env.example`.
Completa ahí tus valores y arranca:

```bash
node server/serve.js --dev
```

El archivo `.env` está ignorado por git.

## Servicios externos: Supabase y Cloudinary

Los regalos, cuentas y sesiones viven en **Supabase** (Postgres) y las imágenes en
**Cloudinary**. El servidor usa las claves secretas de ambos servicios; el navegador
nunca las recibe.

### Supabase (base de datos)

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. Abre **SQL Editor**, pega el contenido de [`supabase/schema.sql`](supabase/schema.sql)
   y ejecútalo. Crea `accounts`, `gifts` y `sessions` con RLS activado y sin políticas
   públicas (solo la `service_role` puede leer y escribir).
3. En **Project Settings → API** copia `Project URL` a `SUPABASE_URL` y la clave
   `service_role` a `SUPABASE_SERVICE_ROLE_KEY`.

### Cloudinary (imágenes)

1. Crea una cuenta en [cloudinary.com](https://cloudinary.com).
2. En el **Dashboard** copia `Cloud name`, `API Key` y `API Secret` a
   `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET`.

`POST /api/upload` recibe la imagen en memoria (máximo 8 MB), la sube con
`upload_stream` a la carpeta `corazon-de-papel` y guarda en Supabase la URL
`secure_url`. Formatos: JPG, PNG, WEBP, AVIF y GIF.

### Datos anteriores

La app nueva no lee `server/data/*.json`: los regalos y cuentas antiguos deben
importarse a las tablas de Supabase (o volver a crearse). Los archivos de
`server/uploads/` se siguen sirviendo en `/uploads/…`, así que las fotos y comprobantes
viejos continúan viéndose aunque los nuevos se almacenen en Cloudinary.

## Despliegue en producción

La app es un proceso Node: Express sirve la API y, en producción, también el frontend
compilado de `dist/`. Necesita Supabase (datos) y Cloudinary (imágenes); Resend es
opcional para enviar correos.

### 1. Requisitos

- Node.js 22 LTS o superior (usa `process.loadEnvFile`, disponible desde Node 20.12).
- npm y acceso a una carpeta persistente para el proyecto.
- Un proyecto de Supabase con `supabase/schema.sql` ejecutado.
- Una cuenta de Cloudinary con las tres credenciales.
- Un dominio con HTTPS para que los enlaces y el QR funcionen fuera del servidor local.

### 2. Configurar `.env`

Crea `.env` en la raíz del proyecto (no está versionado; `.gitignore` lo excluye) y
ajusta como mínimo:

```dotenv
PUBLIC_URL=https://regalos.tudominio.com
PORT=5173
ADMIN_TOKEN=una-clave-larga-y-aleatoria
SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
CLOUDINARY_CLOUD_NAME=tu-cloud
CLOUDINARY_API_KEY=123456789012345
CLOUDINARY_API_SECRET=abc...
GMAIL_USER=tu-correo@gmail.com
GMAIL_APP_PASSWORD=abcd efgh ijkl mnop
# Alternativa con dominio propio verificado en Resend:
# RESEND_API_KEY=re_...
# MAIL_FROM="Corazón de Papel <hola@tudominio.com>"
ADMIN_EMAIL=tu-correo@gmail.com
```

- `PUBLIC_URL` es la URL que se escribe dentro del QR y de los correos. Si queda mal,
el QR apuntará al lugar equivocado.
- Genera `ADMIN_TOKEN` con algo como `openssl rand -base64 32`; sin él, `/admin` queda
desactivado.
- La `service_role` de Supabase y el `API secret` de Cloudinary omiten RLS/firmas: son
credenciales de servidor. No las pongas en el frontend ni en un repositorio.
- **Gmail (recomendado sin dominio propio):** activa la verificación en dos pasos y crea
  una [contraseña de aplicación](https://myaccount.google.com/apppasswords). Pon el correo
  en `GMAIL_USER` y la contraseña de 16 caracteres en `GMAIL_APP_PASSWORD`. Gmail tiene
  límites de envío diarios y puede marcar como spam; para volumen alto usa un dominio.
- **Resend:** requiere verificar un dominio propio con registros DNS (no sirve
  `corazondepapel.fly.dev`, porque la DNS de `fly.dev` es de Fly). `onboarding@resend.dev`
  solo entrega al correo del dueño de la cuenta, así que falla con `resend_403` al enviar
  a un cliente.
- Completa también los datos de Binance Pay y Pago Móvil de la tabla anterior.
- Protege el archivo: `chmod 600 .env` y que sea legible por el usuario del servicio.

### 3. Compilar y arrancar

```bash
npm ci
npm run build          # genera dist/
npm start              # NODE_ENV=production, sirve dist/ + API
```

Comprueba que responde:

```bash
curl -fsS http://127.0.0.1:5173/api/payment-info > /dev/null && echo OK
```

Los datos y las sesiones viven en Supabase, así que puedes ejecutar varias instancias
detrás de un balanceador (PM2 con workers o varios contenedores). Si lo haces, sirve
`dist/` y los estáticos desde el mismo origen y mantén el `.env` idéntico en todas.

### 4. Nginx y HTTPS

El proceso Node no termina TLS; ponlo detrás de un proxy. Ejemplo mínimo:

```nginx
server {
  listen 80;
  server_name regalos.tudominio.com;
  return 301 https://$host$request_uri;
}

server {
  listen 443 ssl http2;
  server_name regalos.tudominio.com;

  ssl_certificate     /etc/letsencrypt/live/regalos.tudominio.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/regalos.tudominio.com/privkey.pem;

  # Las fotos y comprobantes aceptan hasta 8 MB.
  client_max_body_size 10m;

  location / {
    proxy_pass http://127.0.0.1:5173;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

`X-Forwarded-Proto` es necesario para que la cookie de sesión se marque como `Secure`
y para que los enlaces absolutos usen `https`. Puedes obtener el certificado con
`certbot --nginx -d regalos.tudominio.com`. Bloquea el puerto `5173` en el firewall
para que solo sea accesible desde el proxy.

### 5. Servicio persistente (systemd)

`/etc/systemd/system/corazon-de-papel.service`:

```ini
[Unit]
Description=Corazón de Papel
After=network.target

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/srv/corazon-de-papel
ExecStart=/usr/bin/node server/serve.js
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

Ajusta rutas y usuario, y dale permiso de escritura sobre los datos:

```bash
sudo chown -R www-data:www-data /srv/corazon-de-papel/server/data \
  /srv/corazon-de-papel/server/uploads
sudo systemctl daemon-reload
sudo systemctl enable --now corazon-de-papel
sudo journalctl -u corazon-de-papel -f
```

### 6. Datos y copias de seguridad

- **Regalos, cuentas y sesiones:** Supabase. Configura la copia automática del plan y
  usa **Database → Backups** (o `pg_dump` con la cadena de conexión de Supabase) para
  copias manuales. En el plan gratuito conviene programar un `pg_dump` periódico.
- **Imágenes:** Cloudinary. Se pueden descargar desde su API o respaldar las URLs
  guardadas en la tabla `gifts` (`photos` y `payment_proof`).
- `server/data/*.json` y `server/uploads/`: solo datos heredados de la versión anterior.
  Se siguen sirviendo, pero la app ya no escribe ahí.
- `dist/`: se regenera con `npm run build`; no es necesario respaldarlo.
- `.env`: guarda una copia segura aparte; contiene todas las claves.

```bash
pg_dump "$SUPABASE_DB_URL" -Fc -f corazon-$(date +%F).dump
```

### 7. Primera puesta en marcha y actualizaciones

Antes de abrir al público:

1. Entra a `https://tu-dominio/admin`, verifica la clave y que la lista de pagos cargue.
2. Crea un regalo de prueba, **sube una foto** y envía el comprobante: la imagen debe
   aparecer en Cloudinary y la URL `res.cloudinary.com/...` debe cargar en el navegador.
3. Apruébalo y confirma que llega el correo con el QR; revisa la fila en Supabase
   (`gifts`) y que `/api/cartera` devuelve el regalo.
4. Escanea el QR desde un teléfono: debe abrir `https://tu-dominio/g/:id`.
5. Revisa que `/cartera` mantiene la sesión y que el PDF de la tarjeta se descarga.

Para actualizar (con `git pull` si despliegas desde un repositorio, o copiando los
archivos nuevos si no):

```bash
git pull                 # o copia el código nuevo
npm ci
npm run build
sudo systemctl restart corazon-de-papel
curl -fsS https://tu-dominio/api/payment-info > /dev/null && echo OK
```

Si añades columnas nuevas, ejecuta el `supabase/schema.sql` actualizado en el SQL Editor
(los `create table if not exists` no rompen lo existente).

## Despliegue en Fly.io

El repositorio incluye `Dockerfile`, `.dockerignore` y `fly.toml` listos para Fly.io.
La app corre como un proceso Node normal en un contenedor; Supabase y Cloudinary
siguen siendo externos, así que la máquina no necesita volumen persistente.

### 1. Instalar y autenticar

```bash
curl -L https://fly.io/install.sh | sh   # instala flyctl
export FLYCTL_INSTALL="$HOME/.fly"; export PATH="$FLYCTL_INSTALL/bin:$PATH"
fly auth signup                          # o `fly auth login`
```

### 2. Crear la app

La app en `fly.toml` se llama `corazondepapel` (URL `https://corazondepapel.fly.dev`). Si ese
nombre no está disponible, cambia `app` en `fly.toml` o usa otro:

```bash
fly launch --no-deploy                   # lee fly.toml (región iad, puerto 8080)
```

### 3. Cargar las variables (secretos)

```bash
fly secrets set \
  SUPABASE_URL="https://tu-proyecto.supabase.co" \
  SUPABASE_SERVICE_ROLE_KEY="..." \
  CLOUDINARY_CLOUD_NAME="..." \
  CLOUDINARY_API_KEY="..." \
  CLOUDINARY_API_SECRET="..." \
  ADMIN_TOKEN="..." \
  PUBLIC_URL="https://corazondepapel.fly.dev"
```

Añade también, si los usas: `ADMIN_EMAIL`, `RESEND_API_KEY`, `MAIL_FROM`, `PRICE_LABEL`,
`PRICE_NOTE`, `BINANCE_PAY_ID`, `BINANCE_PAY_NAME`, `PAGO_MOVIL_*`.

- `PUBLIC_URL` debe ser la URL final (`https://<app>.fly.dev`): es la que va dentro del QR.
- No incluyas comillas dentro del valor; la shell ya las quita en `fly secrets set`.
- `fly secrets import < .env` también sirve, pero guarda las comillas literalmente: quita
  las comillas del `.env` antes de importarlo.

### 4. Desplegar

```bash
fly deploy
fly logs
curl -fsS https://corazondepapel.fly.dev/api/payment-info && echo OK
```

Cada `fly deploy` reconstruye la imagen (instala dependencias, compila `dist/`) y reinicia
la máquina. Para ver o cambiar secretos: `fly secrets list` y `fly secrets set`.

Con `auto_stop_machines = "stop"` y `min_machines_running = 0` la máquina se apaga sin
tráfico y arranca en la primera petición (unos segundos de espera); el health check de
`fly.toml` consulta `/api/payment-info` cada 30 s. Si prefieres que esté siempre encendida,
pon `min_machines_running = 1`.

## Cómo funciona el pago

1. La persona completa los tres pasos del editor (tipo, detalles, mensaje y diseño).
2. En el paso **Pago** ve el precio y los datos de Binance Pay y Pago Móvil.
3. Pulsa **Ya pagué** y completa: correo, contraseña, medio de pago, comprobante
   (capture) y, si pagó por Pago Móvil, el número de referencia.
4. El regalo se crea en estado **en validación**: la página pública y el QR quedan
   bloqueados hasta aprobar el pago. La cuenta queda creada con ese correo y contraseña.
   Si `ADMIN_EMAIL` está definido, llega un aviso con el comprobante y el enlace al panel.
5. En `/admin` se revisa el comprobante y se aprueba o rechaza. Al aprobar se envía el QR
   por correo y el regalo se abre.
6. En `/cartera` la persona ve sus regalos, el estado del pago, el enlace y el QR.

El correo es opcional: sin transporte configurado el pago se aprueba igual, el QR queda en
la cartera y el aviso de comprobante pendiente aparece en el log del servidor. El orden de
transportes es: Gmail SMTP (`GMAIL_USER` + `GMAIL_APP_PASSWORD`) y, si no está, Resend
(`RESEND_API_KEY`).

Si usas Resend con el remitente de pruebas `onboarding@resend.dev`, solo entrega al correo
del dueño de la cuenta (`resend_403`); para clientes hace falta un dominio verificado o
Gmail.

## Qué incluye

- **Un tipo de regalo:** romántico (contador desde la fecha de inicio).
- **Tres temas de color:** clásico, rojo intenso y rosa, con la misma estructura.
  Cada tema trae su paleta, textura y partículas propias.
- **Editor con vista previa en vivo** en un marco de teléfono, en cuatro pasos.
- **Fotos:** hasta 12 por regalo (portada + galería), subida con validación de tipo y
  tamaño, visor a pantalla completa.
- **Pago manual:** Binance Pay y Pago Móvil con comprobante y referencia.
- **Cuenta y cartera:** sesión con cookie HttpOnly, contraseña con scrypt.
- **Validación de pagos:** panel `/admin` protegido con `ADMIN_TOKEN` y aviso por correo
  al administrador cuando entra un comprobante.
- **Publicación:** enlace público `/g/:id`, QR en PNG o SVG, y un enlace privado
  `/editar/:id?t=…` para editar.
- **Tarjeta imprimible:** PDF A4 con una tarjeta A6, marcas de corte, los nombres, el
  mensaje y el QR en alta resolución.
- **Página de ejemplo** en `/ejemplo` con fotos generadas para la demo.

## Estructura

```
server/
  index.js      API (checkout, cartera, pagos, upload, QR, tarjeta) + Vite en desarrollo
  card.js       tarjeta imprimible en PDF con PDFKit
  store.js      persistencia en Supabase, cuentas con scrypt, sesiones, normalización
  supabase.js   cliente de Supabase (service_role) y errores de base de datos
  cloudinary.js subida y borrado de imágenes en Cloudinary
  mail.js       envío del QR por correo con Resend (opcional)
  serve.js      arranque con NODE_ENV correcto
  data/         JSON heredados de la versión anterior (ya no se usan)
  uploads/      fotos y comprobantes heredados (se siguen sirviendo)
supabase/
  schema.sql    tablas accounts, gifts y sessions + RLS
src/
  data/kinds.js     tipos de regalo, paletas y datos de ejemplo
  components/
    GiftCanvas.vue  la plantilla del regalo (contador, carta, galería, música)
    GiftEditor.vue  formulario, pago, comprobante, publicación y pantalla de resultado
    SiteNav.vue
  views/            Landing, Create, Gift, Edit, Demo, Cartera, Admin
```

Rutas: `/` (portada), `/crear` (formulario + pago), `/ejemplo` (regalo de muestra),
`/g/:id` (regalo publicado), `/editar/:id?t=…` (edición privada), `/cartera` (mi cuenta)
y `/admin` (validación de pagos).

## API

| Método | Ruta                                   | Descripción                                          |
| ------ | -------------------------------------- | ---------------------------------------------------- |
| POST   | `/api/upload`                          | Sube una imagen a Cloudinary (`multipart`, campo `photo`, máx. 8 MB). |
| POST   | `/api/checkout`                        | Crea el regalo y la cuenta con el comprobante de pago. |
| GET    | `/api/gifts/:id`                       | Regalo público (solo si el pago está aprobado; con `?t=` el dueño puede verlo). |
| PUT    | `/api/gifts/:id`                       | Edita el regalo (cabecera `x-edit-token`).           |
| GET    | `/api/gifts/:id/qr`                    | QR en PNG (`?format=svg` vectorial; `?frame=1` con marco y nombres). |
| GET    | `/api/gifts/:id/card.pdf`              | Tarjeta imprimible en PDF con el QR y los nombres.    |
| GET    | `/api/qr?text=…`                       | QR genérico para la portada.                         |
| GET    | `/api/payment-info`                    | Precio y datos de Binance Pay / Pago Móvil.          |
| GET    | `/api/cartera`                         | Regalos de la sesión actual (cookie `corazon_sid`).  |
| POST   | `/api/session`                         | Inicia sesión con correo y contraseña.               |
| DELETE | `/api/session`                         | Cierra la sesión.                                    |
| GET    | `/api/admin/payments`                  | Lista de pagos (`x-admin-token` o `?token=`).        |
| POST   | `/api/admin/payments/:id/approve`      | Aprueba el pago y envía el QR por correo.            |
| POST   | `/api/admin/payments/:id/reject`       | Rechaza el pago y deja una nota.                     |

## Límites actuales (a propósito)

- El pago es **manual**: alguien del equipo revisa el comprobante en `/admin`. Para
  cobrar automático habría que integrar una pasarela (Stripe, MercadoPago, Binance Pay API).
- Las contraseñas se guardan con scrypt en la tabla `accounts` de Supabase (no se usa
  Supabase Auth). Falta rate limiting en `/api/upload` y `/api/checkout`.
- Las imágenes se alojan en Cloudinary; no hay borrado automático al quitar una foto o
  rechazar un pago (los archivos quedan en la cuenta de Cloudinary).
- El QR no caduca y no hay planes de vencimiento.
- No se envían mensajes de WhatsApp.
- Los comprobantes subidos no se borran al rechazar un pago.

## Siguientes pasos posibles

1. Cobro automático con una pasarela y conciliación de pagos.
2. Recuperación de contraseña por correo y sesiones revocables.
3. Editor de texto enriquecido y videos cortos en la galería.

## History

- 2026-11-30: Created initial README and rules documentation for project status.
- 2026-11-30: La música del regalo solo suena al pulsar el nuevo botón con forma de corazón (sin autoplay). Se dejó únicamente el tipo romántico con tres temas de color (Clásico, Rojo intenso y Rosa).
