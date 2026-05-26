// src/services/transcription/providers/groq.provider.js
const { Groq } = require("groq-sdk");
const ffmpeg = require("fluent-ffmpeg");
const fs = require("fs");
const path = require("path");

class GroqProvider {
	constructor(config, notificationService) {
		this.config = config;
		this.notificationService = notificationService;
		this.isActive = false;
		this.groq = new Groq({ apiKey: this.config.transcription.groqKey });
		
		this.tempDir = path.join(__dirname, '../../../../temp_audio');
		if (!fs.existsSync(this.tempDir)) {
			fs.mkdirSync(this.tempDir, { recursive: true });
		}
	}

	start(audioStream) {
		if (this.isActive) return;
		
		this.isActive = true;
		console.log('[GroqProvider] Escuchando el stream de audio mediante Whisper v3 en Groq.');
		
		this.processAudioChunk();
	}

	stop() {
		this.isActive = false;
		console.log('[GroqProvider] Conexión con Groq cerrada.');
	}

	async processAudioChunk() {
		if (!this.isActive) return;

		const chunkPath = path.join(this.tempDir, `chunk_${Date.now()}.mp3`);
		const streamUrl = `http://localhost:${this.config.http.port}/live/${this.config.rtmp.secretKey}.flv`;

		ffmpeg(streamUrl)
			.setFfmpegPath(this.config.rtmp.ffmpegPath || 'ffmpeg')
			.duration(4) 
			.audioCodec('libmp3lame')
			.format('mp3')
			.on('end', async () => {
				if (fs.existsSync(chunkPath) && this.isActive) {
					await this.sendToGroq(chunkPath);
				}
				this.processAudioChunk();
			})
			.on('error', (err) => {
				setTimeout(() => this.processAudioChunk(), 2000);
			})
			.save(chunkPath);
	}

	async sendToGroq(filePath) {
		try {
			const transcription = await this.groq.audio.transcriptions.create({
				file: fs.createReadStream(filePath),
				model: "whisper-large-v3",
				response_format: "json",
				language: "es", 
				temperature: 0.0,
				prompt: "No inventes palabras. No repitas frases si hay silencio. Omite agradecimientos sin contexto." 
			});

			if (transcription.text && transcription.text.trim() !== "") {
				const text = transcription.text.trim();
				
				const letrasReales = text.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ]/g, '');
				
				if (letrasReales.length <= 2) return;

				const isHallucination = 
					text.includes("Gracias. Gracias") || 
					text.includes("Subtítulos") ||
					text.includes("Amén") ||
					(text.split(' ').length > 4 && new Set(text.split(' ')).size <= 2);

				if (!isHallucination) {
					this.notificationService.emitTranscription({
						text: text + " ",
						isFinal: true
					});
				}
			}
		} catch (error) {
			console.error("[GroqProvider] Error de API:", error.message);
		} finally {
			if (fs.existsSync(filePath)) {
				try { fs.unlinkSync(filePath); } catch (e) {}
			}
		}
	}
}

module.exports = GroqProvider;