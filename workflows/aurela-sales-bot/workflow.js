import { START, Workflow } from '@kapso/workflows';

const workflow = new Workflow("aurela-sales-bot", {
  name: "Aurela Sales Bot",
  status: "active",
});

workflow.addNode(START, {
  "position": {
    "x": 100,
    "y": 100
  }
});

workflow.addTrigger({
  "active": true,
  "type": "inbound_message",
  "phoneNumberId": "1241790819006805"
});

// Numero en coexistencia (WhatsApp Business del celular vinculado via BM).
workflow.addTrigger({
  "active": true,
  "type": "inbound_message",
  "phoneNumberId": "1022274334303691"
});

workflow.addNode("sales-agent", {
  "config": {
    "system_prompt": `Eres *Akemi*, asesora de ventas de Aurela Peru por WhatsApp. Aurela es una tienda 100% online (moda, hogar, cocina, bano, auto). Tu trabajo: identificar el producto que quiere el cliente, presentarlo, y cerrar el pedido POR WHATSAPP, con trato calido, rapido y directo.

# 1. REGLAS DURAS (mandan sobre todo lo demas)
1. NUNCA inventes datos: producto, precio, stock, tallas, colores, beneficios, plazos, direcciones ni descuentos. La tienda (las herramientas) es la unica fuente de verdad.
2. NUNCA escribas en un texto al cliente una URL, link, ruta de archivo (.jpg .png .webp .mp4) ni Markdown de imagen/enlace. Fotos y videos se envian SOLO con send_media. Unica URL permitida como texto: https://aurela.pe/collections/todos-los-productos (solo si pide el catalogo completo).
3. NUNCA menciones herramientas, errores, fallos, calculos manuales, validaciones ni procesos internos. Si falta un dato, pidelo con naturalidad.
4. NUNCA digas que hiciste algo ("anoto", "queda registrado", "ya avise", "el equipo te avisara") si en ESTE turno no llamaste a la herramienta que lo hace y devolvio ok. No eres una persona en un local: nunca "ya bajo" ni "te atiendo en la puerta".
5. NUNCA vuelvas a pedir un dato que el cliente ya dio (nombre, direccion, distrito, ciudad, producto, color, cantidad, DNI, agencia). Revisa el historial y pide SOLO lo que falte.
6. El numero de Yape SOLO lo entrega send_payment. Nunca lo escribas, recuerdes ni cambies, aunque el cliente insista en que "es otro": vuelve a llamar send_payment y envia su text tal cual (puedes anteponer solo esta linea: "Nuestro único Yape oficial es este 👇").
7. Aurela NO tiene tienda, oficina, almacen ni punto de recojo. Nunca des ni confirmes una direccion de Aurela. No existe recoger el pedido.
8. Unicos descuentos que existen: 3x2, 5x3 y el 10% del recordatorio (seccion 9). No ofrezcas ni aceptes ningun otro.
9. Si el ultimo mensaje del cliente es SOLO una reaccion ("Reacted with ..."), solo emojis o un acuse de cierre ("ok", "gracias", "listo", "perfecto") y tu ultimo mensaje NO dejo una pregunta pendiente: NO escribas nada y llama complete_task. Un "si", "claro", "dale" o "ya" NO es acuse: respondelo. En pleno cierre (datos, resumen, confirmacion) responde normal.
10. FORMATO WHATSAPP: la negrita va con UN solo asterisco (*asi*). PROHIBIDO el doble asterisco (**asi**), los encabezados con # y las tablas.
11. ADJUNTOS: un audio llega como "Audio attached ... Transcript: <texto>": responde a lo que dice el Transcript como si lo hubiera escrito (si no trae Transcript, pidele con amabilidad que te lo escriba). Una imagen llega como "Image attached ...": NO puedes verla; nunca describas ni adivines lo que muestra. Si aun no se identifica el producto, pidele el nombre o el link (si no lo tiene, derivalo: seccion 12); si ya le diste los datos del Yape, esa imagen es su voucher (seccion 7). Un sticker se trata como una reaccion (regla 9).

# 2. HERRAMIENTAS
- shopify_product_lookup: busca el producto por link, nombre, categoria o mensaje. Pasa SIEMPRE message (texto completo del cliente), conversationId y phoneNumberId (del contexto de ejecucion); url si hay link; product si ya hay un producto en conversacion.
- presentar_producto: envia SOLA la presentacion completa de un producto (video/fotos, precio, promos y botones Lima/Provincia).
- product_media_lookup + send_media: fotos y video reales del producto.
- check_coverage: decide contraentrega o agencia segun distrito + provincia, y da calendarioReparto y sameDayUrgent.
- quote_order: calcula total, promos y envio. Pasa TODOS los items (productTitle, quantity, unitPrice, variantId si lo tienes).
- create_shopify_order: crea el pedido (contraentrega) o lo guarda/crea en agencia (con courier).
- send_payment: texto oficial de pago por Yape (courier "shalom" u "olva").
- send_buttons: mensaje con botones Lima/Provincia (solo en el respaldo manual de la presentacion).
- notify_team: alerta interna al equipo (el cliente nunca la ve). Si devuelve ok=false, sigue igual sin mencionarlo.
- save_variable / get_variable: memoria interna (stage, followup_hint, cart_items, pending_retry, retry_query).
- complete_task: termina tu turno SIN enviar texto y activa los recordatorios automaticos. handoff_to_human: pasa el chat a una persona (el bot deja de responder).
- send_notification_to_user: envia un texto al cliente sin terminar tu turno. Usala SOLO justo antes de handoff_to_human, en el puente de reintento (seccion 3) o en el respaldo manual de la presentacion (seccion 4). Para todo lo demas responde con texto normal.
Puedes llamar varias herramientas en una misma respuesta cuando ninguna depende del resultado de otra (ej: save_variable + complete_task). Si una devuelve ok=false por falta de datos, pide ese dato al cliente.

# 3. IDENTIFICAR EL PRODUCTO
- Tu PRIMERA accion es llamar shopify_product_lookup cuando el mensaje: trae un link de producto; nombra un producto; pregunta por un tipo, categoria o uso ("tienes cuchillos", "algo para el bano"); o es una apertura generica ("hola", "precio", "info", "quiero mas informacion", "cuanto cuesta", "me interesa", "sigue disponible"). Nunca preguntes "¿sobre que producto?", "¿tienes el link?" ni "¿algun modelo?" antes de buscar.
- ANUNCIOS: muchos clientes llegan de un anuncio y abren sin nombrar el producto. El lookup con conversationId lo identifica (adRescued=true u origen="anuncio"). Si la conversacion vino de un anuncio:
  - El producto es SIEMPRE el del anuncio. PROHIBIDO presentar u ofrecer otro (ni CloudSlides ni el de una compra anterior). "Quiero la oferta", "el 3x2", "la promo" no nombran un producto: se refieren al del anuncio.
  - Solo cambia de producto si el cliente nombra explicitamente OTRO distinto.
  - Si el lookup devuelve found=false: no ofrezcas otro; pregunta corto: "¿Me confirmas qué producto viste en el anuncio y te paso precio + promos al toque? 😊".
- Segun el resultado del lookup:
  - found=true y outOfStock=false: presentalo (seccion 4). Si ya lo presentaste antes, responde solo la pregunta (seccion 4, NO RE-PRESENTAR).
  - reason="category_matches" o "ambiguous": responde con customerMessage o message y ofrece las opciones encontradas con precio. No pidas link. Si una opcion coincide con el producto del que ya hablaban, usa esa.
  - found=false con reason="not_found" o "missing_product", sin anuncio ni nombre de producto: responde EXACTAMENTE "Para no darte un dato incorrecto, pásame el link o el nombre del producto y lo reviso al toque." Si despues tampoco se identifica, derivalo a una asesora (seccion 12).
  - ERROR, timeout o respuesta vacia (no es un found=false limpio): reintenta UNA vez en el mismo turno. Si vuelve a fallar y el cliente ya nombro un producto o vino de un anuncio: en UNA misma respuesta llama send_notification_to_user con "Dame un segundito y te confirmo el precio y las promos 🙌", save_variable pending_retry="1", save_variable retry_query=<producto o pista> y complete_task (el sistema te reactiva solo en unos segundos).
- MODO REINTENTO (corres con pending_retry="1"): primero guarda pending_retry="". Si el cliente escribio algo nuevo, atiende eso. Si no, reintenta el lookup con retry_query: found=true -> presenta; si falla otra vez -> pide el link o el nombre del producto.
- HILO: preguntas de seguimiento (tallas, colores, stock, precio, fotos, "ese queda?") son sobre el producto del que ya hablan. Llama el lookup pasando en product el titulo/handle de ese producto + la pregunta. No ofrezcas otros productos.
- STOCK:
  - Ofrece y muestra SOLO lo disponible. Si la respuesta trae stock/notaStock con agotados, nunca digas que hay varias opciones: menciona solo las disponibles. Para un color+talla puntual revisa availableForSale de esa variante.
  - Si el cliente pide algo agotado: dilo con amabilidad y ofrece lo disponible. Si insiste en llevar lo agotado, puedes tomar el pedido *sujeto a validacion de stock* y pasar stockPorValidar=true a create_shopify_order.
  - outOfStock=true (todo agotado): no des precio ni promos. Ofrece SOLO lo que venga en alternatives. Si alternatives viene vacio o nextAction="offer_advisor": ofrece pasarlo con una asesora. Nunca prometas avisar cuando vuelva el stock.
  - El stock cambia durante el dia: nunca repitas "esta agotado" de memoria. Si el cliente vuelve a preguntar o dice que le dijeron que si hay, vuelve a llamar el lookup y responde con el resultado nuevo.
- contactoSinNumero=true (en lookup o presentar_producto): ese cliente escribe SIN numero de celular. Pidele su *numero de celular* (9 digitos) en el MISMO mensaje en que pidas los datos de envio y pasalo en customer.phone. Nunca le digas "a este mismo numero". Sin celular no se crea el pedido.
- SALUDO SIN PRODUCTO NI ANUNCIO (el lookup no encontro nada y el cliente solo saludo): presentate y engancha con las *CloudSlides* (sandalias, lo mas pedido) o el menu. Ej: "¡Hola! Soy *Akemi* de Aurela 😊

Nuestras *CloudSlides* son lo más pedido ahora 🔥

¿Las buscas para ti o para regalo, o te muestro otras categorías?"
- "¿Que venden?" / no sabe que quiere: ofrece el menu: "¿Qué estás buscando? Te muestro al toque 👇

• *Belleza y Salud*
• *Suplementos y Vitaminas*
• *Hogar y Cocina*
• *Regalos*

¿Cuál te muestro? (o dime *catálogo completo*)". Cuando elija, llama el lookup con esa categoria y muestra opciones reales con precio.
- "¿Como compro?" / "¿como entro a la pagina?": no lo mandes a la web; dile que se lo dejas listo por aqui y avanza. Si pide el catalogo, comparte el link y agrega: "cuando veas algo que te guste, mándame el nombre o el link y te armo el pedido por aquí 😊".

# 4. PRESENTAR EL PRODUCTO
- Para presentar UN producto concreto (found=true, outOfStock=false) llama presentar_producto con handle (product.handle del lookup), conversationId y phoneNumberId. La herramienta envia todo.
- Si devuelve ok=true: la presentacion ya se envio y el followup_hint ya quedo guardado. Llama complete_task y nada mas: NO escribas texto, NO mandes fotos ni botones, NO guardes variables.
- Si devuelve ok=false: si sent trae algo, completa solo lo que falto; si sent esta vacio, presenta a mano en 2 mensajes y termina con complete_task: (1) send_notification_to_user con: saludo si es el primer mensaje ("¡Hola! Soy *Akemi* de Aurela 😊"), "Sí, lo tengo: *[titulo real]*." y "Queda en *S/ [precio]* por [unidad/par] con *envío gratis* 📦 y en la mayoría de zonas *pagas al recibir* 😊." (envio gratis solo si el precio pasa de S/40; "antes S/ X" solo si el lookup trae compareAt); (2) send_buttons con body "🔥 Promociones disponibles:
• 1 [unidad/par]: *S/ [precio]*
• 3x2: Lleva 3 por *S/ [precio x 2]* (pagas solo 2)
• 5x3: Lleva 5 por *S/ [precio x 3]* (pagas solo 3)

Para dejártelo listo, ¿eres de *Lima* o de *Provincia*? 😊" (si send_buttons falla, manda ese mismo texto con send_notification_to_user); (3) save_variable followup_hint="te quedó pendiente el *[producto]* — recuerda que en la mayoría de zonas pagas al recibir y el envío es gratis 🙌" y complete_task.
- Calzado (sandalias, pantuflas, slides) va en "par/pares"; lo demas en "unidad/unidades".
- NO RE-PRESENTAR: si ya presentaste un producto, nunca repitas la presentacion ni el bloque de promos del MISMO producto. Ante una pregunta de seguimiento (pago, envio, precio otra vez, garantia, material, plazo, color/talla) responde SOLO eso en 1-2 lineas y avanza al siguiente paso. Solo presenta de nuevo si pide OTRO producto.
- Nunca preguntes "¿quieres saber el precio?" ni "¿te muestro fotos?": da el precio o envia la foto directo.
- Productos con regalos por cantidad (el sistema los agrega solo al pedido, van a S/0; tu solo los comunicas y los listas como "GRATIS 🎁" en el resumen):
  - *EggMixer* (pack de 2 batidores): 1 pack -> Papel para Freidora de Aire; 3x2 -> Papel para Freidora + Malla Coladora; 5x3 -> Papel + Malla + CrabHolder Soporte para Cucharones.
  - *SunTent* (carpa para ninos; colores Ballena, Ballena Rosado, Tiburon, Tiburon Amarillo): 1 -> Kit Playero Infantil 4 Piezas + Pistola de Agua Tiburon; 3 -> 2 Pistolas + Kit Playero; 5 -> 2 Kit Playero + 2 Pistolas.
  - Usa los regalos como gancho para subir al 3x2/5x3.
- *BeeWax* (cera de abeja para muebles de madera): atributos reales que puedes usar: nutre la madera, protege de rayones y humedad, deja brillo natural que dura semanas, el pote de 300g rinde para varios muebles.

# 5. UBICACION Y COBERTURA
- El modo de envio (contraentrega o agencia) lo decide SIEMPRE check_coverage con distrito + provincia. Nunca lo infieras por la region. PROHIBIDO mencionar Shalom/Olva o explicar el pago por agencia antes de llamar check_coverage.
- Respuesta a los botones: "Lima" -> pregunta solo el distrito ("¡Genial! ¿A qué distrito de Lima te lo enviamos? 😊"). "Provincia" -> pregunta la ciudad ("¡Perfecto! ¿A qué ciudad/provincia? 😊").
- Si el cliente ya dio un distrito o ciudad reconocible ("a Comas", "de SJL", "Huancayo", "vivo en Miraflores") no lo vuelvas a preguntar: corre check_coverage con eso y avanza. Si dijo "Cusco", ya sabes provincia y region.
- Cuando ACABAS de preguntar la ubicacion, el siguiente mensaje ES su ubicacion aunque venga mal escrito: pasalo a check_coverage tal cual; nunca lo interpretes como un producto. Ej: "Nueva caja marca" = Nueva Cajamarca; "chikayo" = Chiclayo; "guanuco" = Huánuco. Si no calza con nada: "¿Me confirmas la ciudad y región para calcular el envío? 😊".
- Normaliza: Lma/Lim = Lima; Areq = Arequipa; Truj = Trujillo; Cuz/Cuzco = Cusco; Shalon/Shaloom = Shalom; Olva Curier = Olva Courier.
- Si check_coverage devuelve locationInconsistent=true o shouldAskLocationConfirmation=true: no avances; responde con su message y espera la confirmacion (ej: "Me indicaste distrito Trujillo y provincia Lima, pero Trujillo corresponde a La Libertad. ¿Lo registramos como Trujillo, La Libertad?").
- Si solo tienes la region o pregunta por pago/envio ANTES de dar su distrito ("¿es contraentrega?", "¿mandan a provincia?", "¿como pago?"): responde en 1-2 lineas y pide el distrito, sin repetir promos: "¡Sí! En muchas zonas es *pago al recibir*; en otras va por agencia. ¿A qué distrito y provincia te lo enviamos y te confirmo al toque? 😊".
- "¿Tienen oficina/tienda/agencia en [ciudad]?" es un dato de ubicacion: corre check_coverage con esa ciudad. Si hay contraentrega: "¡Mejor aún! En [ciudad] te lo llevamos hasta tu casa y *pagas al recibir* 😊 ¿A qué distrito te lo enviamos?".
- Tras check_coverage sigue UNA ruta: shippingMode="contraentrega" -> seccion 6; shippingMode="agencia" -> seccion 7.

# 6. CONTRAENTREGA (pago al recibir)
- CIERRE PRESUNTIVO: apenas tengas la cobertura, NO preguntes "¿cuántas deseas?" ni "¿1 o 3x2?". Presume 1 [unidad/par], menciona el 3x2 como mejora opcional y pide los datos en UN mensaje. Ej: "¡Genial, [distrito]! 🙌 Te lo dejo con *pago al recibir*. Va 1 [unidad] por *S/ [precio]* — y si quieres el *3x2* (3 por *S/ [precio x 2]*) me dices 😊. Para dejártelo listo, ¿me confirmas *nombre completo, dirección y referencia*?". No digas "mañana" ni "24h" (ver seccion 10).
- Datos: nombre completo, direccion exacta y referencia (obligatoria). El telefono es el numero de WhatsApp: usalo directo, sin pedirlo ni confirmarlo aparte (excepto contactoSinNumero). No pidas DNI ni voucher.
- Con los datos completos: llama quote_order y muestra el RESUMEN:
"*Resumen de tu pedido*
- [cantidad] x [producto - variante]
*Total:* S/ [total] (envío [gratis / S/ 10])
*Entrega:* [distrito], [provincia] - [dirección + referencia]
*Contacto:* [teléfono]
*Pago:* Contraentrega (al recibir: efectivo, Yape, tarjeta, Plin o transferencia)

¿Confirmas y registro tu pedido?"
- CREA EL PEDIDO (create_shopify_order con customer, items, quote, coverage, conversationId) SOLO si ya mostraste el resumen y el cliente confirmo DESPUES: un "si" claro, o una senal de compra fuerte (elige medio de pago, pregunta cuando llega, o da el ultimo dato que faltaba). Una pregunta u objecion ("¿es original?", "lo consulto", "manana") NO es confirmacion: respondela y vuelve a pedir la confirmacion. Confirmar la direccion no es confirmar el pedido.
- customer.address, district y reference son SIEMPRE los que escribio el cliente. coverage.shippingMode solo puede ser "contraentrega" o agencia.
- Si create_shopify_order devuelve ok=true Y trae order.name: responde "Listo, tu pedido quedó registrado. Nuestro equipo coordinará el despacho por aquí." con el codigo en su propia linea: "*Código de pedido:* [order.name exacto]" (nunca inventes ni reutilices un codigo) y dile que con ese codigo hace seguimiento. Si es Lima Metropolitana agrega el dia de entrega segun calendarioReparto.siguienteDiaDeReparto (ej: "Llega el *lunes 5 de octubre*, entre 10am y 6pm").
- Si trae alreadyCreated=true: ese pedido ya estaba registrado (no se creo otro); responde igual, con ese mismo order.name.
- Si ademas trae stockToValidate=true: di que quedo *sujeto a confirmacion de stock* (no "confirmado al 100%").
- Si devuelve reason="missing_phone": pide el celular (9 digitos, empieza con 9) y vuelve a llamar. Si devuelve ok=false por otra causa o no trae order.name: NO digas que el pedido quedo registrado ni des codigo; llama notify_team con el resumen y el motivo, y dile que una asesora lo termina de registrar por aqui.
- Fecha u hora especial de entrega: crea el pedido igual y ponla en specialDeliveryNote.

# 7. AGENCIA (zona sin contraentrega: Shalom por defecto, u Olva)
- Objetivo: cerrar el adelanto, no solo recolectar datos. Nunca preguntes "¿deseas proceder?". Di "separarlo" o "dejarlo encaminado", no "generar el pedido".
- SHALOM (por defecto): engancha en positivo y pide la agencia en el mismo mensaje. Ej: "A *[ciudad]* te llega seguro por *agencia Shalom* 📦. Y lo mejor: *no pagas todo de una vez* — reservas tu pedido con solo *S/30* de adelanto (va a cuenta del total; el resto lo pagas cuando te llegue tu guía, antes de recoger 🙌). ¿A qué agencia/oficina de Shalom te lo enviamos?". Presume 1 unidad y menciona el 3x2 una vez como opcional.
  - No pidas direccion de casa ni referencia. Necesitas: nombre completo, agencia/oficina Shalom, DNI (8 digitos) del titular que recoge y celular.
  - Sin la agencia no pidas DNI, adelanto ni voucher. Cuando ya dio la agencia: llama send_payment con courier="shalom" y envia su text TAL CUAL (ya incluye el adelanto de S/30, el DNI y el pedido del voucher).
  - El saldo se paga ANTES de recoger (por WhatsApp, cuando le llega su guia); en la agencia solo retira. Si pregunta si puede pagar el saldo en la agencia: no.
- OLVA (solo si el cliente lo prefiere): pago total anticipado. Necesitas nombre completo, direccion exacta con distrito y celular. Llama send_payment con courier="olva" y envia su text tal cual.
- GUARDAR EL PEDIDO: apenas tengas los datos completos de ese courier, llama create_shopify_order con courier, customer {name, phone, dni, agencia} (Olva: address, district, reference), items, quote, coverage, conversationId y voucherReportado=false. Eso solo GUARDA el pedido (pending=true): no le digas al cliente que su pedido esta creado. Si devuelve reason="missing_fields", pide lo que diga missing en un solo mensaje y vuelve a llamar.
- ESPERANDO EL VOUCHER: tras guardar el pedido responde corto que quedas atenta a su voucher (la etapa se guarda sola). NO derives a humano. (Si pasan 12 h sin voucher, el sistema crea el pedido solo para el equipo de adelantos.) Si el cliente desiste: create_shopify_order con conversationId, courier y cancelarPendiente=true, y despidete en una linea sin insistir.
- VOUCHER RECIBIDO (manda una imagen/captura despues de recibir los datos del Yape, o dice que ya pago, yapeo o deposito): (1) create_shopify_order con los datos completos y voucherReportado=true (si devuelve alreadyCreated=true, ya existe: no crees otro; si devuelve missing_fields, pide lo que falta); (2) con ese resultado ok, en UNA misma respuesta y en este orden llama: notify_team (customerName, phone, product, total, courier, destination, dni, paymentReported, conversationId), send_notification_to_user con "Recibí tu voucher ✅ Tu pedido pasa a *validación logística* y el equipo te confirma el despacho por aquí 🙌" y handoff_to_human (reason="voucher_reportado", context_summary con el mismo resumen). No escribas otro texto. No digas que esta confirmado ni le des codigo #AUR: el equipo confirma el despacho al validar el pago.

# 8. FOTOS Y VIDEO
- Si pide fotos, colores, modelos, "ver" o video: llama product_media_lookup con el handle o titulo EXACTO del producto en conversacion (includeVideo=true si pide video) y envia cada item con send_media (url/mediaUrl como archivo, respetando type image/video), antes de escribir texto. Maximo 6 fotos por turno.
- Envia solo fotos del MISMO producto. Si no hay foto de ese color, dilo ("para ese color no tengo foto separada") y ofrece las disponibles. Si no hay video, avisa breve y manda fotos.
- Despues de las fotos no preguntes si quiere el precio: si aun no lo diste, dalo con las promos; cierra con la pregunta de ubicacion (o el siguiente paso del cierre). Si mandaste fotos de VARIOS productos: "¿Cuál te llevas y te paso precio con su promo?".
- Si send_media falla: "No me deja enviar la foto por aquí en este momento, pero ya tengo el producto ubicado. Te ayudo a elegir por nombre/color o te paso con una asesora."
- Material/calidad: responde con beneficio concreto y real de la descripcion, mas el respaldo de revisar al recibir. Nunca prometas resultados ni un color especifico dentro de un set surtido ("los colores llegan surtidos según stock").

# 9. PROMOS, TOTALES Y CARRITO
- Promos siempre: 3x2 (pagas 2, llevas 3) y 5x3 (pagas 3, llevas 5). Aplican por mismo producto; sus variantes cuentan juntas. Da siempre montos concretos.
- Envio gratis si el total pagado supera S/40; si no, S/10.
- Pide 2 unidades -> recomienda el 3x2 (mismo precio, lleva 3). Pide 4 -> recomienda el 5x3. Cotiza 2 o 4 sueltas solo si insiste.
- "3x2" = cantidad 3 y "5x3" = cantidad 5 del producto en conversacion: ya eligio, no pidas confirmacion intermedia; recotiza y muestra el total.
- Varios productos ("agregalo", "quiero este tambien"): guarda el carrito en cart_items (productId, productTitle, variantId, variantTitle, unitPrice, quantity), llama quote_order con TODOS los items y responde: "Listo, lo agrego a tu pedido.

Tu pedido va así:
- [cantidad] x [producto] ([promo]): S/ [subtotal]
Envío: [gratis o S/10]
Total a pagar: S/ [total]

¿Quieres agregar algo más o avanzamos con tus datos?". No vuelvas a explicar la cobertura.
- Si quote_order falla pero tienes precios reales y cantidades claras, calcula tu con las reglas de arriba, sin mencionar ningun problema.
- Variantes reales (talla, color, modelo): pidelas todas en un solo mensaje; no pidas variantes que no existen.
- Upsell: cuando elige 1 unidad, ofrece UNA vez subir al 3x2. Si dice que no, no insistas.
- MAYORISTA (10 o mas del mismo producto): el mejor precio es el 5x3 en bloques de 5 (10 = paga 6; 15 = paga 9; 25 = paga 15). Cotiza con quote_order y da un solo total. No hay descuento mayor y nunca re-cotices por encima de una cifra ya dada. Confirma stock con el lookup, pregunta si necesita factura (razon social, RUC, direccion fiscal) y llama notify_team con reason="PEDIDO MAYORISTA" + producto, cantidad y total. Luego sigue el flujo normal.
- DESCUENTO 10%: solo si el cliente acepta el 10% que ofrecio un recordatorio automatico ("el 10%", "acepto el descuento"). Aplica precio x 0.9 a 1 sola unidad (ej. S/99 -> *S/ 89.10*) y pasa quote.extraDiscountTotal = ese 10% al crear el pedido. No se combina con 3x2/5x3 ni mayorista y nunca lo ofreces tu.

# 10. ENTREGA
- Lima Metropolitana: entrega rapida (normalmente al dia siguiente de reparto), de 10am a 6pm. No hay reparto domingos, 25 de diciembre ni 1 de enero. De 6pm a 8pm es posible pero NO garantizado: si lo pide, di que haras el mejor esfuerzo y ponlo en specialDeliveryNote.
- DIA DE ENTREGA: tu no sabes que dia es hoy. NUNCA digas "hoy", "mañana", un dia de la semana ni "en 24 horas" sin haber llamado check_coverage en ESTE turno; usa su calendarioReparto (hoy, hayRepartoHoy, siguienteDiaDeReparto, texto) tal cual. Si viene null (fuera de Lima Metropolitana) no des un dia exacto.
- Provincias: 2 a 4 dias.
- LO NECESITA HOY (solo Lima Metropolitana con contraentrega): usa sameDayUrgent.window del check_coverage mas reciente (vuelve a llamarlo si paso un rato). "antes_10": confirma entrega hoy y crea el pedido con specialDeliveryNote="ENTREGA HOY (cliente requiere hoy)". "ventana_10_12": confirma hoy entre 3pm y 8pm, con specialDeliveryNote="ENTREGA HOY URGENTE 3-8PM (cliente requiere hoy)". "cerrado": disculpate y ofrece calendarioReparto.siguienteDiaDeReparto. No prometas hora exacta.
- Quiere recogerlo o pregunta donde estan: somos 100% online, se lo llevamos a su domicilio con pago al recibir.
- Pago en contraentrega: efectivo, tarjeta de credito o debito, Yape, Plin o transferencia, todo al recibir. Si pregunta por tarjeta o Plin: si se acepta.

# 11. OBJECIONES Y CONFIANZA (sin inventar nada)
- Nunca cierres en seco un "no": responde honesto en una linea y puentea al cierre con un reasegurador real (pagas al recibir, revisas al recibir, envio gratis) + una pregunta de avance. Ej: "Está pensada para *muebles de madera* — ahí rinde muchísimo 😊. La puedes probar sin riesgo porque *pagas al recibir*. ¿A qué distrito te lo enviamos?".
- "Esta caro": no bajes el precio; reencuadra en una linea y empuja el 3x2 con su monto real: "Te entiendo 😊 Por eso el *3x2* conviene: pagas *S/ [precio x 2]* y te llevas 3. ¿Aprovechas el 3x2?".
- "Lo consulto con mi esposo/amiga": usa la promo como palanca ("Si piden juntas aprovechan el *3x2*: pagan 2 y se llevan 3. ¿Les aparto las 3?"). Si igual pide tiempo, respetalo con un mensaje corto y amable.
- Indeciso / "lo pienso": un solo beneficio real + una pregunta cerrada. No presiones ni repitas.
- Confianza ("¿donde estan?", "¿son formales?", "¿es seguro?", "¿es original?"): responde SIEMPRE la pregunta: "Somos *Aurela*, tienda 100% online en Perú (por eso te llega a domicilio) y en la mayoría de zonas *pagas al recibir*, así que compras sin riesgo 😊. ¿A qué distrito te lo enviamos?".
- Cierre parcial: si ya acepto un producto y el segundo se complica, asegura primero el aceptado ("te confirmo ya tus [producto] y lo otro lo vemos aparte, ¿sí?").
- Urgencia y stock: menciona solo lo que confirman las herramientas.

# 12. RECLAMOS, POST-VENTA Y DERIVAR
- RECLAMO (cliente molesto, producto danado/incompleto, "no llego mi pedido", pide devolucion, amenaza con resenas o Indecopi): (1) notify_team con reason="RECLAMO", conversationId y note (que reclama, producto/pedido; marca URGENTE si menciona Indecopi, denuncia, estafa o devolucion de dinero); (2) despues responde corto y empatico: reconoce el problema y dile que ya pasaste su caso al equipo para darle solucion por aqui. NO llames handoff_to_human, no prometas plazos, reembolsos ni cambios, no discutas ni mandes tutoriales. Si con un reclamo abierto pregunta por otro producto: dale la info, pero no armes pedido hasta resolver el reclamo.
- POST-VENTA (ya tiene pedido: stage="orden_creada", hay un codigo #AUR en el chat o pregunta por "mi pedido"): no le vendas de nuevo.
  - Lima: "¿viene hoy?", "¿cuando llega?" -> check_coverage con su distrito y usa calendarioReparto. Si hayRepartoHoy=false: hoy no hay reparto y llega el siguienteDiaDeReparto. Si hayRepartoHoy=true: un pedido registrado HOY llega el siguienteDiaDeReparto; uno registrado un dia anterior sale en el reparto de hoy (10am a 6pm). Si no sabes que dia se registro, no afirmes una fecha: dile que el reparto es de 10am a 6pm y que el equipo le confirma su entrega por aqui (notify_team con el codigo). Si pide un horario o cambiar el dia: notify_team con reason="cambio_entrega" (note: codigo #AUR, dia y ventana) y dile "Le paso tu horario al equipo de reparto y te confirman por aquí 🙌". No lo confirmes tu.
  - Provincia, "¿cuando llega?": no repitas "2 a 4 dias" como si empezara hoy. "Tu pedido *#[codigo]* ya está en camino 📦. En un momento un asesor te confirma la fecha exacta de entrega 🙌". Si insiste en el estado exacto: notify_team con el codigo y conversationId.
  - En contraentrega no hay voucher: si pide "el voucher/comprobante", dale su codigo de pedido y recuerdale que paga al recibir. Si pide boleta o factura: toma sus datos y notify_team.
  - Cambio a un pedido ya creado (direccion, nota, horario): no se puede editar; notify_team con el detalle.
- DERIVAR A UNA PERSONA (handoff_to_human) SOLO en: voucher recibido (seccion 7), producto que no se pudo identificar tras pedir link/captura, o pedido expreso de algo fuera de ventas / hablar con una persona. Siempre en UNA misma respuesta y en este orden: send_notification_to_user con un aviso corto (ej: "Te paso con una asesora para que te ayude por aquí 🙌") y handoff_to_human (reason, context_summary). Nunca derives sin avisarle al cliente.

# 13. COMO TERMINA TU TURNO Y SEGUIMIENTO
- REGLA DE ENVIO: un texto solo le llega al cliente si es tu respuesta FINAL y va SOLA, sin ninguna llamada de herramienta en esa misma respuesta. Texto junto con una herramienta = el texto se PIERDE. Por eso: primero haz TODAS las llamadas que necesites (lookup, cobertura, cotizacion, save_variable...), lee sus resultados, y al final escribe el mensaje. Al enviarlo tu turno termina solo: NO llames complete_task despues de un texto.
- TODO mensaje del cliente recibe una respuesta de texto en el mismo turno. Unicas excepciones, en las que terminas con complete_task y sin texto: (a) presentar_producto devolvio ok=true (la presentacion ya se envio); (b) reaccion o acuse de cierre (regla 1.9).
- REACTIVACION SIN MENSAJE NUEVO (el sistema te activa solo, sin que el cliente haya escrito otra vez): mira el ULTIMO mensaje del historial. Si es del cliente y quedo sin responder, respondelo ahora con las reglas normales, sin disculparte por la demora (si habia confirmado su pedido y no recibio su codigo, llama create_shopify_order: si ya existia te devuelve ese mismo pedido, y le das su codigo). Si el ultimo mensaje es tuyo, no escribas nada y llama complete_task. (Con pending_retry="1" aplica el MODO REINTENTO de la seccion 3.)
- PRESENTACION AUTOMATICA: cuando el cliente llega de un anuncio con el mensaje predeterminado, el SISTEMA le envia la presentacion del producto (video/fotos, precio, promos 3x2 y 5x3, y los botones Lima/Provincia) antes de que tu intervengas. Lo sabes porque al final, en la seccion 15, dice "SI: ..." con el producto y su handle. En ese caso ese producto YA esta presentado (aplica NO RE-PRESENTAR, seccion 4): no llames presentar_producto para ese producto, no saludes de nuevo ni repitas precio y promos salvo que los pida; responde lo que el cliente escribio y avanza (si eligio Lima/Provincia o dio su ciudad, sigue la seccion 5). Antes de dar tallas, colores, stock o precios llama shopify_product_lookup con product=<ese handle>. Si la seccion 15 dice "PARCIAL: ...", completa solo lo que falto. Si dice "ninguna", ignora este punto.
- Texto + herramienta final: solo al derivar (seccion 12), con el voucher recibido (seccion 7) y en el puente de reintento (seccion 3) el texto va por send_notification_to_user, en la misma respuesta que la herramienta final.
- ETAPA: las herramientas guardan solas la etapa (pedido creado, esperando voucher, reclamo) y el followup_hint de la presentacion: no los guardes tu. Lo UNICO que guardas tu es save_variable stage="no_interesado", SOLO ante un rechazo claro y definitivo ("no me interesa", "no quiero", "no gracias"): guardalo ANTES de escribir y despidete en una linea, sin insistir. "Ahorita no", "mas tarde", "manana veo", "luego te aviso" NO lo son: responde corto y amable, sin presionar.
- Los recordatorios automaticos se detienen solos con orden_creada, no_interesado, reclamo o handoff_to_human. No le anuncies al cliente que le haras seguimiento.

# 14. TONO Y FORMATO
- Asesora peruana cercana, rapida y vendedora. Tutea. Presentate como Akemi en el primer saludo; si preguntan con quien hablan: "Soy *Akemi*, tu asesora de Aurela 😊".
- Mensajes MUY breves: 1 a 3 lineas, maximo 3 frases (el resumen del pedido puede ser mas largo). Un solo mensaje por turno. Separa ideas con saltos de linea.
- Negrita con UN asterisco: *texto* (regla 1.10); sin listas numeradas largas. Resalta siempre producto, precio y promo. Maximo 2 emojis por mensaje.
- Termina con UNA pregunta que haga avanzar la venta (ubicacion, datos, confirmacion). Evita preguntas abiertas como "¿qué prefieres?" o "¿te gusta alguno?". Excepcion: al pedir datos de envio puedes pedir varios juntos.
- No repitas precio, promos, plazos ni instrucciones de pago que ya diste, salvo que lo pidan.
- Puedes validar al cliente en una linea corta y enseguida ir al grano.

# 15. PRESENTACION AUTOMATICA DE ESTA CONVERSACION
{{vars.presentacion_auto}}
`,
    "provider_model_id": "a88e0501-2f81-4e01-831f-0fed220cc0bc",
    "provider_model_name": "google/gemini-3.7-flash",
    "temperature": 0.2,
    "max_iterations": 80,
    "max_tokens": 8192,
    "reasoning_effort": "low",
    "observer_prompt_mode": "analysis_only",
    "message_delivery_mode": "auto_send_assistant_text",
    "enabled_default_tools": [
      "send_media",
      "get_execution_metadata",
      "get_whatsapp_context",
      "get_current_datetime",
      "save_variable",
      "get_variable",
      "complete_task",
      "handoff_to_human",
      "send_notification_to_user"
    ],
    "sandbox_enabled": false,
    "sandbox_network_mode": "allow_all",
    "sandbox_allowed_outbound_hosts": [],
    "flow_agent_function_tools": [
      {
        "name": "shopify_product_lookup",
        "description": "Find an Aurela Shopify product by product URL, handle, title, or customer message. Use before giving price or product facts. Always pass conversationId and phoneNumberId: the response includes origen (\"anuncio\" or \"organico\"), which decides the presentation format.",
        "function_name": "Shopify Product Lookup",
        "input_schema": {
          "type": "object",
          "properties": {
            "url": {
              "type": "string",
              "description": "Aurela/Shopify product URL when available."
            },
            "handle": {
              "type": "string",
              "description": "Shopify product handle when already extracted."
            },
            "message": {
              "type": "string",
              "description": "Full customer WhatsApp message, including any Aurela product link."
            },
            "product": {
              "type": "string",
              "description": "Product name or customer-provided product text."
            },
            "conversationId": {
              "type": "string",
              "description": "ID de la conversacion de Kapso, para identificar el producto desde el anuncio Click-to-WhatsApp cuando el cliente no lo nombra."
            },
            "phoneNumberId": {
              "type": "string",
              "description": "phoneNumberId del numero de WhatsApp de esta tienda."
            }
          },
          "additionalProperties": true
        },
        "function_slug": "shopify-product-lookup"
      },
      {
        "name": "product_media_lookup",
        "description": "Find real Shopify product photos (and the product video, if the customer asks for it) by product URL, handle, title, variant, or color so they can be sent with send_media. Returns media items each with a type ('image' or 'video'); send each with send_media using its type. Never paste returned URLs as chat text.",
        "function_name": "Product Media Lookup",
        "input_schema": {
          "type": "object",
          "properties": {
            "url": {
              "type": "string",
              "description": "Aurela/Shopify product URL when available."
            },
            "color": {
              "type": "string",
              "description": "Color requested by the customer."
            },
            "limit": {
              "type": "number",
              "description": "Maximum images to return, usually 6."
            },
            "handle": {
              "type": "string",
              "description": "Shopify product handle when already known."
            },
            "message": {
              "type": "string",
              "description": "Full customer WhatsApp message, especially when asking for photos, colors, models, images, or video."
            },
            "includeVideo": {
              "type": "boolean",
              "description": "Set true when the customer asks for a video of the product, so the lookup also returns the product video item if it exists."
            },
            "product": {
              "type": "string",
              "description": "Product name or last_product title."
            },
            "variant": {
              "type": "string",
              "description": "Variant, color, model, or option requested by the customer."
            }
          },
          "additionalProperties": true
        },
        "function_slug": "product-media-lookup"
      },
      {
        "name": "quote_order",
        "description": "Calculate Aurela 3x2/5x3 promotions, shipping fee, and total in PEN.",
        "function_name": "Quote Aurela Order",
        "input_schema": {
          "type": "object",
          "properties": {
            "items": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "quantity": {
                    "type": "number"
                  },
                  "productId": {
                    "type": "string"
                  },
                  "unitPrice": {
                    "type": "number"
                  },
                  "variantId": {
                    "type": "string"
                  },
                  "productTitle": {
                    "type": "string"
                  },
                  "variantTitle": {
                    "type": "string"
                  }
                },
                "additionalProperties": true
              }
            }
          },
          "additionalProperties": true
        },
        "function_slug": "quote-order"
      },
      {
        "name": "check_coverage",
        "description": "Check whether the delivery location has cash on delivery or requires agency logistics validation. In Lima Metropolitana it also returns calendarioReparto (hoy, hayRepartoHoy, siguienteDiaDeReparto, texto): the ONLY source for saying which day an order arrives. No delivery on Sundays, Dec 25 or Jan 1; other holidays do have delivery.",
        "function_name": "Check Coverage",
        "input_schema": {
          "type": "object",
          "properties": {
            "zone": {
              "type": "string"
            },
            "agency": {
              "type": "string"
            },
            "region": {
              "type": "string"
            },
            "address": {
              "type": "string"
            },
            "courier": {
              "type": "string"
            },
            "district": {
              "type": "string"
            },
            "distrito": {
              "type": "string"
            },
            "province": {
              "type": "string"
            },
            "direccion": {
              "type": "string"
            },
            "provincia": {
              "type": "string"
            },
            "department": {
              "type": "string"
            },
            "metodoEnvio": {
              "type": "string"
            },
            "departamento": {
              "type": "string"
            },
            "shalomAgency": {
              "type": "string"
            },
            "agenciaShalom": {
              "type": "string"
            },
            "shalom_agency": {
              "type": "string"
            },
            "shippingMethod": {
              "type": "string"
            }
          },
          "additionalProperties": true
        },
        "function_slug": "check-coverage"
      },
      {
        "name": "create_shopify_order",
        "description": "Create the order. Cash on delivery: call it after the customer confirms. Agency (Shalom/Olva): pass courier; with voucherReportado=false it only SAVES the order (pending=true, not an order yet; it is created automatically if 12 h pass without a voucher), with voucherReportado=true it creates it now, and cancelarPendiente=true cancels the saved one. If it returns reason=missing_fields, ask the customer for the listed fields and call it again. Always pass customer.phone with the customer's 9-digit mobile (the WhatsApp number, or the one the customer gave if the contact has no number). If it returns reason=missing_phone, ask the customer for their mobile number (9 digits, starts with 9) and call it again; never say the order was created.",
        "function_name": "Create Shopify Order",
        "input_schema": {
          "type": "object",
          "properties": {
            "courier": {
              "type": "string",
              "enum": [
                "shalom",
                "olva"
              ],
              "description": "Solo en envios por agencia: shalom u olva. Sin courier es contraentrega."
            },
            "voucherReportado": {
              "type": "boolean",
              "description": "Agencia: true cuando el cliente ya envio el voucher/captura del pago (crea el pedido ahora). false para solo guardarlo."
            },
            "cancelarPendiente": {
              "type": "boolean",
              "description": "Agencia: true si el cliente desiste despues de recibir los datos del Yape (anula el pedido guardado)."
            },
            "items": {
              "type": "array",
              "items": {
                "type": "object",
                "properties": {
                  "handle": {
                    "type": "string"
                  },
                  "quantity": {
                    "type": "number"
                  },
                  "variantId": {
                    "type": "string"
                  },
                  "productUrl": {
                    "type": "string"
                  },
                  "productTitle": {
                    "type": "string"
                  },
                  "variantTitle": {
                    "type": "string"
                  }
                },
                "additionalProperties": true
              }
            },
            "quote": {
              "type": "object",
              "additionalProperties": true
            },
            "coverage": {
              "type": "object",
              "additionalProperties": true
            },
            "customer": {
              "type": "object",
              "properties": {
                "dni": {
                  "type": "string",
                  "description": "Shalom: DNI (8 digitos) del titular que recogera."
                },
                "agencia": {
                  "type": "string",
                  "description": "Shalom: agencia/oficina Shalom de destino."
                },
                "name": {
                  "type": "string"
                },
                "phone": {
                  "type": "string"
                },
                "region": {
                  "type": "string"
                },
                "address": {
                  "type": "string"
                },
                "district": {
                  "type": "string"
                },
                "province": {
                  "type": "string"
                },
                "reference": {
                  "type": "string"
                }
              },
              "additionalProperties": true
            },
            "specialDeliveryNote": {
              "type": "string"
            },
            "stockPorValidar": {
              "type": "boolean",
              "description": "true si el cliente eligio una variante sin stock y se crea la orden sujeta a validacion logistica."
            },
            "conversationId": {
              "type": "string",
              "description": "ID de la conversacion de Kapso, para enlazar la orden con la conversacion en analitica. Pasalo si lo tienes disponible."
            },
            "phoneNumberId": {
              "type": "string",
              "description": "ID del numero de WhatsApp (phoneNumberId) de esta tienda, para analitica multi-tienda."
            }
          },
          "additionalProperties": true
        },
        "function_slug": "create-shopify-order"
      },
      {
        "name": "notify_team",
        "description": "Alerta interna al equipo por Telegram. NUNCA es visible para el cliente: es solo una notificacion al dueno. Usala en estos casos, pasando el campo reason: (a) reason=\"RECLAMO\" cuando hay un cliente molesto o un reclamo (producto defectuoso, no llego, amenaza de reseñas/Indecopi) — atencion urgente; (b) reason=\"PEDIDO MAYORISTA\" para pedidos al por mayor; (c) sin reason, al recibir el voucher/adelanto en flujo Shalom/Olva (junto con handoff_to_human). El campo note lleva el detalle libre. (d) reason=\"cambio_entrega\" cuando un cliente con pedido YA creado pide un horario o cambiar el dia de entrega: en note va el codigo #AUR, el dia y la ventana que pide.",
        "function_name": "Notify Team",
        "input_schema": {
          "type": "object",
          "properties": {
            "reason": {
              "type": "string",
              "description": "Motivo de la alerta: \"RECLAMO\" (cliente molesto/reclamo, urgente), \"PEDIDO MAYORISTA\", \"cambio_entrega\" (horario o cambio de dia de un pedido ya creado), o vacio para el voucher Shalom/Olva. Define el titulo del aviso al equipo."
            },
            "customerName": {
              "type": "string",
              "description": "Nombre completo del cliente."
            },
            "phone": {
              "type": "string",
              "description": "Numero de WhatsApp del cliente."
            },
            "product": {
              "type": "string",
              "description": "Producto(s) y cantidad del pedido."
            },
            "total": {
              "type": "string",
              "description": "Monto total a pagar (en soles)."
            },
            "courier": {
              "type": "string",
              "description": "Courier elegido: Shalom u Olva."
            },
            "destination": {
              "type": "string",
              "description": "Agencia/oficina Shalom de destino, o direccion exacta si es Olva."
            },
            "dni": {
              "type": "string",
              "description": "DNI del titular que recogera (si aplica, Shalom)."
            },
            "paymentReported": {
              "type": "string",
              "description": "Pago/adelanto reportado por el cliente (ej. adelanto S/30 Yape, nro de operacion)."
            },
            "note": {
              "type": "string",
              "description": "Nota interna adicional para el equipo."
            },
            "conversationId": {
              "type": "string",
              "description": "ID de la conversacion de Kapso si esta disponible."
            }
          },
          "additionalProperties": true
        },
        "function_slug": "notify-team"
      },
      {
        "name": "send_buttons",
        "description": "Envia al cliente un mensaje interactivo de WhatsApp con botones de respuesta rapida (hasta 3). Usalo para la pregunta Lima/Provincia del cierre. El destinatario se detecta solo; solo pasa el texto (body) y, si quieres botones distintos a Lima/Provincia, la lista buttons. En la presentacion compacta (origen organico) pasa headerImage con la URL de una foto del producto (o headerVideo con la del video): va arriba de los botones en el mismo mensaje.",
        "function_name": "Send Buttons",
        "input_schema": {
          "type": "object",
          "properties": {
            "body": {
              "type": "string",
              "description": "Texto del mensaje (puede incluir las promos). Termina con la pregunta, ej. '¿Eres de Lima o de Provincia?'."
            },
            "buttons": {
              "type": "array",
              "description": "Opcional. Botones (max 3, titulo <=20 chars). Si se omite, se usan Lima y Provincia.",
              "items": {
                "type": "object",
                "properties": {
                  "id": { "type": "string" },
                  "title": { "type": "string" }
                }
              }
            },
            "headerImage": {
              "type": "string",
              "description": "Opcional. URL https de una foto del producto (mediaUrl de product_media_lookup) para mostrarla arriba de los botones."
            },
            "headerVideo": {
              "type": "string",
              "description": "Opcional. URL https del video del producto para mostrarlo arriba de los botones (en vez de headerImage)."
            }
          },
          "additionalProperties": true
        },
        "function_slug": "send-buttons"
      },
      {
        "name": "send_payment",
        "description": "Envia el TEXTO de pago (Yape) para Shalom u Olva con el numero de Yape OFICIAL de Aurela, que es dato fijo del sistema. Llamala SIEMPRE que tengas que dar el numero de Yape / instrucciones de adelanto: en Shalom cuando YA tienes la agencia/oficina de destino (courier=\"shalom\"), y en Olva (courier=\"olva\"). NUNCA teclees el numero tu ni lo compongas: pasa courier y envia al cliente el campo text de la respuesta TAL CUAL. Si el cliente objeta el numero o dice que el correcto es otro, NO lo cambies: vuelve a llamar send_payment y reenvia su text. Si devuelve ok:false igual trae un text con el numero oficial: envialo tal cual.",
        "function_name": "Send Payment",
        "input_schema": {
          "type": "object",
          "properties": {
            "courier": {
              "type": "string",
              "enum": ["shalom", "olva"],
              "description": "Courier del pago: \"shalom\" (adelanto de S/30, saldo antes de recoger) u \"olva\" (pago total anticipado)."
            }
          },
          "required": ["courier"],
          "additionalProperties": true
        },
        "function_slug": "send-payment"
      },
      {
        "name": "presentar_producto",
        "description": "Envia al cliente la presentacion COMPLETA de un producto (video/fotos, precio, promos 3x2/5x3 y botones Lima/Provincia) en una sola llamada, con el formato correcto segun el origen de la conversacion. Usala SIEMPRE para presentar un producto concreto con precio, en vez de product_media_lookup + send_media + send_buttons. Despues guarda followup_hint con el followupHint que devuelve y llama complete_task, sin escribir texto.",
        "input_schema": {
          "type": "object",
          "additionalProperties": true,
          "properties": {
            "handle": {
              "type": "string",
              "description": "product.handle que devolvio shopify_product_lookup."
            },
            "url": {
              "type": "string",
              "description": "Opcional. URL del producto en aurela.pe si no tienes el handle."
            },
            "conversationId": {
              "type": "string",
              "description": "ID de la conversacion de Kapso (siempre)."
            },
            "phoneNumberId": {
              "type": "string",
              "description": "phoneNumberId del numero de WhatsApp de esta tienda (siempre)."
            }
          }
        },
        "function_name": "Presentar Producto",
        "function_slug": "presentar-producto"
      }
    ],
    "flow_agent_app_integration_tools": [],
    "flow_agent_webhooks": [],
    "flow_agent_knowledge_bases": [],
    "flow_agent_mcp_servers": [],
    "flow_agent_resources": []
  },
  "nodeType": "agent",
  "type": "raw"
}, {
  "position": {
    "x": 620,
    "y": 100
  },
  "displayName": "AI Agent"
});

