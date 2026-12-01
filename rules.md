# Reglas antes de comenzar una nueva tarea

Sigue estos pasos antes de iniciar cualquier nueva funcionalidad, corrección o refactor en el proyecto:

## 1. Revisa el `README.md`
- Asegúrate de comprender el estado actual del proyecto, sus dependencias y configuración.
- Verifica que la sección **History** esté actualizada con los cambios previos.

## 2. Revisa `rules.md`
- Confirma que cumples con las reglas aquí establecidas.
- Si la nueva tarea requiere alguna excepción, documenta la razón en el historial.

## 3. Verifica el entorno
- Las variables de entorno (` .env `) están configuradas y son consistentes con el `.env.example`.
- Las credenciales sensibles (claves de Supabase, Cloudinary, Resend) no están en el repositorio.
- Node.js versión 22 LTS o superior está disponible.

## 4. Ejecuta verificaciones básicas
- `npm ci` para instalar dependencias limpias.
- `npm run build` para compilar el frontend y asegurar que no haya errores de build.
- Si hay pruebas unitarias, ejecútalas y verifica que pasen (`npm test` o el comando correspondiente).

## 5. Revisa el historial y el estado actual
- Revisa la sección **History** en `README.md` para conocer los últimos cambios.
- Confirma que no haya tareas pendientes o conflictos en la rama actual.

## 6. Convención de commits
- Los mensajes de commit deben ser claros y concisos.
- Después de completar la tarea, añade una entrada en la sección **History** de `README.md` con la fecha (formato `YYYY-MM-DD`) y una breve descripción de la funcionalidad implementada.

## 7. Documentación
- Si la nueva tarea agrega o modifica funcionalidades, actualiza la documentación correspondiente (`README.md`, comentarios en el código, o archivos nuevos).
- No dejes código sin documentar si expone nuevas APIs o ajustes de configuración.

## 8. Revisión final
- Ejecuta nuevamente `npm run build` después de tus cambios para asegurar que el build sigue funcionando.
- Verifica que todos los archivos nuevos o modificados sigan la estructura y convenciones del proyecto.

## 9. Reproducción de música
- La música depende **exclusivamente** de que el usuario haga clic: no se usa autoplay automático al abrir el regalo.
- El control es un botón flotante con forma de corazón, en la esquina inferior derecha. Al pulsarlo se monta el iframe de YouTube con `autoplay=1&loop=1&controls=0&modestbranding=1&rel=0`; al volver a pulsarlo se pausa y el iframe se desmonta.
- El corazón late mientras la música suena y permanece atenuado cuando está en pausa. Se respeta `prefers-reduced-motion`.
- Esta regla se documenta en el historial de `README.md` al completar la funcionalidad.

*Estas reglas se actualizarán conforme el proyecto evolucione. La última modificación se registra en la sección **History** del `README.md`.*