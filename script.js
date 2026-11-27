/* =====================================================================
   EcoHuertos · script.js
   Autenticación con JWT, roles/matriz de permisos y validación
   cliente + servidor. Los datos viven en la API (MongoDB), no en el navegador.
   ===================================================================== */

/* ===================== CONFIGURACIÓN ===================== */

// En local usa tu API en el puerto 3000; publicado, usa la URL pública de tu API.
// 👉 Si despliegas la API en otro sitio (Render, Codespaces...), cambia SOLO la URL de abajo.
const EN_LOCAL = location.protocol === "file:" || ["localhost", "127.0.0.1"].includes(location.hostname);
const API_BASE = EN_LOCAL
    ? "http://localhost:3000/api"
    : "https://humble-lamp-xr5wjxgj7wpvfpx9r-3000.app.github.dev/api";

const CLAVE_TOKEN = "ecohuertos_token";
const CLAVE_USUARIO = "ecohuertos_usuario";

// Limpieza de la versión anterior: guardaba usuarios con la contraseña en texto plano
["ecohuertos_usuarios", "ecohuertos_sesion", "ecohuertos_huertas"].forEach(c => localStorage.removeItem(c));

/* ===================== UTILIDADES ===================== */

function leerLS(clave, porDefecto) {
    try {
        const valor = JSON.parse(localStorage.getItem(clave));
        return valor === null || valor === undefined ? porDefecto : valor;
    } catch (error) {
        return porDefecto;
    }
}

