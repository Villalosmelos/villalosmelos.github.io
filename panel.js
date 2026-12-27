// Panel del dueño: lee y guarda ocupadas.json en el repositorio con la clave que el dueño pega en su celular.
// El archivo es público: aquí van solo fechas, nunca nombres ni teléfonos de clientes.
const $ = id => document.getElementById(id);
const API = "https://api.github.com/repos/Villalosmelos/villalosmelos.github.io/contents/ocupadas.json";
const hoy = iso(new Date());
let clave = localStorage.getItem("clave-panel") || "", sha = "", guardadas = new Map(), marcadas = new Map(), ocupado = false, pincel = "4";
const EXPLICA = { 4: "Para privacidad total o las 4 habitaciones. Cierra el día completo.", D: "Day Pass rentado. Nadie más puede pedir Day Pass ese día, pero sí habitaciones para esa noche: entran de 8:00 a 9:00 p. m., cuando ya salió el grupo.", 0: "Deja el día disponible para todo." };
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
const cambiadas = () => [...new Set([...guardadas.keys(), ...marcadas.keys()])].filter(d => marca(guardadas.get(d)) !== marca(marcadas.get(d)));

// Day Pass y habitaciones se suman en el mismo día; tocar otra vez con la misma marca la quita.
function aplicar(d) {
  const v = marcadas.get(d) || { h: 0, p: false }, lleno = v.h >= HAB, h = lleno ? 0 : v.h;
  if (pincel === "0" || (pincel === "4" && lleno)) marcadas.delete(d);
  else if (pincel === "4") marcadas.set(d, { h: HAB, p: false });
  else if (pincel === "D") marcadas.set(d, { h, p: !v.p });
  else marcadas.set(d, { h: h === Number(pincel) ? 0 : Number(pincel), p: v.p });
}
function pintar() {
  document.querySelectorAll("[data-n]").forEach(b => b.setAttribute("aria-pressed", b.dataset.n === pincel));
  $("explica").textContent = EXPLICA[pincel] || `${pincel === "1" ? "1 habitación rentada" : pincel + " habitaciones rentadas"} esa noche. ${pincel === "3" ? "Queda 1" : "Quedan " + (HAB - pincel)} para otros clientes y el Day Pass sigue disponible. Si pagaron privacidad total, marca «Todo ocupado».`;
  $("mes").textContent = mes.toLocaleDateString("es-DO", { month: "long", year: "numeric" });
  $("antes").disabled = iso(mes) <= hoy;
  const foco = document.activeElement?.dataset?.dia;
  $("dias").replaceChildren();
  const cuantos = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  for (let i = 1; i <= cuantos; i++) {
    const d = iso(new Date(mes.getFullYear(), mes.getMonth(), i)), b = document.createElement("button"), v = marcadas.get(d), n = marca(v);
    b.type = "button"; b.textContent = i; b.dataset.dia = d; b.disabled = d < hoy || ocupado;
    if (i === 1) b.style.gridColumnStart = (mes.getDay() + 6) % 7 + 1;
    if (n && d >= hoy) b.className = n === "todo" ? "ocupado" : "pocas";
    if (n && n !== "todo" && d >= hoy) { const s = document.createElement("small"); s.textContent = v.p ? "pass" + (v.h ? "+" + v.h : "") : v.h + " hab"; b.append(s); }
    b.setAttribute("aria-label", deIso(d).toLocaleDateString("es-DO", { weekday: "long", day: "numeric", month: "long" }) + (n === "todo" ? ", todo ocupado" : n ? [v.p && ", Day Pass rentado", v.h && `, ${v.h} habitaciones rentadas`].filter(Boolean).join("") : ", libre"));
    b.onclick = () => { aplicar(d); $("estado").textContent = ""; pintar(); };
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
  const cambios = cambiadas().map(d => [d, marcadas.get(d) || { h: 0, p: false }]);
  try {
    for (let intento = 0; ; intento++) {
      await leer();
      const nuevas = new Map([...guardadas].filter(([d]) => d >= hoy));
      for (const [d, v] of cambios) if (d >= hoy) nuevas.set(d, v);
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
document.querySelectorAll("[data-n]").forEach(b => b.onclick = () => { pincel = b.dataset.n; pintar(); });
$("guardar").onclick = guardar;
$("salir").onclick = () => { localStorage.removeItem("clave-panel"); clave = ""; $("estado").textContent = ""; mostrar(false); };
$("antes").onclick = () => { mes = new Date(mes.getFullYear(), mes.getMonth() - 1, 1); pintar(); };
$("despues").onclick = () => { mes = new Date(mes.getFullYear(), mes.getMonth() + 1, 1); pintar(); };
clave ? abrir() : mostrar(false);
