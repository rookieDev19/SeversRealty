import mongoose from 'mongoose';
import { app } from './app.js';

const url = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017/severs';
await mongoose.connect(url);
const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`API on http://localhost:${port}`));
