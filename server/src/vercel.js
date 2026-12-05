// Vercel runs the API as one serverless function (api/index.js). The connection is reused while the instance stays warm.
import mongoose from 'mongoose';
import { app } from './app.js';

// Each instance would otherwise sign logins with its own random secret and log users out at random.
if (!process.env.MONGO_URL || !process.env.JWT_SECRET) throw new Error('Set MONGO_URL and JWT_SECRET in the Vercel project settings.');
const ready = mongoose.connect(process.env.MONGO_URL);

export default async function handler(req, res) {
  await ready;
  return app(req, res);
}
