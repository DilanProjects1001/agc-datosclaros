/* =========================================================================
   DatosClaros IA — extractor de datos de texto no estructurado a tabla.
   PASO 1: motor local (reglas/regex) en JS puro, sin dependencias ni CDNs.
   El modo "IA en la nube" llegara en una version posterior (Workers AI + D1).
   ========================================================================= */
'use strict';

/* ------------------------- Expresiones regulares ------------------------ */
const RE_EMAIL = /[\w.\-]+@[\w\-]+\.\w{2,}/g;
const RE_FECHA = /\b\d{4}-\d{1,2}-\d{1,2}\b|\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b|\b\d{1,2} de [a-záéíóúñ]+ de \d{4}\b/gi;
// Montos y numeros: soporta $ , separador de miles y decimales.
const RE_NUM = /\$?\s?\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\$?\s?\d+(?:\.\d{1,2})?/g;
// Candidato a telefono: se valida luego por cantidad de digitos (7 a 14).
const RE_TEL_CAND = /\+?\d[\d\s\-().]{5,}\d/g;

/** Devuelve todos los telefonos plausibles dentro de un texto. */
function extraerTelefonos(txt) {
  return (txt.match(RE_TEL_CAND) || [])
    .map((m) => m.trim())
    .filter((m) => {
      const d = (m.match(/\d/g) || []).length;
      return d >= 7 && d <= 14;
    });
}

/** Indica si un segmento de texto es "solo un numero" (para descartarlo como texto). */
function esPuroNumero(s) {
  return /^[\s$]*\d[\d.,\s]*$/.test(s);
}

/* -------------------------- Motor de extraccion ------------------------- */
/**
 * Extrae un registro (objeto) desde una linea de texto segun el esquema.
 * Estrategia: detecta email/fecha/telefono/numeros por regex, y reparte el
 * resto del texto (separado por comas u otros delimitadores) a los campos
 * de tipo texto, en orden.
 */
