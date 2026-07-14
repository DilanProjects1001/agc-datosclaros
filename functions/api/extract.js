/* =========================================================================
   Pages Function: POST /api/extract
   Motor de IA en la nube. Extrae datos estructurados desde texto libre segun
   un esquema, usando Workers AI de Cloudflare.

   Nota de modelo: la mision pedia '@cf/meta/llama-3-8b-instruct', pero ese
   modelo fue DEPRECADO por Cloudflare el 2026-05-30. Se probo el 8B vigente
   '@cf/meta/llama-3.1-8b-instruct-fp8', pero devolvia codigo en vez del JSON
   pedido (poca fidelidad al instructivo). Se usa el modelo vigente y fiable
   '@cf/meta/llama-3.3-70b-instruct-fp8-fast', que respeta el formato JSON.
   ========================================================================= */

const MODELO = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

export async function onRequestPost({ request, env }) {
  const json = (o, s = 200) =>
    new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json; charset=utf-8' } });

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ success: false, error: 'JSON invalido en la peticion' }, 400);
  }

  const schema = Array.isArray(body && body.schema) ? body.schema : [];
  const text = (body && body.text ? String(body.text) : '').trim();
  if (!schema.length) return json({ success: false, error: 'Falta el esquema de campos' }, 400);
  if (!text) return json({ success: false, error: 'Falta el texto a procesar' }, 400);

  const listaCampos = schema.map((c) => '- ' + c.name + ' (' + (c.type || 'texto') + ')').join('\n');
  const ejemplo = '[' + JSON.stringify(schema.reduce((a, c) => { a[c.name] = ''; return a; }, {})) + ']';
  const sistema =
    'Eres un extractor de datos que SOLO responde con un array JSON valido. ' +
    'NO escribes codigo, NO explicas, NO usas markdown ni comillas invertidas. ' +
    'Respondes unicamente el array JSON, empezando por [ y terminando por ].';
  const prompt =
    'Extrae los datos del texto segun este esquema (nombre y tipo: texto, email, telefono, ' +
    'fecha, numero). Cada linea del texto es un registro. Usa exactamente los nombres de campo ' +
    'del esquema. Si un dato no aparece, usa cadena vacia.\n\n' +
    'Esquema:\n' + listaCampos + '\n\n' +
    'Formato de salida (un objeto por cada linea del texto):\n' + ejemplo + '\n\n' +
    'Texto:\n' + text + '\n\nDevuelve SOLO el array JSON:';

  let salidaTexto;
  try {
    salidaTexto = await ejecutarIA(env, prompt, sistema);
  } catch (e) {
    return json({ success: false, error: 'Fallo al llamar a Workers AI: ' + String(e) }, 502);
  }

  const arr = extraerArrayJson(salidaTexto);
  if (!arr) {
    return json({ success: false, error: 'La IA no devolvio un JSON valido', crudo: String(salidaTexto).slice(0, 300) }, 502);
  }

  // Normaliza cada objeto a los nombres de campo del esquema.
  const items = arr.map((o) => {
    const fila = {};
    schema.forEach((c) => { fila[c.name] = o && o[c.name] != null ? String(o[c.name]) : ''; });
    return fila;
  });

  // Guarda la extraccion en D1 (no bloquea la respuesta si la BD no esta disponible).
  let guardado = false;
  if (env.DB && typeof env.DB.prepare === 'function') {
    try {
      await env.DB
        .prepare('INSERT INTO extractions (schema, extracted_data) VALUES (?, ?)')
        .bind(JSON.stringify(schema), JSON.stringify(items))
        .run();
      guardado = true;
    } catch (e) { /* si la tabla no existe, se omite el guardado */ }
  }

  return json({ success: true, items: items, guardado: guardado, modelo: MODELO });
}

/** Llama a Workers AI: primero por REST (token de cuenta), luego por binding env.AI. */
async function ejecutarIA(env, prompt, sistema) {
  const mensajes = [
    { role: 'system', content: sistema || 'Responde solo con JSON valido.' },
    { role: 'user', content: prompt },
  ];
  const opciones = { messages: mensajes, temperature: 0.1, max_tokens: 1200 };

  if (env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_API_TOKEN) {
    const resp = await fetch(
      'https://api.cloudflare.com/client/v4/accounts/' + env.CLOUDFLARE_ACCOUNT_ID + '/ai/run/' + MODELO,
      {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + env.CLOUDFLARE_API_TOKEN, 'Content-Type': 'application/json' },
        body: JSON.stringify(opciones),
      }
    );
    const data = await resp.json();
    if (!data.success) {
      throw new Error((data.errors && data.errors[0] && data.errors[0].message) || 'error de la API de Workers AI');
    }
    return (data.result && (data.result.response || data.result.text)) || '';
  }

  if (env.AI && typeof env.AI.run === 'function') {
    const salida = await env.AI.run(MODELO, opciones);
    return (salida && (salida.response || salida.result)) || '';
  }

  throw new Error('No hay credenciales de Workers AI (CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN o binding AI).');
}

/** Extrae el primer array JSON valido de un texto (tolerante al ruido del LLM). */
function extraerArrayJson(txt) {
  if (txt == null) return null;
  if (Array.isArray(txt)) return txt;
  const s = String(txt);
  const i = s.indexOf('[');
  const j = s.lastIndexOf(']');
  if (i === -1 || j === -1 || j <= i) return null;
  try {
    const a = JSON.parse(s.slice(i, j + 1));
    return Array.isArray(a) ? a : null;
  } catch (e) {
    return null;
  }
}
