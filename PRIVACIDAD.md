# Política de Privacidad — AI Grandmaster Chess

*Última actualización: 13 de diciembre de 2026*

**Desarrollador:** CyberOrigen  
**Contacto:** aigmc@proton.me  
**Aplicación:** AI Grandmaster Chess (paquete Android `com.cyberorigen.grandmasterchess`)

## Resumen

Jugar contra la computadora, el entrenador, las pistas y la revisión de partidas funcionan por completo en tu teléfono, sin internet. Los modos opcionales **Jugar con un amigo** y **Partidas diarias** usan internet para pasar las jugadas entre tú y un amigo. Las partidas diarias se guardan en el servidor del desarrollador mientras duran (ver abajo). La aplicación no tiene cuentas ni inicio de sesión, no muestra anuncios y no vende datos.

## Qué guarda la aplicación en tu dispositivo

Para funcionar como juego de ajedrez, la aplicación guarda lo siguiente en su almacenamiento privado dentro de tu teléfono:

- la partida en curso, para que puedas continuarla;
- tus partidas terminadas, con las jugadas, el resultado, la fecha y el análisis que hayas realizado;
- tu puntuación y tus conteos de victorias, tablas y derrotas;
- las partidas que abres desde un archivo o pegas en Partidas famosas y decides guardar (se borran con su botón Borrar);
- tus ajustes (idioma, tema del tablero, modo del entrenador, etc.).

Salvo lo que envían los modos en línea (abajo), estos datos nunca salen de tu dispositivo. Desinstalar la aplicación, o usar **Ajustes → Reiniciar puntuación y borrar todas las partidas**, los elimina.

**Copia de seguridad.** Si usas **Ajustes → Copia de seguridad → Guardar copia**, la aplicación escribe estos datos en un archivo en el lugar que elijas. El archivo no va cifrado y la aplicación no lo envía a ningún sitio; tú decides guardarlo, moverlo o borrarlo.

## Internet y permisos