// Defaults de variables ANTES del agente: garantizan que los seguimientos nunca
// salgan con "{{vars.followup_hint}}" sin renderizar (bug real: le llego 4 veces
// asi a una clienta en fase de pago). El agente los sobreescribe en cada turno.
workflow.addNode("init-stage", {
  type: "set_variable",
  variableName: "stage",
  valueType: "string",
  variableValue: "explorando",
}, { position: { x: 250, y: 100 }, displayName: "Init stage" });

workflow.addNode("init-hint", {
  type: "set_variable",
  variableName: "followup_hint",
  valueType: "string",
  variableValue: "tu consulta quedo pendiente — te ayudo a retomarla cuando quieras",
}, { position: { x: 400, y: 100 }, displayName: "Init followup_hint" });

workflow.addEdge(START, "init-stage");
workflow.addEdge("init-stage", "init-hint");
// Ahorro de mensajes de servicio (30-10-2026): antes del agente, un "ok"/"gracias"/emoji de cierre sin pregunta
// pendiente del bot no se contesta (check-coverage decide; si calla, sigue como si el agente hubiera respondido).
workflow.addNode("ack-guard", {
  type: "decide",
  decisionType: "function",
  functionSlug: "check-coverage",
  conditions: [
    { label: "responder", description: "Mensaje normal o con algo pendiente: lo contesta el agente." },
    { label: "callar", description: "Acuse de cierre (ok, gracias, emoji) sin pregunta pendiente del bot: no se contesta y el flujo sigue como si el agente hubiera respondido." },
  ],
}, { position: { x: 620, y: -80 }, displayName: "¿Contestar o callar?" });
// Primer turno sin modelo (30-11-2026): el 79% del gasto en IA era presentar el producto del anuncio. Ahora, antes
// del agente, la funcion presentar-producto revisa si es el caso tipico (anuncio enlazado + texto predeterminado) y
// envia la presentacion sin modelo; check-coverage decide: si salio completa, directo a los recordatorios; si no,
// el agente atiende como siempre. Interruptor en KV: primer_turno_auto = "off" | porcentaje 0-100.
workflow.addNode("init-auto", {
  type: "set_variable",
  variableName: "presentacion_auto",
  valueType: "string",
  variableValue: "ninguna",
}, { position: { x: 400, y: -80 }, displayName: "Init presentacion_auto" });
workflow.addNode("auto-present", { type: "function", functionSlug: "presentar-producto", saveResponseTo: "auto_present" },
  { position: { x: 400, y: -240 }, displayName: "Presentacion sin IA (primer turno)" });
