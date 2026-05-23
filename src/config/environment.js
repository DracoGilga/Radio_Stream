// src/config/environment.js
const dotenv = require('dotenv');
dotenv.config();

const environment = {
	rtmp: {
		port: parseInt(process.env.RTMP_PORT, 10) || 1935,
		secretKey: process.env.STREAM_SECRET_KEY || 'default_secret_key'
	},
	http: {
		port: parseInt(process.env.HTTP_PORT, 10) || 8000,
		env: process.env.NODE_ENV || 'development'
	}
};

module.exports = environment;