// Escapa texto para HTML y para atributos (evita inyección de código)
function escaparHTML(texto) {
    const mapa = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return String(texto ?? "").replace(/[&<>"']/g, c => mapa[c]);
}

function valor(id) {
    const campo = document.getElementById(id);
    return campo ? campo.value : "";
}

function anunciar(mensaje) {
    const aviso = document.getElementById("aviso-estado");
    if (!aviso) return;
    aviso.textContent = "";
    setTimeout(() => { aviso.textContent = mensaje; }, 50);
}

/* ===================== SESIÓN (JWT) ===================== */

let token = localStorage.getItem(CLAVE_TOKEN);
let sesion = token ? leerLS(CLAVE_USUARIO, null) : null; // null = visitante
if (!sesion) token = null;

// Convierte el usuario que devuelve la API al formato que usa la interfaz
function usuarioDesdeApi(u) {
    return { id: u._id, nombres: u.nombres, apellidos: u.apellidos, usuario: u.username, correo: u.email, role: u.role };
}

function guardarSesion(nuevoToken, usuarioApi) {
    token = nuevoToken;
    sesion = usuarioDesdeApi(usuarioApi);
    localStorage.setItem(CLAVE_TOKEN, token);
    localStorage.setItem(CLAVE_USUARIO, JSON.stringify(sesion));
}

function limpiarSesion() {
    token = null;
    sesion = null;
    localStorage.removeItem(CLAVE_TOKEN);
    localStorage.removeItem(CLAVE_USUARIO);
}

function rolActual() {
    return sesion ? sesion.role : "visitante";
}

/* ===================== MATRIZ DE ROLES Y PERMISOS =====================
   Es la misma matriz de docs/roles-y-permisos.md.
   true = permitido · false = no permitido · "propias" = solo sobre lo que le pertenece.
   OJO: esta matriz solo adapta la interfaz (C3). La seguridad real la aplica el
   servidor con protect (JWT) + restrictTo (rol) + canManage (propiedad). */

const MATRIZ_PERMISOS = [
    { accion: "huertas:listar",    etiqueta: "Listar / consultar huertas (A1, A2)",          visitante: true,  usuario: true,      admin: true },
    { accion: "huertas:crear",     etiqueta: "Crear una huerta (A3)",                        visitante: false, usuario: true,      admin: true },
    { accion: "huertas:modificar", etiqueta: "Modificar una huerta (A4)",                    visitante: false, usuario: "propias", admin: true },
    { accion: "huertas:eliminar",  etiqueta: "Eliminar una huerta (A5)",                     visitante: false, usuario: "propias", admin: true },
    { accion: "huertas:mias",      etiqueta: "Ver «mis huertas» (C2)",                       visitante: false, usuario: true,      admin: true },
    { accion: "guias:listar",      etiqueta: "Listar / consultar guías (D1, D2)",            visitante: true,  usuario: true,      admin: true },
    { accion: "guias:gestionar",   etiqueta: "Crear / modificar / eliminar guías (D3–D5)",   visitante: false, usuario: false,     admin: true },
    { accion: "cuenta:acceso",     etiqueta: "Registrarse (B1) e iniciar sesión (B2)",       visitante: true,  usuario: true,      admin: true },
    { accion: "perfil:ver",        etiqueta: "Ver perfil y cerrar sesión (B3, B4)",          visitante: false, usuario: true,      admin: true },
    { accion: "foro:leer",         etiqueta: "Leer el foro (F3)",                            visitante: true,  usuario: true,      admin: true },
    { accion: "foro:publicar",     etiqueta: "Publicar hilos y responder en el foro (F3)",   visitante: false, usuario: true,      admin: true },
    { accion: "foro:moderar",      etiqueta: "Eliminar hilos del foro",                      visitante: false, usuario: false,     admin: true },
    { accion: "admin:panel",       etiqueta: "Panel administrativo: estadísticas, usuarios y roles (E1–E4)", visitante: false, usuario: false, admin: true }
];

function idPropietario(huerta) {
    const p = huerta && huerta.propietario;
    return p && typeof p === "object" ? p._id : p;
}

// ¿Puede el rol actual realizar la acción? Con "recurso" se comprueba la propiedad (C2)
function puede(accion, recurso) {
    const fila = MATRIZ_PERMISOS.find(f => f.accion === accion);
    if (!fila) return false;
    const regla = fila[rolActual()];
    if (regla === true) return true;
    if (regla === "propias") {
        if (!recurso) return true; // sin recurso concreto: "puede, sobre lo suyo"
        return !!sesion && idPropietario(recurso) === sesion.id;
    }
    return false;
}

// Muestra/oculta elementos según la matriz: data-permiso="huertas:crear" · data-solo-visitante
function aplicarPermisosUI() {
    document.querySelectorAll("[data-permiso]").forEach(el => {
        el.classList.toggle("oculto", !puede(el.dataset.permiso));
    });
    document.querySelectorAll("[data-solo-visitante]").forEach(el => {
        el.classList.toggle("oculto", !!sesion);
    });
}

function renderizarMatriz() {
    const cont = document.getElementById("matriz-permisos");
    if (!cont) return;

    const rol = rolActual();
    const celda = (v) => {
        if (v === true) return '<span aria-hidden="true">✅</span> Sí';
        if (v === "propias") return '<span aria-hidden="true">🔸</span> Solo las suyas';
        return '<span aria-hidden="true">❌</span> No';
    };
    const cabecera = (r, nombre) => `<th scope="col">${nombre}${rol === r ? " (tu rol)" : ""}</th>`;

    cont.innerHTML = `
        <div class="tabla-envoltura" role="region" aria-label="Matriz de roles y permisos" tabindex="0">
            <table class="tabla">
                <caption class="solo-lectores">Matriz de roles y permisos</caption>
                <thead><tr><th scope="col">Operación</th>${cabecera("visitante", "Visitante")}${cabecera("usuario", "Usuario")}${cabecera("admin", "Admin")}</tr></thead>
                <tbody>
                    ${MATRIZ_PERMISOS.map(f => `
                        <tr>
                            <th scope="row">${escaparHTML(f.etiqueta)}</th>
                            <td>${celda(f.visitante)}</td><td>${celda(f.usuario)}</td><td>${celda(f.admin)}</td>
                        </tr>`).join("")}
                </tbody>
            </table>
        </div>`;
}

/* ===================== CLIENTE HTTP ===================== */

class ErrorApi extends Error {
    constructor(mensaje, status = 0, detalles = []) {
        super(mensaje);
        this.status = status;
        this.detalles = detalles;
    }
}

// Todas las llamadas a la API pasan por aquí: añade el JWT, interpreta los errores
// y cierra la sesión si el servidor responde 401 (token vencido o inválido).
async function api(ruta, { method = "GET", cuerpo, auth = true } = {}) {
    const headers = {};
    if (cuerpo !== undefined) headers["Content-Type"] = "application/json";
    if (auth && token) headers["Authorization"] = `Bearer ${token}`;

    let respuesta;
    try {
        respuesta = await fetch(API_BASE + ruta, {
            method,
            headers,
            body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined
        });
    } catch (error) {
        throw new ErrorApi("No se pudo conectar con el servidor. Comprueba que la API esté encendida e inténtalo de nuevo.", 0);
    }

    let datos = null;
    try { datos = await respuesta.json(); } catch (error) { /* respuesta sin JSON */ }

    if (!respuesta.ok || !datos || datos.ok === false) {
        if (respuesta.status === 401 && auth && token) sesionExpirada();
        throw new ErrorApi(
            (datos && datos.mensaje) || `El servidor respondió con el error ${respuesta.status}.`,
            respuesta.status,
            (datos && datos.detalles) || []
        );
    }
    return datos;
}

function sesionExpirada() {
    limpiarSesion();
    if (pagina === "proyecto") {
        window.location.replace("index.html?login=1");
        return;
    }
    actualizarUISesion();
    cargarPagina();
    anunciar("Tu sesión expiró. Inicia sesión de nuevo.");
}

/* ===================== VALIDACIÓN (CLIENTE) =====================
   Reglas idénticas a las de express-validator en backend/src/routes.
   El cliente valida para dar respuesta rápida; el servidor SIEMPRE vuelve a validar. */

const TIPOS_HUERTA = ["comunitaria", "escolar", "familiar", "institucional"];
const CATEGORIAS_FORO = ["Compostaje", "Control de Plagas", "Siembra Urbana", "Riego", "General"];

const entre = (texto, min, max) => texto.length >= min && texto.length <= max;

function validarRegistro(d) {
    const e = [];
    if (!entre(d.nombres, 2, 60)) e.push({ id: "registro-nombres", mensaje: "Los nombres deben tener entre 2 y 60 caracteres." });
    if (!entre(d.apellidos, 2, 60)) e.push({ id: "registro-apellidos", mensaje: "Los apellidos deben tener entre 2 y 60 caracteres." });
    if (!/^[a-z0-9_.-]{3,30}$/.test(d.username)) e.push({ id: "registro-usuario", mensaje: "El usuario debe tener 3-30 caracteres (letras, números, punto, guion y guion bajo; sin espacios ni tildes)." });
    if (!/^\S+@\S+\.\S+$/.test(d.email)) e.push({ id: "registro-correo", mensaje: "Escribe un correo válido, por ejemplo nombre@correo.com." });
    if (!entre(d.password, 8, 72)) e.push({ id: "registro-clave", mensaje: "La contraseña debe tener entre 8 y 72 caracteres." });
    else if (!/[A-Za-z]/.test(d.password)) e.push({ id: "registro-clave", mensaje: "La contraseña debe incluir letras." });
    else if (!/\d/.test(d.password)) e.push({ id: "registro-clave", mensaje: "La contraseña debe incluir números." });
    return e;
}

function validarHuerta(d) {
    const e = [];
    if (!entre(d.nombre, 2, 100)) e.push({ id: "nombre", mensaje: "El nombre debe tener entre 2 y 100 caracteres." });
    if (!entre(d.ciudad, 1, 80)) e.push({ id: "ciudad", mensaje: "La ciudad es obligatoria (máximo 80 caracteres)." });
    if (d.barrio.length > 80) e.push({ id: "barrio", mensaje: "El barrio admite máximo 80 caracteres." });
    if (!TIPOS_HUERTA.includes(d.tipo)) e.push({ id: "tipo", mensaje: `El tipo debe ser: ${TIPOS_HUERTA.join(", ")}.` });
    if (d.cultivos.length > 30) e.push({ id: "cultivos", mensaje: "Indica máximo 30 cultivos." });
    else if (d.cultivos.some(c => c.length > 50)) e.push({ id: "cultivos", mensaje: "Cada cultivo debe tener máximo 50 caracteres." });
    if (d.areaM2 !== undefined && !(Number.isFinite(d.areaM2) && d.areaM2 >= 1)) e.push({ id: "area", mensaje: "El área debe ser un número mayor o igual a 1." });
    if (d.descripcion.length > 1000) e.push({ id: "descripcion", mensaje: "La descripción admite máximo 1000 caracteres." });
    return e;
}

function validarHilo(d) {
    const e = [];
    if (!entre(d.titulo, 3, 150)) e.push({ id: "hilo-titulo", mensaje: "El título debe tener entre 3 y 150 caracteres." });
    if (!entre(d.contenido, 5, 2000)) e.push({ id: "hilo-contenido", mensaje: "El mensaje debe tener entre 5 y 2000 caracteres." });
    if (!CATEGORIAS_FORO.includes(d.categoria)) e.push({ id: "hilo-categoria", mensaje: "Elige una categoría válida." });
    return e;
}

// Nombre del campo en la API -> id del input en cada formulario (para pintar los errores del servidor)
const CAMPOS_REGISTRO = { nombres: "registro-nombres", apellidos: "registro-apellidos", username: "registro-usuario", email: "registro-correo", password: "registro-clave" };
const CAMPOS_HUERTA = { nombre: "nombre", ciudad: "ciudad", barrio: "barrio", tipo: "tipo", cultivos: "cultivos", areaM2: "area", descripcion: "descripcion" };
const CAMPOS_HILO = { titulo: "hilo-titulo", contenido: "hilo-contenido", categoria: "hilo-categoria" };

/* ===================== ERRORES EN FORMULARIOS (accesibles) ===================== */

function elementoDe(error) {
    return error.el || (error.id ? document.getElementById(error.id) : null);
}

// Muestra uno o varios errores en el contenedor y los asocia a sus campos (WCAG 3.3.1 / 3.3.3)
function mostrarErrores(contenedor, errores) {
    const cont = typeof contenedor === "string" ? document.getElementById(contenedor) : contenedor;
    if (!cont) return;
    if (!cont.id) cont.id = `error-${Math.random().toString(36).slice(2, 8)}`;

    cont.innerHTML = errores.length === 1
        ? escaparHTML(errores[0].mensaje)
        : "Revisa estos campos:<br>" + errores.map(e => "• " + escaparHTML(e.mensaje)).join("<br>");
    cont.classList.remove("oculto");

    errores.forEach(e => {
        const campo = elementoDe(e);
        if (!campo) return;
        if (!("descOriginal" in campo.dataset)) campo.dataset.descOriginal = campo.getAttribute("aria-describedby") || "";
        campo.setAttribute("aria-invalid", "true");
        campo.setAttribute("aria-describedby", `${campo.dataset.descOriginal} ${cont.id}`.trim());
    });

    const primero = errores.map(elementoDe).find(Boolean);
    if (primero) primero.focus();
}

function ocultarErrores(contenedor) {
    const cont = typeof contenedor === "string" ? document.getElementById(contenedor) : contenedor;
    if (!cont) return;
    cont.classList.add("oculto");
    const form = cont.closest("form");
    if (!form) return;
    form.querySelectorAll("[aria-invalid]").forEach(campo => {
        campo.removeAttribute("aria-invalid");
        if ("descOriginal" in campo.dataset) {
            if (campo.dataset.descOriginal) campo.setAttribute("aria-describedby", campo.dataset.descOriginal);
            else campo.removeAttribute("aria-describedby");
        }
    });
}

// Traduce un error de la API (400/409/403...) a mensajes dentro del formulario
function mostrarErrorServidor(contenedor, err, mapaCampos = {}) {
    if (err.detalles && err.detalles.length) {
        const errores = err.detalles.map(d => ({
            id: mapaCampos[String(d.campo).replace(/\[\d+\]$/, "")],
            mensaje: d.mensaje
        }));
        mostrarErrores(contenedor, errores);
        return;
    }
    if (err.status === 409) {
        const campo = /username/i.test(err.message) ? "username" : /email/i.test(err.message) ? "email" : "";
        const mensaje = campo === "username"
            ? "Ese nombre de usuario ya está en uso. Prueba con otro."
            : campo === "email"
                ? "Ya existe una cuenta con ese correo. Si es tuya, usa «Iniciar sesión»."
                : err.message;
        mostrarErrores(contenedor, [{ id: mapaCampos[campo], mensaje }]);
        return;
    }
    mostrarErrores(contenedor, [{ mensaje: err.message }]);
}

/* ===================== ELEMENTOS COMUNES ===================== */

const pagina = document.body.dataset.pagina;

const authInvitado = document.getElementById("auth-invitado");
const authUsuario = document.getElementById("auth-usuario");
const nombreUsuarioSpan = document.getElementById("nombre-usuario");

const modalLogin = document.getElementById("modal-login");
const modalRegistro = document.getElementById("modal-registro");

const formulario = document.getElementById("form-huerta");
const contenedorHuertas = document.getElementById("contenedor-huertas");
const contenedorMisHuertas = document.getElementById("contenedor-mis-huertas");

/* ===================== HUERTAS (API) ===================== */

let listaHuertas = [];
let paginaHuertas = 1;
let totalPaginasHuertas = 1;
let huertaEnEdicion = null;

function crearTarjetaHuerta(huerta, nivel) {
    const ubicacion = [huerta.barrio, huerta.ciudad].filter(Boolean).join(", ");
    const propietario = huerta.propietario && typeof huerta.propietario === "object" ? huerta.propietario.username : "";
    const nombre = escaparHTML(huerta.nombre);

    const botones = [];
    if (puede("huertas:modificar", huerta)) {
        botones.push(`<button type="button" class="btn btn-fantasma" data-accion="editar-huerta" data-id="${escaparHTML(huerta._id)}" aria-label="Editar la huerta ${nombre}">Editar</button>`);
    }
    if (puede("huertas:eliminar", huerta)) {
        botones.push(`<button type="button" class="btn btn-fantasma btn-peligro" data-accion="eliminar-huerta" data-id="${escaparHTML(huerta._id)}" aria-label="Eliminar la huerta ${nombre}">Eliminar</button>`);
    }

    const tarjeta = document.createElement("article");
    tarjeta.className = "tarjeta-caso";
    tarjeta.innerHTML = `
        <${nivel} class="t-sub">${nombre}</${nivel}>
        <p>Ubicación: ${escaparHTML(ubicacion)}</p>
        <p>Tipo: ${escaparHTML(huerta.tipo)}${huerta.areaM2 ? ` · ${escaparHTML(huerta.areaM2)} m²` : ""}</p>
        ${huerta.cultivos && huerta.cultivos.length ? `<p>Cultivos: ${escaparHTML(huerta.cultivos.join(", "))}</p>` : ""}
        ${huerta.descripcion ? `<p>${escaparHTML(huerta.descripcion)}</p>` : ""}
        ${propietario ? `<p>Registrada por: ${escaparHTML(propietario)}</p>` : ""}
        ${botones.length ? `<div class="acciones-tarjeta">${botones.join("")}</div>` : ""}
    `;
    return tarjeta;
}

function renderizarHuertas() {
    if (!contenedorHuertas) return;
    contenedorHuertas.innerHTML = "";

    if (listaHuertas.length === 0) {
        contenedorHuertas.innerHTML = "<p>Aún no hay huertas registradas.</p>";
    } else {
        listaHuertas.forEach(h => contenedorHuertas.appendChild(crearTarjetaHuerta(h, "h2")));
    }

    const masBtn = document.getElementById("btn-mas-huertas");
    if (masBtn) masBtn.classList.toggle("oculto", paginaHuertas >= totalPaginasHuertas);
}

async function cargarHuertas(reiniciar = true) {
    if (!contenedorHuertas) return;
    if (reiniciar) { paginaHuertas = 1; listaHuertas = []; }

    try {
        const r = await api(`/huertas?page=${paginaHuertas}&limit=12`, { auth: false });
        listaHuertas = listaHuertas.concat(r.data);
        totalPaginasHuertas = r.paginacion.paginas;
        renderizarHuertas();
    } catch (err) {
        contenedorHuertas.innerHTML = `<p role="alert">${escaparHTML(err.message)}</p>`;
    }
}

async function cargarMisHuertas() {
    if (!contenedorMisHuertas) return;

    if (!puede("huertas:mias")) {
        contenedorMisHuertas.innerHTML = "<p>Inicia sesión para ver tus huertas registradas.</p>";
        return;
    }

    try {
        const r = await api("/huertas/mias");
        contenedorMisHuertas.innerHTML = "";
        if (r.data.length === 0) {
            contenedorMisHuertas.innerHTML = '<p>Todavía no has registrado ninguna huerta. <a href="huertas.html">Registra la primera</a>.</p>';
            return;
        }
        r.data.forEach(h => contenedorMisHuertas.appendChild(crearTarjetaHuerta(h, "h3")));
    } catch (err) {
        contenedorMisHuertas.innerHTML = `<p role="alert">${escaparHTML(err.message)}</p>`;
    }
}

function entrarEdicion(huerta) {
    huertaEnEdicion = huerta;
    document.getElementById("nombre").value = huerta.nombre || "";
    document.getElementById("ciudad").value = huerta.ciudad || "";
    document.getElementById("barrio").value = huerta.barrio || "";
    document.getElementById("tipo").value = huerta.tipo || "comunitaria";
    document.getElementById("cultivos").value = (huerta.cultivos || []).join(", ");
    document.getElementById("area").value = huerta.areaM2 || "";
    document.getElementById("descripcion").value = huerta.descripcion || "";

    document.getElementById("titulo-form-huerta").textContent = "Editar huerta";
    document.getElementById("btn-guardar-huerta").textContent = "Guardar cambios";
    document.getElementById("btn-cancelar-edicion").classList.remove("oculto");
    document.getElementById("estado-huerta").classList.add("oculto");
    ocultarErrores("error-huerta");

    formulario.scrollIntoView({ behavior: "smooth", block: "start" });
    document.getElementById("nombre").focus();
}

function salirEdicion() {
    huertaEnEdicion = null;
    formulario.reset();
    document.getElementById("titulo-form-huerta").textContent = "Registrar una huerta";
    document.getElementById("btn-guardar-huerta").textContent = "Registrar huerta";
    document.getElementById("btn-cancelar-edicion").classList.add("oculto");
    ocultarErrores("error-huerta");
}

function leerFormularioHuerta() {
    const datos = {
        nombre: valor("nombre").trim(),
        descripcion: valor("descripcion").trim(),
        ciudad: valor("ciudad").trim(),
        barrio: valor("barrio").trim(),
        tipo: valor("tipo"),
        cultivos: valor("cultivos").split(",").map(c => c.trim()).filter(Boolean)
    };
    const area = valor("area").trim();
    if (area !== "") datos.areaM2 = Number(area);
    return datos;
}

if (formulario) {
    document.getElementById("btn-cancelar-edicion").addEventListener("click", salirEdicion);

    formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        ocultarErrores("error-huerta");

        // 1) Validación en el cliente
        const datos = leerFormularioHuerta();
        const errores = validarHuerta(datos);
        if (errores.length) {
            mostrarErrores("error-huerta", errores);
            return;
        }

        // 2) El servidor valida de nuevo y decide si tienes permiso (401 / 403)
        const boton = document.getElementById("btn-guardar-huerta");
        boton.disabled = true;
        try {
            const editando = huertaEnEdicion;
            const r = editando
                ? await api(`/huertas/${encodeURIComponent(editando._id)}`, { method: "PUT", cuerpo: datos })
                : await api("/huertas", { method: "POST", cuerpo: datos });

            salirEdicion();
            const estado = document.getElementById("estado-huerta");
            estado.textContent = editando
                ? `La huerta "${r.data.nombre}" se actualizó correctamente.`
                : `La huerta "${r.data.nombre}" se registró correctamente.`;
            estado.classList.remove("oculto");
            await cargarHuertas();
            document.getElementById("nombre").focus();
        } catch (err) {
            mostrarErrorServidor("error-huerta", err, CAMPOS_HUERTA);
        } finally {
            boton.disabled = false;
        }
    });
}

