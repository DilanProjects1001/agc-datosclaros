/* =========================================================================
   check.js — Autotest del motor local de extraccion (sin navegador).
   Ejecuta: node check.js   ->  exit 0 si todo pasa, exit 1 si algo falla.
   ========================================================================= */
'use strict';

const { extraerRegistro, extraerLote, aCSV, extraerTelefonos, esPuroNumero, PLANTILLAS } = require('./assets/app.js');

let pasadas = 0, fallidas = 0;
function ok(nombre, cond) {
  if (cond) { pasadas++; console.log('  OK  ' + nombre); }
  else { fallidas++; console.log('  XX  ' + nombre); }
}

console.log('== Telefonos ==');
ok('detecta telefono con lada y espacios', extraerTelefonos('llamar al +52 55 1234 5678 hoy').length === 1);
ok('detecta telefono de 10 digitos juntos', extraerTelefonos('tel 5544332211').length === 1);
ok('no confunde un monto con telefono', extraerTelefonos('cuesta $1,299.00 pesos').length === 0);

console.log('== Puro numero ==');
ok('reconoce 1299.00 como numero', esPuroNumero('1299.00') === true);
ok('reconoce $12,500 como numero', esPuroNumero('$12,500') === true);
ok('texto con letras no es numero', esPuroNumero('Laptop Dell') === false);

console.log('== Extraccion de un registro (Contactos) ==');
const c = extraerRegistro('Juan Perez, juan.perez@gmail.com, +52 55 1234 5678, Acme S.A.', PLANTILLAS.contactos);
ok('email correcto', c.email === 'juan.perez@gmail.com');
ok('telefono correcto', c.telefono === '+52 55 1234 5678');
ok('nombre (texto 1) correcto', c.nombre === 'Juan Perez');
ok('empresa (texto 2) correcta', c.empresa === 'Acme S.A.');

console.log('== Extraccion de un registro (Pedidos) ==');
const p = extraerRegistro('Laptop Dell, 2, 1299.00, 2026-05-10', PLANTILLAS.pedidos);
ok('producto correcto', p.producto === 'Laptop Dell');
ok('cantidad correcta', p.cantidad === '2');
ok('monto correcto', p.monto === '1299.00');
ok('fecha correcta', p.fecha === '2026-05-10');

console.log('== Extraccion de un registro (Curriculums) ==');
const cv = extraerRegistro('Ana Garcia, Desarrolladora Frontend, Globant, 4', PLANTILLAS.curriculums);
ok('nombre cv', cv.nombre === 'Ana Garcia');
ok('puesto cv', cv.puesto === 'Desarrolladora Frontend');
ok('empresa cv', cv.empresa === 'Globant');
ok('anios_exp cv', cv.anios_exp === '4');

console.log('== Extraccion por lote ==');
const lote = extraerLote('Juan, juan@a.com, 5544332211, Acme\n\n  \nMaria, maria@b.com, 5511122233, Beta', PLANTILLAS.contactos);
ok('una fila por linea no vacia', lote.length === 2);
ok('cada fila tiene todos los campos', lote.every((f) => 'nombre' in f && 'email' in f && 'telefono' in f && 'empresa' in f));

console.log('== CSV ==');
const csv = aCSV(PLANTILLAS.contactos, lote);
ok('la primera linea es la cabecera', csv.split('\n')[0] === 'nombre,email,telefono,empresa');
ok('el CSV tiene 3 lineas (cabecera + 2 filas)', csv.split('\n').length === 3);
const csvEsc = aCSV([{ nombre: 'a' }], [{ a: 'x, y' }]);
ok('escapa comas con comillas', csvEsc.split('\n')[1] === '"x, y"');

console.log('== Robustez ==');
ok('sin esquema devuelve vacio', extraerLote('lo que sea', []).length === 0);
ok('texto vacio devuelve vacio', extraerLote('', PLANTILLAS.contactos).length === 0);

console.log('\nResultado: ' + pasadas + ' pasadas, ' + fallidas + ' fallidas.');
process.exit(fallidas === 0 ? 0 : 1);
