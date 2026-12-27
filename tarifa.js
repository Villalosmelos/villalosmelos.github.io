// Cálculo según el tarifario de Villa Los Melos. Sin pantalla, para poder probarlo aparte.
function calcular(r, T) {
  const lineas = [];
  let especial = false;
  if (r.tipo === "daypass") {
    lineas.push(["Day Pass, villa completa", T.dayPass]);
  } else {
    const cada = T.habitacionNoche[r.habitaciones - 1];
    lineas.push([`${r.habitaciones} hab. × ${r.noches} ${r.noches === 1 ? "noche" : "noches"} a US$${cada}`, r.habitaciones * r.noches * cada]);
    if (r.dias > 0) lineas.push([`${r.dias} ${r.dias === 1 ? "día" : "días"} con amigos invitados`, r.dias * T.diaHuesped]);
    especial = r.noches >= 3;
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
// ocupadas.json, una marca por fecha:
//   "2027-01-05"    todo ocupado            "2027-01-05:2"   2 habitaciones rentadas esa noche
//   "2027-01-05:D"  Day Pass rentado        "2027-01-05:D2"  Day Pass y 2 habitaciones
// En memoria: { h: habitaciones rentadas, p: hay Day Pass }.
const HAB = 4;
function leerOcupadas(lista) {
  const m = new Map();
  for (const x of lista) {
    const c = /^(\d{4}-\d\d-\d\d)(?::(D?)([0-4]?))?$/.exec(String(x));
    if (c) m.set(c[1], String(x).includes(":") ? { h: Number(c[3] || 0), p: c[2] === "D" } : { h: HAB, p: false });
  }
  return m;
}
const marca = v => !v || (!v.h && !v.p) ? "" : v.h >= HAB ? "todo" : (v.p ? "D" : "") + (v.h || "");
const escribirOcupadas = m => [...m].filter(([, v]) => marca(v)).map(([d, v]) => marca(v) === "todo" ? d : `${d}:${marca(v)}`).sort();
const libres = (m, d) => HAB - (m.get(d)?.h || 0);
const conPase = (m, d) => !!m.get(d)?.p;
// Habitaciones libres en toda la estadía. El día de salida no cuenta: solo las noches dormidas.
function libresEnRango(a, b, m) {
  let min = HAB;
  for (let d = a; d < b; d = sumar(d, 1)) min = Math.min(min, libres(m, d));
  return min;
}
if (typeof module !== "undefined") module.exports = { calcular, iso, deIso, sumar, noches, dinero, leerOcupadas, escribirOcupadas, marca, libres, conPase, libresEnRango };