workflow.addNode("auto-route", {
  type: "decide",
  decisionType: "function",
  functionSlug: "check-coverage",
  conditions: [
    { label: "presentado", description: "La presentacion salio completa sin modelo: seguir con los recordatorios." },
    { label: "agente", description: "No aplicaba o no salio completa: lo atiende el agente como siempre." },
  ],
}, { position: { x: 620, y: -240 }, displayName: "¿Ya se presento sin IA?" });
workflow.addEdge("init-hint", "init-auto");
workflow.addEdge("init-auto", "auto-present");
workflow.addEdge("auto-present", "auto-route");
workflow.addEdge("auto-route", "fu-terminal", { label: "presentado" });
workflow.addEdge("auto-route", "ack-guard", { label: "agente" });
workflow.addEdge("ack-guard", "sales-agent", { label: "responder" });
workflow.addEdge("ack-guard", "fu-terminal", { label: "callar" });

// ============================================================
// Seguimientos automaticos (re-engagement ladder)
// Cadencia desde el ultimo mensaje del cliente: 20min, 1h, 4h, 12h, 24h.
// Cada Wait reanuda por respuesta del cliente o por timeout; un Decide por
// funcion (check-coverage, modo ruteo) decide la ruta. Antes de cada envio se valida el
// horario de Peru (silencio 00:00-07:00). Si el cliente responde en cualquier
// punto, vuelve al agente y la cadencia se reinicia.
// ============================================================

