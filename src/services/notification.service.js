// src/services/notification.service.js
const { Server } = require("socket.io");

class NotificationService {
	constructor() {
		this.io = null;
		this.connectedUsers = 0;
		this.ccUsers = 0;
		this.streamController = null;
	}

	initialize(httpServer, streamController) {
		this.streamController = streamController;
		this.io = new Server(httpServer, {
			cors: { origin: "*", methods: ["GET", "POST"] }
		});

		console.log("[NotificationService] Servidor de WebSockets iniciado.");

		this.io.on("connection", (socket) => {
			this.connectedUsers++;
			socket.hasCCOn = false;

			console.log(`[NotificationService] Usuario conectado. Total oyentes: ${this.connectedUsers}`);
			this.io.emit("audience-count", this.connectedUsers);

			if (this.streamController && this.streamController.streamModel) {
				const currentState = this.streamController.streamModel.getStreamState();
				socket.emit("stream-status", { isLive: currentState.isLive, details: currentState });
			}

			if (this.connectedUsers === 1 && this.streamController) {
				this.streamController.handleAudienceJoined("audio_source_stream");
			}

			socket.on("toggle-cc", (wantsCC) => {
				if (wantsCC && !socket.hasCCOn) {
					socket.hasCCOn = true;
					this.ccUsers++;
				} else if (!wantsCC && socket.hasCCOn) {
					socket.hasCCOn = false;
					this.ccUsers--;
				}

				if (this.streamController) {
					this.streamController.setCCDemand(this.ccUsers);
				}
			});

			socket.on("disconnect", () => {
				this.connectedUsers--;

				if (socket.hasCCOn) {
					this.ccUsers--;
					if (this.streamController) this.streamController.setCCDemand(this.ccUsers);
				}

				console.log(`[NotificationService] Usuario desconectado. Total oyentes: ${this.connectedUsers}`);
				this.io.emit("audience-count", this.connectedUsers);

			});
		});
	}

	broadcastStreamStatus(status, details) {
		console.log(`[NotificationService] Emitiendo cambio de estado a la web: ${status ? 'ONLINE' : 'OFFLINE'}`);
		if (this.io) {
			this.io.emit("stream-status", { isLive: status, details });
		}
	}

	emitTranscription(data) {
		if (this.io) {
			this.io.emit("transcription-data", data);
		}
	}
}

module.exports = NotificationService;