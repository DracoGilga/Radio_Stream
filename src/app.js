// src/app.js
const environment = require('./config/environment');
const StreamModel = require('./models/stream.model');
const NotificationService = require('./services/notification.service');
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
	const streamController = new StreamController(streamModel, notificationService);
	const rtmpService = new RtmpService(environment, streamController);

	rtmpService.initialize();
}

startApplication();