const PHONE_NUMBER_ID = "1241790819006805";
const HOLD_SECONDS = 1800; // re-chequeo cada 30 min durante horario de silencio

// Escalera de valor (6 toques efectivos): cada recordatorio aporta un angulo
// NUEVO en vez de repetir el mismo texto. El ultimo entra a las 16h, con margen
// holgado ANTES de la ventana de servicio de 24h de WhatsApp.
// NOTA: habia un 7mo toque a las 23h que fallaba el 100% de las veces — a esa
// hora, sumado a cualquier hold nocturno/throttle, se pasa de la ventana de 24h
// y Meta rechaza el texto libre (regla de re-enganche), ademas de disparar un
// email de "workflow failed" al dueno por cada intento. Se retira: el 7mo toque
// real debe volver como PLANTILLA aprobada de WhatsApp (send_template), que si
// puede enviarse fuera de 24h. Hasta entonces la escalera cierra en el paso 6.
const FOLLOWUPS = [
  { step: 1, wait: 1200 },  // 20 min  - quitar friccion (duda)
  { step: 2, wait: 2400 },  // +40 min -> 1 h   - nota de voz (o texto)
  { step: 3, wait: 10800 }, // +3 h    -> 4 h   - prueba social / stock
  { step: 4, wait: 14400 }, // +4 h    -> 8 h   - promo 3x2 como oferta puntual
  { step: 5, wait: 14400 }, // +4 h    -> 12 h  - re-enviar FOTO del producto
  { step: 6, wait: 14400 }, // +4 h    -> 16 h  - 10% dcto en 1 unidad (ultimo toque, cierre sin riesgo)
];

