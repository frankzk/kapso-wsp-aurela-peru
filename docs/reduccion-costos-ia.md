# Cómo bajamos el gasto de IA del bot de ventas por WhatsApp (Aurela Perú, Kapso)

Guía para replicar en otro bot. Todo lo de abajo está en producción en Aurela y medido con datos reales
(28-nov al 2-dic de 2026). Los IDs, nombres de funciones y claves de KV son los de Aurela: en otro bot hay que
cambiarlos por los suyos.

## 0. Resultado

| | Antes | Después |
|---|---|---|
| Gasto IA por día (volumen similar) | ~US$ 123 | ~US$ 32 |
| Costo por conversación | US$ 0.11 | US$ 0.038 (y US$ 0.011 si el primer turno lo atiende código) |
| Costo por turno del agente | US$ 0.083 | US$ 0.030 |
| Tokens de entrada por llamada al modelo | 27,700 | 15,400 |
| Llamadas al modelo por turno | 4.6 | 3.5 |
| Calidad en el banco de pruebas | 261/289 chequeos (90 %) | 331/331, 331/331, 344/344 |
| Pedidos de clientes de anuncio (6 h) | 1.7 % | 1.6 % (sin diferencia medible) |

Cuatro cambios, en este orden de impacto:

1. **Modelo más barato** (GPT-4.1 → Gemini 3.7 Flash) junto con **prompt corto** (85k → 32k caracteres): −64 % por turno.
2. **Primer turno sin modelo**: la presentación del producto del anuncio la envía código, no el agente. Era el 79 % del gasto. −72 % por conversación en el grupo donde está activo.
3. **Herramientas que guardan variables solas** (`vars` en la respuesta): menos llamadas al modelo por turno.
4. Técnicas que ya teníamos de antes y conviene copiar: presentación en una sola herramienta, fotos de seguimiento sin IA y no contestar "ok/gracias".

---

## 1. Primero: medir dónde se va el dinero

No cambies nada sin esto. En Kapso cada llamada al modelo deja un evento `agent_token_usage` en la ejecución, con
el costo real en `payload.raw_usage_json.cost` (con OpenRouter viene informado; con OpenAI directo no, y hay que
calcularlo con los tokens y el precio de lista).

```python
# API: https://api.kapso.ai/platform/v1  header X-API-Key
GET /workflows/{workflow_id}/executions?per_page=100&page=N
GET /workflow_executions/{execution_id}/events?per_page=100&page=N   # paginar con meta.has_next

for ev in events:
    if ev["event_type"] == "agent_token_usage":
        p = ev["payload"]
        raw = p["raw_usage_json"]            # a veces viene como texto JSON: json.loads
        cost = raw.get("cost")               # US$
        p["input_tokens"], p["output_tokens"], p["cache_read_tokens"], p["model"]
```

Agrupa las llamadas por "turno" (llamadas de la misma ejecución separadas por menos de 90 s) y luego mira:

- costo por turno y por conversación, por día;
- **qué turno se lleva el gasto**: en Aurela el primer turno de cada conversación (cliente llega del anuncio →
  buscar producto → presentar) era el **79 %**, porque casi todos los que hacen clic no vuelven a escribir;
- tokens de entrada por llamada (tamaño del prompt + historial + respuestas de herramientas) y % en caché.

Esa última cifra es la que te dice si el problema es el prompt (mucha entrada) o el número de llamadas.

---

## 2. Prompt corto (85,000 → 32,000 caracteres)

El prompt viejo era una acumulación de parches. Lo reescribimos en 14 secciones con estas reglas:

- **Reglas duras primero** (10–11 líneas que mandan sobre todo lo demás: no inventar datos, no escribir URLs,
  no repetir datos que el cliente ya dio, formato de WhatsApp, etc.).
- **Una sola vez cada regla.** El viejo repetía lo mismo en 3–4 secciones con matices distintos.
- **Ejemplos solo donde arreglan un error observado**; nada de diálogos completos de ejemplo.
- **Lo que hace el código no se explica al modelo.** Si una herramienta ya guarda la etapa o envía la
  presentación, el prompt dice "la herramienta lo hace; tú no", en una línea.
