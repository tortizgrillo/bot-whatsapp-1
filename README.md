# BOT Despacho — nube
Proyecto complementario de información, no reemplaza los canales oficiales de emergencia. No guarda credenciales ni el nombre del grupo en GitHub.

## Railway
Crear un servicio desde este repositorio, rama bot-despacho-cloud. Usar Dockerfile y una réplica. Adjuntar un volumen persistente en /data antes de iniciar. Generar dominio HTTPS. Configurar variables privadas según .env.example. ADMIN_PASSWORD debe ser aleatoria y de al menos 20 caracteres. Usuario del panel: admin. No compartir QR, sesión ni tokens. Mantener WA_CONNECT y LIVE_SEND en false inicialmente.

1. Configurar X_USERNAME, VEHICLES (separados por comas) y X_BEARER_TOKEN. La API puede cobrar por lecturas. Comprobar historial de prueba en panel.
2. Configurar WA_GROUP_NAME, WA_CONNECT=true. Abrir panel privado, escanear QR desde WhatsApp en el teléfono autorizado. Actualizar panel para obtener ID de grupo coincidente. Si hay varios, verificar manualmente el correcto.
3. Configurar WA_GROUP_ID. Revisar historial de prueba; solo entonces LIVE_SEND=true. Las publicaciones ya procesadas en prueba no se reenvían.
4. Mantener una réplica, volumen persistente y sin suspensión por inactividad. Revisar conexión y límites de gasto. El cliente WhatsApp es no oficial; puede desconectarse o estar sujeto a restricciones.

Los enlaces de mapas son búsquedas referenciales, no verificación geográfica. Los campos ausentes no se inventan. El analizador necesita validarse con publicaciones reales. No se reintentan envíos inciertos automáticamente. Docker ejecuta las pruebas de parser al construir.

## Modalidad gratuita (entrada de notificaciones)
No se consulta la API de X cuando INPUT_MODE=notification. Puede alojarse en una máquina Linux con Docker y almacenamiento persistente, por ejemplo Oracle Cloud Always Free sujeto a disponibilidad. No se ha desplegado ni verificado esta modalidad.

Variables privadas: INPUT_MODE=notification, NOTIFICATION_TOKEN (secreto aleatorio de 32 caracteres o más), X_USERNAME, VEHICLES, WA_GROUP_NAME, ADMIN_PASSWORD, DATA_DIR=/data, WA_CONNECT=false y LIVE_SEND=false inicialmente. Mantener X_BEARER_TOKEN vacío. Proteger el acceso con HTTPS, no exponer HTTP sin cifrado.

En un Android dedicado: seguir únicamente la cuenta de origen para notificaciones de publicaciones, activar todas sus publicaciones, y configurar MacroDroid para capturar exclusivamente notificaciones de X cuyo título identifique inequívocamente la cuenta. No enviar notificaciones de otras aplicaciones ni información privada. Acción HTTP POST a https://<dominio>/notifications/x con Content-Type: text/plain; charset=utf-8, Authorization: Bearer <NOTIFICATION_TOKEN>, X-Source-Account: <X_USERNAME>. El cuerpo es solo el texto de la publicación de la notificación, no el título. Si el título no permite identificar la cuenta o la notificación está truncada, no activar el envío real. La cabecera identifica la cuenta declarada por el dispositivo, no autentica el origen en X.

Probar con textos ficticios y después comparar notificaciones reales con las publicaciones originales. El panel registra las coincidencias; la hora y fecha de recepción no son la hora ni fecha del despacho. Repeticiones de texto idéntico se suprimen durante 24 horas (puede omitir avisos idénticos legítimos). Confirmar grupo y disponibilidad de la sesión, y solo entonces activar LIVE_SEND si el responsable autoriza. La API y el mecanismo de notificaciones no se usan simultáneamente. No se garantiza entrega de notificaciones ni permanencia de la sesión. Es un canal complementario, no oficial de despacho.