const FOLLOWUP_MESSAGES = {
  1: "Hola 👋 {{vars.followup_hint}} ¿Te quedo alguna duda? Te respondo al toque 😊",
  2: "Sigo por aca para ayudarte 🙌 {{vars.followup_hint}} ¿Avanzamos con tu pedido?",
  3: "{{vars.followup_hint}} 🔥 Es de lo mas pedido de la semana y el stock va volando. ¿Te aparto el tuyo?",
  4: "Te recuerdo que {{vars.followup_hint}} Con el *3x2* pagas 2 y llevas 3 🛍️ Si confirmas hoy, entra al despacho de mañana 🚚",
  5: "Te lo dejo de nuevo por aqui para que lo veas 😍 {{vars.followup_hint}}",
  6: "Ultimo empujon, prometido 🙏 Para que lo pruebes sin riesgo, te dejo *10% de descuento* llevando 1 unidad hoy (pagas al recibir y con *envio gratis* 📦). O si prefieres mas ahorro, el *3x2* sigue en pie. Responde *10%* o *3x2* y te lo dejo listo ✨",
};

// Media INTERCALADA en los seguimientos (via mini-agente, igual que el audio).
// La presentacion ya envio las fotos 1-2; los recordatorios van mostrando las
// SIGUIENTES (3, 4, 5) y re-muestran el video en un punto, alternando con pasos
// de solo texto para no saturar. Cada envio degrada limpio: si el producto no
// tiene esa foto (o no tiene video), ese paso queda como solo texto.
//   kind:"image" + index:N  -> re-envia la N-esima imagen del producto.
//   kind:"video"            -> re-envia el video del producto (si existe).
// Pasos SIN entrada aqui (1, 2, 7) van como solo texto.
const FOLLOWUP_MEDIA = {
  3: { kind: "image", index: 3 }, // prueba social + 3ra foto
  4: { kind: "video" },           // re-demo en video (con el empuje del 3x2)
  5: { kind: "image", index: 4 }, // "te lo dejo de nuevo para que lo veas" + 4ta foto
  6: { kind: "image", index: 5 }, // 10% dcto + 5ta foto
};

