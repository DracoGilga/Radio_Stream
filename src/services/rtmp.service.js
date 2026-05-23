// src/services/rtmp.service.js
const NodeMediaServer = require('node-media-server');

class RtmpService {
	constructor(config, streamController) {
		this.config = config;
		this.streamController = streamController;
		this.nms = null;
	}

	initialize() {
		const nmsConfig = {
			rtmp: {
				port: this.config.rtmp.port,
				chunk_size: 60000,
				gop_cache: true,
				ping: 30,
				ping_timeout: 60
			},
			http: {
				port: this.config.http.port,
				allow_origin: '*',
				mediaroot: './media'
			},
			auth: {
				play: false,
				publish: false
			}
		};

		this.nms = new NodeMediaServer(nmsConfig);
		this.registerEvents();
		this.nms.run();
	}

	registerEvents() {
		this.nms.on('idPublish', (id, streamPath, args) => {
			const cleanPath = streamPath && typeof streamPath === 'string' ? streamPath : '';
			const safeStreamPath = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
			const pathParts = safeStreamPath.split('/').filter(part => part.length > 0);
			const userKey = pathParts[pathParts.length - 1] || '';
			const secretKey = this.config.rtmp.secretKey;

			if (userKey !== secretKey) {
				try {
					const session = this.nms.nms.rtmpServer.sessions.get(id);
					if (session) session.stop();
				} catch (error) {
					console.log("[RtmpService] Error al cerrar socket forzado.");
				}
				return;
			}

			this.streamController.handleStreamConnect(id, safeStreamPath, args || {});
		});

		this.nms.on('donePublish', (id, streamPath, args) => {
			let safeStreamPath = `/live/${this.config.rtmp.secretKey}`;

			if (streamPath && typeof streamPath === 'string') {
				safeStreamPath = streamPath.startsWith('/') ? streamPath : `/${streamPath}`;
			}
			this.streamController.handleStreamDisconnect(id, safeStreamPath, args || {});
		});
	}
}

module.exports = RtmpService;