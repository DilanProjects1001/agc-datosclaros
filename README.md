# 🧹 DatosClaros IA

**Demo en vivo:** https://agc-datosclaros.pages.dev

**Convierte texto desordenado en una tabla ordenada, lista para tu hoja de calculo.**

Pegas datos sueltos (correos de contactos, pedidos, curriculums, facturas...) y la
herramienta los organiza en una **tabla editable** que puedes **exportar a CSV** o
**copiar como JSON**. Funciona en el navegador, sin instalar nada.

![Interfaz](ui_shots/iter_1.png)
![Resultados con IA](ui_shots/iter_2_ai_result.png)

## ✅ Que hace (en palabras simples)

1. **Defines los campos** que quieres (nombre, email, telefono, monto, fecha...) o eliges
   una **plantilla** (Contactos, Pedidos, Curriculums, Facturas).
2. **Pegas el texto**, un registro por linea.
3. Eliges el motor: **Local (reglas)** o **🤖 Usar IA**. Pulsas **Extraer** y aparece una
   tabla ordenada. Puedes **corregir cualquier celda**, **agregar filas**,
   **exportar a CSV** o **copiar el JSON**.

## 🤖 Dos motores de extraccion

- **Local (reglas):** funciona sin internet, con expresiones regulares (emails, telefonos,
  fechas, montos). Ideal para datos bien separados por comas.
- **IA en la nube:** usa **Cloudflare Workers AI** para entender texto mas desordenado y
  devolver los campos del esquema. No necesita ninguna API key del usuario. Si la IA no
  responde, la app **cae automaticamente** al motor local.

## ▶️ Como abrirlo

Abre `index.html` con doble clic. No necesita internet ni instalacion.

## 🧠 Estado del proyecto

- **Paso 1 — LISTO:** interfaz completa + **motor local por reglas** (regex):
  detecta emails, telefonos, fechas, montos/numeros y reparte el texto restante a los
  campos de tipo texto. Autotest: **25 pasadas, 0 fallidas** (`node check.js`).
- **Paso 2 (este) — LISTO:** motor **IA en la nube** con Cloudflare Workers AI. Nueva
  Pages Function `POST /api/extract` que extrae los campos del esquema desde texto libre.
  Toggle **🤖 Usar IA** en la interfaz, indicador de carga y **respaldo automatico** al
  motor local si la IA falla. Probado en local con `wrangler pages dev` (ver `SELFTEST.md`).
- **Paso 3 — LISTO:** **base de datos D1** (`agc-datosclaros-db`, tabla `extractions`):
  cada extraccion con IA se guarda para historial/auditoria. **Desplegado** en Cloudflare
  Pages: **https://agc-datosclaros.pages.dev** (verificado HTTP 200 y guardado en D1).

## 🔧 Probar el motor IA en local

```bash
npx wrangler pages dev . --port 8788
# luego, en otra terminal:
curl -X POST http://localhost:8788/api/extract -H "Content-Type: application/json" \
  -d '{"schema":[{"name":"nombre","type":"texto"},{"name":"email","type":"email"}],"text":"Juan Perez, juan@example.com"}'
```

Requiere un archivo `.dev.vars` (ignorado por git) con `CLOUDFLARE_ACCOUNT_ID` y
`CLOUDFLARE_API_TOKEN` para que la Function pueda llamar a Workers AI.

## 🧱 Stack

HTML + CSS + JavaScript puro (sin CDNs, sin dependencias). El motor de extraccion vive
en `assets/app.js` y esta cubierto por `check.js`. Ver [`SELFTEST.md`](SELFTEST.md).

## 💼 Que demuestra

Extraccion de datos estructurados desde texto libre: una de las tareas mas pedidas hoy
en las ofertas de desarrollador con IA (*structured output / function calling*). Este
paso sienta la base; el siguiente la potencia con un LLM real.

---

*Proyecto de portafolio · Ciclo "Herramientas Full-Stack con IA". Distinto de los
proyectos previos (DocuMente IA / RAG y Radar de Opiniones / sentimiento).*
