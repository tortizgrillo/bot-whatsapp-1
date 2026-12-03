# BOT Despacho — nube
Proyecto complementario de información, no reemplaza los canales oficiales de emergencia. No guarda credenciales ni el nombre del grupo en GitHub.

## Railway
Crear un servicio desde este repositorio, rama bot-despacho-cloud. Usar Dockerfile y una réplica. Adjuntar un volumen persistente en /data antes de iniciar. Generar dominio HTTPS. Configurar variables privadas según .env.example. ADMIN_PASSWORD debe ser aleatoria y de al menos 20 caracteres. Usuario del panel: admin. No compartir QR, sesión ni tokens. Mantener WA_CONNECT y LIVE_SEND en false inicialmente.

1. Configurar X_USERNAME, VEHICLES (separados por comas) y X_BEARER_TOKEN. La API puede cobrar por lecturas. Comprobar historial de prueba en panel.
2. Configurar WA_GROUP_NAME, WA_CONNECT=true. Abrir panel privado, escanear QR desde WhatsApp en el teléfono autorizado. Actualizar panel para obtener ID de grupo coincidente. Si hay varios, verificar manualmente el correcto.
3. Configurar WA_GROUP_ID. Revisar historial de prueba; solo entonces LIVE_SEND=true. Las publicaciones ya procesadas en prueba no se reenvían.
4. Mantener una réplica, volumen persistente y sin suspensión por inactividad. Revisar conexión y límites de gasto. El cliente WhatsApp es no oficial; puede desconectarse o estar sujeto a restricciones.

Los enlaces de mapas son búsquedas referenciales, no verificación geográfica. Los campos ausentes no se inventan. El analizador necesita validarse con publicaciones reales. No se reintentan envíos inciertos automáticamente. Docker ejecuta las pruebas de parser al construir.
