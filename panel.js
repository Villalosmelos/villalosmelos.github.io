// Panel del dueño: lee y guarda ocupadas.json en el repositorio con la clave que el dueño pega en su celular.
// El archivo es público: aquí van solo fechas, nunca nombres ni teléfonos de clientes.
const $ = id => document.getElementById(id);
const API = "https://api.github.com/repos/Villalosmelos/villalosmelos.github.io/contents/ocupadas.json";
const hoy = iso(new Date());
let clave = localStorage.getItem("clave-panel") || "", sha = "", guardadas = new Set(), marcadas = new Set(), ocupado = false;
let mes = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

async function pedir(opciones = {}) {
  let r;
  try { r = await fetch(API + (opciones.method ? "" : "?ref=main"), { cache: "no-store", ...opciones, headers: { Authorization: "Bearer " + clave, Accept: "application/vnd.github+json" } }); }
  catch { throw new Error("No hay conexión. Prueba otra vez."); }
  if (r.ok) return r.json();
  const e = new Error({ 401: "La clave no sirve o ya venció.", 403: "La clave no tiene permiso para guardar.", 404: "La clave no tiene acceso a la villa.", 409: "Las fechas cambiaron en otro lado." }[r.status] || "GitHub no respondió bien. Prueba en un minuto.");
  e.codigo = r.status; throw e;
}
async function leer() {
  const d = await pedir();
  sha = d.sha; guardadas = new Set(JSON.parse(atob(d.content.replace(/\s/g, ""))));
}
const cambiadas = () => [...new Set([...guardadas, ...marcadas])].filter(d => guardadas.has(d) !== marcadas.has(d));

function pintar() {
  $("mes").textContent = mes.toLocaleDateString("es-DO", { month: "long", year: "numeric" });
  $("antes").disabled = iso(mes) <= hoy;
  const foco = document.activeElement?.dataset?.dia;
  $("dias").replaceChildren();
  const cuantos = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  for (let i = 1; i <= cuantos; i++) {
    const d = iso(new Date(mes.getFullYear(), mes.getMonth(), i)), b = document.createElement("button"), si = marcadas.has(d);
    b.type = "button"; b.textContent = i; b.dataset.dia = d; b.disabled = d < hoy || ocupado;
    if (i === 1) b.style.gridColumnStart = (mes.getDay() + 6) % 7 + 1;
    if (si && d >= hoy) b.className = "ocupado";
    b.setAttribute("aria-pressed", si);
    b.setAttribute("aria-label", deIso(d).toLocaleDateString("es-DO", { weekday: "long", day: "numeric", month: "long" }) + (si ? ", ocupado" : ", libre"));
    b.onclick = () => { si ? marcadas.delete(d) : marcadas.add(d); $("estado").textContent = ""; pintar(); };
    $("dias").append(b);
    if (d === foco) b.focus({ preventScroll: true });
  }
  const n = cambiadas().length;
  $("cambios").textContent = n ? `${n} ${n === 1 ? "cambio" : "cambios"} sin guardar` : "Todo guardado";
  $("guardar").disabled = !n || ocupado;
}
function mostrar(dentro) { $("entrar").hidden = dentro; $("panel").hidden = !dentro; if (dentro) pintar(); }

async function abrir() {
  $("estado").textContent = "Cargando…";
  try { await leer(); marcadas = new Set(guardadas); localStorage.setItem("clave-panel", clave); $("clave").value = ""; $("estado").textContent = ""; mostrar(true); }
  catch (e) { if (e.codigo === 401) { localStorage.removeItem("clave-panel"); clave = ""; } $("estado").textContent = e.message; mostrar(false); }
}
async function guardar() {
  ocupado = true; pintar(); $("estado").textContent = "Guardando…";
  // Se guardan los cambios hechos aquí sobre lo último que haya en GitHub, para no pisar otro celular.
  const cambios = cambiadas().map(d => [d, marcadas.has(d)]);
  try {
    for (let intento = 0; ; intento++) {
      await leer();
      const nuevas = new Set(guardadas);
      for (const [d, si] of cambios) si ? nuevas.add(d) : nuevas.delete(d);
      const lista = [...nuevas].filter(d => d >= hoy).sort();
      try {
        const r = await pedir({ method: "PUT", body: JSON.stringify({ message: "Actualizar fechas ocupadas", branch: "main", sha, content: btoa(JSON.stringify(lista) + "\n") }) });
        sha = r.content.sha; guardadas = new Set(lista); marcadas = new Set(lista); break;
      } catch (e) { if (e.codigo !== 409 || intento) throw e; }
    }
    $("estado").textContent = "Guardado. Los clientes lo verán en uno o dos minutos.";
  } catch (e) { $("estado").textContent = "No se guardó. " + e.message; }
  ocupado = false; pintar();
}
$("entrar").onsubmit = e => { e.preventDefault(); clave = $("clave").value.trim(); abrir(); };
$("guardar").onclick = guardar;
$("salir").onclick = () => { localStorage.removeItem("clave-panel"); clave = ""; $("estado").textContent = ""; mostrar(false); };
$("antes").onclick = () => { mes = new Date(mes.getFullYear(), mes.getMonth() - 1, 1); pintar(); };
$("despues").onclick = () => { mes = new Date(mes.getFullYear(), mes.getMonth() + 1, 1); pintar(); };
clave ? abrir() : mostrar(false);
