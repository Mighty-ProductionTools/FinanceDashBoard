# MIGHTY Finance Dashboard

Dashboard del flujo total del estudio, presupuesto, cobranza y flujo mensual por proyecto. Esta base separa la interfaz pública de la información financiera: los datos se entregan después de validar el acceso en el servidor.

## Estado

- Interfaz y acceso con correo y contraseña preparados para configurar.
- La autenticación necesita un proyecto de Supabase y un despliegue con funciones de servidor. No está activa solo por subir estos archivos a GitHub.
- No contiene cifras reales, contraseñas, claves privadas ni una conexión activa a Google Sheets.
- El flujo distingue meses cerrados de meses abiertos. El selector consulta la lectura disponible; no inventa versiones históricas de las proyecciones.
- La pestaña Estudio usa los ingresos y egresos reales depurados de traspasos internos. Conserva el balance anterior y el balance de ADMIN; si el flujo externo no explica su diferencia, muestra el importe pendiente de conciliar. Incluye el overhead como desglose de egresos, sin sumarlo otra vez. Los meses abiertos siguen identificados como proyecciones.
- La pestaña Monedas agrupa los saldos registrados por MXN, USD, CAD, GBP y AUD, con el equivalente en pesos al tipo de cambio de cada mes. Abre en el último cierre y permite consultar capturas provisionales, filtrar cuentas y mostrar saldos en cero. Excluye cuentas de proyección, conserva saldos negativos y muestra diferencias frente al balance general en meses cerrados.
- Los saldos registrados incluyen cuentas de inversión; no descuentan compromisos futuros ni verifican restricciones de retiro. La vista Proyecto mantiene su alcance de producción, sin repartir overhead sin una regla acordada.

## Puesta en marcha

1. Crear un proyecto de Supabase dedicado al dashboard y ejecutar `supabase/setup.sql` una sola vez. El script crea una lista privada de usuarios autorizados y un depósito privado llamado `finance`.
2. Crear las cuentas en Supabase Auth y habilitar únicamente los usuarios que deban consultar la información en `private.dashboard_access`. Desactivar el registro abierto. Cada usuario gestiona su propia contraseña; no se guarda en este repositorio.
3. Guardar la lectura agregada y validada del dashboard como `dashboard.json` dentro del depósito privado `finance`. No subir ese archivo a GitHub ni hacer público el depósito.
4. Importar este repositorio en Vercel como proyecto sin framework. La carpeta pública es `public`; la configuración de funciones y rutas está en `vercel.json`. GitHub Pages por sí solo no ejecuta estas funciones.
5. Configurar `APP_ORIGIN`, `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` en el alojamiento, según `.env.example`. No hace falta una clave administrativa de Supabase. `APP_ORIGIN` debe coincidir exactamente con el dominio HTTPS final.
6. Verificar acceso permitido, acceso denegado y cierre de sesión con cuentas de prueba antes de cargar información definitiva. Sin configuración, el servidor responde con un mensaje de acceso pendiente y no entrega datos.

La sesión dura hasta una hora y requiere volver a iniciar sesión cuando vence. El token se guarda en una cookie `HttpOnly`, `Secure`, de mismo sitio. El servidor comprueba identidad y permiso en cada solicitud financiera. Los permisos se aplican también en el almacenamiento: conocer el enlace del archivo no permite descargarlo sin autorización.

Para revocar acceso, deshabilitar al usuario en `private.dashboard_access`. Para recuperación de contraseña, usar el procedimiento de Supabase Auth; esta primera versión no incorpora un formulario de recuperación propio.

## Datos y siguiente fase

La lectura privada conserva `readDate`, `year`, `closedThrough`, `currency`, `projects`, `sources`, `studio` y `treasury`. Cada proyecto tiene presupuesto, gasto cerrado, gasto pendiente y doce registros mensuales de cobros y producción, con su indicador de cierre. `studio.monthly` contiene `month`, `closed`, `opening`, `incomeReal`, `income`, `outgoReal`, `outgo`, `closing` y `overhead`; el overhead ya está incluido en los egresos. La interfaz usa `incomeReal` y `outgoReal` para calcular el flujo; los valores brutos se conservan solo para auditoría. El balance inicial puede ser distinto de cero y se conserva el arrastre mensual de ADMIN. `studio.sourceGid` identifica la pestaña de origen.

`treasury` contiene `sourceGid`, `defaultMonth`, `latestCapturedMonth` y `monthly`. Cada corte mensual incluye `month`, `closed`, `fx`, `adminBalance` y `accounts`. Cada cuenta conserva `id`, `name`, `currency`, `kind`, `balance`, `closed` y `sourceCell`; `kind` distingue `account`, `investment` y `projection`. Solo se incluyen meses con saldos registrados. Una tasa ausente impide presentar un equivalente consolidado incompleto. Los nombres, cifras y enlaces de origen se entregan solo en la lectura privada.

La siguiente fase es un lector de Google Sheets en el servidor, con permisos de lectura y fecha de actualización visible. Debe recalcular gasto real y futuro usando el mismo cierre contable; clasificar transferencias internas y conservar el overhead consolidado del estudio. No hay tareas programadas ni actualización automática activadas en esta base. Antes de automatizar, se debe validar la conciliación contra los dos archivos de origen.

## Comprobaciones

Requiere Node.js 24. No utiliza dependencias externas de ejecución.

```sh
node --test test/*.test.mjs
```

Las pruebas comprueban que no haya acceso financiero anónimo, que se rechacen sesiones inválidas y usuarios sin permiso, que no se envíen credenciales desde otro origen y que no exista una lectura financiera en los archivos públicos. La conexión real a Supabase y el despliegue deben validarse después de configurar las cuentas.

Referencias: [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages), [funciones Node de Vercel](https://vercel.com/docs/functions/runtimes/node-js), [autenticación por contraseña de Supabase](https://supabase.com/docs/guides/auth/passwords), [almacenamiento privado](https://supabase.com/docs/guides/storage/buckets/fundamentals).
