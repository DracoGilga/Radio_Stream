// src/controllers/stream.controller.js
class StreamController {
	constructor(streamModel, notificationService) {
		this.streamModel = streamModel;
		this.notificationService = notificationService;
	}

	handleStreamConnect(id, streamPath, args) {
		this.streamModel.setLiveStatus(true, id);
		const currentState = this.streamModel.getStreamState();

		this.notificationService.broadcastStreamStatus(true, currentState);
	}

	handleStreamDisconnect(id, streamPath, args) {
		this.streamModel.setLiveStatus(false);
		const currentState = this.streamModel.getStreamState();

		this.notificationService.broadcastStreamStatus(false, currentState);
	}
}

module.exports = StreamController;