// src/services/transcription/transcription.manager.js
const AzureProvider = require('./providers/azure.provider');
const OpenAIProvider = require('./providers/openai.provider');
const AWSProvider = require('./providers/aws.provider');
const GoogleProvider = require('./providers/google.provider');
const OracleProvider = require('./providers/oracle.provider');
const GroqProvider = require('./providers/groq.provider');
const NoneProvider = require('./providers/none.provider');

class TranscriptionManager {
	constructor(config, notificationService) {
		this.config = config;
		this.notificationService = notificationService;
		this.activeProvider = null;

		this.initializeProvider();
	}

	initializeProvider() {
		const driver = (this.config.transcription && this.config.transcription.driver) || 'none';
		console.log(`[TranscriptionManager] Configurando motor de IA: [${driver.toUpperCase()}]`);

		switch (driver.toLowerCase()) {
			case 'azure':
				this.activeProvider = new AzureProvider(this.config, this.notificationService);
				break;
			case 'openai':
				this.activeProvider = new OpenAIProvider(this.config, this.notificationService);
				break;
			case 'aws':
				this.activeProvider = new AWSProvider(this.config, this.notificationService);
				break;
			case 'google':
				this.activeProvider = new GoogleProvider(this.config, this.notificationService);
				break;
			case 'oracle':
				this.activeProvider = new OracleProvider(this.config, this.notificationService);
				break;
			case 'groq':
				this.activeProvider = new GroqProvider(this.config, this.notificationService);
				break;
			case 'none':
			default:
				this.activeProvider = new NoneProvider();
				break;
		}
	}

	startTranscription(audioStream) {
		if (this.activeProvider) {
			this.activeProvider.start(audioStream);
		}
	}

	stopTranscription() {
		if (this.activeProvider) {
			this.activeProvider.stop();
		}
	}
}

module.exports = TranscriptionManager;