async function eliminarHuerta(id) {
    const huerta = listaHuertas.find(h => h._id === id) || { nombre: "esta huerta" };
    if (!window.confirm(`¿Eliminar la huerta "${huerta.nombre}"? Esta acción no se puede deshacer.`)) return;

    try {
        await api(`/huertas/${encodeURIComponent(id)}`, { method: "DELETE" });
        anunciar("Huerta eliminada.");
        if (huertaEnEdicion && huertaEnEdicion._id === id) salirEdicion();
        await Promise.all([cargarHuertas(), cargarMisHuertas()]);
    } catch (err) {
        anunciar(err.message);
        window.alert(err.message);
    }
}

// Permite llegar desde "Mi proyecto" con huertas.html?editar=<id>
async function abrirEdicionDesdeURL() {
    const id = new URLSearchParams(location.search).get("editar");
    if (!id || !formulario || !sesion) return;

    history.replaceState(null, "", location.pathname);
    try {
        const r = await api(`/huertas/${encodeURIComponent(id)}`, { auth: false });
        if (puede("huertas:modificar", r.data)) {
            entrarEdicion(r.data);
        } else {
            anunciar("No tienes permiso para editar esa huerta.");
        }
    } catch (err) {
        anunciar(err.message);
    }
}

const botonMasHuertas = document.getElementById("btn-mas-huertas");
if (botonMasHuertas) {
    botonMasHuertas.addEventListener("click", () => {
        paginaHuertas += 1;
        cargarHuertas(false);
    });
}

