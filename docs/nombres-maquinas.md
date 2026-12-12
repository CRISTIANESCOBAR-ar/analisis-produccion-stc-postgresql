# Nombres de máquinas en vistas e informes

El diccionario y el formateador únicos están en `shared/plantaLabels.js`. Se usan para presentación; los filtros, claves, agrupaciones y consultas conservan siempre el código original. No agrupar registros por el nombre mostrado.

## Backend, exportaciones y generación de informes

```js
import { machineLabel, machineInfo } from '../../shared/plantaLabels.js'
machineLabel('035057') // Telar 57
machineLabel('5057', 'telar') // Telar 57 (tb_calidad.TEAR)
machineLabel('050403', 'oe', { lado: 'A' }) // OE 3 · lado A
const info = machineInfo('125001')
// info.rawCode conserva 125001; info.status = en_desuso; info.warning explica la revisión.
```

El módulo no depende de Vue ni de la base y se puede importar desde scripts de informes. Usar etiquetas ya formateadas como evidencia para los textos generados; no pedir al generador que deduzca equivalencias. Los informes existentes deben regenerarse para reflejar cambios de nombres.

## Cualquier vista Vue

`main.js` instala `plantaMachines`. No se necesita importar el componente en cada vista:

```vue
<MachineName :code="fila.maquina" sector="telar" />
<MachineName :code="fila.maquina" sector="oe" :lado="fila.lado" />
<span>{{ $machineLabel(fila.maquina, 'telar') }}</span>
```

Para código de `script setup`, importar las funciones compartidas o usar `inject('plantaMachines')`. `$machineInfo` también está disponible en las plantillas. `MachineName` muestra el código original y la advertencia en su título; el código en desuso lleva además una advertencia visible.

## Equivalencias y alcance

- Telares: prefijos `035` y variante `053`; `35057` se reconoce como `035057`. Número de tres posiciones, sin recortarlo a dos. Calidad `TEAR=5057` se interpreta únicamente con contexto de telar.
- Open End: prefijo `0504`, variantes numéricas sin cero inicial y números cortos con contexto OE. Mantener lados A/B/U; U se muestra como lado único.
- Cardas: prefijo `0502` y números cortos con contexto de cardas.
- `125010`: Mercerizadora, código vigente.
- `125001`: Mercerizadora, código en desuso asociado a otro proceso de la misma máquina. Mostrar «código en desuso; verificar proceso». No convertir ni fusionar sus datos con `125010`, ni tratar todo registro histórico como error confirmado.
- `165001`: Integrada.
- Cero o vacío: Máquina sin identificar. Otros códigos conservan su valor con estado sin identificar y advertencia; no adivinar su identidad usando solo los últimos dígitos.

Las equivalencias pendientes de validación de otros sectores pueden incorporarse al catálogo después de confirmar el nombre de planta. Estas reglas no cambian códigos ni registros de las tablas.