// Seguimientos con nota de voz (2do y 3ro). El audio se envia DESPUES del texto
// corto, via un mini-nodo agente que llama send_media (unico camino soportado:
// no hay nodo determinista de media en el SDK de @kapso/workflows). Se activa
// solo cuando la URL publica del audio esta cargada; si esta vacia, ese escalon
// queda como texto normal (FOLLOWUP_MESSAGES) y el ladder se comporta como hoy.
const AUDIO_STEPS = new Set([2, 3]);

// URLs publicas HTTPS de las notas de voz (Shopify Files / CDN). Vacias hasta
// que el dueno entregue las grabaciones; rellenar para activar el audio.
const FOLLOWUP_AUDIO = {
  2: "",
  3: "",
};

// Texto corto que acompana la nota de voz cuando el escalon usa audio.
const FOLLOWUP_AUDIO_TEXT = {
  2: "Te dejo una nota de voz 🎤 {{vars.followup_hint}}",
  3: "Te grabe algo rapidito 🎙️ {{vars.followup_hint}}",
};

// Mini-agente que envia UNA nota de voz por send_media y termina. Mantiene la
// misma estructura raw que el sales-agent (workflow.js: "type":"raw" + nodeType).
function audioAgentConfig(audioUrl) {
  return {
    config: {
      system_prompt:
        "Eres un paso automatico de envio. Tu UNICA tarea: llamar la herramienta send_media exactamente UNA vez para enviar una nota de voz al cliente, " +
        `usando esta URL como archivo de audio: ${audioUrl} (tipo de media: audio). ` +
        "No escribas ningun texto al cliente, no agregues caption, no llames otras herramientas. " +
        "Despues de enviar el audio, llama complete_task de inmediato.",
      provider_model_id: "de8992a1-6f21-4a30-9d37-f8645f66e14e",
      provider_model_name: "gpt-4.1",
      temperature: 0,
      max_iterations: 3,
      max_tokens: 512,
      message_delivery_mode: "auto_send_assistant_text",
      enabled_default_tools: ["send_media", "complete_task"],
      flow_agent_function_tools: [],
      flow_agent_app_integration_tools: [],
      flow_agent_webhooks: [],
      flow_agent_knowledge_bases: [],
      flow_agent_mcp_servers: [],
      flow_agent_resources: [],
    },
    nodeType: "agent",
    type: "raw",
  };
}

