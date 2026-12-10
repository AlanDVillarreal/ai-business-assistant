# AI Business Assistant

Asistente de negocios basado en LLM que convierte texto no estructurado (minutas, mensajes de clientes, documentos largos) en datos estructurados, clasificaciones y resúmenes auditables.

Construido desde cero en Node.js (ES Modules) con OpenAI, sin frameworks, con foco en **producción real**: validación de schemas, anti-alucinación, evaluación con métricas y A/B testing.

"autor": "[Alan Daniel Villarreal Galicia](https://github.com/AlanDVillarreal)".

---

## ¿Qué hace?

| Módulo | Input | Output |
|---|---|---|
| **Extracción** | Minuta de reunión desordenada | JSON con participantes, temas y acciones |
| **Clasificación** | Mensaje de cliente | `{ categoria, urgencia, intencion }` |
| **Análisis de documentos** | Texto largo | Resumen ejecutivo con citas verificadas + veredicto de un juez LLM |

---

## Arquitectura

```
src/
├── preprocessor.js         # Limpieza + chunking con overlap
├── llmClient.js            # Cliente centralizado: retry + Ajv + métricas
├── documentAnalyzer.js     # Orquestador multi-llamada
└── prompts/
    ├── extract.prompt.js   # Texto → JSON estructurado
    ├── classify.prompt.js  # Texto → categoría + urgencia + intención
    ├── summarize.prompt.js # Chunk → resumen con citas
    └── judge.prompt.js     # (fuente, resumen) → veredicto con rúbrica

eval/
├── golden-dataset.json     # 12 casos con etiquetas humanas
├── run-eval.js             # Eval por campo (categoría/urgencia/intención)
├── ab-test.js              # A/B testing entre versiones de prompts
└── prompts/
    └── classify-v1.js      # Versión histórica para comparar
```

---

## Cómo correrlo

### 1. Instalar dependencias

```bash
npm install
```

### 2. Configurar credenciales

```
OPENAI_API_KEY=sk-proj-...
LLM_MODEL=gpt-4o-mini
```

### 3. Correr los tests

```bash
node --env-file=.env src/index.js
```

### 4. Correr la evaluación

```bash
node --env-file=.env eval/run-eval.js
```

### 5. Correr A/B testing

```bash
node --env-file=.env eval/ab-test.js
```

---

## Resultados medidos

### Clasificación (`classify`)

| Versión | Exacto (3/3) | Costo/llamada |
|---|---|---|
| v1 (naive) | 41.7% | ~$0.00018 |
| **v3 (actual)** | **91.7%** | ~$0.00051 |

**Mejora**: +50pp de precisión por +77% de costo. Latencia idéntica (~1200ms).

**Fallo conocido**: caso 012 (`queja` vs `pedido`) — ambigüedad estructural documentada en `golden-dataset.json`.

### Test con documento real (noticia)

Se probó `analyzeDocument` con una noticia real sobre la suspensión de la contingencia ambiental en el Valle de México (1.678 caracteres).

**Iteración 1** (prompt inicial):
- Citas válidas: 4/5
- Fidelidad: 4/5
- Aprobado: ❌
- **Alucinación detectada**: el LLM invirtió "descenso" por "ascenso" en la temperatura.
- **Ambos controles coincidieron**: citas detectó la cita inválida; el juez identificó el error semántico.

**Iteración 2** (con regla de direccionalidad en el prompt):
- Citas válidas: 6/6 (0 alucinaciones)
- Fidelidad: 5/5
- Claridad: 5/5
- Completitud: 3/5
- Aprobado: ❌
- **Omisión detectada**: el resumen no menciona el Programa Hoy No Circula.

**Conclusión**:
- El fix eliminó la alucinación de direccionalidad.
- El juez sigue detectando problemas de completitud (omisiones).
- El sistema **no previene errores del LLM, pero los detecta y activa fallback humano**.
- Esto es exactamente el comportamiento esperado de un sistema de producción.

### Análisis de documentos (`analyzeDocument`)

- **Citas verificadas**: 8/8 válidas (0 alucinaciones)
- **Fidelidad (juez)**: 5/5
- **Aprobado**: ✅

---

## Decisiones técnicas clave

1. **`temperature: 0` + JSON schemas estrictos**

Toda llamada usa `temperature: 0` y `additionalProperties: false`. Resultado: outputs predecibles, sin campos inventados.

2. **Retry con validación Ajv**

Si el LLM devuelve JSON inválido contra el schema, `runPrompt` reintenta hasta 2 veces. El error incluye el texto crudo del LLM para debug.

3. **Citas anti-alucinación**

Cada afirmación del resumen debe estar respaldada por una **cita literal** del texto fuente. Se verifica con `String.includes()` (normalizado por whitespace y case).

4. **LLM-as-a-Judge**

Un segundo LLM audita el resumen con una rúbrica de 3 criterios (fidelidad, completitud, claridad) y devuelve un veredicto binario (`aprobado: true/false`). Fallback humano cuando `false`.

5. **Delimitadores `"""` en prompts**

Los datos del usuario van entre `"""` para mitigar prompt injection. Jerarquía clara: `system` = reglas, `user` = datos.

6. **Golden dataset con notas**

Cada caso documenta **por qué** tiene esa etiqueta y **cuándo** se corrigió (fecha + motivo). Esto es `label adjudication` profesional.

---

## Limitaciones conocidas

| Limitación | Impacto | Mitigación |
|---|---|---|
| **No es RAG real** (sin embeddings) | Documentos muy largos se procesan por chunks, no por búsqueda semántica | Siguiente paso natural |
| **Sin agentes (ReAct)** | No ejecuta tools ni acciones autónomas | Fuera del scope actual |
| **Caso 012 ambiguo** en `classify` | 8.3% de fallo predecible | Documentado en `golden-dataset.json` |
| **Verificación de citas estricta** | Rompe con paráfrasis del LLM | Escalar a embeddings si es necesario |
| **Sin monitoreo en producción** | No hay logs persistentes ni alertas | Agregar `pino` + dashboard |

---

## Stack técnico

| Componente | Tecnología |
|---|---|
| Runtime | Node.js (ES Modules) |
| LLM | OpenAI `gpt-4o-mini` |
| Validación | Ajv (JSON Schema) |
| Testing | Scripts custom (sin Jest) |
| Persistencia | Archivos JSON (sin DB) |

---

## Costos del proyecto completo

- **Desarrollo + testing**: ~$1.50 USD
- **Costo por llamada típica**: ~$0.0005 USD
- **Costo por corrida del eval (12 casos)**: ~$0.006 USD
- **Costo por análisis de documento (~2K tokens)**: ~$0.001 USD

---

## Licencia

Proyecto de aprendizaje. Sin licencia formal.

---