/* ===================== PANEL ADMINISTRATIVO (solo admin) ===================== */

const ETIQUETA_ROL = { visitante: "Visitante", usuario: "Usuario", admin: "Administrador" };

async function cargarPanelAdmin() {
    const cont = document.getElementById("admin-usuarios");
    if (!cont || !puede("admin:panel")) return;

    try {
        const [stats, usuarios] = await Promise.all([api("/admin/stats"), api("/admin/users?limit=50")]);

        const s = stats.data;
        document.getElementById("admin-stats").innerHTML = `
            <p><strong>${escaparHTML(s.usuarios)}</strong> usuarios (${escaparHTML(s.admins)} admin)</p>
            <p><strong>${escaparHTML(s.huertas)}</strong> huertas</p>
            <p><strong>${escaparHTML(s.guias)}</strong> guías</p>`;

        cont.innerHTML = usuarios.data.map(u => {
            const esYo = sesion && u._id === sesion.id;
            const opciones = ["usuario", "admin"].map(r => `<option value="${r}" ${u.role === r ? "selected" : ""}>${ETIQUETA_ROL[r]}</option>`).join("");
            return `
                <tr>
                    <th scope="row">${escaparHTML(u.nombres)} ${escaparHTML(u.apellidos)}</th>
                    <td>${escaparHTML(u.username)}</td>
                    <td>${escaparHTML(u.email)}</td>
                    <td><select data-cambio="rol" data-id="${escaparHTML(u._id)}" aria-label="Rol de ${escaparHTML(u.username)}" ${esYo ? "disabled" : ""}>${opciones}</select></td>
                    <td>${esYo ? '<span class="ayuda">Tu cuenta</span>' : `<button type="button" class="btn btn-fantasma btn-peligro" data-accion="eliminar-usuario" data-id="${escaparHTML(u._id)}" data-nombre="${escaparHTML(u.username)}" aria-label="Eliminar al usuario ${escaparHTML(u.username)}">Eliminar</button>`}</td>
                </tr>`;
        }).join("");
    } catch (err) {
        cont.innerHTML = `<tr><td colspan="5" role="alert">${escaparHTML(err.message)}</td></tr>`;
    }
}

