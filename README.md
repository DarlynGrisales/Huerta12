# Plataforma de Huertas Urbanas Colaborativas (EcoHuertos)

Proyecto enfocado en fortalecer la soberanía alimentaria mediante la creación y gestión de huertas urbanas comunitarias.

## Páginas

| Archivo | Sección |
| --- | --- |
| `index.html` | Inicio |
| `calendario.html` | Calendario público |
| `huertas.html` | Huertas públicas + formulario de registro |
| `foro.html` | Foro público |
| `nosotros.html` | Equipo y motivación |
| `mi-proyecto.html` | Espacio personal (requiere iniciar sesión) |

Los datos (usuarios, huertas y foro) viven en la **API + MongoDB**. En el navegador solo se guarda el token de sesión (JWT) y el perfil básico; **nunca la contraseña**.

## Cómo ejecutarlo

1. **API** (otra terminal): sigue [`backend/README.md`](backend/README.md) (`npm install`, copiar `.env.example` a `.env`, `npm run seed`, `npm run dev`). Debe responder en `http://localhost:3000/api/health`.
2. **Front**: sirve esta carpeta con Live Server de VS Code (puerto 5500) o `python -m http.server 5500` y abre `http://127.0.0.1:5500`. No abras los `.html` con doble clic (`file://`): el navegador bloquearía la sesión y CORS.
3. Entra con los usuarios de prueba (`admin@ecohuertos.test` / `Admin12345` y `usuario@ecohuertos.test` / `Usuario12345`) o crea una cuenta.

La URL de la API se configura al inicio de `script.js` (`API_BASE`): en local usa `http://localhost:3000/api`; publicado, usa la URL de tu API desplegada. Esa URL del front también debe estar en `CORS_ORIGINS` del `.env` del backend.

## Autenticación, roles y validación

* **Autenticación (B1–B4):** registro e inicio de sesión contra `/api/auth/*`; el servidor devuelve un JWT que `script.js` envía en `Authorization: Bearer`. La contraseña se guarda con bcrypt. Si el token vence o es inválido (401), la sesión se cierra sola.
* **Roles y matriz (C1–C3):** `visitante`, `usuario` y `admin`. La matriz está en [`docs/roles-y-permisos.md`](docs/roles-y-permisos.md) y en `script.js` (`MATRIZ_PERMISOS`, `puede()`); la interfaz se adapta al rol y el servidor aplica las mismas reglas (401/403).
* **Validación cliente + servidor:** `script.js` valida con las mismas reglas que `express-validator` y muestra los errores junto al campo (accesibles). El servidor valida de nuevo y sus errores (`detalles`) también se pintan en el formulario.

## Integrantes

- Darlyn Dayana Grisales Orozco
- David Alejandro Clavijo Guevara 
- Andres Felipe Gelpud Calvache

## Estado del proyecto

Navegación, autenticación con JWT, roles/permisos, huertas (crear, editar, eliminar), foro autenticado y panel de administración conectados a la API. Pendiente: interfaz de la biblioteca de guías (D) y de actividades/calendario (F1, F2).

## Accesibilidad (WCAG 2.2)

Se trabajaron tres principios: **Perceptible**, **Operable** y **Comprensible**.

**Perceptible**
- 1.1.1 La imagen informativa tiene texto alternativo descriptivo y los emojis decorativos se ocultan a los lectores de pantalla (`aria-hidden`).
- 1.3.1 Estructura semántica (`header`, `nav`, `main`, `footer`), un `h1` por página y jerarquía de encabezados sin saltos; las fechas del calendario se leen completas ("4 de octubre").
- 1.3.4 / 1.4.10 Sin bloqueo de orientación y reflow sin scroll horizontal a 320 px.
- 1.4.1 Los enlaces dentro de texto van subrayados (no dependen solo del color).
- 1.4.3 Contraste de texto de al menos 4.5:1.
- 1.4.4 / 1.4.12 Texto ampliable al 200% y espaciado de texto modificable sin cortes ni pérdida de contenido.
- 1.4.5 Sin imágenes de texto.
- 1.4.11 Contraste de componentes: bordes de los campos con 4.5:1 (antes 1.3:1).
- Soporte para modo de alto contraste del sistema (`forced-colors`).
- 1.2 (medios con tiempo) no aplica: el sitio no tiene audio ni video.

**Operable**
- 2.1.1 / 2.1.2 Todo funciona con teclado; los diálogos atrapan el foco mientras están abiertos y se cierran con `Esc` (sin trampas).
- 2.4.1 Enlace "Saltar al contenido principal".
- 2.4.2 Título único y descriptivo en cada página.
- 2.4.3 / 2.4.7 / 2.4.13 Orden de foco lógico e indicador de foco visible con alto contraste.
- 2.4.11 El foco no queda oculto bajo la barra superior ni la inferior (`scroll-padding`).
- 2.3.3 Respeta `prefers-reduced-motion`.
- 2.5.8 Objetivos táctiles de al menos 24x24 px (los botones miden 44 px).
- Navegación con `aria-label` y página actual marcada con `aria-current="page"`.

**Comprensible**
- 3.1.1 Idioma de la página (`lang="es"`).
- 3.2.3 / 3.2.4 Navegación idéntica y en el mismo lugar en todas las páginas.
- 3.3.1 / 3.3.3 Errores descritos en texto, asociados al campo (`aria-invalid`, `role="alert"`) y con sugerencia de corrección.
- 3.3.2 Etiquetas visibles, campos marcados como "(obligatorio)" y ayuda para la contraseña.
- 1.3.5 Atributos `autocomplete` en los formularios.
- 4.1.3 Mensajes de estado (huerta registrada, sesión iniciada/cerrada) anunciados a lectores de pantalla.

**Mejoras de apoyo:** jerarquía de encabezados correcta (un `h1` por página), contrastes de color de al menos 4.5:1 y reflow sin scroll horizontal a 320 px.

## Backend y Base de Datos

* **API REST (`backend/`):** Desarrollada con **Node.js**, **Express** y **Mongoose** bajo el patrón de arquitectura **MVC** (`models`, `controllers`, `routes`).
* **Persistencia en la Nube:** Conectada a **MongoDB Atlas** (base de datos `HuertasUrbanas`) para almacenar usuarios, huertas, guías y los hilos y respuestas del foro (`/api/threads`: leer es público; publicar y responder exige sesión).
