// src/services/transcription/providers/oracle.provider.js
const common = require("oci-common");
const aispeech = require("oci-aispeech");
const ffmpeg = require("fluent-ffmpeg");

class OracleProvider {
	constructor(config, notificationService) {
		this.config = config;
		this.notificationService = notificationService;
		this.isActive = false;
		this.ffmpegCommand = null;
		this.pcmBuffer = Buffer.alloc(0);
		this.processInterval = null;

		// Configuracion del proveedor de autenticacion de Oracle
		const privateKey = this.config.transcription.ociPrivateKey 
			? this.config.transcription.ociPrivateKey.replace(/\\n/g, '\n') 
			: null;

		if (privateKey) {
			this.authProvider = new common.SimpleAuthenticationDetailsProvider(
				this.config.transcription.ociTenancy,
				this.config.transcription.ociUser,
				this.config.transcription.ociFingerprint,
				privateKey,
				null,
				common.Region.fromRegionId(this.config.transcription.ociRegion)
			);

			this.client = new aispeech.AIServiceSpeechClient({ authenticationDetailsProvider: this.authProvider });
		}
	}

	start(audioStreamDummy) {
		if (this.isActive) return;
		this.isActive = true;
		this.pcmBuffer = Buffer.alloc(0);

		console.log('[OracleProvider] Conectando con OCI Speech (Modo Memoria).');
		
		// Procesamos el buffer cada 4 segundos
		this.processInterval = setInterval(() => this.processAudioChunk(), 4000);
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
					console.log('[OracleProvider] FFmpeg error: ' + err.message);
				}
			});

		const audioPipe = this.ffmpegCommand.pipe();

		audioPipe.on('data', (chunk) => {
			if (this.isActive) {
				this.pcmBuffer = Buffer.concat([this.pcmBuffer, chunk]);
			}
		});
	}

	async processAudioChunk() {
		if (!this.isActive || this.pcmBuffer.length < 32000 || !this.client) return;

		const currentBuffer = this.pcmBuffer;
		this.pcmBuffer = Buffer.alloc(0);

		try {
			const wavBuffer = this.generateWavHeader(currentBuffer, 16000, 1, 16);
			const createTranscriptionJobDetails = {
				compartmentId: this.config.transcription.ociCompartmentId,
				displayName: "RadioStreamChunk",
				modelDetails: {
					modelType: "WHISPER_MEDIUM",
					languageCode: "es"
				},
				inputLocation: {
					locationType: "INLINE_BYTE_ARRAY",
					data: wavBuffer
				}
			};

			const request = { createTranscriptionJobDetails };
			const response = await this.client.createTranscriptionJob(request);
			console.log('[OracleProvider] Fragmento enviado a OCI. Job ID:', response.transcriptionJob.id);

		} catch (error) {
			console.error('[OracleProvider] Error en OCI:', error.message);
		}
	}

	generateWavHeader(pcmData, sampleRate, channels, bitsPerSample) {
		const header = Buffer.alloc(44);
		const byteRate = sampleRate * channels * (bitsPerSample / 8);
		const blockAlign = channels * (bitsPerSample / 8);

		header.write('RIFF', 0);
		header.writeUInt32LE(pcmData.length + 36, 4);
		header.write('WAVE', 8);
		header.write('fmt ', 12);
		header.writeUInt32LE(16, 16);
		header.writeUInt16LE(1, 20);
		header.writeUInt16LE(channels, 22);
		header.writeUInt32LE(sampleRate, 24);
		header.writeUInt32LE(byteRate, 28);
		header.writeUInt16LE(blockAlign, 32);
		header.writeUInt16LE(bitsPerSample, 34);
		header.write('data', 36);
		header.writeUInt32LE(pcmData.length, 40);

		return Buffer.concat([header, pcmData]);
	}

	stop() {
		if (!this.isActive) return;
		console.log('[OracleProvider] Deteniendo OCI Speech.');
		
		this.isActive = false;
		
		if (this.processInterval) {
			clearInterval(this.processInterval);
			this.processInterval = null;
		}

		if (this.ffmpegCommand) {
			this.ffmpegCommand.kill('SIGKILL');
			this.ffmpegCommand = null;
		}
		
		this.pcmBuffer = Buffer.alloc(0);
	}
}

module.exports = OracleProvider;