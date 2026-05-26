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
			logType: 4,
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
			trans: {
				ffmpeg: this.config.rtmp.ffmpegPath,
				tasks: [
					{
						app: 'live',
						vc: "copy",
						vcParam: [],
						ac: "aac",
						acParam: ['-ab', '64k', '-ac', '1', '-ar', '44100'],
						rtmp: true,
						rtmpApp: 'live2',
						hls: true,
						hlsFlags: '[hls_time=2:hls_list_size=3:hls_flags=delete_segments]',
						hlsKeep: false
					}
				]
			}
		};

		this.nms = new NodeMediaServer(nmsConfig);
		this.nms.on('postPublish', (id, StreamPath, args) => {
			console.log('[NodeMediaServer] Evento postPublish disparado en:', StreamPath);
		});

		this.registerEvents();
		this.nms.run();

		return this.nms;
	}

	registerEvents() {
		this.nms.on('prePublish', (session) => {
			const id = session.id;
			const app = session.streamApp;
			const stream = session.streamName;

			let realPath = session.streamPath;
			if (!realPath && app && stream) {
				realPath = `/${app}/${stream}`;
			}

			if (!realPath) {
				console.log(`[RtmpService] OBS conectado pero ruta indetectable.`);
				return;
			}

			console.log(`[RtmpService] OBS Conectado -> ID: ${id} | Ruta detectada: ${realPath}`);

			const pathParts = realPath.split('/').filter(part => part.length > 0);
			const userKey = pathParts[pathParts.length - 1] || '';
			const secretKey = this.config.rtmp.secretKey;

			if (userKey !== secretKey) {
				console.log(`[RtmpService] Llave incorrecta [${userKey}].`);
				try {
					if (typeof session.close === 'function') session.close();
				} catch (error) {
					console.log(`[RtmpService] Error al cerrar socket forzado.`);
				}
				return;
			}

			console.log(`[RtmpService] ¡Llave validada con éxito!`);
			const args = session.streamQuery || {};
			this.streamController.handleStreamConnect(id, realPath, args, session);
		});

		this.nms.on('donePublish', (session) => {
			const id = session.id;
			let realPath = session.streamPath || `/live/${this.config.rtmp.secretKey}`;
			this.streamController.handleStreamDisconnect(id, realPath, session.streamQuery || {});
		});
	}
}

module.exports = RtmpService;