// Cálculo según el tarifario de Villa Los Melos. Sin pantalla, para poder probarlo aparte.
function calcular(r, T) {
  const lineas = [];
  let especial = false;
  if (r.tipo === "daypass") {
    lineas.push(["Day Pass, villa completa", T.dayPass]);
  } else {
    lineas.push([`${r.habitaciones} hab. × ${r.noches} ${r.noches === 1 ? "noche" : "noches"}`, r.habitaciones * r.noches * T.habitacionNoche]);
    if (r.dias > 0) lineas.push([`${r.dias} ${r.dias === 1 ? "día" : "días"} de estadía diurna`, r.dias * T.diaHuesped]);
    especial = r.habitaciones >= 3 || r.noches >= 3;
  }
  // El Day Pass ya es exclusivo: la privacidad solo se cobra con habitaciones.
  if (r.privacidad && r.tipo === "noches") lineas.push(["Privacidad total", T.privacidad]);
  if (r.espuma) lineas.push(["Máquina de espuma", T.espuma]);
  return { lineas, total: lineas.reduce((s, l) => s + l[1], 0), especial };
}
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const deIso = s => { const [a, m, d] = s.split("-").map(Number); return new Date(a, m - 1, d); };
const sumar = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
const noches = (a, b) => Math.round((deIso(b) - deIso(a)) / 864e5);
// La salida puede caer en un día ocupado: solo cuentan las noches dormidas.
function rangoLibre(a, b, ocupadas) {
  for (let d = a; d < b; d = sumar(d, 1)) if (ocupadas.includes(d)) return false;
  return true;
}
if (typeof module !== "undefined") module.exports = { calcular, iso, deIso, sumar, noches, rangoLibre };
