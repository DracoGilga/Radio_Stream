// src/services/transcription/providers/google.provider.js
const speech = require('@google-cloud/speech');
const ffmpeg = require("fluent-ffmpeg");

class GoogleProvider {
	constructor(config, notificationService) {
		this.config = config;
		this.notificationService = notificationService;
		this.client = new speech.SpeechClient();

		this.recognizeStream = null;
		this.ffmpegCommand = null;
		this.isActive = false;
	}

	start(audioStreamDummy) {
		if (this.isActive) return;
		this.isActive = true;

		console.log('[GoogleProvider] Conectando audio con Google Cloud.');

		const request = {
			config: {
				encoding: 'LINEAR16',
				sampleRateHertz: 16000,
				languageCode: 'es-MX',
				enableAutomaticPunctuation: true,
			},
			interimResults: true,
		};

		this.recognizeStream = this.client
			.streamingRecognize(request)
			.on('error', (err) => {
				if (this.isActive) console.error('[GoogleProvider] Error de Google Cloud:', err.message);
			})
			.on('data', (data) => {
				if (data.results[0] && data.results[0].alternatives[0]) {
					const result = data.results[0];
					const text = result.alternatives[0].transcript;

					if (result.isFinal) {
						if (text.trim().length > 2) {
							this.notificationService.emitTranscription({ text: text.trim() + " ", isFinal: true });
						}
					} else {
						this.notificationService.emitTranscription({ text: text, isFinal: false });
					}
				}
			});

		this.startFFmpegStream();
	}

	startFFmpegStream() {
		const streamUrl = `http://localhost:${this.config.http.port}/live/${this.config.rtmp.secretKey}.flv`;

		this.ffmpegCommand = ffmpeg(streamUrl)
			.setFfmpegPath(this.config.rtmp.ffmpegPath || 'ffmpeg')
			.format('s16le')
			.audioChannels(1)
			.audioFrequency(16000)
			.on('error', (err) => {
				if (!err.message.includes('SIGKILL') && this.isActive) {
					console.log('[GoogleProvider] FFmpeg error: ' + err.message);
				}
			});

		this.ffmpegCommand.pipe(this.recognizeStream);
	}

	stop() {
		if (!this.isActive) return;
		console.log('[GoogleProvider] Deteniendo motor de Google Cloud.');

		this.isActive = false;

		if (this.ffmpegCommand) {
			this.ffmpegCommand.kill('SIGKILL');
			this.ffmpegCommand = null;
		}

		if (this.recognizeStream) {
			this.recognizeStream.end();
			this.recognizeStream.destroy();
			this.recognizeStream = null;
			console.log('[GoogleProvider] SDK de Google cerrado con exito.');
		}
	}
}

module.exports = GoogleProvider;