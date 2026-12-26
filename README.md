# BecaMax 🎓

Buscador y gestor de becas y ayudas para estudiantes: filtros por tipo de estudio/región, alertas de plazo, favoritos, panel de perfil académico y panel de administración. Datos sincronizados desde la BDNS (Base de Datos Nacional de Subvenciones).

Proyecto dividido en dos repositorios, ambos desplegados en Vercel:

- **Frontend-BecaMax** (este repo) — sitio estático (HTML/CSS/JS vanilla), en [becamax.vercel.app](https://becamax.vercel.app)
- **Backend-BecaMax** — API Express (Node.js) que expone becas, alertas, panel admin y sincronización BDNS

Toda la persistencia (usuarios, becas, alertas, favoritos, avatares, noticias, logs) vive en **Supabase** (Postgres + Auth + Storage), con Row Level Security activada en todas las tablas de usuario.

---

## Estructura del proyecto

```
index.html                 ← Buscador principal / dashboard público
pages/
  auth.html                 ← Registro / Login
  nueva-contrasena.html      ← Poner una contraseña nueva desde el enlace del correo
  dashboard.html             ← Panel de alertas del usuario logueado
  perfil.html                ← Perfil académico + foto de avatar
  configuracion.html         ← Ajustes de cuenta
  beca-detalle.html          ← Ficha de una beca + creación de alertas
  incidencias.html            ← Reporte de incidencias del usuario
  guias.html, guia-*.html     ← Guías informativas
  faq.html                    ← Preguntas frecuentes
  legal/                       ← Aviso legal, privacidad, cookies
  admin-dashboard.html         ← Panel admin (noticias, métricas)
  admin-monitorizacion.html    ← Panel admin (logs, salud del sistema)
  admin-incidencias.html       ← Panel admin (incidencias reportadas)
js/
  config.js                     ← Dirección de la API, captcha y boletín
  supabase.js                   ← Cliente de Supabase (dirección y clave pública) y sesión
  becas-comun.js                ← Plazos, filtros y orden de las becas (portada, panel y ficha)
  app.js                        ← Motor de filtrado/render del buscador
  auth.js                       ← Lógica de sesión Supabase (compartida)
  dashboard.js                  ← CRUD de alertas del usuario
  favorites.js                  ← Sistema de favoritos (tabla `favoritos`)
  perfil.js                     ← Perfil académico y avatar
  configuracion.js               ← Ajustes de cuenta
  admin.js                       ← Lógica de los paneles de admin
  incidencias.js, cookies.js, adblock.js, error-reporter.js
  vendor/                        ← supabase-js, con versión fija
data/becas.js                  ← Dataset de respaldo (las becas reales vienen de Supabase, sincronizadas desde la BDNS)
vercel.json                    ← Reenvío de /api a la API y cabeceras de seguridad (CSP, Referrer-Policy, Permissions-Policy)
```

---

## Setup en local

### 1. Supabase (Auth + Base de datos + Storage)

1. Crea cuenta en [supabase.com](https://supabase.com) y un proyecto.
2. En **Project Settings → API**, copia `Project URL` y `anon/public key` a `js/supabase.js` (`SUPABASE_URL` y `SUPABASE_ANON_KEY`). Pon también esa dirección en la CSP de `vercel.json`.
3. Crea las tablas ejecutando los SQL de `Backend-BecaMax/supabase/` **en el orden que indica su README**. También crean el almacén de las fotos de perfil.
4. En **Authentication → URL Configuration**, pon la dirección de la web en *Site URL* y añade a *Redirect URLs* las de `/pages/nueva-contrasena` (web) y `/api/auth/google/callback` (API).

### 2. Backend (API)

El repo `Backend-BecaMax` se arranca con `npm ci` y `npm run dev`, y escucha en `http://localhost:3000`. Sus variables de entorno están en su README; para trabajar en local hace falta `FRONTEND_URL=http://localhost:5500`.

### 3. Abrir el frontend en local

```
npx serve -l 5500
```

Navega a `http://localhost:5500` (el 3000 es el de la API). En `localhost`, la web llama a `http://localhost:3000/api`; publicada, a `/api` en su propio dominio, que `vercel.json` reenvía a la API. Así la cookie de sesión es de la propia web y funciona también en Safari.

### 4. Pruebas

```
node --test
```

No hacen falta dependencias.

---

## Publicar

La web se publica desde `main`. Primero la API y después la web, porque la web usa rutas que la API antigua no tiene (contraseña nueva, eliminar la cuenta):

1. En Supabase, los SQL nuevos de `Backend-BecaMax/supabase`, si los hay. A 26/12/2026 ya están puestos `boletin_setup`, `storage_avatars_setup` y `alertas_avisos_setup`. Falta `delete_account_setup`, que no corre prisa: la API ya borra lo mismo. No ejecutes `seed_becas.sql`, que vacía la tabla de becas.
2. La API (`Backend-BecaMax`, rama `master`).
3. Una vista previa de la web en Vercel (sale sola al subir una rama que no sea `main`). Abre `/api/ping` en esa vista previa desde el wifi y desde los datos del móvil (si te pide entrar en Vercel, entra también en el móvil): el campo `ip` tiene que ser distinto en cada una. Si sale siempre la misma, es la de Vercel, y todos los visitantes compartirían el límite de peticiones: no publiques la web hasta arreglarlo.
4. La rama, fusionada en `main`.

La portada enseña solo las becas abiertas: antes de publicar, mira que `/api/becas?plazo=abiertas` dé alguna. Para volver atrás, primero la web y después la API, nunca la API sola: la web nueva usa rutas que la antigua no tiene.

---

## Seguridad

- Content-Security-Policy, Referrer-Policy y Permissions-Policy configuradas en `vercel.json`.
- RLS en todas las tablas de Supabase con datos de usuario.
- Rate limiting y CORS restringido en el backend (ver `Backend-BecaMax/src/app.js`).

## Google AdSense

Activado en `index.html`, pero **no solicitar la revisión todavía**: el sitio corre en `becamax.vercel.app`, un subdominio compartido propiedad de Vercel, y AdSense rechaza automáticamente ese tipo de dominio por no poder verificar la propiedad (pasa igual con `*.github.io`, `*.netlify.app`, etc.) — es un bloqueo estructural, no de contenido. Hace falta comprar un dominio propio y conectarlo primero.

Los huecos de anuncio están escondidos (`display:none`) y así no se pide nada a Google. Cuando se apruebe: quitarles el `display:none` y el `aria-hidden`, poner el `data-ad-slot` real en `pages/dashboard.html` y `pages/beca-detalle.html` (hoy llevan ceros) y mirar en la consola que la política de seguridad de `vercel.json` no bloquee nada. Del resto se encarga `js/cookies.js`: pide un anuncio por cada hueco que se ve, solo a quien acepta Marketing.

---

## Roadmap

- [x] MVP: filtros, countdown, cards, buscador
- [x] Auth, alertas, favoritos y perfil académico (Supabase)
- [x] Sincronización automática con la BDNS (Hacienda)
- [x] Panel de administración (noticias, monitorización, incidencias)
- [x] Content-Security-Policy completa
- [x] Envío de las alertas por correo (cron diario de la API)
- [ ] Dominio propio verificado en Resend: hasta entonces los correos de las alertas y el boletín no salen, y la web no los promete
- [ ] Analítica: falta el código de Cloudflare en `js/cookies.js` (`CF_ANALYTICS_TOKEN`)
- [ ] Revisión de Google AdSense