function avisoAdmin(mensaje, esError) {
    const aviso = document.getElementById("admin-estado");
    if (!aviso) return;
    aviso.textContent = mensaje;
    aviso.className = esError ? "form-error" : "form-ok";
}

/* ===================== SUBPESTAÑAS (Mi proyecto) ===================== */

const subtabs = document.querySelectorAll(".subtab");
const paneles = document.querySelectorAll(".panel");

function activarPanel(idPanel) {
    if (!document.getElementById(idPanel)) return;

    subtabs.forEach(s => {
        const activa = s.dataset.panel === idPanel;
        s.classList.toggle("subtab-activa", activa);
        if (activa) {
            s.setAttribute("aria-current", "true");
        } else {
            s.removeAttribute("aria-current");
        }
    });
    paneles.forEach(p => p.classList.toggle("panel-activo", p.id === idPanel));
}

subtabs.forEach(subtab => {
    subtab.addEventListener("click", (evento) => {
        evento.preventDefault();
        activarPanel(subtab.dataset.panel);
        history.replaceState(null, "", subtab.getAttribute("href"));
    });
});

function panelDesdeHash() {
    const enlace = document.querySelector(`.subtab[href="${location.hash}"]`);
    // Una pestaña oculta por la matriz de permisos (p. ej. Administración) no se abre por URL
    if (enlace && !enlace.classList.contains("oculto")) activarPanel(enlace.dataset.panel);
}

