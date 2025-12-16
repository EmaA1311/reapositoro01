const CLAVE_MADRE = "SECCGUIAS01";

/* ===============================
   INSTRUCTORES
================================ */
const INSTRUCTORES_BASE = [
  { id: 1, nombre: "Instr. Pérez", clave: "GUIAS2025" }
];

let instructorActual = null;
let map;
let capas = [];

/* ===============================
   INSTRUCTORES
================================ */
function cargarInstructores() {
  return JSON.parse(localStorage.getItem("instructores")) || INSTRUCTORES_BASE;
}

function solicitarClave() {
  const clave = prompt("Clave de Instructor:");
  const inst = cargarInstructores().find(i => i.clave === clave);
  if (!inst) {
    alert("Clave incorrecta");
    return;
  }
  instructorActual = inst;
  modo.disabled = false;
  modo.value = "instructor";
  document.getElementById("instructorActivo").innerHTML =
    `Instructor: ${inst.nombre}`;
}

/* ===============================
   ADMINISTRADOR
================================ */
function abrirAdmin() {
  const c = prompt("Ingrese CLAVE MADRE:");
  if (c !== CLAVE_MADRE) {
    alert("Acceso denegado");
    return;
  }
  adminPanel.style.display = "block";
  listarInstructores();
}

function cerrarAdmin() {
  adminPanel.style.display = "none";
}

function agregarInstructor() {
  const n = nuevoNombre.value.trim();
  const c = nuevaClave.value.trim();
  if (!n || !c) return alert("Complete los datos");

  const inst = cargarInstructores();
  inst.push({ id: Date.now(), nombre: n, clave: c });
  localStorage.setItem("instructores", JSON.stringify(inst));

  nuevoNombre.value = "";
  nuevaClave.value = "";
  listarInstructores();
}

function listarInstructores() {
  listaInstructores.innerHTML = "";
  cargarInstructores().forEach(i => {
    listaInstructores.innerHTML += `
      <div class="hist-item">
        ${i.nombre}
        <button onclick="eliminarInstructor(${i.id})">X</button>
      </div>`;
  });
}

function eliminarInstructor(id) {
  const inst = cargarInstructores().filter(i => i.id !== id);
  localStorage.setItem("instructores", JSON.stringify(inst));
  listarInstructores();
}

/* ===============================
   CONVERSIONES
================================ */
function gmsADec(g, m, s, h) {
  let d = Math.abs(g) + m / 60 + s / 3600;
  if (h === "S" || h === "O") d *= -1;
  return d;
}

function decAGms(d) {
  const a = Math.abs(d);
  const g = Math.floor(a);
  const mF = (a - g) * 60;
  const m = Math.floor(mF);
  const s = ((mF - m) * 60).toFixed(2);
  return `${g}° ${m}' ${s}"`;
}

/* ===============================
   GEODESIA
================================ */
function mover(lat, lon, dist, rum) {
  const R = 6378137;
  const b = rum * Math.PI / 180;
  const la1 = lat * Math.PI / 180;
  const lo1 = lon * Math.PI / 180;

  const la2 = Math.asin(
    Math.sin(la1) * Math.cos(dist / R) +
    Math.cos(la1) * Math.sin(dist / R) * Math.cos(b)
  );

  const lo2 = lo1 + Math.atan2(
    Math.sin(b) * Math.sin(dist / R) * Math.cos(la1),
    Math.cos(dist / R) - Math.sin(la1) * Math.sin(la2)
  );

  return { lat: la2 * 180 / Math.PI, lon: lo2 * 180 / Math.PI };
}