function extraerRegistro(linea, campos) {
  let resto = ' ' + String(linea) + ' ';

  const fechas = String(linea).match(RE_FECHA) || [];
  fechas.forEach((f) => { resto = resto.replace(f, ' , '); });

  const emails = String(linea).match(RE_EMAIL) || [];
  emails.forEach((e) => { resto = resto.replace(e, ' , '); });

  const tels = extraerTelefonos(resto);
  tels.forEach((t) => { resto = resto.replace(t, ' , '); });

  const nums = resto.match(RE_NUM) || [];

  const textos = resto
    .split(/[,;|\t\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !esPuroNumero(s));

  const cola = { email: emails.slice(), fecha: fechas.slice(), telefono: tels.slice(), numero: nums.slice(), texto: textos.slice() };
  const obj = {};
  campos.forEach((c) => {
    const tipo = c.tipo || 'texto';
    let v = '';
    if (cola[tipo] && cola[tipo].length) v = cola[tipo].shift();
    else if (tipo !== 'texto' && cola.texto.length) v = cola.texto.shift(); // respaldo
    obj[c.nombre] = String(v == null ? '' : v).trim();
  });
  return obj;
}

/** Divide el texto en registros (una linea = un registro) y extrae cada uno. */
function extraerLote(texto, campos) {
  if (!campos || !campos.length) return [];
  return String(texto || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .map((linea) => extraerRegistro(linea, campos));
}

/* ----------------------------- CSV / JSON ------------------------------- */
function aCSV(campos, filas) {
  const esc = (v) => {
    v = v == null ? '' : String(v);
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  };
  const cabecera = campos.map((c) => esc(c.nombre)).join(',');
  const lineas = filas.map((f) => campos.map((c) => esc(f[c.nombre])).join(','));
  return [cabecera].concat(lineas).join('\n');
}

/* ============================ INTERFAZ (DOM) ============================= */
const PLANTILLAS = {
  contactos: [
    { nombre: 'nombre', tipo: 'texto', obligatorio: true },
    { nombre: 'email', tipo: 'email', obligatorio: false },
    { nombre: 'telefono', tipo: 'telefono', obligatorio: false },
    { nombre: 'empresa', tipo: 'texto', obligatorio: false },
  ],
  pedidos: [
    { nombre: 'producto', tipo: 'texto', obligatorio: true },
    { nombre: 'cantidad', tipo: 'numero', obligatorio: false },
    { nombre: 'monto', tipo: 'numero', obligatorio: false },
    { nombre: 'fecha', tipo: 'fecha', obligatorio: false },
  ],
  curriculums: [
    { nombre: 'nombre', tipo: 'texto', obligatorio: true },
    { nombre: 'puesto', tipo: 'texto', obligatorio: false },
    { nombre: 'empresa', tipo: 'texto', obligatorio: false },
    { nombre: 'anios_exp', tipo: 'numero', obligatorio: false },
  ],
  facturas: [
    { nombre: 'folio', tipo: 'texto', obligatorio: true },
    { nombre: 'cliente', tipo: 'texto', obligatorio: false },
    { nombre: 'monto', tipo: 'numero', obligatorio: false },
    { nombre: 'fecha', tipo: 'fecha', obligatorio: false },
  ],
};
const EJEMPLOS = {
  contactos: 'Juan Perez, juan.perez@gmail.com, +52 55 1234 5678, Acme S.A.\n' +
    'Maria Lopez, maria.lopez@empresa.mx, 55 8765 4321, Tecno Soluciones\n' +
    'Carlos Ruiz, carlos@ruiz.dev, +52 33 2222 1111, Innova Digital\n' +
    'Ana Torres, ana.torres@correo.com, 5544332211, Grupo Delta',
  pedidos: 'Laptop Dell, 2, 1299.00, 2026-05-10\n' +
    'Mouse inalambrico, 5, 199.50, 2026-05-11\n' +
    'Monitor 27 pulgadas, 1, 4500.00, 2026-05-12',
  curriculums: 'Ana Garcia, Desarrolladora Frontend, Globant, 4\n' +
    'Luis Mendez, Backend Engineer, Mercado Libre, 6\n' +
    'Sofia Ramos, Disenadora UX, Rappi, 3',
  facturas: 'F-1001, Comercial Uno, 12500.00, 2026-04-01\n' +
    'F-1002, Distribuidora Sur, 8300.50, 2026-04-03\n' +
    'F-1003, Servicios Norte, 15750.00, 2026-04-05',
};
const TIPO_LBL = { texto: 'Texto', numero: 'Numero', fecha: 'Fecha', email: 'Email', telefono: 'Telefono' };

let esquema = [];
let filas = [];
let plantillaActiva = '';
let motor = 'local'; // 'local' | 'ia'

const $ = (s) => document.querySelector(s);

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/* ------------------------- Render del esquema --------------------------- */
function renderEsquema() {
  const ul = $('#listaCampos');
  ul.innerHTML = '';
  if (!esquema.length) {
    ul.innerHTML = '<li class="vacio-msg">No hay campos. Elige una plantilla o agrega uno.</li>';
    return;
  }
  esquema.forEach((c, i) => {
    const li = document.createElement('li');
    li.className = 'campo-item';
    li.innerHTML =
      '<span class="c-nombre">' + esc(c.nombre) + '</span>' +
      '<span class="campo-tipo">' + (TIPO_LBL[c.tipo] || c.tipo) + '</span>' +
      (c.obligatorio ? '<span class="campo-oblig">obligatorio</span>' : '') +
      '<span class="spacer"></span>' +
      '<button class="mini-btn" type="button" data-a="sube" title="Subir">↑</button>' +
      '<button class="mini-btn" type="button" data-a="baja" title="Bajar">↓</button>' +
      '<button class="mini-btn del" type="button" data-a="del" title="Eliminar">✕</button>';
    li.querySelector('[data-a=sube]').onclick = () => mover(i, -1);
    li.querySelector('[data-a=baja]').onclick = () => mover(i, 1);
    li.querySelector('[data-a=del]').onclick = () => { esquema.splice(i, 1); renderEsquema(); };
    ul.appendChild(li);
  });
}

function mover(i, d) {
  const j = i + d;
  if (j < 0 || j >= esquema.length) return;
  const t = esquema[i]; esquema[i] = esquema[j]; esquema[j] = t;
  renderEsquema();
}

function cargarPlantilla(nombre) {
  esquema = PLANTILLAS[nombre].map((c) => Object.assign({}, c));
  plantillaActiva = nombre;
  document.querySelectorAll('#plantillas .chip').forEach((ch) => ch.classList.toggle('activo', ch.dataset.p === nombre));
  renderEsquema();
}

/* ------------------------- Render de la tabla --------------------------- */
function renderTabla() {
  const vacia = $('#tablaVacia');
  const head = $('#tablaHead');
  const body = $('#tablaBody');
  if (!filas.length) {
    head.innerHTML = ''; body.innerHTML = '';
    vacia.classList.remove('oculto');
    return;
  }
  vacia.classList.add('oculto');
  head.innerHTML = '<tr>' + esquema.map((c) => '<th>' + esc(c.nombre) + '</th>').join('') +
    '<th class="col-acc"></th></tr>';
  body.innerHTML = '';
  filas.forEach((fila, ri) => {
    const tr = document.createElement('tr');
    esquema.forEach((c) => {
      const td = document.createElement('td');
      const inp = document.createElement('input');
      inp.className = 'celda' + (c.obligatorio && !String(fila[c.nombre] || '').trim() ? ' falta' : '');
      inp.value = fila[c.nombre] == null ? '' : fila[c.nombre];
      inp.setAttribute('aria-label', c.nombre);
      inp.addEventListener('input', () => {
        fila[c.nombre] = inp.value;
        inp.classList.toggle('falta', !!c.obligatorio && !inp.value.trim());
      });
      td.appendChild(inp);
      tr.appendChild(td);
    });
    const tdAcc = document.createElement('td');
    tdAcc.className = 'col-acc';
    const del = document.createElement('button');
    del.className = 'fila-del'; del.type = 'button'; del.textContent = '✕';
    del.title = 'Eliminar fila';
    del.onclick = () => { filas.splice(ri, 1); renderTabla(); };
    tdAcc.appendChild(del);
    tr.appendChild(tdAcc);
    body.appendChild(tr);
  });
}

/* ------------------------------ Acciones -------------------------------- */
/** Punto de entrada: decide entre motor local y motor IA. */
async function extraer() {
  if (!esquema.length) { avisar('Primero define al menos un campo.', true); return; }
  const texto = $('#inputTexto').value;
  if (!texto.trim()) { avisar('Pega algo de texto para extraer.', true); return; }

  if (motor === 'ia') { await extraerConIA(texto); return; }

  filas = extraerLote(texto, esquema);
  renderTabla();
  avisar('Se extrajeron ' + filas.length + ' registro(s) con el motor local. Revisa y corrige si hace falta.');
}

/** Motor IA: llama al backend /api/extract; si falla, cae al motor local. */
async function extraerConIA(texto) {
  mostrarCargando(true);
  try {
    const payload = {
      schema: esquema.map((c) => ({ name: c.nombre, type: c.tipo, required: !!c.obligatorio })),
      text: texto,
    };
    const resp = await fetch('/api/extract', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    let data = {};
    try { data = await resp.json(); } catch (e) { /* respuesta no-JSON */ }
    if (!resp.ok || !data.success) {
      throw new Error(data && data.error ? data.error : ('HTTP ' + resp.status));
    }
    filas = (data.items || []).map((o) => {
      const f = {};
      esquema.forEach((c) => { f[c.nombre] = o[c.nombre] != null ? o[c.nombre] : ''; });
      return f;
    });
    renderTabla();
    avisar('✅ Extraccion con IA lista: ' + filas.length + ' registro(s). Modelo: ' + (data.modelo || 'Workers AI') + '.');
  } catch (e) {
    // Respaldo automatico al motor local si la IA falla.
    filas = extraerLote(texto, esquema);
    renderTabla();
    avisar('La IA no respondio (' + e.message + '). Se muestran resultados del motor local.', true);
  } finally {
    mostrarCargando(false);
  }
}

function mostrarCargando(activo) {
  const c = $('#cargando');
  if (c) c.classList.toggle('oculto', !activo);
  const b = $('#btnExtraer');
  if (b) b.disabled = !!activo;
}

function agregarFila() {
  if (!esquema.length) { avisar('Primero define al menos un campo.', true); return; }
  const f = {};
  esquema.forEach((c) => { f[c.nombre] = ''; });
  filas.push(f);
  renderTabla();
}

function exportarCSV() {
  if (!filas.length) { avisar('No hay datos para exportar.', true); return; }
  const csv = aCSV(esquema, filas);
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'datosclaros-' + (plantillaActiva || 'datos') + '.csv';
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
  avisar('CSV descargado.');
}

async function copiarJSON() {
  if (!filas.length) { avisar('No hay datos para copiar.', true); return; }
  const txt = JSON.stringify(filas, null, 2);
  try {
    await navigator.clipboard.writeText(txt);
    avisar('JSON copiado al portapapeles.');
  } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); avisar('JSON copiado al portapapeles.'); }
    catch (e2) { avisar('No se pudo copiar automaticamente.', true); }
    ta.remove();
  }
}

