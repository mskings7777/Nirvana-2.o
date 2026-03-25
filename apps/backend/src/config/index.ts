import dotenv from 'dotenv';
import path from 'path';

// Load environment variables from root .env file
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

export const config = {
  // Server
  port: parseInt(process.env.PORT || '3001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',

  // ASI-1 API
  asi1: {
    apiKey: process.env.ASI1_API_KEY || '',
    endpoint: process.env.ASI1_API_ENDPOINT || 'https://api.asi1.ai/v1',
  },

  // MongoDB
  mongodb: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/nirvana',
    dbName: process.env.MONGODB_DB_NAME || 'nirvana',
  },

  // JWT
  jwt: {
    secret: process.env.JWT_SECRET || 'nirvana-secret-key',
    expiresIn: '7d',
  },

  // Redis (for BullMQ task queue)
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
  },

  // External APIs
  externalApis: {
    serperApiKey: process.env.SERPER_API_KEY || '',
    googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
    emailApiKey: process.env.EMAIL_API_KEY || '',
    emailFrom: process.env.EMAIL_FROM || 'noreply@nirvana.ai',
  },
} as const;

export type Config = typeof config;
