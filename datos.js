// ===== LO ÚNICO QUE HAY QUE EDITAR =====
const VILLA = {
  // El primero recibe las solicitudes; los dos salen para llamar.
  telefonos: [["18093090035", "809-309-0035"], ["18494050035", "849-405-0035"]],
  // En false, la solicitud sale por mensaje de texto en vez de WhatsApp.
  whatsapp: true,
  mapa: "https://www.google.com/maps/dir/?api=1&destination=18.430149453135765,-68.83847854960962",
  // Se llena sola desde ocupadas.json, que se edita con panel.html. En habitaciones, cada fecha es la noche de ese día.
  ocupadas: [],
};
// habitacionNoche: precio de cada habitación por noche si rentan 1, 2, 3 o 4
const TARIFA = { dayPass: 300, habitacionNoche: [100, 90, 80, 80], diaHuesped: 150, privacidad: 200, espuma: 30, maxDayPass: 60, porHabitacion: 2, maxHabitaciones: 4, deposito: 0.75, cancelacion: 0.25 };
if (typeof module !== "undefined") module.exports = { VILLA, TARIFA };