function avisar(msg, error) {
  const a = $('#aviso');
  a.textContent = msg;
  a.classList.toggle('error', !!error);
}

/* ------------------------------ Eventos --------------------------------- */
function iniciar() {
  document.querySelectorAll('#plantillas .chip').forEach((ch) => {
    ch.addEventListener('click', () => {
      cargarPlantilla(ch.dataset.p);
      $('#inputTexto').value = EJEMPLOS[ch.dataset.p] || '';
      filas = []; renderTabla(); avisar('');
    });
  });

  $('#formCampo').addEventListener('submit', (e) => {
    e.preventDefault();
    const nombre = $('#campoNombre').value.trim().replace(/\s+/g, '_');
    if (!nombre) return;
    if (esquema.some((c) => c.nombre === nombre)) { avisar('Ya existe un campo con ese nombre.', true); return; }
    esquema.push({ nombre, tipo: $('#campoTipo').value, obligatorio: $('#campoOblig').checked });
    plantillaActiva = '';
    document.querySelectorAll('#plantillas .chip').forEach((ch) => ch.classList.remove('activo'));
    renderEsquema();
    e.target.reset();
    $('#campoNombre').focus();
  });

  $('#modoLocal').addEventListener('click', () => cambiarMotor('local'));
  $('#modoIA').addEventListener('click', () => cambiarMotor('ia'));

  $('#btnExtraer').addEventListener('click', extraer);
  $('#btnEjemplo').addEventListener('click', () => {
    const p = plantillaActiva || 'contactos';
    if (!esquema.length) cargarPlantilla(p);
    $('#inputTexto').value = EJEMPLOS[p] || EJEMPLOS.contactos;
    avisar('Texto de ejemplo cargado. Pulsa "Extraer".');
  });
  $('#btnAgregarFila').addEventListener('click', agregarFila);
  $('#btnCSV').addEventListener('click', exportarCSV);
  $('#btnJSON').addEventListener('click', copiarJSON);

  // Estado inicial: plantilla Contactos + texto de ejemplo (listo para la captura).
  cargarPlantilla('contactos');
  $('#inputTexto').value = EJEMPLOS.contactos;
  renderTabla();

  if (/[?&]demo=ia/.test(location.search)) { cambiarMotor('ia'); extraer(); }
  else if (/[?&]demo=1/.test(location.search)) extraer();
}

function cambiarMotor(m) {
  motor = m;
  $('#modoLocal').classList.toggle('activo', m === 'local');
  $('#modoIA').classList.toggle('activo', m === 'ia');
  avisar(m === 'ia' ? 'Modo IA activado: al extraer se usara Cloudflare Workers AI.' : 'Modo local activado (reglas, sin conexion).');
}

if (typeof document !== 'undefined' && document.getElementById('formCampo')) {
  iniciar();
}

/* Exporta el nucleo para pruebas con Node (check.js). */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { extraerRegistro, extraerLote, aCSV, extraerTelefonos, esPuroNumero, PLANTILLAS };
}