/* ===================== MODALES ===================== */

let elementoPrevio = null;

const SELECTOR_FOCO = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

function modalAbierto() {
    return [modalLogin, modalRegistro].find(m => !m.classList.contains("oculto")) || null;
}

function abrirModal(modal) {
    elementoPrevio = document.activeElement;
    modal.classList.remove("oculto");

    // El foco pasa al primer campo del diálogo
    const primero = modal.querySelector("input");
    if (primero) primero.focus();
}

function cerrarModal(modal) {
    if (modal.classList.contains("oculto")) return;
    modal.classList.add("oculto");

    // Limpia errores y devuelve el foco a quien abrió el diálogo
    modal.querySelectorAll(".form-error").forEach(e => ocultarErrores(e));

    // Si el elemento que abrió el diálogo ya no se ve (p. ej. el botón de login
    // tras iniciar sesión), el foco va al contenido principal
    if (elementoPrevio && elementoPrevio.offsetParent !== null) {
        elementoPrevio.focus();
    } else {
        const principal = document.getElementById("contenido-principal");
        if (principal) principal.focus();
    }
    elementoPrevio = null;
}

document.getElementById("btn-abrir-login").addEventListener("click", () => abrirModal(modalLogin));
document.getElementById("btn-abrir-registro").addEventListener("click", () => abrirModal(modalRegistro));

document.querySelectorAll("[data-cerrar]").forEach(boton => {
    boton.addEventListener("click", () => {
        cerrarModal(document.getElementById(boton.dataset.cerrar));
    });
});

[modalLogin, modalRegistro].forEach(modal => {
    modal.addEventListener("click", (evento) => {
        if (evento.target === modal) cerrarModal(modal);
    });
});

document.addEventListener("keydown", (evento) => {
    const modal = modalAbierto();
    if (!modal) return;

    // Esc cierra el diálogo (así el foco nunca queda atrapado)
    if (evento.key === "Escape") {
        cerrarModal(modal);
        return;
    }

    // Tab queda dentro del diálogo mientras está abierto
    if (evento.key === "Tab") {
        const focables = Array.from(modal.querySelectorAll(SELECTOR_FOCO))
            .filter(el => el.offsetParent !== null);
        const primero = focables[0];
        const ultimo = focables[focables.length - 1];

        if (evento.shiftKey && document.activeElement === primero) {
            evento.preventDefault();
            ultimo.focus();
        } else if (!evento.shiftKey && document.activeElement === ultimo) {
            evento.preventDefault();
            primero.focus();
        }
    }
});

/* ===================== SESIÓN: INTERFAZ Y FORMULARIOS ===================== */

function actualizarUISesion() {
    if (sesion) {
        authInvitado.classList.add("oculto");
        authUsuario.classList.remove("oculto");
        nombreUsuarioSpan.textContent = sesion.usuario;

        const insignia = document.getElementById("rol-usuario");
        if (insignia) {
            insignia.textContent = ETIQUETA_ROL[sesion.role] || sesion.role;
            insignia.classList.toggle("oculto", sesion.role !== "admin");
        }

        const nombreCompleto = document.getElementById("info-nombre-completo");
        if (nombreCompleto) {
            nombreCompleto.textContent = `${sesion.nombres} ${sesion.apellidos}`;
            document.getElementById("info-usuario").textContent = sesion.usuario;
            document.getElementById("info-correo").textContent = sesion.correo;
            document.getElementById("info-rol").textContent = ETIQUETA_ROL[sesion.role] || sesion.role;
        }
    } else {
        authUsuario.classList.add("oculto");
        authInvitado.classList.remove("oculto");
    }

    aplicarPermisosUI();
    renderizarMatriz();
}

// Carga los datos propios de cada página (se repite al iniciar/cerrar sesión)
function cargarPagina() {
    if (pagina === "huertas") cargarHuertas();
    if (pagina === "proyecto") { cargarMisHuertas(); cargarPanelAdmin(); }
    if (pagina === "foro") cargarHilosForo();
}

function iniciarSesion(nuevoToken, usuarioApi) {
    guardarSesion(nuevoToken, usuarioApi);
    actualizarUISesion();
    cargarPagina();
    anunciar(`Sesión iniciada como ${sesion.usuario}.`);
}

async function cerrarSesion() {
    // Avisa al servidor (B4); como el JWT no tiene estado, el cliente borra el token pase lo que pase
    try { await api("/auth/logout", { method: "POST" }); } catch (error) { /* se cierra igual */ }
    limpiarSesion();

    // "Mi proyecto" es privado: si estás ahí, vuelves al inicio
    if (pagina === "proyecto") {
        window.location.href = "index.html";
        return;
    }
    actualizarUISesion();
    cargarPagina();
    anunciar("Sesión cerrada.");
    document.getElementById("btn-abrir-login").focus();
}