- **Instrucciones en la respuesta de la herramienta**, no en el prompt: la herramienta devuelve
  `instrucciones: "La presentación YA se envió... llama complete_task"` y el prompt no necesita cubrir ese caso.

Secciones finales: 1 reglas duras · 2 herramientas · 3 identificar el producto · 4 presentar · 5 ubicación y
cobertura · 6 contraentrega · 7 agencia · 8 fotos y video · 9 promos/totales/carrito · 10 entrega · 11 objeciones ·
12 reclamos/post-venta/derivar · 13 cómo termina tu turno · 14 tono y formato.

El prompt actual completo está en `workflows/aurela-sales-bot/definition.json` (nodo `sales-agent`, `system_prompt`).

**Ojo:** el prompt corto con el modelo viejo salió **peor** (255/294 en el banco) que el largo con el modelo viejo.
Prompt y modelo se cambian juntos y se revierten juntos.

---

## 3. Modelo más barato: GPT-4.1 → Gemini 3.7 Flash (vía OpenRouter en Kapso)

Configuración del nodo agente:

```json
"provider_model_name": "google/gemini-3.7-flash",
"reasoning_effort": "low",
"temperature": "0.2"
```

Precio efectivo medido en nuestras llamadas: entrada US$ 0.75/M, entrada en caché US$ 0.075/M, salida US$ 3.75/M.
GPT-4.1 a precio de lista: US$ 2.00/M, 0.50/M y 8.00/M.

Costos de este cambio que hay que aceptar o mitigar:

- **Más lento**: respuesta de texto 3 s → 7 s de mediana (p90 6 s → 17 s). No vimos efecto en pedidos.
- **Menos caché**: 91 % → 37 % de la entrada en caché. Igual sale mucho más barato.

### Trampas de Gemini que nos costaron (y la regla que las arregla)

1. **Pierde el texto si en la misma respuesta llama una herramienta.** El cliente se quedaba sin respuesta.
   Regla en el prompt (sección 13):
   > REGLA DE ENVIO: un texto solo le llega al cliente si es tu respuesta FINAL y va SOLA, sin ninguna llamada de
   > herramienta en esa misma respuesta. Texto junto con una herramienta = el texto se PIERDE. Primero haz TODAS
   > las llamadas que necesites, lee sus resultados, y al final escribe el mensaje. Al enviarlo tu turno termina
   > solo: NO llames complete_task después de un texto.

   Y para los casos donde sí hace falta texto + herramienta final (derivar a humano, voucher recibido), activar la
   herramienta por defecto `send_notification_to_user` y decirle que la use en la misma respuesta que
   `handoff_to_human`.
2. **A veces usa doble asterisco** (`**negrita**`), que en WhatsApp sale literal. Regla dura: "la negrita va con UN
   solo asterisco; PROHIBIDO el doble asterisco, los encabezados con # y las tablas".
3. **Conversaciones "estacionadas" al momento del cambio**: Kapso guarda el prompt VIEJO en su hilo pero usa el
   modelo NUEVO. El prompt viejo decía "llama complete_task siempre" y Gemini callaba. Lo resolvimos con una red
   de seguridad (abajo, sección 6.4).

### Cómo lo validamos antes de producción

Banco de pruebas de 53 escenarios reales (anuncio, Lima/provincia, agencia, voucher, reclamo, audio, imagen,
stock agotado, "no me interesa", etc.), cada uno con chequeos automáticos. Se corre sobre un workflow copia
(archivado cuando no se usa) con las herramientas que escriben datos (crear pedido, avisar al equipo) cambiadas
por una función "stub" que responde ok sin hacer nada. Resultados: bot viejo 261/289; bot nuevo 331/331 dos
veces y 344/344.

---

## 4. Herramientas que guardan variables solas (`vars`)

En Kapso, si una función (herramienta del agente, nodo de función o decisión) devuelve en su JSON un objeto
`vars` en el nivel superior, **Kapso guarda esas variables del flujo**. Antes el agente gastaba una llamada extra
al modelo en `save_variable`.

