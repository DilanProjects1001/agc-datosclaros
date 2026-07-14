# Pruebas automaticas — DatosClaros IA (paso 1: motor local)

El archivo `check.js` valida el motor de extraccion **sin necesidad de navegador**.

## Como ejecutarlo

```bash
node check.js
```

Devuelve **exit 0** si todo pasa y **exit 1** si algo falla.

## Que se prueba (25 verificaciones)

1. **Telefonos**: detecta numeros con lada/espacios y de 10 digitos juntos; no confunde un monto con un telefono.
2. **Puro numero**: reconoce `1299.00` y `$12,500` como numeros; un texto con letras no lo es.
3. **Extraccion de un registro (Contactos)**: email, telefono, nombre y empresa quedan en el campo correcto.
4. **Extraccion de un registro (Pedidos)**: producto, cantidad, monto y fecha correctos.
5. **Extraccion de un registro (Curriculums)**: nombre, puesto, empresa y anios_exp correctos.
6. **Extraccion por lote**: una fila por linea no vacia; cada fila trae todos los campos.
7. **CSV**: la primera linea es la cabecera; el numero de lineas es correcto; escapa comas con comillas.
8. **Robustez**: sin esquema o con texto vacio no rompe (devuelve lista vacia).

## Resultado de la ultima corrida

```
Resultado: 25 pasadas, 0 fallidas.
EXIT=0
```

## Motor IA en la nube (paso 2)

- [x] **Motor IA (Workers AI) devuelve datos estructurados correctamente.**

  Prueba manual contra la Pages Function `POST /api/extract`, servida en local con
  `npx wrangler pages dev . --port 8788`. Se enviaron un esquema y un texto y la IA
  devolvio un array JSON con un objeto por registro, con los campos del esquema.

  - Caso 1 (nombre, email): `{"success":true,"items":[{"nombre":"Juan Perez","email":"juan@example.com"}]}`
  - Caso 2 (Contactos, 3 registros): devolvio los 3 objetos con nombre, email, telefono y empresa correctos.
  - Caso 3 (esquema vacio): manejo de error `{"success":false,"error":"Falta el esquema de campos"}`.

  Evidencia completa (salida real de los comandos): `ui_shots/iter_2_curl_output.txt`.

  **Nota de modelo:** la mision pedia `@cf/meta/llama-3-8b-instruct`, DEPRECADO por
  Cloudflare el 2026-05-30. El 8B vigente (`llama-3.1-8b-instruct-fp8`) devolvia codigo
  en vez de JSON, asi que se uso `@cf/meta/llama-3.3-70b-instruct-fp8-fast` (vigente y fiable).

## Evaluacion visual

- `ui_shots/iter_1.png` — pantalla inicial (plantilla Contactos + texto de ejemplo).
- `ui_shots/iter_1_resultados.png` — tabla de resultados con el motor local.
- `ui_shots/iter_2_ai_result.png` — modo **IA en la nube** activo y tabla poblada con los
  registros extraidos por Workers AI a traves de la interfaz (revisada manualmente).
