// src/services/transcription/providers/aws.provider.js
const { TranscribeStreamingClient, StartStreamTranscriptionCommand } = require("@aws-sdk/client-transcribe-streaming");
const ffmpeg = require("fluent-ffmpeg");
const { PassThrough } = require("stream");

class AWSProvider {
	constructor(config, notificationService) {
		this.config = config;
		this.notificationService = notificationService;
		this.client = null;
		this.ffmpegCommand = null;
		this.audioStream = null;
		this.isActive = false;
	}

	start(audioStreamDummy) {
		if (this.isActive) return;
		this.isActive = true;

		console.log('[AWSProvider] Conectando de audio con Amazon Transcribe.');

		this.client = new TranscribeStreamingClient({
			region: this.config.transcription.awsRegion,
			credentials: {
				accessKeyId: this.config.transcription.awsAccessKeyId,
				secretAccessKey: this.config.transcription.awsSecretAccessKey,
			}
		});

		this.audioStream = new PassThrough();

		this.startTranscriptionStream();

		this.startFFmpegStream();
	}

	async *audioPayloadGenerator() {
		for await (const chunk of this.audioStream) {
			yield { AudioEvent: { AudioChunk: chunk } };
		}
	}

	async startTranscriptionStream() {
		try {
			const command = new StartStreamTranscriptionCommand({
				LanguageCode: "es-US",
				MediaEncoding: "pcm",
				MediaSampleRateHertz: 16000,
				AudioStream: this.audioPayloadGenerator()
			});

			console.log('[AWSProvider] Reconocimiento continuo iniciado exitosamente.');
			const response = await this.client.send(command);

			for await (const event of response.TranscriptResultStream) {
				if (event.TranscriptEvent) {
					const results = event.TranscriptEvent.Transcript?.Results;

					if (results && results.length > 0) {
						const result = results[0];
						const text = result.Alternatives?.[0]?.Transcript;

						if (text) {
							const isFinal = !result.IsPartial;

							if (isFinal) {
								if (text.trim().length > 2) {
									this.notificationService.emitTranscription({ text: text.trim() + " ", isFinal: true });
								}
							} else {
								this.notificationService.emitTranscription({ text: text, isFinal: false });
							}
						}
					}
				}
			}
		} catch (error) {
			if (this.isActive) {
				console.error('[AWSProvider] Error en AWS Transcribe:', error.message);
			}
		}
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
					console.log('[AWSProvider] FFmpeg error: ' + err.message);
				}
			});

		this.ffmpegCommand.pipe(this.audioStream);
	}

	stop() {
		if (!this.isActive) return;
		console.log('[AWSProvider] Deteniendo motor de Amazon AWS...');

		this.isActive = false;

		if (this.ffmpegCommand) {
			this.ffmpegCommand.kill('SIGKILL');
			this.ffmpegCommand = null;
		}

		if (this.audioStream) {
			this.audioStream.end();
			this.audioStream = null;
		}

		if (this.client) {
			this.client.destroy();
			this.client = null;
			console.log('[AWSProvider] SDK de AWS apagado con éxito.');
		}
	}
}

module.exports = AWSProvider;