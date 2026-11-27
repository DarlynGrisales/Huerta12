# Roles y permisos

Roles: **visitante** (sin sesión), **usuario** (registrado) y **admin**.
Todo registro nuevo recibe el rol `usuario`; solo un admin puede cambiar el rol de otra persona.

| Operación | Visitante | Usuario | Admin |
|-----------|:---------:|:-------:|:-----:|
| Listar / consultar huertas (A1, A2) | ✅ | ✅ | ✅ |
| Crear una huerta (A3) | ❌ | ✅ | ✅ |
| Modificar una huerta (A4) | ❌ | Solo las suyas | Todas |
| Eliminar una huerta (A5) | ❌ | Solo las suyas | Todas |
| Ver «mis huertas» (C2) | ❌ | ✅ | ✅ |
| Listar / consultar guías (D1, D2) | ✅ | ✅ | ✅ |
| Crear / modificar / eliminar guías (D3–D5) | ❌ | ❌ | ✅ |
| Registrarse (B1) e iniciar sesión (B2) | ✅ | ✅ | ✅ |
| Leer el foro (F3) | ✅ | ✅ | ✅ |
| Publicar hilos y responder en el foro (F3) | ❌ | ✅ | ✅ |
| Eliminar hilos del foro (moderación) | ❌ | ❌ | ✅ |
| Ver perfil y cerrar sesión (B3, B4) | ❌ | ✅ | ✅ |
| Panel administrativo: estadísticas, usuarios, cambio de rol (E1–E4) | ❌ | ❌ | ✅ |

## Códigos de error asociados
- **401 Unauthorized**: no hay token, es inválido o expiró.
- **403 Forbidden**: hay sesión, pero el rol no permite la operación o el recurso pertenece a otra persona.

## Dónde se aplica en el código

**Servidor (la seguridad real)** — `backend/src/`
- `middlewares/auth.js` (`protect`): verifica el JWT y carga al usuario desde la base de datos (el rol del token no se acepta a ciegas).
- `middlewares/role.js` (`restrictTo`): restringe por rol (C1).
- `utils/helpers.js` (`canManage`): verifica propiedad del recurso (C2).
- `controllers/auth.controller.js` (`register`): ignora cualquier `role` enviado por el cliente; el rol siempre es `usuario`.
- `controllers/threads.controller.js`: el autor de un hilo/respuesta sale del token, nunca del cuerpo de la petición.

**Cliente (solo adapta la interfaz, C3)** — `script.js`
- `MATRIZ_PERMISOS`: esta misma tabla en código.
- `puede(accion, recurso)`: consulta la matriz para el rol actual (y la propiedad cuando la regla es «solo las suyas»).
- `aplicarPermisosUI()`: oculta/muestra elementos con los atributos `data-permiso="huertas:crear"` y `data-solo-visitante`.
- `renderizarMatriz()`: dibuja la tabla en *Mi proyecto → Información*, marcando el rol de la persona.

> Ocultar un botón en el navegador **no es seguridad**: cualquiera puede llamar a la API directamente. Por eso cada regla se aplica también en el servidor (401 sin sesión, 403 sin permiso).
