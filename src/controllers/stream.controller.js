// src/controllers/stream.controller.js
class StreamController {
	constructor(streamModel, notificationService, transcriptionManager) {
		this.streamModel = streamModel;
		this.notificationService = notificationService;
		this.transcriptionManager = transcriptionManager;
		this.currentStreamId = null;
		this.audioSource = null;
		this.ccDemand = 0;
	}

	handleStreamConnect(id, streamPath, args, audioStreamSource) {
		console.log(`[StreamController] OBS conectado exitosamente. ID: ${id}`);
		this.streamModel.setLiveStatus(true, id);
		this.currentStreamId = id;
		this.audioSource = audioStreamSource;

		const currentState = this.streamModel.getStreamState();
		this.notificationService.broadcastStreamStatus(true, currentState);

		this.evaluateTranscription();
	}

	handleStreamDisconnect(id, streamPath, args) {
		console.log(`[StreamController] OBS desconectado.`);
		this.streamModel.setLiveStatus(false);
		this.currentStreamId = null;

		const currentState = this.streamModel.getStreamState();
		this.notificationService.broadcastStreamStatus(false, currentState);

		this.evaluateTranscription();
	}

	handleAudienceJoined(audioStreamSource) {
		this.audioSource = audioStreamSource || this.audioSource;
	}

	setCCDemand(demandCount) {
		this.ccDemand = demandCount;
		this.evaluateTranscription();
	}

	evaluateTranscription() {
		const currentState = this.streamModel.getStreamState();

		if (this.ccDemand > 0 && currentState.isLive && this.currentStreamId) {
			console.log(`[StreamController] Demanda de CC activa (${this.ccDemand} oyentes). Encendiendo IA.`);
			this.transcriptionManager.startTranscription(this.audioSource);
		} else {
			console.log(`[StreamController] Cero demanda o Stream inactivo.`);
			this.transcriptionManager.stopTranscription();
		}
	}
}

module.exports = StreamController;