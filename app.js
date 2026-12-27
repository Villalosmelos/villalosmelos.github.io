const $ = id => document.getElementById(id);
const hoy = iso(new Date());
const r = { tipo: "daypass", entrada: null, salida: null, habitaciones: 1, dias: 0, personas: 10, privacidad: false, espuma: false };
let mes = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
const larga = s => deIso(s).toLocaleDateString("es-DO", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const cantNoches = () => r.entrada && r.salida ? noches(r.entrada, r.salida) : 0;
const limites = () => ({
  habitaciones: [1, TARIFA.maxHabitaciones],
  dias: [0, cantNoches() ? cantNoches() + 1 : 0],
  personas: [1, r.tipo === "daypass" ? TARIFA.maxDayPass : r.habitaciones * TARIFA.porHabitacion],
});

function elegir(d) {
  $("aviso").textContent = "";
  if (r.tipo === "daypass") { r.entrada = d; r.salida = null; }
  else if (!r.entrada || r.salida || d <= r.entrada) { r.entrada = d; r.salida = null; }
  else if (rangoLibre(r.entrada, d, VILLA.ocupadas)) r.salida = d;
  else { r.entrada = d; r.salida = null; $("aviso").textContent = "Hay noches ocupadas entre esas fechas. Elige otra salida."; }
  pintar();
}

function calendario() {
  $("mes").textContent = mes.toLocaleDateString("es-DO", { month: "long", year: "numeric" });
  $("antes").disabled = iso(mes) <= hoy;
  const caja = $("dias"), foco = document.activeElement?.dataset?.dia;
  caja.replaceChildren();
  const hueco = (mes.getDay() + 6) % 7, cuantos = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  for (let i = 1; i <= cuantos; i++) {
    const d = iso(new Date(mes.getFullYear(), mes.getMonth(), i)), b = document.createElement("button");
    b.type = "button"; b.textContent = i; b.dataset.dia = d;
    if (i === 1) b.style.gridColumnStart = hueco + 1;
    const ocupado = VILLA.ocupadas.includes(d);
    const comoSalida = r.tipo === "noches" && r.entrada && !r.salida && d > r.entrada && rangoLibre(r.entrada, d, VILLA.ocupadas);
    b.disabled = d < hoy || (ocupado && !comoSalida);
    const sel = d === r.entrada || d === r.salida;
    if (sel) b.className = "sel"; else if (r.salida && d > r.entrada && d < r.salida) b.className = "medio";
    if (ocupado && d >= hoy && !sel) b.classList.add("ocupado");
    b.setAttribute("aria-label", larga(d) + (ocupado ? ", no disponible" : "")); b.setAttribute("aria-pressed", sel);
    b.onclick = () => elegir(d);
    caja.append(b);
    if (d === foco) b.focus({ preventScroll: true });
  }
  $("ayuda").textContent = r.tipo === "daypass"
    ? (r.entrada ? larga(r.entrada) : "Elige el día.")
    : !r.entrada ? "Elige el día de llegada." : !r.salida ? `Llegada: ${larga(r.entrada)}. Ahora elige la salida.`
    : `${larga(r.entrada)} a ${larga(r.salida)}, ${cantNoches()} ${cantNoches() === 1 ? "noche" : "noches"}`;
}

function pintar() {
  const L = limites();
  for (const c in L) r[c] = Math.min(Math.max(r[c], L[c][0]), L[c][1]);
  document.querySelectorAll("[data-tipo]").forEach(b => b.setAttribute("aria-pressed", b.dataset.tipo === r.tipo));
  const n = r.tipo === "noches";
  $("f-habitaciones").hidden = $("f-privacidad").hidden = !n; $("f-dias").hidden = !n || !cantNoches();
  $("sindias").hidden = !n || !cantNoches() || r.dias > 0;
  $("nota").textContent = n ? "La tarifa cubre la noche. El patio, la cocina y las áreas comunes son compartidos." : "La villa es solo para tu grupo ese día: patio, cocina y áreas comunes, sin habitaciones.";
  document.querySelectorAll(".paso").forEach(p => {
    const c = p.dataset.campo, [menos, val, mas] = p.children;
    val.textContent = r[c]; menos.disabled = r[c] <= L[c][0]; mas.disabled = r[c] >= L[c][1];
  });
  calendario();
  const c = calcular({ ...r, noches: cantNoches() || 1 }, TARIFA);
  $("lineas").replaceChildren(...c.lineas.map(([t, v]) => {
    const d = document.createElement("div"), a = document.createElement("span"), b = document.createElement("span");
    a.textContent = t; b.textContent = "US$" + v; d.append(a, b); return d;
  }));
  $("total").textContent = "US$" + c.total;
  $("especial").textContent = c.especial ? "Te toca un precio especial por habitación. Te lo decimos al confirmar." : "";
}

function mensaje() {
  const c = calcular({ ...r, noches: cantNoches() }, TARIFA), n = r.tipo === "noches";
  return [
    "Hola, quiero reservar en Villa Los Melos.",
    "Nombre: " + $("nombre").value.trim(),
    n ? "Habitaciones: " + r.habitaciones : "Day Pass",
    n ? `Llegada: ${larga(r.entrada)}\nSalida: ${larga(r.salida)}` : "Fecha: " + larga(r.entrada),
    "Personas: " + r.personas,
    ...c.lineas.map(([t, v]) => `- ${t}: US$${v}`),
    ...(n && !r.dias ? ["- Sin días de piscina y patio"] : []),
    "Total estimado: US$" + c.total + (c.especial ? " (falta aplicar el precio especial)" : ""),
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
  const c = p.dataset.campo, nombre = { habitaciones: "habitaciones", dias: "días", personas: "personas" }[c];
  const boton = (s, delta, txt) => { const b = document.createElement("button"); b.type = "button"; b.textContent = s; b.setAttribute("aria-label", `${txt} ${nombre}`); b.onclick = () => { r[c] += delta; pintar(); }; return b; };
  p.append(boton("−", -1, "Menos"), document.createElement("output"), boton("+", 1, "Más"));
});
document.querySelectorAll("[data-tipo]").forEach(b => b.onclick = () => {
  if (r.tipo === b.dataset.tipo) return;
  r.tipo = b.dataset.tipo; r.salida = null; r.dias = 0; r.personas = r.tipo === "daypass" ? 10 : 2; $("aviso").textContent = ""; pintar();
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
  const choca = r.entrada && (r.salida ? !rangoLibre(r.entrada, r.salida, VILLA.ocupadas) : VILLA.ocupadas.includes(r.entrada));
  if (choca) { r.entrada = r.salida = null; $("aviso").textContent = "Esa fecha ya no está disponible. Elige otra."; }
  pintar();
}
cargarOcupadas();
document.addEventListener("visibilitychange", () => { if (!document.hidden) cargarOcupadas(); });

// Instalación
const instalada = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
if (!instalada && /iPhone|iPad/.test(navigator.userAgent)) { $("instalar").hidden = false; $("comoinstalar").textContent = "En Safari, toca Compartir y luego «Agregar a inicio»."; }
addEventListener("beforeinstallprompt", e => {
  e.preventDefault(); $("instalar").hidden = false; $("comoinstalar").textContent = "Te queda con su ícono, como cualquier app.";
  $("botoninstalar").hidden = false; $("botoninstalar").onclick = () => { e.prompt(); $("instalar").hidden = true; };
});
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
