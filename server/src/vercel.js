// Vercel runs the API as one serverless function (api/index.js). The connection is reused while the instance stays warm.
import mongoose from 'mongoose';

let ready, app;
function connect() {
  // Without a fixed JWT_SECRET each instance would sign logins with its own random one and log users out at random.
  if (!process.env.MONGO_URL || !process.env.JWT_SECRET) return Promise.reject(new Error('Set MONGO_URL and JWT_SECRET in the Vercel project settings, then redeploy.'));
  // The app loads here too, so a failed import is reported like any other startup error.
  return Promise.all([import('./app.js').then(m => { app = m.app; }), mongoose.connect(process.env.MONGO_URL, { serverSelectionTimeoutMS: 8000 })]);
}

export default async function handler(req, res) {
  try {
    await (ready ??= connect());
  } catch (err) {
    ready = undefined; // try again on the next request
    // Startup errors (missing setting, refused connection, bad login) carry no secrets and say what to fix.
    console.error(err);
    res.writeHead(503, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ error: `Server not ready: ${err.message}` }));
  }
  return app(req, res);
}
