#!/usr/bin/env python3
"""Primer turno sin modelo: cambio del flujo PENDIENTE DE ACTIVAR (preparado el 30-11-2026).

Que hace: antes del agente agrega un nodo de funcion ("auto-present", presentar-producto) y una decision
("auto-route", check-coverage). Si el cliente llega de un anuncio enlazado con el texto predeterminado, la
presentacion sale sin modelo y el flujo va directo a los recordatorios; si no, el agente atiende como siempre.
Tambien agrega al prompt la regla PRESENTACION AUTOMATICA y la seccion 15 con {{vars.presentacion_auto}}.

Las funciones (presentar-producto y check-coverage) ya traen el codigo; sin este cambio del flujo y con el
interruptor de KV primer_turno_auto en 0/off no hacen nada nuevo.

Uso (desde la raiz del repo):
  python3 workflows/aurela-sales-bot/pendiente/primer-turno-sin-modelo.py          # solo valida, no escribe
  python3 workflows/aurela-sales-bot/pendiente/primer-turno-sin-modelo.py --write  # reescribe definition.json y workflow.js
Despues de escribir: desplegar la definicion en Kapso (mismos nodos, con function_id en vez de slug) y borrar esta carpeta.
"""
import json, sys, os

BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
RULE_ANCHOR = "- Texto + herramienta final: solo al derivar"
RULE = ('- PRESENTACION AUTOMATICA: cuando el cliente llega de un anuncio con el mensaje predeterminado, el SISTEMA le envia la '
        'presentacion del producto (video/fotos, precio, promos 3x2 y 5x3, y los botones Lima/Provincia) antes de que tu intervengas. '
        'Lo sabes porque al final, en la seccion 15, dice "SI: ..." con el producto y su handle. En ese caso ese producto YA esta '
        'presentado (aplica NO RE-PRESENTAR, seccion 4): no llames presentar_producto para ese producto, no saludes de nuevo ni '
        'repitas precio y promos salvo que los pida; responde lo que el cliente escribio y avanza (si eligio Lima/Provincia o dio su '
        'ciudad, sigue la seccion 5). Antes de dar tallas, colores, stock o precios llama shopify_product_lookup con product=<ese '
        'handle>. Si la seccion 15 dice "PARCIAL: ...", completa solo lo que falto. Si dice "ninguna", ignora este punto.\n')
TAIL = "\n\n# 15. PRESENTACION AUTOMATICA DE ESTA CONVERSACION\n{{vars.presentacion_auto}}\n"


def new_prompt(p):
    assert p.count(RULE_ANCHOR) == 1, "no encuentro el ancla de la regla en el prompt"
    assert "PRESENTACION AUTOMATICA" not in p, "el prompt ya trae el cambio"
    return p.replace(RULE_ANCHOR, RULE + RULE_ANCHOR).rstrip("\n") + TAIL


NEW_NODES = [
    {"id": "init-auto", "type": "flow-node", "position": {"x": 400, "y": -80},
     "data": {"node_type": "set_variable", "display_name": "Init presentacion_auto",
              "config": {"value_type": "string", "variable_name": "presentacion_auto", "variable_value": "ninguna"}}},
    {"id": "auto-present", "type": "flow-node", "position": {"x": 400, "y": -240},
     "data": {"node_type": "function", "display_name": "Presentacion sin IA (primer turno)",
              "config": {"function_slug": "presentar-producto", "save_response_to": "auto_present"}}},
    {"id": "auto-route", "type": "flow-node", "position": {"x": 620, "y": -240},
     "data": {"node_type": "decide", "display_name": "¿Ya se presento sin IA?",
              "config": {"decision_type": "function", "function_slug": "check-coverage", "conditions": [
                  {"label": "presentado", "description": "La presentacion salio completa sin modelo: seguir con los recordatorios."},
                  {"label": "agente", "description": "No aplicaba o no salio completa: lo atiende el agente como siempre."}]}}},
]
NEW_EDGES = [
    {"label": "next", "source": "init-hint", "target": "init-auto"},
    {"label": "next", "source": "init-auto", "target": "auto-present"},
    {"label": "next", "source": "auto-present", "target": "auto-route"},
    {"label": "presentado", "source": "auto-route", "target": "fu-terminal"},
    {"label": "agente", "source": "auto-route", "target": "ack-guard"},
]


def new_definition(d):
    d = json.loads(json.dumps(d))
    ids = {n["id"] for n in d["nodes"]}
    assert not ids & {n["id"] for n in NEW_NODES}, "la definicion ya trae los nodos"
    agent = next(n for n in d["nodes"] if n["id"] == "sales-agent")
    agent["data"]["config"]["system_prompt"] = new_prompt(agent["data"]["config"]["system_prompt"])
    old = [e for e in d["edges"] if e["source"] == "init-hint" and e["target"] == "ack-guard"]
    assert len(old) == 1, "no encuentro la arista init-hint -> ack-guard"
    d["edges"] = [e for e in d["edges"] if e is not old[0]] + NEW_EDGES
    d["nodes"] += NEW_NODES
    return d


JS_OLD_EDGE = 'workflow.addEdge("init-hint", "ack-guard");\n'
JS_NEW = '''// Primer turno sin modelo (30-11-2026): el 79% del gasto en IA era presentar el producto del anuncio. Ahora, antes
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
'''


def new_workflow_js(js, old_prompt):
    assert js.count(JS_OLD_EDGE) == 1, "no encuentro la arista en workflow.js"
    assert js.count(RULE_ANCHOR) == 1, "no encuentro el ancla de la regla en workflow.js"
    last_line = old_prompt.rstrip("\n").split("\n")[-1]
    end = last_line + "\n`"
    assert js.count(end) == 1, "no encuentro el final del prompt en workflow.js"
    js = js.replace(RULE_ANCHOR, RULE + RULE_ANCHOR)
    js = js.replace(end, last_line + TAIL + "`")
    return js.replace(JS_OLD_EDGE, JS_NEW)


def main():
    dpath, jpath = os.path.join(BASE, "definition.json"), os.path.join(BASE, "workflow.js")
    d = json.load(open(dpath, encoding="utf-8"))
    old_prompt = next(n for n in d["nodes"] if n["id"] == "sales-agent")["data"]["config"]["system_prompt"]
    nd = new_definition(d)
    njs = new_workflow_js(open(jpath, encoding="utf-8").read(), old_prompt)
    np_ = next(n for n in nd["nodes"] if n["id"] == "sales-agent")["data"]["config"]["system_prompt"]
    print(f"nodos {len(d['nodes'])} -> {len(nd['nodes'])} | aristas {len(d['edges'])} -> {len(nd['edges'])} | prompt {len(old_prompt)} -> {len(np_)} caracteres")
    if "--write" in sys.argv:
        raw = open(dpath, encoding="utf-8").read()
        indent = 2 if raw.startswith("{\n  ") else None
        json.dump(nd, open(dpath, "w", encoding="utf-8"), ensure_ascii=False, indent=indent)
        if raw.endswith("\n"): open(dpath, "a", encoding="utf-8").write("\n")
        open(jpath, "w", encoding="utf-8").write(njs)
        print("escrito: definition.json y workflow.js")
    else:
        print("validacion correcta (sin escribir). Usa --write para aplicar.")
    return nd, njs


if __name__ == "__main__":
    main()
