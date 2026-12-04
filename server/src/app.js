import express from 'express';
import cookieParser from 'cookie-parser';
import { fileURLToPath } from 'node:url';
import { authRouter } from './auth.js';
import { usersRouter } from './routes/users.js';
import { unitsRouter } from './routes/units.js';
import { contentRouter } from './routes/content.js';
import { applicationsRouter } from './routes/applications.js';
import { ownersRouter } from './routes/owners.js';
import { paymentsRouter } from './routes/payments.js';
import { requestsRouter } from './routes/requests.js';
import { cleanupOnError } from './upload.js';

export const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
// Only unit/news images are public; requirement files go through an authorized route.
app.use('/uploads/img', express.static(fileURLToPath(new URL('../uploads/img', import.meta.url))));

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/units', unitsRouter);
app.use('/api/content', contentRouter);
app.use('/api/applications', applicationsRouter);
app.use('/api/owners', ownersRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/requests', requestsRouter);

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
app.use(cleanupOnError);

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  let status = err.status || 500, message = err.message;
  if (err.code === 'LIMIT_FILE_SIZE') [status, message] = [400, 'File is too large (5 MB max).'];
  else if (err.name === 'MulterError') status = 400;
  else if (err.name === 'ValidationError') status = 400;
  else if (err.name === 'CastError') [status, message] = [404, 'Not found'];
  else if (err.code === 11000) [status, message] = [409, 'That record already exists.'];
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Something went wrong on the server.' : message });
});
