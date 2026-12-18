# Estado de desarrollo

## Sprint 5 — administración e inventario

El panel abre en Resumen. Las compras pendientes y realizadas se cuentan sobre todo el historial. Los avisos usan únicamente presentaciones activas de productos publicados. «Sin disponibilidad» significa menos de una unidad o menos de 1000 g para suelto. «Stock bajo» indica que queda al menos una unidad vendible y el saldo es menor o igual al mínimo. Los grupos son excluyentes. Las presentaciones inactivas se conservan en Inventario para consulta y gestión. El resumen se actualiza al entrar o pulsar Actualizar.

El inventario permite filtrar por nombre, SKU, presentación y disponibilidad. Se muestran los últimos 100 movimientos de la presentación elegida, con motivo y hora de Uruguay. Los conteos, ajustes, ingresos, mínimos y aperturas muestran una confirmación antes de ejecutar. La apertura informa el descuento de bolsas y los gramos que se sumarán. El servidor vuelve a comprobar las condiciones dentro de la transacción.

Si se interrumpe una escritura de inventario, la pestaña conserva en sessionStorage la operación, motivo, clave de idempotencia y época. No ingresar datos personales en el motivo. Verificar el historial antes de resolver. «Resolver el mismo intento» requiere confirmación y puede ejecutar la operación si nunca llegó al servidor. Una época distinta impide el reenvío. «Ya verifiqué el historial» descarta el aviso sin enviar una operación. Cerrar la pestaña o borrar sus datos pierde esta recuperación. Si no se puede guardar el intento, no se envía. El resto de operaciones administrativas mantiene el comportamiento anterior.

Publicar la API antes del panel. No hay migraciones. Las pruebas del panel en `apps/web/e2e/admin.spec.ts` usan respuestas simuladas. Las verificaciones HTTP y PostgreSQL se encuentran en `apps/api/test/commerce.test.mjs`.

## Sprint 4 — carrito, revisión y WhatsApp

La edición del carrito permite deshacer la última eliminación hasta la siguiente modificación o revisión. La revisión consulta la configuración y la cotización antes de habilitar la coordinación. Los precios unitarios, importes por línea y subtotal revisados provienen de la misma cotización. Los cambios frente al carrito se destacan y el envío queda fuera del subtotal. La cotización vencida se puede actualizar conservando el contacto. El servidor sigue validando precio, catálogo y disponibilidad.

La coordinación exige nombre normalizado y teléfono internacional con prefijo editable. Conserva el intento antes del POST y permite resolver una respuesta incierta aunque haya vencido la cotización original. La confirmación muestra la referencia y el mensaje. Si el texto codificado supera 1800 caracteres, se ofrece copiar el detalle antes de abrir el enlace breve. Para los demás pedidos se intenta abrir el chat tras guardar la referencia. El cliente envía el mensaje y la solicitud sigue pendiente sin reserva. Preparar otro pedido limpia el contacto de la interfaz y conserva el carrito.

Las pruebas en `apps/web/e2e/shopping.spec.ts` interceptan WhatsApp y simulan la API. Cubren cambios de precio, vencimiento, edición y deshacer, validación, falta de destino, recuperación tras un corte y copia manual de mensajes largos.

## Sprint 3 — búsqueda, filtros y ficha

La URL de `/productos` conserva búsqueda, especie, categoría, marca, orden y filtros de suelto y disponibilidad. Los enlaces anteriores de `/productos/filtro/...` redirigen al formato actual. Al volver desde la ficha en la misma navegación se consultan nuevamente las páginas cargadas y se recupera la posición. La posición se guarda en memoria y se pierde al recargar. No se guardan precios ni stock en ese registro.

La búsqueda por nombre ignora mayúsculas y tildes de vocales, distingue la ñ y conserva el significado literal de % y _. El buscador del encabezado ofrece hasta cuatro sugerencias a partir de dos caracteres. El catálogo solicita el total de coincidencias en la primera página. Los filtros se aplican en PostgreSQL antes de paginar. El orden por precio sigue tomando la bolsa o unidad. La ficha ofrece ampliación de fotos y hasta cuatro productos disponibles de la misma categoría, filtrados por especie si hay una sola.