document.getElementById("form-login").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const form = evento.target;
    ocultarErrores("error-login");

    const identificador = valor("login-identificador").trim();
    const clave = valor("login-clave");

    const errores = [];
    if (!identificador) errores.push({ id: "login-identificador", mensaje: "Indica tu usuario o correo." });
    if (!clave) errores.push({ id: "login-clave", mensaje: "Indica tu contraseña." });
    if (errores.length) {
        mostrarErrores("error-login", errores);
        return;
    }

    const boton = form.querySelector('button[type="submit"]');
    boton.disabled = true;
    try {
        const r = await api("/auth/login", { method: "POST", cuerpo: { identificador, password: clave }, auth: false });
        iniciarSesion(r.data.token, r.data.user);
        cerrarModal(modalLogin);
        form.reset();
    } catch (err) {
        if (err.status === 401) {
            // El servidor no dice cuál de los dos datos falló (así no revela qué cuentas existen)
            mostrarErrores("error-login", [{ id: "login-clave", mensaje: "El usuario o correo, o la contraseña, no son correctos. Revisa los datos e inténtalo de nuevo; la contraseña distingue mayúsculas y minúsculas." }]);
        } else {
            mostrarErrorServidor("error-login", err);
        }
    } finally {
        boton.disabled = false;
    }
});

document.getElementById("form-registro").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const form = evento.target;
    ocultarErrores("error-registro");

    const datos = {
        nombres: valor("registro-nombres").trim(),
        apellidos: valor("registro-apellidos").trim(),
        username: valor("registro-usuario").trim().toLowerCase(),
        email: valor("registro-correo").trim().toLowerCase(),
        password: valor("registro-clave")
    };

    const errores = validarRegistro(datos);
    if (errores.length) {
        mostrarErrores("error-registro", errores);
        return;
    }

    const boton = form.querySelector('button[type="submit"]');
    boton.disabled = true;
    try {
        const r = await api("/auth/register", { method: "POST", cuerpo: datos, auth: false });
        iniciarSesion(r.data.token, r.data.user);
        cerrarModal(modalRegistro);
        form.reset();
    } catch (err) {
        mostrarErrorServidor("error-registro", err, CAMPOS_REGISTRO);
    } finally {
        boton.disabled = false;
    }
});

document.getElementById("btn-salir").addEventListener("click", cerrarSesion);

/* ===================== FORO (API autenticada) ===================== */

const listaHilos = document.getElementById("lista-hilos");
const formNuevoHilo = document.getElementById("form-nuevo-hilo");

async function cargarHilosForo() {
    if (!listaHilos) return;

    // Conserva los hilos que el usuario tenía desplegados al recargar la lista
    const abiertos = new Set(Array.from(listaHilos.querySelectorAll("details[open]")).map(d => d.dataset.id));

    try {
        const resultado = await api("/threads?limit=50", { auth: false });

        if (resultado.data.length === 0) {
            listaHilos.innerHTML = "<p>Aún no hay hilos publicados. ¡Sé el primero en abrir un tema!</p>";
            return;
        }

        listaHilos.innerHTML = "";

        resultado.data.forEach(hilo => {
            const fecha = new Date(hilo.fechaCreacion).toLocaleDateString("es-CO", {
                year: "numeric", month: "short", day: "numeric"
            });
            const respuestas = hilo.respuestas || [];
            const titulo = escaparHTML(hilo.titulo);

            const articulo = document.createElement("article");
            articulo.className = "hilo tarjeta-caso";
            articulo.style.marginBottom = "1.5rem";

            const respuestasHTML = respuestas.map(r => `
                <div style="padding: 0.6rem 0.9rem; margin-top: 0.5rem; border-left: 3px solid currentColor; opacity: 0.9;">
                    <p style="margin: 0;"><strong>${escaparHTML(r.autor)}:</strong> ${escaparHTML(r.mensaje)}</p>
                </div>
            `).join("");

            const formRespuesta = puede("foro:publicar") ? `
                <form class="form-respuesta" data-id="${escaparHTML(hilo._id)}" novalidate style="margin-top: 1rem; display: flex; flex-direction: column; gap: 0.5rem;">
                    <input type="text" name="mensaje" aria-label="Tu respuesta al hilo ${titulo}" placeholder="Escribe una respuesta como ${escaparHTML(sesion ? sesion.usuario : "")}..." maxlength="1000">
                    <p class="form-error oculto" role="alert"></p>
                    <button type="submit" class="btn btn-fantasma" style="align-self: flex-start;">Responder</button>
                </form>`
                : `<p style="margin-top: 1rem; font-size: 0.9rem;">Inicia sesión para responder.</p>`;

            const botonEliminar = puede("foro:moderar")
                ? `<button type="button" class="btn btn-fantasma btn-peligro" data-accion="eliminar-hilo" data-id="${escaparHTML(hilo._id)}" aria-label="Eliminar el hilo ${titulo}">Eliminar hilo</button>`
                : "";

            articulo.innerHTML = `
                <small style="font-weight: 700; text-transform: uppercase;"><span aria-hidden="true">🌱</span> ${escaparHTML(hilo.categoria)}</small>
                <h2 class="t-sub" style="margin-top: 0.3rem;">${titulo}</h2>
                <p style="font-size: 0.9rem; opacity: 0.8;">Publicado por <strong>${escaparHTML(hilo.autor)}</strong> · ${fecha} · ${respuestas.length} respuestas</p>
                <p style="margin: 0.8rem 0;">${escaparHTML(hilo.contenido)}</p>

                <details data-id="${escaparHTML(hilo._id)}" style="margin-top: 1rem;" ${abiertos.has(hilo._id) ? "open" : ""}>
                    <summary style="cursor: pointer; font-weight: 600;"><span aria-hidden="true">💬</span> Ver respuestas (${respuestas.length})</summary>
                    <div style="margin-top: 0.8rem;">
                        ${respuestasHTML || "<p style='font-size: 0.9rem;'>Sin respuestas todavía.</p>"}
                        ${formRespuesta}
                    </div>
                </details>
                ${botonEliminar ? `<div class="acciones-tarjeta">${botonEliminar}</div>` : ""}
            `;

            listaHilos.appendChild(articulo);
        });
    } catch (error) {
        listaHilos.innerHTML = `<p role="alert">${escaparHTML(error.message)}</p>`;
    }
}

