// Panel del dueño: lee y guarda ocupadas.json en el repositorio con la clave que el dueño pega en su celular.
// El archivo es público: aquí van solo fechas, nunca nombres ni teléfonos de clientes.
const $ = id => document.getElementById(id);
const API = "https://api.github.com/repos/Villalosmelos/villalosmelos.github.io/contents/ocupadas.json";
const hoy = iso(new Date());
let clave = localStorage.getItem("clave-panel") || "", sha = "", guardadas = new Map(), marcadas = new Map(), ocupado = false, pincel = HAB;
const EXPLICA = { 4: "Para un Day Pass confirmado, privacidad total o las 4 habitaciones. Cierra el día completo.", 0: "Deja el día disponible para todo." };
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
  sha = d.sha; guardadas = leerOcupadas(JSON.parse(atob(d.content.replace(/\s/g, ""))));
}
const cambiadas = () => [...new Set([...guardadas.keys(), ...marcadas.keys()])].filter(d => (guardadas.get(d) || 0) !== (marcadas.get(d) || 0));

function pintar() {
  document.querySelectorAll("[data-n]").forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.n) === pincel));
  $("explica").textContent = EXPLICA[pincel] || `${pincel === 1 ? "1 habitación rentada" : pincel + " habitaciones rentadas"} esa noche. ${HAB - pincel === 1 ? "Queda 1" : "Quedan " + (HAB - pincel)} para otros clientes y el Day Pass sigue disponible. Si pagaron privacidad total, marca «Todo ocupado».`;
  $("mes").textContent = mes.toLocaleDateString("es-DO", { month: "long", year: "numeric" });
  $("antes").disabled = iso(mes) <= hoy;
  const foco = document.activeElement?.dataset?.dia;
  $("dias").replaceChildren();
  const cuantos = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  for (let i = 1; i <= cuantos; i++) {
    const d = iso(new Date(mes.getFullYear(), mes.getMonth(), i)), b = document.createElement("button"), n = marcadas.get(d) || 0;
    b.type = "button"; b.textContent = i; b.dataset.dia = d; b.disabled = d < hoy || ocupado;
    if (i === 1) b.style.gridColumnStart = (mes.getDay() + 6) % 7 + 1;
    if (n && d >= hoy) b.className = n >= HAB ? "ocupado" : "pocas";
    if (n && n < HAB && d >= hoy) { const s = document.createElement("small"); s.textContent = n + " hab"; b.append(s); }
    b.setAttribute("aria-label", deIso(d).toLocaleDateString("es-DO", { weekday: "long", day: "numeric", month: "long" }) + (n >= HAB ? ", todo ocupado" : n ? `, ${n} habitaciones rentadas` : ", libre"));
    b.onclick = () => { pincel === 0 || n === pincel ? marcadas.delete(d) : marcadas.set(d, pincel); $("estado").textContent = ""; pintar(); };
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
  try { await leer(); marcadas = new Map(guardadas); localStorage.setItem("clave-panel", clave); $("clave").value = ""; $("estado").textContent = ""; mostrar(true); }
  catch (e) { if (e.codigo === 401) { localStorage.removeItem("clave-panel"); clave = ""; } $("estado").textContent = e.message; mostrar(false); }
}
async function guardar() {
  ocupado = true; pintar(); $("estado").textContent = "Guardando…";
  // Se guardan los cambios hechos aquí sobre lo último que haya en GitHub, para no pisar otro celular.
  const cambios = cambiadas().map(d => [d, marcadas.get(d) || 0]);
  try {
    for (let intento = 0; ; intento++) {
      await leer();
      const nuevas = new Map([...guardadas].filter(([d]) => d >= hoy));
      for (const [d, n] of cambios) if (d >= hoy) nuevas.set(d, n);
      const lista = escribirOcupadas(nuevas);
      try {
        const r = await pedir({ method: "PUT", body: JSON.stringify({ message: "Actualizar fechas ocupadas", branch: "main", sha, content: btoa(JSON.stringify(lista) + "\n") }) });
        sha = r.content.sha; guardadas = leerOcupadas(lista); marcadas = leerOcupadas(lista); break;
      } catch (e) { if (e.codigo !== 409 || intento) throw e; }
    }
    $("estado").textContent = "Guardado. Los clientes lo verán en uno o dos minutos.";
  } catch (e) { $("estado").textContent = "No se guardó. " + e.message; }
  ocupado = false; pintar();
}
$("entrar").onsubmit = e => { e.preventDefault(); clave = $("clave").value.trim(); abrir(); };
document.querySelectorAll("[data-n]").forEach(b => b.onclick = () => { pincel = Number(b.dataset.n); pintar(); });
$("guardar").onclick = guardar;
$("salir").onclick = () => { localStorage.removeItem("clave-panel"); clave = ""; $("estado").textContent = ""; mostrar(false); };
$("antes").onclick = () => { mes = new Date(mes.getFullYear(), mes.getMonth() - 1, 1); pintar(); };
$("despues").onclick = () => { mes = new Date(mes.getFullYear(), mes.getMonth() + 1, 1); pintar(); };
clave ? abrir() : mostrar(false);
