# Guía paso a paso de FitRutine

Esta guía explica qué se ha añadido a la web, cómo utilizarlo y qué ocurre con tus datos. Está escrita para poder seguirla sin conocimientos de programación.

## 1. Personalizar los nombres de los días

Puedes cambiar los nombres que aparecen encima de las cinco páginas:

1. Pulsa **Editar días**.
2. Se abre una ventana con cinco campos, uno por día.
3. Escribe el nombre que quieras en cada campo.
4. Pulsa **Guardar nombres**.
5. Los nombres se cambian inmediatamente en el menú y en el título de la página actual.

Si la página se abre otra vez o se navega a otro día, el navegador vuelve a leer los nombres guardados. Los nombres se conservan en `localStorage`, dentro de la clave `fitrutine.dayNames.v1`.

### Qué hacía fallar el guardado

El archivo visible podía actualizarse, pero la variable JavaScript `dayNames` seguía conteniendo los nombres anteriores. Por eso, al abrir de nuevo **Editar días**, los campos podían volver a mostrar los nombres viejos aunque el menú ya hubiera cambiado.

Se corrigió haciendo que `dayNames = names` después de guardar. Así, la memoria JavaScript y el almacenamiento local pasan a tener los mismos nombres.

### Código de nombres personalizados

La función principal es `setupEditableDayNames()` de `js/script.js`:

```javascript
const storedNames = JSON.parse(localStorage.getItem(dayNamesStorageKey) || "[]");
```

Esta línea intenta leer los nombres guardados en el navegador.

```javascript
nav.querySelectorAll("[data-day-index]").forEach((link) => {
  const index = Number(link.dataset.dayIndex);
  link.textContent = dayNames[index];
});
```

Esta parte reemplaza `Día 1`, `Día 2`, etc. por los nombres personalizados. `data-day-index` indica qué posición corresponde a cada enlace.

```javascript
const names = [...form.querySelectorAll(".day-name-fields input")].map((input, index) =>
  input.value.trim() || defaultDayNames[index]
);
```

Lee los cinco campos. Si uno se deja vacío, usa su nombre original como respaldo.

```javascript
localStorage.setItem(dayNamesStorageKey, JSON.stringify(names));
dayNames = names;
dialog.close();
```

Guarda los nombres como una lista JSON, actualiza la memoria y cierra la ventana.

Si `localStorage` falla, la función mantiene el diálogo abierto y cambia el botón a **No se pudo guardar**, evitando que parezca que se completó una operación que no se hizo.

Las páginas `dia-1.html` a `dia-5.html` usan `aria-labelledby` para conectar cada diálogo con su título visible. Esto permite que lectores de pantalla anuncien correctamente el nombre de la ventana.

## 2. Menú adaptable al móvil

El menú se reorganiza cuando la pantalla tiene una anchura máxima de 600 píxeles:

1. Los cinco enlaces se colocan uno debajo de otro.
2. **Editar días** ocupa una fila completa.
3. **Exportar** ocupa una fila completa.
4. **Importar** ocupa una fila completa.
5. **Cerrar sesión** ocupa una fila completa cuando existe una sesión iniciada.
6. En pantallas grandes, el menú conserva su distribución horizontal habitual.

Esto afecta únicamente a la presentación. Los enlaces siguen llevando a las mismas páginas y los botones siguen ejecutando las mismas funciones.

### Código del menú móvil

La regla se encuentra en `css/styles.css` dentro de:

```css
@media (max-width: 600px) {
```

```css
.day-nav {
  display: grid;
  grid-template-columns: 1fr;
}
```

`display: grid` activa una cuadrícula y `grid-template-columns: 1fr` crea una sola columna. Por eso cada elemento pasa a ocupar una fila vertical.

```css
.day-nav a {
  width: 100%;
  min-width: 0;
  padding: 10px 12px;
}
```

Hace que cada enlace del día use el ancho disponible.

```css
.day-nav-actions {
  display: grid;
  grid-template-columns: 1fr;
  width: 100%;
  gap: 4px;
}

.day-nav-actions button,
.day-nav > button {
  width: 100%;
  min-height: 42px;
}
```

Coloca las acciones secundarias en otra columna única y hace que los botones tengan 42 píxeles mínimos de altura, una altura adecuada para el tacto en móvil.

### Funciones que crean las acciones del menú

`ensureNavActions(nav)` busca si ya existe `.day-nav-actions`. Si no existe, crea ese contenedor y lo añade al menú. Evita que el código genere varios contenedores duplicados.

`setupEditableDayNames()` obtiene el botón `#edit-day-names`, mueve el botón al contenedor de acciones y conecta la apertura del diálogo.

`setupWorkoutBackupControls()` crea los botones:

- `#export-database`: ejecuta `exportWorkoutsToJson()`.
- `#import-database`: abre el selector de archivo; el archivo pasa a `importWorkoutsFromJsonFile()`.

`setupSupabaseAuth()` crea `#logout-button`. El botón se oculta con `logoutButton.hidden = true` cuando no hay sesión y se muestra con `logoutButton.hidden = false` cuando sí existe una sesión iniciada.

## 3. Combinar historiales

Puedes ver registros de varios días juntos sin moverlos de su día original:

1. Abre cualquiera de las páginas de entrenamiento.
2. Busca el panel **Historial**.
3. En **Combinar días**, marca los días que quieras consultar.
4. Por ejemplo, marca **Día 1** y **Día 4**.
5. La lista mostrará los registros de ambos días, agrupados por fecha.
6. Cada ejercicio indica de qué día procede.

Al entrar en una página, su día aparece marcado inicialmente. El contador del historial refleja los días seleccionados. Las estadísticas superiores y el formulario para guardar un entrenamiento siguen perteneciendo al día de la página.

La selección es temporal: al recargar la página vuelve a quedar marcado únicamente el día actual.

## 4. Exportar solo los días seleccionados

Para crear un archivo con una combinación concreta:

1. Marca los días que quieres incluir en **Combinar días**.
2. Pulsa **Exportar selección**.
3. La web descargará un archivo JSON con los registros de esos días.

Por ejemplo, al seleccionar Día 1 y Día 4, el archivo se llamará `fitrutine-dias-1-4.json`. Cada registro conserva su día, ejercicio, fecha y series con pesos, repeticiones y tipo.

Si desmarcas todos los días, el botón queda desactivado. El resultado de la exportación aparece junto al selector.

### Exportación completa

El botón **Exportar** del menú sigue descargando una copia completa de todos tus días, llamada `fitrutine-backup.json`. La exportación de selección y la copia completa son opciones distintas.

## 5. Aviso mensual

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

## 6. Qué se cambió por dentro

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
