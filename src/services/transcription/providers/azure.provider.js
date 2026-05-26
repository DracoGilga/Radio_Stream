// src/services/transcription/providers/azure.provider.js
const sdk = require("microsoft-cognitiveservices-speech-sdk");
const ffmpeg = require("fluent-ffmpeg");

class AzureProvider {
	constructor(config, notificationService) {
		this.config = config;
		this.notificationService = notificationService;
		this.recognizer = null;
		this.ffmpegCommand = null;
		this.pushStream = null;
	}

	start(audioStream) {
		if (this.recognizer) return;

		console.log('[AzureProvider] Conectando con Azure Speech.');

		const speechConfig = sdk.SpeechConfig.fromSubscription(
			this.config.transcription.azureKey,
			this.config.transcription.azureRegion
		);

		speechConfig.speechRecognitionLanguage = "es-MX";

		this.pushStream = sdk.AudioInputStream.createPushStream(sdk.AudioStreamFormat.getWaveFormatPCM(16000, 16, 1));
		const audioConfig = sdk.AudioConfig.fromStreamInput(this.pushStream);

		this.recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);

		this.recognizer.recognizing = (s, e) => {
			if (e.result.text) {
				this.notificationService.emitTranscription({ text: e.result.text, isFinal: false });
			}
		};

		this.recognizer.recognized = (s, e) => {
			if (e.result.reason === sdk.ResultReason.RecognizedSpeech && e.result.text) {
				const text = e.result.text.trim();

				if (text.length > 2) {
					this.notificationService.emitTranscription({ text: text + " ", isFinal: true });
				}
			}
		};

		this.recognizer.canceled = (s, e) => {
			console.log(`[AzureProvider] Interrumpido: ${e.reason}`);
			if (e.reason === sdk.CancellationReason.Error) {
				console.log(`[AzureProvider] Error de LLAVE y REGIÓN. Error: ${e.errorDetails}`);
			}
		};

		this.recognizer.startContinuousRecognitionAsync(() => {
			console.log('[AzureProvider] Reconocimiento iniciado exitosamente.');
			this.startFFmpegStream();
		});
	}

	startFFmpegStream() {
		const streamUrl = `http://localhost:${this.config.http.port}/live/${this.config.rtmp.secretKey}.flv`;

		this.ffmpegCommand = ffmpeg(streamUrl)
			.setFfmpegPath(this.config.rtmp.ffmpegPath || 'ffmpeg')
			.format('s16le')
			.audioChannels(1)
			.audioFrequency(16000)
			.on('error', (err) => {
				if (!err.message.includes('SIGKILL')) {
					console.log('[AzureProvider] FFmpeg error: ' + err.message);
				}
			});

		const audioPipe = this.ffmpegCommand.pipe();

		audioPipe.on('data', (chunk) => {
			if (this.pushStream) {
				const arrayBuffer = chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength);
				this.pushStream.write(arrayBuffer);
			}
		});
	}

	stop() {
		console.log('[AzureProvider] Deteniendo motor.');

		if (this.ffmpegCommand) {
			this.ffmpegCommand.kill('SIGKILL');
			this.ffmpegCommand = null;
		}

		if (this.pushStream) {
			this.pushStream.close();
			this.pushStream = null;
		}

		if (this.recognizer) {
			this.recognizer.stopContinuousRecognitionAsync(() => {
				this.recognizer.close();
				this.recognizer = null;
				console.log('[AzureProvider] SDK de Azure apagado con éxito.');
			});
		}
	}
}

module.exports = AzureProvider;