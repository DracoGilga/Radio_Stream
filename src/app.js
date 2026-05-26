// src/app.js
const http = require('http');
const environment = require('./config/environment');
const StreamModel = require('./models/stream.model');
const NotificationService = require('./services/notification.service');
const TranscriptionManager = require('./services/transcription/transcription.manager');
const StreamController = require('./controllers/stream.controller');
const RtmpService = require('./services/rtmp.service');

function startApplication() {
	console.log('=====================================================');
	console.log('  SISTEMA DE TRANSMISIÓN DE RADIO ONLINE V1.0      ');
	console.log('  Website: https://dracogilga.com                 ');
	console.log('  Author : Cesar Gonzalez Lopez (DracoGilga)       ');
	console.log('=====================================================');
	console.log('--- Iniciando Servidor de Radio Backend ---');

	const streamModel = new StreamModel();
	const notificationService = new NotificationService();
	const transcriptionManager = new TranscriptionManager(environment, notificationService);
	const streamController = new StreamController(streamModel, notificationService, transcriptionManager);
	const rtmpService = new RtmpService(environment, streamController);

	rtmpService.initialize();

	const SOCKET_PORT = environment.websocket.port;
	const serverForSockets = http.createServer((req, res) => {
		res.writeHead(200, { 'Content-Type': 'text/plain' });
		res.end('Servidor de Sockets Activo');
	});

	notificationService.initialize(serverForSockets, streamController);

	serverForSockets.listen(SOCKET_PORT, () => {
		console.log(`[App] Servidor dedicado para WebSockets escuchando en el puerto: ${SOCKET_PORT}`);
	});
}

startApplication();