- La aplicación solicita el permiso de **internet** solo para los modos opcionales **Jugar con un amigo** y **Partidas diarias**. El motor de ajedrez (Stockfish, de código abierto bajo GPLv3) y el entrenador funcionan en tu dispositivo y nunca usan internet. La aplicación no hace ninguna conexión de red a menos que crees o te unas a una de estas partidas.
- **Qué envía Jugar con un amigo.** Al crear o unirte a una partida, la aplicación se conecta a un pequeño servidor de retransmisión del desarrollador (alojado en Cloudflare). La aplicación envía un código aleatorio de 6 letras, un identificador aleatorio creado para esa partida, y tus jugadas, tiempos de reloj, ofertas de tablas y abandonos. El servidor reenvía a tu amigo tus jugadas, tiempos, ofertas de tablas y abandonos, y no los guarda. Para que una conexión cortada pueda volver a la partida, conserva solo los identificadores aleatorios de la partida y la hora en que un jugador se desconectó, asociados al código de la partida, y los borra unos 10 minutos después de que ambos jugadores se hayan ido. Como cualquier servidor de internet, el servidor y su proveedor de alojamiento pueden ver la dirección IP de tu dispositivo mientras estás conectado, y el proveedor puede conservar registros operativos estándar de corta duración. No hay chat ni cuentas. Las partidas en línea no cuentan para tu puntuación.
- **Partidas diarias** (una jugada cada 1, 3 o 7 días). Como tú y tu amigo no estáis conectados a la vez, el servidor **guarda** la partida: el código, los dos identificadores aleatorios de partida, los dos nombres, las fotos pequeñas y los identificadores aleatorios de jugador, las jugadas, el plazo de la jugada, las ofertas de tablas y el resultado. Borra la partida unos 30 días después de que termine, o a los 14 días si nadie se une. Para borrar una partida antes, escribe a la dirección de contacto con el código.
- **Avisos (desactivados salvo que los actives).** En una partida diaria puedes pedir que se te avise cuando te toque, se une tu amigo, te ofrecen tablas, quedan menos de 6 horas para mover o la partida termina. La aplicación consulta entonces el servidor cada 30 minutos aproximadamente, también cuando está cerrada, y muestra una notificación en tu teléfono. Esto necesita los permisos de **notificaciones**, **estado de la red** y **ejecutarse al arrancar**. No se usa ningún servicio push ni proveedor de notificaciones de terceros. Desmarca la casilla, o termina la partida, para que pare. El recordatorio opcional del ejercicio del día se configura solo en tu teléfono y no envía nada a ningún sitio.
- **Perfil de jugador.** Puedes elegir un nombre y una foto pequeña. Se guardan solo en tu teléfono. En una partida en línea, tu nombre, una copia de 64 px de tu foto y un identificador aleatorio de jugador (creado en tu teléfono, sin relación contigo) se envían a tu amigo a través del servidor (que solo los guarda en las Partidas diarias, como se explica arriba). La aplicación de tu amigo puede conservar tu nombre y tu identificador en su teléfono (por ejemplo en su historial de partidas y, si te bloquea, en su lista de bloqueados). Puedes cambiar o quitar tu nombre y tu foto en cualquier momento en Ajustes, y puedes ocultar las fotos de otros jugadores.
- **Bloquear y denunciar.** En una partida en línea, toca el nombre del otro jugador para bloquearlo o denunciarlo. El bloqueo se guarda solo en tu teléfono y evita nuevas partidas con ese jugador. Denunciar además abre un borrador de correo al desarrollador con el nombre, el identificador aleatorio y la fecha; no se envía nada hasta que envíes el correo, y puedes añadir una descripción. El desarrollador usa las denuncias solo para revisar la queja. Por favor no uses nombres ni fotos ofensivos.
- La aplicación solicita el permiso de **vibración** solo para dar un breve toque háptico al mover una pieza. Puedes desactivarlo en Ajustes.
- La aplicación no usa tu ubicación, micrófono ni contactos. Solo lee una foto o un archivo cuando tú lo eliges, lo tomas o lo compartes con la app (la foto de tu perfil, una partida para importar o la imagen de un tablero). **Hacer una foto** abre la aplicación de cámara del teléfono; la imagen se lee en tu teléfono, no se envía a ningún sitio y la app borra su copia después de leerla.
- **Enlaces de invitación.** El mensaje para un amigo puede llevar un enlace al servidor de retransmisión con el código de la partida. Si el enlace se abre en un navegador en vez de en la app, el servidor muestra una página con ese código; no se guarda nada.

## Publicidad, analítica y terceros

La aplicación no contiene anuncios, analítica, informes de errores ni código de seguimiento de terceros. No se comparten datos con terceros.

## Compartir una partida (opcional)

Si eliges **Compartir**, **Compartir archivo**, **Compartir imagen** o **Copiar PGN**, el texto, archivo o imagen de esa partida o posición se entrega a la aplicación que elijas (por ejemplo, una de mensajería) o se copia al portapapeles. Solo tú decides si lo haces y a dónde va. Esto se rige por la aplicación con la que compartas. Lo que otra aplicación comparta con esta se lee solo en tu teléfono.

## Menores de edad

La aplicación es un juego de ajedrez para todo público. No pide información personal a nadie, incluidos los menores; el juego en línea solo envía lo descrito arriba.

## Tus derechos

Tú controlas todos los datos guardados en tu teléfono y puedes borrarlos en cualquier momento como se describe arriba. Los únicos datos que tenemos de nuestro lado son los que necesita una partida diaria; no están vinculados a tu identidad real y se borran como se describe. Puedes pedir que se borre antes una partida enviando su código a la dirección de contacto.

## Cambios en esta política

Si la aplicación cambia de forma que afecte a la privacidad (por ejemplo, al añadir funciones en línea), esta política se actualizará antes y el cambio se describirá en las notas de la versión.

## Contacto

Preguntas sobre esta política: aigmc@proton.me
