// src/services/notification.service.js
class NotificationService {
	constructor() {
		// Cliente de WebSockets
	}

	broadcastStreamStatus(status, details) {
		console.log(`[NotificationService] Emitiendo cambio de estado: ${status ? 'ONLINE' : 'OFFLINE'}`);
	}
}

module.exports = NotificationService;