/* ===============================
   CALCULO PRINCIPAL
================================ */
function calcular() {

  const lat = gmsADec(latG.value, latM.value, latS.value, latH.value);
  const lon = gmsADec(lonG.value, lonM.value, lonS.value, lonH.value);

  const alturaLanz = +altura.value;
  const vientoKts = +viento.value;

  const deriva = (+k.value) * (alturaLanz / 100) * vientoKts;
  const inercia = tipo.value === "personal" ? 220 :
                  tipo.value === "carga" ? 450 : 500;

  const pDeriva = mover(
    lat,
    lon,
    deriva,
    (+rumboViento.value + 180) % 360
  );

  const pLanz = mover(
    pDeriva.lat,
    pDeriva.lon,
    inercia,
    (+rumboAvion.value + 180) % 360
  );

  resultado.innerHTML = `
    <b>Deriva:</b> ${deriva.toFixed(1)} m<br>
    <b>Inercia:</b> ${inercia} m<br>
    <b>Altura:</b> ${alturaLanz} pies<br>
    <b>Viento:</b> ${vientoKts} Kts<br><br>
    <b>Punto de Lanzamiento (Luz Verde)</b><br>
    ${decAGms(pLanz.lat)} ${pLanz.lat < 0 ? "S" : "N"}<br>
    ${decAGms(pLanz.lon)} ${pLanz.lon < 0 ? "O" : "E"}
  `;

  /* ===== MAPA ===== */
  if (!map) {
    map = L.map("map").setView([lat, lon], 16);
    L.tileLayer(
      "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
    ).addTo(map);
  }

  capas.forEach(c => map.removeLayer(c));
  capas = [];

  capas.push(L.marker([lat, lon]).addTo(map).bindPopup("Impacto"));
  capas.push(L.marker([pDeriva.lat, pDeriva.lon]).addTo(map).bindPopup("Fin Deriva"));
  capas.push(L.marker([pLanz.lat, pLanz.lon]).addTo(map).bindPopup("Lanzamiento"));

  capas.push(
    L.polyline([[lat, lon], [pDeriva.lat, pDeriva.lon]],
      { color: "red", weight: 4 }).addTo(map)
  );

  capas.push(
    L.polyline([[pDeriva.lat, pDeriva.lon], [pLanz.lat, pLanz.lon]],
      { color: "green", weight: 4 }).addTo(map)
  );

  map.fitBounds([[lat, lon], [pLanz.lat, pLanz.lon]]);

  /* ===== HISTORIAL ===== */
  const hist = JSON.parse(localStorage.getItem("historial")) || [];

  hist.push({
    fecha: new Date().toLocaleString(),
    instructor: instructorActual ? instructorActual.nombre : "Alumno",
    tipo: tipo.options[tipo.selectedIndex].text,
    altura: alturaLanz,
    viento: vientoKts,
    deriva: deriva.toFixed(1),
    inercia: inercia,
    lat: decAGms(pLanz.lat),
    lon: decAGms(pLanz.lon)
  });

  localStorage.setItem("historial", JSON.stringify(hist));
  mostrarHistorial();
}

/* ===============================
   HISTORIAL
================================ */
function mostrarHistorial() {
  historial.innerHTML = "";
  (JSON.parse(localStorage.getItem("historial")) || []).forEach(h => {
    historial.innerHTML += `
      <div class="hist-item">
        <b>${h.fecha}</b><br>
        Instructor: ${h.instructor}<br>
        Tipo: ${h.tipo}<br>
        Altura: ${h.altura} pies<br>
        Viento: ${h.viento} Kts<br>
        Deriva: ${h.deriva} m<br>
        Inercia: ${h.inercia} m<br>
        ${h.lat} / ${h.lon}
      </div>
    `;
  });
}

function borrarHistorial() {
  localStorage.removeItem("historial");
  mostrarHistorial();
}

/* ===============================
   PDF
================================ */
async function exportarPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  doc.text("Guías Paracaidistas", 10, 10);
  doc.text(
    `Instructor: ${instructorActual ? instructorActual.nombre : "-"}`,
    10,
    18
  );

  const canvas = await html2canvas(map.getContainer());
  doc.addImage(canvas.toDataURL(), "PNG", 10, 25, 190, 120);
  doc.save("guias_paracaidistas.pdf");
}

mostrarHistorial();
