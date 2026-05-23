// src/models/stream.model.js
class StreamModel {
	constructor() {
		this.isLive = false;
		this.streamerId = null;
		this.startedAt = null;
	}

	setLiveStatus(status, streamerId = null) {
		this.isLive = status;
		this.streamerId = status ? streamerId : null;
		this.startedAt = status ? new Date() : null;
	}

	getStreamState() {
		return {
			isLive: this.isLive,
			streamerId: this.streamerId,
			startedAt: this.startedAt
		};
	}
}

module.exports = StreamModel;