Para publicar, actualizar primero la API. Una versión anterior rechaza los parámetros nuevos. No se requieren migraciones. Las pruebas de navegador de descubrimiento en `apps/web/e2e/discovery.spec.ts` usan respuestas simuladas. Las pruebas de SQL y HTTP están en `apps/api/test/commerce.test.mjs`.

## Sprint 1 — disponibilidad y recuperación del carrito

Inicio y catálogo muestran precio y disponibilidad por presentación. La ficha prioriza la unidad disponible y permite elegir suelto cuando se agotan las bolsas. Los controles de cantidad usan el máximo devuelto por la API y muestran un subtotal estimado. El carrito rechaza una línea nueva al llegar a 50.

Al recuperar una solicitud incierta en la misma pestaña se muestran los artículos de la cotización original, incluso si otra pestaña vació el carrito. El reintento conserva cuerpo, clave y época originales. Si el navegador no permite guardar el intento inicial, no se envía la solicitud. La recuperación sigue limitada a la sesión de la pestaña y al plazo de 24 horas.

Pruebas de navegador en `apps/web/e2e/shopping.spec.ts`. Con dependencias instaladas, ejecutar `pnpm --filter @superpet/web exec playwright install chromium` y luego `pnpm --filter @superpet/web test:browser`. Para usar Chrome instalado en PowerShell, definir `$env:PW_CHANNEL='chrome'` antes del segundo comando. Cerrar el servidor Next de desarrollo de este checkout antes de ejecutar la suite, que inicia su propia instancia en 127.0.0.1:3217. Playwright simula la API y la apertura de WhatsApp. La persistencia e idempotencia en PostgreSQL se verifican por separado con las pruebas de la API.

## Publicaciones y venta suelta — 2026-09-15

Cada tamaño de bolsa/artículo se carga como publicación independiente con fotos y descripción propias. El formulario incluye precio por bolsa/unidad y switch «También se vende por kilo suelto»; al activarlo requiere precio/kg y peso de bolsa en kg (hasta tres decimales). Guardado atómico de producto, precios, SKU internos, stock inicial cero y vínculo de apertura. No hay alta manual de presentaciones ni relaciones en Inventario. Activar/desactivar suelto preserva SKU, stock e historial; abrir bolsas sigue siendo una acción física explícita. Catálogo muestra y ordena por precio de bolsa/unidad, con compra por kilo opcional en ficha.

El catálogo remoto revisado tenía un borrador sin SKU; no requirió separación. Registros antiguos con más de una bolsa se bloquean para revisión explícita antes de usar el formulario simplificado; no se eliminan ni se reasigna stock automáticamente.

## SKU automático — 2026-09-15

Crear una presentación genera su SKU en la API (`SP-` y UUID hexadecimal), con restricción única y reintento ante colisión. El formulario no solicita código; los códigos existentes se conservan y la API admite códigos explícitos por compatibilidad. El recibo idempotente conserva el SKU al reintentar. Verificado con 23 pruebas PostgreSQL locales, incluyendo altas simultáneas sin código y replay sin duplicar presentación ni stock.

## ImageKit conectado — 2026-09-15

Variables de ImageKit guardadas en Production de superpet-api y API redesplegada. Prueba remota con archivos temporales: carga de original privado y variante correcta; entrega pública y mediante `/api/v1/media` de SuperPet responden 200; original sin firma responde 403; limpieza de ambos objetos completada. El archivo temporal de credenciales fue eliminado. No se modificaron productos ni stock para esta comprobación. Proveedor gratuito activo durante pruebas; R2 sigue reservado para una decisión posterior.

## Ajustes administrativos — 2026-09-14

- Usuario seleccionó ImageKit Forever Free para imágenes durante las pruebas, hasta finalizar la ecommerce. Adaptador HTTP sin dependencia adicional; originales privados y tres variantes WebP públicas. Claves `ik-` conservan el proveedor para servir y limpiar archivos sin migrar esquema. API requiere `MEDIA_PROVIDER=imagekit`, `IMAGEKIT_PRIVATE_KEY` y `IMAGEKIT_URL_ENDPOINT`; la clave privada nunca se expone al frontend. R2 queda disponible para una futura migración explícita, sin mover ni borrar archivos automáticamente.