```js
return {
  ok: true,
  order: { name: "#AUR123" },
  vars: { stage: "orden_creada" },          // la etapa queda guardada sin otra llamada del modelo
};
```

En Aurela: `presentar-producto` guarda `followup_hint`, `create-shopify-order` guarda `stage`
(`orden_creada` / `esperando_voucher` / `no_interesado`) y `notify-team` guarda `stage = "reclamo"`. El prompt
dice: "las herramientas guardan solas la etapa; lo ÚNICO que guardas tú es `stage="no_interesado"` ante un
rechazo claro".

---

## 5. Primer turno sin modelo (el cambio grande)

### Idea

El 79 % del gasto era esto: cliente hace clic en el anuncio y manda el texto predeterminado ("¡Hola! Quiero más
información") → el agente llama al buscador de productos → llama a la herramienta de presentación → llama a
`complete_task`. Tres o cuatro llamadas al modelo con el prompt entero para un paso que no decide nada.

Ahora, **antes del agente**, un nodo de función revisa si es el caso típico y, si lo es, envía la presentación
directamente (la misma que enviaba el agente) y el flujo pasa a los recordatorios. Si no es el caso típico, el
agente atiende como siempre.

### Cuándo se aplica (todas deben cumplirse)

1. Es el **primer contacto**: no hay ningún mensaje nuestro en la conversación.
2. El cliente mandó **1 a 3 mensajes de texto** (no audio ni imagen), el último hace menos de 15 min.
3. Uno de ellos trae el **clic del anuncio** (`referral.source_id`).
4. Ese anuncio **ya está enlazado a un producto** (en Aurela: KV `ctwa:<source_id>` = handle del producto; es el
   mismo mapa que usa el buscador de productos).
5. Lo que escribió es **solo la apertura**: todas sus palabras están en una lista de palabras genéricas ("hola,
   quiero, información, precio, promociones, tallas, colores, por favor…") o son palabras del nombre del producto o
   del texto del anuncio. Una ciudad, una cantidad, "medidas", una pregunta concreta → va al agente.
6. El producto existe y tiene stock.

En una simulación sobre 1,732 conversaciones reales de anuncio: el código habría atendido el **87.8 %** y en
**1,520 de 1,521** eligió el mismo producto que presentó el agente (la otra, el agente no usó la presentación
estándar). Lo que va al agente: 165 por mensaje con contenido, 24 clientes que ya tenían conversación, 8 audio/imagen.

### Cambios en el flujo (3 nodos nuevos)

Antes: `start → init-stage → init-hint → ack-guard → sales-agent`

Ahora: `start → init-stage → init-hint → init-auto → auto-present → auto-route → (presentado) fu-terminal`
                                                                                    `→ (agente) ack-guard → sales-agent`

```json
{ "id": "init-auto", "data": { "node_type": "set_variable",
  "config": { "variable_name": "presentacion_auto", "variable_value": "ninguna", "value_type": "string" } } },

{ "id": "auto-present", "data": { "node_type": "function",
  "config": { "function_id": "<id de la funcion>", "function_name": "presentar-producto",
              "save_response_to": "auto_present" } } },

{ "id": "auto-route", "data": { "node_type": "decide",
  "config": { "decision_type": "function", "function_id": "<id>", "function_name": "check-coverage",
    "conditions": [
      { "label": "presentado", "description": "La presentacion salio completa sin modelo: seguir con los recordatorios." },
      { "label": "agente", "description": "No aplicaba o no salio completa: lo atiende el agente como siempre." } ] } } }
```

`fu-terminal` es la entrada a la escalera de recordatorios (la misma a la que llega el agente cuando termina).

**Importante:** en una definición enviada por API, los nodos de función y decisión deben referenciar la función
con `function_id` + `function_name`. Con `function_slug` la ejecución falló con "Function is no longer available".

### La función del nodo (presentar-producto, modo "primer turno")

La misma función que el agente usa como herramienta. Distingue quién la llama: el agente manda `input` con el
handle; el nodo del flujo no manda `input` y sí manda `flow_events`.

```js
const nodeCall = !isObj(payload.input) && Array.isArray(payload.flow_events) && !input.handle;
if (nodeCall) return json(await primerTurno(input, payload, env));
```

Lo que hace `primerTurno`, en orden:

1. Interruptor y porcentaje (KV `primer_turno_auto`: `"off"` o 0–100; sin valor = apagado).
2. Lee el historial de la conversación (`GET /meta/whatsapp/v24.0/{phone_number_id}/messages?conversation_id=...`).
3. Revisa las condiciones de arriba. Si falla alguna: `{ ok: false, auto: true, reason: "..." }` y no envía nada.
4. Candado en KV (`auto_pres:<conversación>`, 1 h) para que un reintento no duplique la presentación.
5. Envía la presentación (video, texto con precio, 2 fotos, promos con botones Lima/Provincia), con 1.2 s entre
   mensajes. Si una foto o el video falla, sigue; si falla el texto o los botones, se corta.
6. **Corta a los 21 s pase lo que pase**: el nodo de función de Kapso falla a los 30 s y una ejecución fallida deja
   al cliente sin respuesta. La presentación real tarda 10 s de mediana, 14 s como máximo.
7. Guarda en KV el producto (para las fotos de los recordatorios) y responde:

```js
return {
  ok: true, auto: true, sent, handle,
  vars: {
    followup_hint: "te quedó pendiente el *Producto* — ...",
    presentacion_auto: 'SI: el sistema ya le envio al cliente la presentacion completa de *Producto* (handle x; precio S/ 89), con sus promos 3x2 y 5x3 y los botones Lima/Provincia. Quedo pendiente la pregunta "¿eres de Lima o de Provincia?".',
  },
};
// Si salió algo pero no todo: ok:false y presentacion_auto = "PARCIAL: ... solo logro enviar: video, precio. Completa lo que falta..."
```

Reparto por porcentaje, estable por conversación:

```js
function bucketOf(id) {                    // FNV-1a 32 bits
  let h = 2166136261;
  for (const ch of String(id || "")) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h % 100;
}
if (pct <= 0 || bucketOf(conversationId) >= pct) return no("fuera_del_porcentaje");
```

Cambiar el porcentaje sin desplegar: invocar la función con `{ "autoAdmin": { "pct": 50, "KAPSO_API_KEY": "<clave>" } }`
(sin la clave correcta no cambia nada; `"pct": "off"` lo apaga al instante).

### La decisión (check-coverage, `auto-route`)

```js
if (edges.includes("presentado") && edges.includes("agente")) {
  const out = isPlainObject(vars.auto_present) ? vars.auto_present : {};
  const done = out.ok === true && out.auto === true && out.dryRun !== true;
  return json({ next_edge: done ? "presentado" : "agente", reason: done ? "presentacion_sin_modelo" : String(out.reason || "sin_resultado") });
}
```

### El "precio" que llega mientras sale la presentación

1 de cada 4 clientes manda un segundo mensaje en menos de 30 s, casi siempre "precio". Si llega mientras se
envía la presentación o hasta 20 s después, la presentación ya lo contesta. En la decisión que ya teníamos antes
del agente (`ack-guard`: contestar o callar) se agregó: si `vars.presentacion_auto` empieza con `SI:`, el último
mensaje nuestro es el bloque de promos (de hace menos de 3 min), y todo lo que escribió el cliente después de su
primer mensaje es solo "precio / cuánto cuesta / info…", entonces **callar** (no despertar al agente).

### Lo que se agregó al prompt del agente

En la sección 13:

> PRESENTACION AUTOMATICA: cuando el cliente llega de un anuncio con el mensaje predeterminado, el SISTEMA le envía
> la presentación del producto (video/fotos, precio, promos 3x2 y 5x3, y los botones Lima/Provincia) antes de que
> tú intervengas. Lo sabes porque al final, en la sección 15, dice "SI: ..." con el producto y su handle. En ese
> caso ese producto YA está presentado (aplica NO RE-PRESENTAR): no llames presentar_producto para ese producto, no
> saludes de nuevo ni repitas precio y promos salvo que los pida; responde lo que el cliente escribió y avanza.
> Antes de dar tallas, colores, stock o precios llama shopify_product_lookup con product=<ese handle>. Si la sección
> 15 dice "PARCIAL: ...", completa solo lo que faltó. Si dice "ninguna", ignora este punto.

Y al final del prompt (Kapso reemplaza `{{vars.x}}` en el prompt del agente):

```
# 15. PRESENTACION AUTOMATICA DE ESTA CONVERSACION
{{vars.presentacion_auto}}
```

### Resultados en producción (al 20 % y luego al 50 %)

- 0 errores de ejecución en el paso nuevo; presentación por código 10 s de mediana, 14 s máximo.
- Costo por conversación: **US$ 0.011 por código vs US$ 0.040 por el agente** (−72 %).
- Las promos llegan unos 7 s antes (16 s vs 23 s desde el primer mensaje).
- Respuesta y pedidos: igual o mejor en el grupo por código (30 % vs 24 % respondió en la primera noche), pero
  todavía sin datos suficientes para afirmarlo. Se mide con el grupo del agente como control.
- El agente, en el segundo mensaje, sigue bien: no repite la presentación ni el saludo, pide distrito o ciudad,
  cotiza y cierra (183/183 chequeos en el banco de 18 escenarios de segundo mensaje).

---

## 6. Técnicas que ya teníamos (octubre) y conviene copiar si el otro bot no las tiene

1. **Presentación en una sola herramienta** (`presentar_producto`): antes el agente la armaba con 8–9 llamadas
   (buscar fotos, enviar 3 medios, enviar botones, guardar variable). Eran el 71 % de los tokens en ese momento.
   La herramienta envía todo y responde "ya se envió, llama complete_task".
2. **Fotos de los recordatorios sin IA**: los recordatorios 3 a 6 llevaban una foto enviada por un mini-agente
   (3–4 llamadas al modelo cada uno). Ahora es un nodo de función (`foto-seguimiento`) que manda la siguiente foto
   del último producto presentado (guardado en KV por la presentación).
3. **No contestar acuses**: una decisión antes del agente (`ack-guard`) calla si el último mensaje del cliente es
   "ok", "gracias", un emoji o una reacción, y el último mensaje del bot no dejó una pregunta pendiente.
4. **Red de seguridad "turno sin respuesta"** (noviembre): en la decisión que sigue al agente, si el último mensaje
   del cliente quedó sin respuesta (máximo 30 min de antigüedad, un reintento por mensaje, se vuelve a mirar a los
   2.5 s), se reactiva al agente una vez. No ahorra dinero, pero hace seguro cambiar de modelo o de prompt.
5. **Recordatorios con menos mensajes** (28-nov): 3 recordatorios (no 6) a quien nunca contestó después de la
   presentación, y ninguno a quien se despidió ("gracias, la próxima semana te aviso"). No toca la IA, pero baja
   el volumen de mensajes.

---

## 7. Cómo lo probamos sin arriesgar producción (orden que seguimos)

1. **Pruebas unitarias** con `fetch` simulado (tienda y API de Kapso): casos que aplican, que no aplican, fallos de
   envío, sin número de celular, porcentaje, interruptor.
2. **Simulación en sombra** sobre conversaciones reales: la función tiene un modo `dryRun + shadow` que mira cada
   conversación como estaba antes de nuestro primer mensaje y dice qué habría hecho, sin enviar nada. Comparamos
   contra lo que hizo el agente (mismo producto o no).
3. **Banco del segundo mensaje**: workflow copia con el prompt nuevo y `presentacion_auto` ya cargada, para ver
   cómo sigue el agente después de una presentación que no hizo él.
4. **Despliegue dormido**: funciones y flujo nuevos en producción con el interruptor en 0. Verificamos que las
   conversaciones reales pasan por los nodos nuevos sin errores (agregan ~1 s).
5. **20 %**, revisión a las 2 h y a las 12 h, luego **50 %**. Comparación A/B contra el grupo del agente.

Antes de cada despliegue: comprobar que el código vivo de la función es igual a la última versión del repo (si
no, alguien lo cambió desde la consola y un despliegue lo borraría). Guardar copia del código y de la definición
del flujo vivos para poder volver atrás.

---

## 8. Comportamiento de Kapso que comprobamos con pruebas

- **Nodo de función**: recibe `execution_context` (`vars`, `system`, `context` con `conversation_id` y
  `phone_number`), `flow_events`, `flow_info` y `whatsapp_context`; no recibe `input`. Si responde con `vars`, se
  guardan; `save_response_to` guarda la respuesta completa en esa variable.
- **Nodo de función que responde error (no 2xx), lanza excepción o tarda más de 30 s → la ejecución falla** y el
  cliente se queda sin respuesta. Por eso el límite propio de 21 s y el `try/catch` que siempre responde 200.
- **Decisión por función**: recibe además `available_edges`; responde `{ next_edge, reason, vars }` (las `vars`
  también se guardan). Una decisión de 15 s funcionó.
- **Prompt del agente**: acepta `{{vars.nombre}}` y lo reemplaza en cada turno.
- **Historial**: el agente ve los mensajes anteriores de la conversación aunque los haya enviado una función.
- **Mensajes que llegan mientras la ejecución está ocupada** (en un nodo de función): por API, reanudar da 422;
  en producción los mensajes reales quedaron en cola y se entregaron en la siguiente espera.
- **Conversaciones estacionadas** conservan el prompt viejo en su hilo hasta que vuelven a entrar al agente.
- **Definiciones por API**: usar `function_id` + `function_name` en nodos de función y decisión.

---

## 9. Lo que evaluamos y NO hicimos (todavía)

- **Mezclar OpenAI y Gemini en el mismo flujo**: se puede (un modelo por nodo agente), pero OpenAI solo gana en
  velocidad y cuesta casi el triple. No hizo falta.
- **DeepSeek** (V4 Flash está en Kapso, ~US$ 0.07–0.09/M entrada): más barato por token, pero no hay pasos
  "livianos" con modelo en el flujo; el único es el agente. No lo probamos para conversar.
- **Recortar la respuesta del buscador de productos** (lo que devuelve entra completo al contexto): pendiente;
  requiere banco de pruebas.

---

## 10. Plan sugerido para el otro bot (en orden)

1. **Medir** (sección 1): costo por día, por conversación y por tipo de turno. Si el primer turno es la mayoría
   del gasto, el punto 4 es lo que más rinde.
2. **Lo barato y seguro primero**: `vars` en las respuestas de herramientas (sección 4), presentación en una sola
   herramienta, fotos de recordatorio sin IA, no contestar acuses (sección 6). Ninguno cambia el comportamiento.
3. **Red de seguridad "turno sin respuesta"** (6.4) antes de tocar modelo o prompt.
4. **Primer turno sin modelo** (sección 5), con interruptor, simulación en sombra y subida por porcentaje.
5. **Prompt corto + modelo barato**, juntos, con un banco de pruebas de escenarios reales y las reglas de la
   sección 3 desde el principio (texto solo como respuesta final, un asterisco).

Para ir rápido: los puntos 2 y 4 no necesitan cambiar de modelo y no cambian lo que el cliente ve. El punto 5 es
el que más ahorra por turno, pero también el que más puede romper; no lo hagas sin banco de pruebas.

---

## 11. Cómo revertir (Aurela)

- Primer turno sin modelo: invocar `presentar-producto` con `{ "autoAdmin": { "pct": "off", "KAPSO_API_KEY": "..." } }`.
  Efecto inmediato, sin desplegar.
- Recordatorios v2: KV `recordatorios_v2 = "off"`. Red de seguridad: KV `red_sin_respuesta = "off"`.
- Modelo y prompt: volver al commit anterior a `7686a49` (prompt largo **y** GPT-4.1, juntos).

Archivos de referencia en este repo: `functions/presentar-producto/index.js` (función `primerTurno`),
`functions/check-coverage/index.js` (`routeFollowup`, `decideAckGuard`, `presentationJustAnswered`,
`turnLeftUnanswered`), `workflows/aurela-sales-bot/definition.json` (flujo y prompt) y las pruebas en
`functions/*/test/`.
