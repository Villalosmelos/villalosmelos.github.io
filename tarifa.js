// Cálculo según el tarifario de Villa Los Melos. Sin pantalla, para poder probarlo aparte.
function calcular(r, T) {
  const lineas = [];
  let especial = false;
  if (r.tipo === "daypass") {
    lineas.push(["Day Pass, villa completa", T.dayPass]);
  } else {
    lineas.push([`${r.habitaciones} hab. × ${r.noches} ${r.noches === 1 ? "noche" : "noches"}`, r.habitaciones * r.noches * T.habitacionNoche]);
    if (r.dias > 0) lineas.push([`${r.dias} ${r.dias === 1 ? "día" : "días"} con amigos invitados`, r.dias * T.diaHuesped]);
    especial = r.habitaciones >= 3 || r.noches >= 3;
  }
  // El Day Pass ya es exclusivo: la privacidad solo se cobra con habitaciones.
  if (r.privacidad && r.tipo === "noches") lineas.push(["Privacidad total", T.privacidad]);
  if (r.espuma) lineas.push(["Máquina de espuma", T.espuma]);
  const total = lineas.reduce((s, l) => s + l[1], 0), deposito = Math.round(total * T.deposito * 100) / 100;
  const cancelar = Math.round(total * T.cancelacion * 100) / 100;
  return { lineas, total, especial, deposito, resto: total - deposito, cancelar, devolver: deposito - cancelar };
}
const dinero = n => "US$" + (Number.isInteger(n) ? n : n.toFixed(2));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const deIso = s => { const [a, m, d] = s.split("-").map(Number); return new Date(a, m - 1, d); };
const sumar = (s, n) => { const d = deIso(s); d.setDate(d.getDate() + n); return iso(d); };
const noches = (a, b) => Math.round((deIso(b) - deIso(a)) / 864e5);
// ocupadas.json: "2027-01-05" es la villa cerrada ese día; "2027-01-05:2" son 2 habitaciones rentadas esa noche.
const HAB = 4;
function leerOcupadas(lista) {
  const m = new Map();
  for (const x of lista) {
    const [d, n] = String(x).split(":");
    if (/^\d{4}-\d\d-\d\d$/.test(d)) m.set(d, Math.max(m.get(d) || 0, n === undefined ? HAB : Math.min(HAB, Number(n) || 0)));
  }
  return m;
}
const escribirOcupadas = m => [...m].filter(([, n]) => n > 0).map(([d, n]) => n >= HAB ? d : `${d}:${n}`).sort();
const libres = (m, d) => HAB - (m.get(d) || 0);
// Habitaciones libres en toda la estadía. El día de salida no cuenta: solo las noches dormidas.
function libresEnRango(a, b, m) {
  let min = HAB;
  for (let d = a; d < b; d = sumar(d, 1)) min = Math.min(min, libres(m, d));
  return min;
}
if (typeof module !== "undefined") module.exports = { calcular, iso, deIso, sumar, noches, dinero, leerOcupadas, escribirOcupadas, libres, libresEnRango };