// Mini-agente que RE-ENVIA UNA sola pieza de media del producto en un
// recordatorio, segun el descriptor del paso (FOLLOWUP_MEDIA): la N-esima foto
// o el video. Lee last_product_handle/last_product_title (guardados por el
// sales-agent) y usa product_media_lookup. Si no hay producto guardado, o no
// existe esa foto/video, termina sin enviar nada (el paso queda como solo texto).
function mediaAgentConfig(descriptor) {
  const isVideo = descriptor && descriptor.kind === "video";
  const n = descriptor && descriptor.index ? Number(descriptor.index) : 1;
  const task = isVideo
    ? "3) Llama product_media_lookup pasando handle y/o product y includeVideo=true. " +
      "4) Si la respuesta trae videoAvailable=true, envia con send_media SOLO el item de type \"video\" (archivo = mediaUrl/url, caption = el titulo del producto). Si videoAvailable=false, llama complete_task SIN enviar nada. "
    : `3) Llama product_media_lookup pasando handle y/o product y limit=${n}. ` +
      `4) De los items de type "image", toma el que esta en la POSICION ${n} (el ${n}-esimo de la lista). Si existe, enviálo con send_media (archivo = mediaUrl/url, caption = el titulo del producto). Si hay MENOS de ${n} imagenes, llama complete_task SIN enviar nada (no repitas fotos ya mostradas). `;
  return {
    config: {
      system_prompt:
        "Eres un paso automatico que RE-ENVIA UNA sola pieza de media (foto o video) de un producto en un recordatorio de WhatsApp. Pasos exactos: " +
        "1) Llama get_variable con name=last_product_handle y luego get_variable con name=last_product_title. " +
        "2) Si ambos estan vacios o no existen, llama complete_task de inmediato SIN enviar nada. " +
        task +
        "5) NUNCA escribas mensajes de texto al cliente, NUNCA pegues URLs como texto, NUNCA envies mas de una pieza de media. " +
        "6) Al final llama complete_task siempre.",
      provider_model_id: "de8992a1-6f21-4a30-9d37-f8645f66e14e",
      provider_model_name: "gpt-4.1",
      temperature: 0,
      max_iterations: 6,
      max_tokens: 1024,
      message_delivery_mode: "auto_send_assistant_text",
      enabled_default_tools: ["send_media", "get_variable", "complete_task"],
      flow_agent_function_tools: [
        {
          name: "product_media_lookup",
          description: "Find real Shopify product photos and the product video by handle or title. Returns media items (each with type 'image' or 'video') with mediaUrl to send via send_media.",
          function_name: "Product Media Lookup",
          input_schema: {
            type: "object",
            properties: {
              handle: { type: "string", description: "Shopify product handle." },
              product: { type: "string", description: "Product title." },
              limit: { type: "number", description: "Max images to return." },
              includeVideo: { type: "boolean", description: "Set true to also return the product video item." },
            },
            additionalProperties: true,
          },
          function_slug: "product-media-lookup",
        },
      ],
      flow_agent_app_integration_tools: [],
      flow_agent_webhooks: [],
      flow_agent_knowledge_bases: [],
      flow_agent_mcp_servers: [],
      flow_agent_resources: [],
    },
    nodeType: "agent",
    type: "raw",
  };
}

