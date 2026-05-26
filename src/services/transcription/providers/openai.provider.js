// src/services/transcription/providers/openai.provider.js
const { OpenAI, toFile } = require("openai");
const ffmpeg = require("fluent-ffmpeg");

class OpenAIProvider {
	constructor(config, notificationService) {
		this.config = config;
		this.notificationService = notificationService;
		this.openai = new OpenAI({ apiKey: this.config.transcription.openAiKey });

		this.isActive = false;
		this.ffmpegCommand = null;
		this.pcmBuffer = Buffer.alloc(0);
		this.processInterval = null;
	}

	start(audioStreamDummy) {
		if (this.isActive) return;
		this.isActive = true;
		this.pcmBuffer = Buffer.alloc(0);

		console.log('[OpenAIProvider] Conectando con OpenAI Whisper API (Modo Memoria).');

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
					console.log('[OpenAIProvider] FFmpeg error: ' + err.message);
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
		if (!this.isActive || this.pcmBuffer.length === 0) return;

		const currentBuffer = this.pcmBuffer;
		this.pcmBuffer = Buffer.alloc(0);

		if (currentBuffer.length < 32000) return;

		try {
			const wavBuffer = this.generateWavHeader(currentBuffer, 16000, 1, 16);

			const file = await toFile(wavBuffer, 'chunk.wav', { type: 'audio/wav' });

			const response = await this.openai.audio.transcriptions.create({
				file: file,
				model: "whisper-1",
				language: "es"
			});

			const text = response.text.trim();

			if (text && text.length > 2) {
				this.notificationService.emitTranscription({ text: text + " ", isFinal: true });
			}

		} catch (error) {
			console.error('[OpenAIProvider] Error en transcripción de OpenAI:', error.message);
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
		console.log('[OpenAIProvider] Deteniendo motor de OpenAI.');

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

module.exports = OpenAIProvider;