- Fotos más visibles en la edición de productos, antes de presentaciones/publicación. Crear un producto abre su edición automáticamente para agregar imágenes. El almacenamiento remoto R2 sigue pendiente de configuración y prueba real; la interfaz informa esa falta explícitamente.

- El producto genera su URL desde el nombre al crearse: minúsculas sin tildes y palabras separadas por guiones. Colisiones resueltas con sufijos numéricos mediante la restricción única de PostgreSQL, incluso con creaciones simultáneas. Editar el nombre sin enviar slug conserva los enlaces existentes. El panel ya no pide identificador de URL; API mantiene slug opcional por compatibilidad.
- Marcas y categorías también generan el identificador desde el nombre, con sufijos para duplicados dentro de cada tipo. El formulario solo solicita tipo y nombre; la API mantiene el identificador opcional para clientes anteriores.
- Sesión administrativa sin cierre por duración o inactividad, conforme a la solicitud del usuario. Mantiene cierre manual, revocación por cambio de contraseña, cookie segura y CSRF. Presesiones y recuperación sí vencen; ver autenticacion.md.

## Implementación local — 2026-09-10

Desarrollo autorizado por el usuario. El monorepo contiene API NestJS, frontend Next.js y PostgreSQL con Drizzle; cuatro migraciones y herramientas de base local, administrador de desarrollo y mantenimiento. No se ha desplegado ni configurado infraestructura productiva.

## Funcionalidad implementada

| Área | Implementación |
| --- | --- |
| Tienda | Inicio con identidad original, catálogo con filtros y paginación, producto con fotos y presentaciones, carrito persistente, cotización calculada por servidor, retiro/envío a coordinar. |
| WhatsApp | Pendiente persistida antes de abrir el chat, clave de reintento conservada en la pestaña, referencia y texto recuperables, enlace y opción de copiar. El usuario envía el mensaje. |
| Acceso | Un administrador, Argon2id, cookies de sesión, expiración/inactividad, origen exacto, CSRF, límites compartidos en PostgreSQL, cambio de contraseña y cierre de sesión. |
| Recuperación | Token de uso único vinculado a casilla verificada, restablecimiento que revoca sesiones, verificación explícita por POST y adaptador Resend con reintentos acotados. |
| Catálogo | Productos, archivo lógico, publicación, presentaciones/precios en UYU, marcas/categorías, fotos WebP y gestión de imagen principal/descripciones. |
| Inventario | Entradas, ajustes, mínimos, movimientos históricos, unidades para bolsas y gramos para suelto; apertura de bolsas atómica. |
| Compras | Pendientes web/manuales, edición, cancelación, realización con descuento único, historial y notas. |
| Posventa | Corrección por diferencias conservando original, vista previa de impacto, devoluciones con reposición explícita y límites acumulados. |

Suelto: 1–5 kg enteros por SKU consolidado; existencias fraccionarias se redondean hacia abajo para disponibilidad. Pendientes no reservan stock. Cambios comerciales usan transacciones, bloqueos, versiones e idempotencia; un recibo vencido conserva un marcador para evitar recrear la operación con la misma clave.

Las líneas originales y vigentes de las compras se persisten como snapshots JSONB en la compra, con validación central del dominio, en lugar de las tablas de líneas separadas propuestas inicialmente. Las cantidades, stock, movimientos y retornos se verifican transaccionalmente. Los contratos compartidos aún son básicos: existen tipos de dominio propios de API y web.

Las imágenes usan reserva con vencimiento y generación para excluir finalizaciones antiguas, procesamiento fuera de la transacción SQL y registro de objetos para limpieza compensatoria. Originales privados separados de derivados públicos. Modo local probado; adaptador R2 implementado.

## Evidencia

