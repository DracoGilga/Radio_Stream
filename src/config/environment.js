// src/config/environment.js
const dotenv = require('dotenv');
dotenv.config({ quiet: true });

const environment = {
	rtmp: {
		port: parseInt(process.env.RTMP_PORT, 10) || 1935,
		secretKey: process.env.STREAM_SECRET_KEY || 'default_secret_key',
		ffmpegPath: process.env.FFMPEG_PATH || 'ffmpeg'
	},
	http: {
		port: parseInt(process.env.HTTP_PORT, 10) || 8000,
		env: process.env.NODE_ENV || 'development'
	},
	websocket: {
		port: parseInt(process.env.SOCKET_PORT, 10) || 8081
	},
	transcription: {
		driver: process.env.TRANSCRIPTION_DRIVER || 'none',

		// AZURE
		azureKey: process.env.AZURE_SPEECH_KEY,
		azureRegion: process.env.AZURE_SPEECH_REGION,

		// GROQ
		groqKey: process.env.GROQ_API_KEY,

		// OPENAI
		openAiKey: process.env.OPENAI_API_KEY,

		// AWS
		awsRegion: process.env.AWS_REGION,
		awsAccessKeyId: process.env.AWS_ACCESS_KEY_ID,
		awsSecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,

		// GOOGLE
		googleCredentials: process.env.GOOGLE_APPLICATION_CREDENTIALS,

		// ORACLE (OCI)
		ociRegion: process.env.OCI_REGION,
		ociTenancy: process.env.OCI_TENANCY,
		ociUser: process.env.OCI_USER,
		ociFingerprint: process.env.OCI_FINGERPRINT,
		ociPrivateKey: process.env.OCI_PRIVATE_KEY,
		ociCompartmentId: process.env.OCI_COMPARTMENT_ID
	}
};

module.exports = environment;