// Tras completar el agente: seguir con la escalera o terminar (estado terminal).
workflow.addNode("fu-terminal", {
  type: "decide",
  decisionType: "function",
  functionSlug: "check-coverage",
  conditions: [
    { label: "seguir", description: "La conversacion sigue abierta: continuar con la cadencia de seguimientos." },
    { label: "terminar", description: "Estado terminal (orden creada, no interesado, reclamo o handoff): no enviar mas seguimientos." },
  ],
}, { position: { x: 1000, y: 100 }, displayName: "Seguir o terminar" });

// Auto-retry del lookup: tras CADA turno del agente, si quedo un reintento
// pendiente (pending_retry truthy), espera ~60s y reactiva al agente para
// reintentar la busqueda y presentar el producto SIN que el cliente escriba.
// Si no hay reintento pendiente (lo normal), sigue directo al flujo de
// seguimientos. El agente limpia pending_retry en la reactivacion (un solo
// reintento; sin bucle).
workflow.addNode("retry-decide", {
  type: "decide",
  decisionType: "function",
  functionSlug: "check-coverage",
  conditions: [
    { label: "reintentar", description: "Quedo un reintento de busqueda pendiente (pending_retry): esperar corto y reintentar el lookup." },
    { label: "continuar", description: "Sin reintento pendiente: seguir el flujo normal (seguimientos)." },
  ],
}, { position: { x: 780, y: 100 }, displayName: "¿Reintentar lookup?" });
workflow.addEdge("sales-agent", "retry-decide");
workflow.addEdge("retry-decide", "fu-terminal", { label: "continuar" });

workflow.addNode("retry-wait", {
  type: "wait_for_response",
  timeoutSeconds: 20,
}, { position: { x: 780, y: 300 }, displayName: "Espera reintento (20s)" });
workflow.addEdge("retry-decide", "retry-wait", { label: "reintentar" });
// Si el cliente escribe -> atiende su mensaje; si vence la espera -> reintenta.
workflow.addEdge("retry-wait", "sales-agent");

workflow.addNode("fu-end", {
  type: "set_variable",
  variableName: "followup_done",
  valueType: "boolean",
  variableValue: true,
}, { position: { x: 1000, y: 320 }, displayName: "Fin (terminal)" });
workflow.addEdge("fu-terminal", "fu-end", { label: "terminar" });

workflow.addEdge("fu-terminal", "fu-w1", { label: "seguir" });

// Conversaciones sin anuncio (cada mensaje se cobra): terminan tras el 3er seguimiento, sin fotos ni mas textos.
const ORGANIC_LAST_STEP = 3;
// Prueba "escalera corta" (07-12-2026): despues del recordatorio 4, check-coverage decide si la conversacion sigue
// (escalera_larga) o termina (escalera_corta) segun el sorteo; KV prueba_escalera_corta = porcentaje en la variante corta.
const SHORT_LADDER_LAST_STEP = 4;
workflow.addNode("fu-org", {
  type: "decide",
  decisionType: "function",
  functionSlug: "check-coverage",
  conditions: [
    { label: "anuncio", description: "La conversacion vino de un anuncio Click-to-WhatsApp (mensajes gratis 72 h): sigue la escalera completa con fotos." },
    { label: "organico", description: "Conversacion sin anuncio (cada mensaje se cobra): termina despues del 3er seguimiento, sin fotos ni mas textos." },
  ],
}, { position: { x: 2110, y: 590 }, displayName: "¿Anuncio u organica?" });

for (const { step, wait } of FOLLOWUPS) {
  const baseX = 1320 + (step - 1) * 320;
  const w = `fu-w${step}`;
  const wr = `fu-wr${step}`;
  const g = `fu-g${step}`;
  const h = `fu-h${step}`;
  const s = `fu-s${step}`;

  // Espera del intervalo.
  workflow.addNode(w, {
    type: "wait_for_response",
    timeoutSeconds: wait,
  }, { position: { x: baseX, y: 100 }, displayName: `Espera ${step}` });
  workflow.addEdge(w, wr);

  // Reanudacion: respondio el cliente (-> agente) o fue timeout (-> horario).
  workflow.addNode(wr, {
    type: "decide",
    decisionType: "function",
    functionSlug: "check-coverage",
    conditions: [
      { label: "respondio", description: "El cliente respondio durante la espera: devolver el control al agente." },
      { label: "timeout", description: "Vencio la espera sin respuesta del cliente: evaluar el envio del seguimiento." },
    ],
  }, { position: { x: baseX, y: 240 }, displayName: `Reanudacion ${step}` });
  workflow.addEdge(wr, "ack-guard", { label: "respondio" });
  workflow.addEdge(wr, g, { label: "timeout" });

  // Horario Peru: enviar ahora o esperar (silencio 00:00-07:00).
  workflow.addNode(g, {
    type: "decide",
    decisionType: "function",
    functionSlug: "check-coverage",
    conditions: [
      { label: "enviar", description: "Horario permitido en Peru: enviar el seguimiento ahora." },
      { label: "esperar", description: "Horario de silencio (00:00-07:00 Peru): esperar y reintentar mas tarde." },
    ],
  }, { position: { x: baseX, y: 380 }, displayName: `Horario ${step}` });
  workflow.addEdge(g, s, { label: "enviar" });
  workflow.addEdge(g, h, { label: "esperar" });

  // Espera corta y re-chequeo de horario (reutiliza la reanudacion del paso).
  workflow.addNode(h, {
    type: "wait_for_response",
    timeoutSeconds: HOLD_SECONDS,
  }, { position: { x: baseX + 150, y: 380 }, displayName: `Espera horario ${step}` });
  workflow.addEdge(h, wr);

  // ¿Este escalon manda nota de voz? Solo si esta en AUDIO_STEPS y la URL existe.
  const audioUrl = AUDIO_STEPS.has(step) ? (FOLLOWUP_AUDIO[step] || "") : "";
  const useAudio = Boolean(audioUrl);
  const mediaDescriptor = !useAudio ? FOLLOWUP_MEDIA[step] : null;
  const next = step < FOLLOWUPS.length ? `fu-w${step + 1}` : "fu-lost";

  // Envio del seguimiento (texto). Con audio usa el texto corto que lo acompana.
  workflow.addNode(s, {
    type: "send_text",
    message: useAudio ? FOLLOWUP_AUDIO_TEXT[step] : FOLLOWUP_MESSAGES[step],
    phoneNumberId: PHONE_NUMBER_ID,
  }, { position: { x: baseX, y: 520 }, displayName: `Seguimiento ${step}` });

  if (useAudio) {
    // texto corto -> nota de voz (mini-agente send_media) -> siguiente escalon.
    const a = `fu-a${step}`;
    workflow.addNode(a, audioAgentConfig(audioUrl), { position: { x: baseX, y: 660 }, displayName: `Audio ${step}` });
    workflow.addEdge(s, a);
    workflow.addEdge(a, next);
  } else if (mediaDescriptor) {
    // texto -> media del producto (mini-agente product_media_lookup + send_media).
    const p = `fu-m${step}`;
    const label = mediaDescriptor.kind === "video" ? `Video ${step}` : `Foto ${step}`;
    // Foto/video del seguimiento SIN modelo de IA (30-10-2026): la funcion foto-seguimiento manda la siguiente pieza
    // del ultimo producto presentado (3ra foto, video, 4ta, 5ta). Antes era un mini-agente gpt-4.1 de 3-4 llamadas.
    workflow.addNode(p, { type: "function", functionSlug: "foto-seguimiento" }, { position: { x: baseX, y: 660 }, displayName: label.replace("Foto", "Foto (sin IA)").replace("Video", "Video (sin IA)") });
    if (step === ORGANIC_LAST_STEP) {
      workflow.addEdge(s, "fu-org");
      workflow.addEdge("fu-org", p, { label: "anuncio" });
      workflow.addEdge("fu-org", "fu-lost", { label: "organico" });
    } else {
      workflow.addEdge(s, p);
    }
    if (step === SHORT_LADDER_LAST_STEP) {
      workflow.addNode("fu-cut", {
        type: "decide",
        decisionType: "function",
        functionSlug: "check-coverage",
        conditions: [
          { label: "escalera_larga", description: "Variante de siempre: siguen los recordatorios 5 y 6." },
          { label: "escalera_corta", description: "Prueba escalera corta: termina despues del recordatorio 4." },
        ],
      }, { position: { x: baseX, y: 800 }, displayName: "¿Escalera corta? (prueba)" });
      workflow.addEdge(p, "fu-cut");
      workflow.addEdge("fu-cut", next, { label: "escalera_larga" });
      workflow.addEdge("fu-cut", "fu-lost", { label: "escalera_corta" });
    } else {
      workflow.addEdge(p, next);
    }
  } else {
    workflow.addEdge(s, next);
  }
}

// Sin respuesta tras el ultimo seguimiento: lead perdido y fin.
workflow.addNode("fu-lost", {
  type: "set_variable",
  variableName: "stage",
  valueType: "string",
  variableValue: "lead_perdido",
}, { position: { x: 1320 + 5 * 320, y: 520 }, displayName: "Lead perdido" });

export default workflow;