- `pnpm check`: 23 pruebas pasadas, formato/lint, tipos y builds optimizados de API/web.
- Pruebas sobre PostgreSQL real aislado: migraciones, cotización, consolidación de cantidades, idempotencia y concurrencia de realización, falta de stock sin cambios parciales, apertura de bolsas, correcciones, devoluciones y recibos vencidos.
- Pruebas HTTP de autenticación, origen/CSRF, verificación de correo, token de reset de uso único y revocación de sesiones; Resend probado con transporte simulado, sin correo real.
- Prueba de imágenes con PNG decodificado, derivados WebP, reintento, archivo inválido, original no público y protección de última foto publicada.
- Navegador: login real local, alta de producto y dos presentaciones, precio con centavos, foto, publicación, entrada de tres bolsas de 10 kg y apertura de una: quedan dos bolsas y 10000 g.
- Navegador: venta manual pendiente de 3 kg a $540, realización y comprobación final de dos bolsas y 7000 g. Producto exclusivo de QA archivado después de probar; historial conservado como prueba local, sin mercancía real.
- Cliente: catálogo y detalle conectados, selección de 3 kg, carrito y cotización de $540. Vista móvil 390×844 sin desborde horizontal (scrollWidth=clientWidth=375). No se abrió ni envió un chat externo.

## Límites y pendientes

- El número real de WhatsApp, dirección, horarios, catálogo y administrador definitivos aún deben proporcionarse. La coordinación externa completa se comprobará con la configuración real; no se inventaron contactos.
- R2 y Resend requieren configuración y pruebas reales de permisos/entrega. La aceptación de Resend no acredita entrega en bandeja.
- Falta ampliar automatización de navegador y revisar accesibilidad de todos los flujos; las comprobaciones manuales anteriores no son una auditoría integral.
- Fuera de Inventario, los reintentos administrativos conservan claves mientras el panel está abierto. Después de recargar una operación de resultado incierto se debe consultar el historial antes de repetirla. El carrito conserva contacto/intento en sessionStorage hasta 24 horas. No garantiza recuperación entre dispositivos ni tras cerrar la pestaña.
- Hay historial comercial y contadores de acceso, pero falta una bitácora dedicada de eventos de seguridad. No se ha ensayado carga, cold start productivo ni restauración.
- Dominios, servicios reales, permisos productivos, mantenimiento periódico, backups y restauración siguen diferidos por el usuario. Indexación desactivada hasta lanzamiento.

## Entorno

Node 24.19.0 probado (objetivo 24.20.0), pnpm 11.19.0, TypeScript 6.0.3. TypeScript 7 compiló pero fue incompatible con la API programática usada por Nest watch. PostgreSQL nativo local en `.local/postgres`; no requiere Docker. En este entorno Windows se reiniciaron los procesos propios de desarrollo al perder su supervisor; la API compilada y Next dev volvieron a arrancar.

Consultar el README de raíz para ejecución; no guardar secretos, datos reales ni credenciales en documentación o Engram.

## Verificaciones adicionales — 2026-09-11

`pnpm test`: 31 pruebas pasadas en tres archivos, usando Nest real y PostgreSQL con base temporal creada y eliminada por la suite. `pnpm lint`: formato y análisis estático correctos. Esta ampliación modifica las pruebas, no la aplicación; los builds integrales anteriores siguen como evidencia histórica.

Ocho escenarios añadidos en `apps/api/test/commerce.test.mjs`:

- Dos compras distintas compiten por la última unidad: una realizada, otra pendiente por falta de stock, saldo cero y un solo movimiento.
- Precio enviado por el cliente y contacto ausente: rechazo sin crear compras.
- Lectura de compras y mutación sin sesión: rechazo; conocer referencia no da acceso público.
- Consulta periódica de sesión no renueva inactividad; vencimiento absoluto e inactividad impiden acceder al panel.
- Suelto permite 1 y 5 kg y rechaza 0, negativos, fracciones y 6 kg.
- Precio cambiado después de cotizar: rechazo sin crear pendiente.
- Dos ediciones de una pendiente con la misma versión: una gana y otra se rechaza; envío desconocido sigue siendo null. Cancelación repetida conserva recibo, no genera movimientos y bloquea realización posterior.
- Sesión válida sin CSRF o con época obsoleta: no permite realizar una compra ni modificar inventario.

Se corrigió el auxiliar HTTP de pruebas para aceptar respuestas HTML de rutas inexistentes, además de JSON. Ninguna de estas verificaciones detectó un defecto de la aplicación. No equivalen a ensayos de navegador, carga, restauración o integración con proveedores reales; esos pendientes anteriores permanecen.
