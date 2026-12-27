const $ = id => document.getElementById(id);
const hoy = iso(new Date());
const r = { tipo: "daypass", entrada: null, salida: null, habitaciones: 1, dias: 0, personas: 10, privacidad: false, espuma: false };
let mes = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
const larga = s => deIso(s).toLocaleDateString("es-DO", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const cantNoches = () => r.entrada && r.salida ? noches(r.entrada, r.salida) : 0;
const ocup = () => leerOcupadas(VILLA.ocupadas);
// Habitaciones que quedan en las fechas elegidas
const quedan = () => r.tipo === "noches" && r.entrada ? libresEnRango(r.entrada, r.salida || sumar(r.entrada, 1), ocup()) : TARIFA.maxHabitaciones;
// Con 1 a 3 habitaciones rentadas el Day Pass sigue abierto, y con un Day Pass se pueden rentar habitaciones esa noche.
// Si pagaron privacidad total, el día se marca como todo ocupado.
const sirve = (m, d) => libres(m, d) > 0 && !(r.tipo === "daypass" && conPase(m, d));
// Day Pass de otro grupo en un día intermedio de la estadía
function paseEnMedio() {
  if (r.tipo !== "noches" || !r.salida) return false;
  for (let d = sumar(r.entrada, 1), m = ocup(); d < r.salida; d = sumar(d, 1)) if (conPase(m, d)) return true;
  return false;
}
const conHuespedes = () => r.tipo === "daypass" && r.entrada && libres(ocup(), r.entrada) < TARIFA.maxHabitaciones;
const limites = () => ({
  habitaciones: [1, Math.max(1, quedan())],
  // Entran de noche, así que hay un día completo posible por cada noche: los de en medio y el último
  dias: [0, cantNoches()],
  personas: [1, r.tipo === "daypass" ? TARIFA.maxDayPass : r.habitaciones * TARIFA.porHabitacion],
});

function elegir(d) {
  $("aviso").textContent = "";
  if (r.tipo === "daypass") { r.entrada = d; r.salida = null; }
  else if (!r.entrada || r.salida || d <= r.entrada) { r.entrada = d; r.salida = null; }
  else if (libresEnRango(r.entrada, d, ocup()) > 0) { r.salida = d; r.dias = cantNoches() - 1; }
  else { r.entrada = d; r.salida = null; $("aviso").textContent = "Hay noches ocupadas entre esas fechas. Elige otra salida."; }
  pintar();
}

function calendario() {
  $("mes").textContent = mes.toLocaleDateString("es-DO", { month: "long", year: "numeric" });
  $("antes").disabled = iso(mes) <= hoy;
  const caja = $("dias"), foco = document.activeElement?.dataset?.dia;
  caja.replaceChildren();
  const m = ocup();
  $("ley-texto").textContent = r.tipo === "daypass" ? "Hay huéspedes ese día" : "Quedan pocas habitaciones";
  const hueco = (mes.getDay() + 6) % 7, cuantos = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  for (let i = 1; i <= cuantos; i++) {
    const d = iso(new Date(mes.getFullYear(), mes.getMonth(), i)), b = document.createElement("button");
    b.type = "button"; b.textContent = i; b.dataset.dia = d;
    if (i === 1) b.style.gridColumnStart = hueco + 1;
    const ocupado = !sirve(m, d), pocas = !ocupado && libres(m, d) < TARIFA.maxHabitaciones;
    const comoSalida = r.tipo === "noches" && r.entrada && !r.salida && d > r.entrada && libresEnRango(r.entrada, d, m) > 0;
    b.disabled = d < hoy || (ocupado && !comoSalida);
    const sel = d === r.entrada || d === r.salida;
    if (sel) b.className = "sel"; else if (r.salida && d > r.entrada && d < r.salida) b.className = "medio";
    if (ocupado && d >= hoy && !sel) b.classList.add("ocupado");
    if (pocas && d >= hoy && !sel && !b.className) b.classList.add("pocas");
    b.setAttribute("aria-label", larga(d) + (ocupado ? ", no disponible" : pocas ? (r.tipo === "daypass" ? ", hay huéspedes ese día" : `, quedan ${libres(m, d)} habitaciones`) : "")); b.setAttribute("aria-pressed", sel);
    b.onclick = () => elegir(d);
    caja.append(b);
    if (d === foco) b.focus({ preventScroll: true });
  }
  $("ayuda").textContent = r.tipo === "daypass"
    ? (!r.entrada ? "Elige el día." : `${larga(r.entrada)}. ${conHuespedes() ? "Ese día hay huéspedes en las habitaciones, así que puede que compartas las áreas comunes con ellos." : "La villa es solo para tu grupo."}`)
    : !r.entrada ? "Elige el día de llegada." : !r.salida ? `Llegada: ${larga(r.entrada)}. Ahora elige la salida.`
    : `${larga(r.entrada)} a ${larga(r.salida)}, ${cantNoches()} ${cantNoches() === 1 ? "noche" : "noches"}`;
}

function pintar() {
  const L = limites();
  const q = quedan(), pocas = r.tipo === "noches" && q < TARIFA.maxHabitaciones, medio = paseEnMedio(), conOtros = pocas || medio;
  // Si ya hay otro grupo esas noches no se puede vender privacidad.
  if (conOtros) r.privacidad = $("privacidad").checked = false;
  $("privacidad").disabled = conOtros;
  $("quedan").hidden = !conOtros;
  $("quedan").textContent = [
    pocas && `${q === 1 ? "Queda 1 habitación" : `Quedan ${q} habitaciones`} en esas fechas.`,
    medio && "Durante tu estadía habrá un grupo de Day Pass en las áreas comunes.",
    conOtros && "Hay otro grupo en la villa, así que no se puede pedir privacidad total.",
  ].filter(Boolean).join(" ");
  for (const c in L) r[c] = Math.min(Math.max(r[c], L[c][0]), L[c][1]);
  document.querySelectorAll("[data-tipo]").forEach(b => b.setAttribute("aria-pressed", b.dataset.tipo === r.tipo));
  const n = r.tipo === "noches";
  $("f-habitaciones").hidden = $("f-privacidad").hidden = !n; $("f-dias").hidden = !n || !cantNoches();
  $("sindias").hidden = !n || !cantNoches();
  $("sindias").textContent = r.dias >= cantNoches() ? "El último día te quedas hasta las 6:00 p. m."
    : r.dias === cantNoches() - 1
    ? "El último día sales a las 9:00 a. m. Si quieres quedarte ese día completo, agrégalo."
    : "Los días que no agregues, sales a las 9:00 a. m. y vuelves a entrar de 8:00 a 9:00 p. m.";
  $("l-personas").textContent = n ? "Personas que duermen" : "Personas";
  $("nota").textContent = n ? "Entras de 8:00 a 9:00 p. m. y sales a las 9:00 a. m. Las áreas comunes son compartidas." : "La villa por el día: piscina, patio, cocina y áreas comunes, sin habitaciones.";
  document.querySelectorAll(".paso").forEach(p => {
    const c = p.dataset.campo, [menos, val, mas] = p.children;
    val.textContent = r[c]; menos.disabled = r[c] <= L[c][0]; mas.disabled = r[c] >= L[c][1];
  });
  calendario();
  const c = calcular({ ...r, noches: cantNoches() || 1 }, TARIFA);
  $("lineas").replaceChildren(...c.lineas.map(([t, v]) => {
    const d = document.createElement("div"), a = document.createElement("span"), b = document.createElement("span");
    a.textContent = t; b.textContent = dinero(v); d.append(a, b); return d;
  }));
  $("total").textContent = dinero(c.total);
  $("deposito").replaceChildren(...[[`Depósito para apartar (${TARIFA.deposito * 100}%)`, c.deposito], ["Pagas al llegar", c.resto]].map(([t, v]) => {
    const d = document.createElement("div"), a = document.createElement("span"), b = document.createElement("span");
    a.textContent = t; b.textContent = dinero(v); d.append(a, b); return d;
  }));
  $("cancelacion").textContent = `Puedes cancelar en cualquier momento. Si cancelas, se cobra el ${TARIFA.cancelacion * 100}% del total (${dinero(c.cancelar)}) y te devolvemos el resto de tu depósito (${dinero(c.devolver)}).`;
}

function mensaje() {
  const c = calcular({ ...r, noches: cantNoches() }, TARIFA), n = r.tipo === "noches";
  return [
    "Hola, quiero reservar en Villa Los Melos.",
    "Nombre: " + $("nombre").value.trim(),
    n ? "Habitaciones: " + r.habitaciones : "Day Pass",
    n ? `Llegada: ${larga(r.entrada)}, de 8:00 a 9:00 p. m.\nSalida: ${larga(r.salida)}, ${r.dias >= cantNoches() ? "6:00 p. m. (día completo)" : "9:00 a. m."}` : "Fecha: " + larga(r.entrada) + (conHuespedes() ? " (hay huéspedes ese día)" : ""),
    "Personas: " + r.personas,
    ...($("evento").value ? ["Motivo: " + $("evento").value] : []),
    ...c.lineas.map(([t, v]) => `- ${t}: ${dinero(v)}`),
    ...(n && !r.dias ? ["- Sin días completos"] : []),
    "Total estimado: " + dinero(c.total),
    `Depósito (${TARIFA.deposito * 100}%): ${dinero(c.deposito)}`,
    "Al llegar: " + dinero(c.resto),
    `Si cancelo: se cobra ${dinero(c.cancelar)} (${TARIFA.cancelacion * 100}% del total) y me devuelven ${dinero(c.devolver)}`,
    ...($("comentarios").value.trim() ? ["Comentarios: " + $("comentarios").value.trim()] : []),
  ].join("\n");
}
function enlace() {
  const t = encodeURIComponent(mensaje());
  return VILLA.whatsapp ? `https://wa.me/${VILLA.telefonos[0][0]}?text=${t}` : `sms:+${VILLA.telefonos[0][0]}?&body=${t}`;
}
function falta() {
  if (!r.entrada) return "Elige la fecha en el calendario.";
  if (r.tipo === "noches" && !r.salida) return "Elige el día de salida en el calendario.";
  if (!$("nombre").value.trim()) return "Escribe tu nombre.";
  return "";
}

document.querySelectorAll(".paso").forEach(p => {
  const c = p.dataset.campo, nombre = { habitaciones: "habitaciones", dias: "días completos", personas: "personas" }[c];
  const boton = (s, delta, txt) => { const b = document.createElement("button"); b.type = "button"; b.textContent = s; b.setAttribute("aria-label", `${txt} ${nombre}`); b.onclick = () => { r[c] += delta; pintar(); }; return b; };
  p.append(boton("−", -1, "Menos"), document.createElement("output"), boton("+", 1, "Más"));
});
document.querySelectorAll("[data-tipo]").forEach(b => b.onclick = () => {
  if (r.tipo === b.dataset.tipo) return;
  r.tipo = b.dataset.tipo; r.salida = null; if (r.entrada && !sirve(ocup(), r.entrada)) r.entrada = null; r.dias = 0; r.personas = r.tipo === "daypass" ? 10 : 2; $("aviso").textContent = ""; pintar();
});
$("antes").onclick = () => { mes = new Date(mes.getFullYear(), mes.getMonth() - 1, 1); calendario(); };
$("despues").onclick = () => { mes = new Date(mes.getFullYear(), mes.getMonth() + 1, 1); calendario(); };
$("privacidad").onchange = e => { r.privacidad = e.target.checked; pintar(); };
$("espuma").onchange = e => { r.espuma = e.target.checked; pintar(); };
$("enviar").textContent = VILLA.whatsapp ? "Pedir reserva por WhatsApp" : "Pedir reserva por mensaje";
$("enviar").onclick = () => { const f = falta(); $("aviso").textContent = f; if (!f) location.href = enlace(); };
$("mapa").href = VILLA.mapa;
for (const [n, visible] of VILLA.telefonos) { const a = document.createElement("a"); a.className = "boton"; a.href = "tel:+" + n; a.textContent = "Llamar al " + visible; $("contacto").append(a); }
pintar();

// Fechas no disponibles
async function cargarOcupadas() {
  try {
    const f = await fetch("ocupadas.json", { cache: "no-cache" });
    if (!f.ok) throw 0;
    VILLA.ocupadas = await f.json();
  } catch { if (!VILLA.ocupadas.length) $("aviso").textContent = "No pudimos cargar las fechas ocupadas. Te confirmamos la tuya por WhatsApp."; return; }
  const choca = r.entrada && (r.salida ? quedan() < 1 : !sirve(ocup(), r.entrada));
  if (choca) { r.entrada = r.salida = null; $("aviso").textContent = "Esa fecha ya no está disponible. Elige otra."; }
  pintar();
}
cargarOcupadas();
document.addEventListener("visibilitychange", () => { if (!document.hidden) cargarOcupadas(); });

// Fotos en grande: se pasan deslizando
const visor = $("visor");
document.querySelectorAll(".abrir").forEach((b, i) => {
  const pie = b.nextElementSibling.textContent;
  b.setAttribute("aria-label", "Ver en grande: " + pie);
  b.onclick = () => {
    if (!$("tira").children.length) $("tira").append(...[...document.querySelectorAll(".abrir")].map(x => {
      const d = document.createElement("div"), f = document.createElement("img"), p = document.createElement("p"), o = x.querySelector("img");
      f.src = o.src; f.alt = o.alt; p.textContent = x.nextElementSibling.textContent; d.append(f, p); return d;
    }));
    visor.showModal(); document.body.style.overflow = "hidden"; $("tira").scrollLeft = i * $("tira").clientWidth;
  };
});
$("cerrar").onclick = () => visor.close();
$("tira").onclick = e => { if (e.target.tagName === "DIV") visor.close(); };
visor.onclose = () => { document.body.style.overflow = ""; };
visor.onkeydown = e => { const p = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (p) $("tira").scrollBy({ left: p * $("tira").clientWidth }); };

// Instalación. Android deja instalar con un botón; en iPhone Apple obliga a hacerlo a mano, así que se muestran los pasos.
const ua = navigator.userAgent;
const esIphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const dentroDeOtraApp = /Instagram|FBAN|FBAV|TikTok|musical_ly/i.test(ua);
let instalador = null;
function pasos() {
  if (dentroDeOtraApp) return [`Toca los tres puntos de arriba y elige abrir en ${esIphone ? "Safari" : "Chrome"}.`, "Baja otra vez hasta aquí y toca «Instalar la app»."];
  if (esIphone) return ["Toca el botón Compartir del navegador, el cuadrito con una flecha hacia arriba. Si no lo ves, toca primero los tres puntos.", "Baja y toca «Agregar a inicio».", "Toca «Agregar»."];
  return ["Toca los tres puntos del navegador.", "Elige «Instalar app» o «Agregar a pantalla principal».", "Confirma."];
}
$("instalar").hidden = matchMedia("(display-mode: standalone)").matches || !!navigator.standalone;
$("comoinstalar").textContent = "Te queda con su ícono, como cualquier app.";
addEventListener("beforeinstallprompt", e => { e.preventDefault(); instalador = e; });
addEventListener("appinstalled", () => { $("instalar").hidden = true; });
$("botoninstalar").onclick = async () => {
  if (instalador) { const e = instalador; instalador = null; e.prompt(); if ((await e.userChoice).outcome === "accepted") return; }
  $("pasos").replaceChildren(...pasos().map(t => { const li = document.createElement("li"); li.textContent = t; return li; }));
  $("pasos").hidden = false; $("pasos").scrollIntoView({ block: "center" });
};
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
