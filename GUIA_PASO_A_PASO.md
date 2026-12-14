# Guía paso a paso de FitRutine

Esta guía explica qué se ha añadido a la web, cómo utilizarlo y qué ocurre con tus datos. Está escrita para poder seguirla sin conocimientos de programación.

## 1. Menú adaptable al móvil

El menú de los cinco días se reorganiza cuando la pantalla es estrecha:

1. Los cinco días aparecen en columnas iguales.
2. Los botones de personalización y las acciones del menú ocupan filas separadas.
3. En una pantalla grande, el menú conserva su distribución habitual.

Esto solo cambia la presentación. Los enlaces siguen llevando a las mismas páginas.

## 2. Combinar historiales

Puedes ver registros de varios días juntos sin moverlos de su día original:

1. Abre cualquiera de las páginas de entrenamiento.
2. Busca el panel **Historial**.
3. En **Combinar días**, marca los días que quieras consultar.
4. Por ejemplo, marca **Día 1** y **Día 4**.
5. La lista mostrará los registros de ambos días, agrupados por fecha.
6. Cada ejercicio indica de qué día procede.

Al entrar en una página, su día aparece marcado inicialmente. El contador del historial refleja los días seleccionados. Las estadísticas superiores y el formulario para guardar un entrenamiento siguen perteneciendo al día de la página.

La selección es temporal: al recargar la página vuelve a quedar marcado únicamente el día actual.

## 3. Exportar solo los días seleccionados

Para crear un archivo con una combinación concreta:

1. Marca los días que quieres incluir en **Combinar días**.
2. Pulsa **Exportar selección**.
3. La web descargará un archivo JSON con los registros de esos días.

Por ejemplo, al seleccionar Día 1 y Día 4, el archivo se llamará `fitrutine-dias-1-4.json`. Cada registro conserva su día, ejercicio, fecha y series con pesos, repeticiones y tipo.

Si desmarcas todos los días, el botón queda desactivado. El resultado de la exportación aparece junto al selector.

### Exportación completa

El botón **Exportar** del menú sigue descargando una copia completa de todos tus días, llamada `fitrutine-backup.json`. La exportación de selección y la copia completa son opciones distintas.

## 4. Aviso mensual

El aviso se comprueba después de iniciar sesión y cargar los entrenamientos:

1. La web lee la fecha del ordenador y obtiene el mes actual en formato año-mes, por ejemplo `2027-01`.
2. Comprueba en el almacenamiento local del navegador si ya revisó ese mes para la cuenta que ha iniciado sesión.
3. Si ya lo revisó, termina la comprobación y no vuelve a abrir el aviso ese mes.
4. Si aún no lo revisó, guarda el mes como revisado y busca el mes natural anterior. Por ejemplo, si ahora es enero de 2027, busca registros de diciembre de 2026.
5. Revisa las fechas de todos los entrenamientos cargados y comprueba si alguna empieza por el año y mes anteriores, como `2026-12`.
6. Si encuentra uno o más registros, muestra la felicitación. Si no encuentra ninguno, no muestra el aviso.
7. Desde el aviso puedes pulsar **Exportar historial**. Esa opción exporta todos los días, no solo los que estén seleccionados en el historial. También puedes cerrarlo con **Ahora no**.

Con esta comprobación, basta con haber guardado al menos un entrenamiento en el mes anterior. No comprueba que hayas entrenado todos los días, ni calcula una racha o exige un número mínimo de entrenamientos. El mes se marca como revisado aunque no encuentre registros; por eso, si importas más tarde registros del mes anterior, el aviso no aparecerá hasta el mes siguiente.

El aviso se muestra como máximo una vez por mes y por cuenta en ese navegador. No se sincroniza entre distintos navegadores o dispositivos. Si borras los datos del navegador, también se borra esta marca y el aviso podría volver a aparecer.

**La web no elimina registros automáticamente.** Después de exportar y comprobar que guardaste el archivo, puedes borrar manualmente los registros que ya no quieras conservar en línea mediante el botón **×** de cada registro del historial. No existe un botón para borrar todos los registros de una vez.

## 5. Qué se cambió por dentro

- En `css/styles.css` se añadieron reglas para reorganizar el menú en pantallas pequeñas y para presentar las casillas y el botón de exportación.
- En `js/script.js` se añadió el selector de días. La lista del historial usa los días marcados, pero las estadísticas y el formulario mantienen el día actual.
- La exportación seleccionada envía a Supabase los días marcados y crea un JSON con esos registros. La exportación completa existente sigue incluyendo todos los días.
- El aviso mensual se genera después de cargar los datos y guarda en el navegador qué mes ya revisó para cada cuenta.
- No se creó una página nueva ni se cambió la estructura de las tablas de Supabase.

## Ejemplo rápido: guardar juntos los días 1 y 4

1. Abre el panel **Historial**.
2. Marca **Día 1** y **Día 4**.
3. Pulsa **Exportar selección**.
4. Guarda el archivo `fitrutine-dias-1-4.json` en un lugar que recuerdes.
5. Si después quieres quitar registros de la web, hazlo manualmente desde el historial, después de comprobar que conservas la copia.