if (listaHilos) {
    // Un solo "submit" para todas las respuestas (los formularios se vuelven a crear al recargar)
    listaHilos.addEventListener("submit", async (e) => {
        const form = e.target.closest(".form-respuesta");
        if (!form) return;
        e.preventDefault();

        const contenedorError = form.querySelector(".form-error");
        ocultarErrores(contenedorError);

        const campo = form.elements["mensaje"];
        const mensaje = campo.value.trim();
        if (!entre(mensaje, 1, 1000)) {
            mostrarErrores(contenedorError, [{ el: campo, mensaje: "La respuesta debe tener entre 1 y 1000 caracteres." }]);
            return;
        }

        try {
            await api(`/threads/${encodeURIComponent(form.dataset.id)}/replies`, { method: "POST", cuerpo: { mensaje } });
            anunciar("Respuesta publicada correctamente.");
            await cargarHilosForo();
        } catch (err) {
            mostrarErrorServidor(contenedorError, err, { mensaje: undefined });
        }
    });
}

if (formNuevoHilo) {
    formNuevoHilo.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        ocultarErrores("error-hilo");

        const nuevoHilo = {
            titulo: valor("hilo-titulo").trim(),
            categoria: valor("hilo-categoria"),
            contenido: valor("hilo-contenido").trim()
        };

        const errores = validarHilo(nuevoHilo);
        if (errores.length) {
            mostrarErrores("error-hilo", errores);
            return;
        }

        try {
            // El autor NO se envía: el servidor lo toma del token
            await api("/threads", { method: "POST", cuerpo: nuevoHilo });
            formNuevoHilo.reset();
            anunciar("Hilo publicado exitosamente en la comunidad.");
            await cargarHilosForo();
        } catch (err) {
            mostrarErrorServidor("error-hilo", err, CAMPOS_HILO);
        }
    });
}

/* ===================== ACCIONES POR DELEGACIÓN (editar / eliminar / abrir login) ===================== */

document.addEventListener("click", async (evento) => {
    const apertura = evento.target.closest("[data-abrir-modal]");
    if (apertura) {
        abrirModal(document.getElementById(apertura.dataset.abrirModal));
        return;
    }

    const boton = evento.target.closest("[data-accion]");
    if (!boton) return;
    const { accion, id } = boton.dataset;

    if (accion === "editar-huerta") {
        if (pagina === "huertas") {
            const huerta = listaHuertas.find(h => h._id === id);
            if (huerta) entrarEdicion(huerta);
        } else {
            window.location.href = `huertas.html?editar=${encodeURIComponent(id)}`;
        }
    }

    if (accion === "eliminar-huerta") {
        await eliminarHuerta(id);
    }

    if (accion === "eliminar-hilo") {
        if (!window.confirm("¿Eliminar este hilo y todas sus respuestas?")) return;
        try {
            await api(`/threads/${encodeURIComponent(id)}`, { method: "DELETE" });
            anunciar("Hilo eliminado.");
            await cargarHilosForo();
        } catch (err) {
            window.alert(err.message);
        }
    }

    if (accion === "eliminar-usuario") {
        if (!window.confirm(`¿Eliminar al usuario "${boton.dataset.nombre}" y todas sus huertas? Esta acción no se puede deshacer.`)) return;
        try {
            await api(`/admin/users/${encodeURIComponent(id)}`, { method: "DELETE" });
            avisoAdmin("Usuario eliminado.", false);
            await cargarPanelAdmin();
        } catch (err) {
            avisoAdmin(err.message, true);
        }
    }
});

document.addEventListener("change", async (evento) => {
    const select = evento.target.closest('select[data-cambio="rol"]');
    if (!select) return;

    try {
        await api(`/admin/users/${encodeURIComponent(select.dataset.id)}/role`, { method: "PATCH", cuerpo: { role: select.value } });
        avisoAdmin("Rol actualizado.", false);
    } catch (err) {
        avisoAdmin(err.message, true);
    }
    await cargarPanelAdmin();
});

/* ===================== INICIO DE PÁGINA ===================== */

// Si cierras o inicias sesión en otra pestaña, esta se sincroniza
window.addEventListener("storage", (e) => {
    if (e.key !== CLAVE_TOKEN && e.key !== CLAVE_USUARIO) return;
    token = localStorage.getItem(CLAVE_TOKEN);
    sesion = token ? leerLS(CLAVE_USUARIO, null) : null;
    if (!sesion) token = null;

    if (pagina === "proyecto" && !sesion) {
        window.location.replace("index.html?login=1");
        return;
    }
    actualizarUISesion();
    cargarPagina();
});

// Pregunta al servidor quién es el dueño del token: refresca el rol o cierra la sesión si venció
async function validarSesionConServidor() {
    if (!token) return;
    try {
        const r = await api("/auth/me");
        guardarSesion(token, r.data);
        actualizarUISesion();
    } catch (err) {
        // 401: api() ya cerró la sesión. Si el servidor está caído se conserva la sesión guardada.
    }
}

async function iniciarPagina() {
    actualizarUISesion();

    // "Mi proyecto" solo para usuarios con sesión: si no hay, vuelve al inicio con el login abierto
    if (pagina === "proyecto") {
        if (!sesion) {
            window.location.replace("index.html?login=1");
            return;
        }
        panelDesdeHash();
        window.addEventListener("hashchange", panelDesdeHash);
    }

    await validarSesionConServidor();
    if (pagina === "proyecto" && !sesion) return; // la redirección ya está en curso

    panelDesdeHash();
    cargarPagina();
    abrirEdicionDesdeURL();

    // Permite abrir el login desde otra página (?login=1)
    if (new URLSearchParams(location.search).get("login") === "1" && !sesion) {
        abrirModal(modalLogin);
        history.replaceState(null, "", location.pathname);
    }
}

iniciarPagina();
