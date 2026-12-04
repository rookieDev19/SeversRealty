import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { User, nextId } from '../src/models.js';

export const PASSWORD = 'Passw0rd!';
let mongo;
const hash = bcrypt.hashSync(PASSWORD, 4);

export async function setup() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await mongoose.connection.syncIndexes();
}

export async function teardown() {
  await mongoose.disconnect();
  await mongo.stop();
}

let n = 0;
export async function makeUser(role, overrides = {}) {
  n++;
  return User.create({
    userId: await nextId('user', 'USR-', 5), role, firstName: `${role}${n}`, lastName: 'Test',
    email: `${role}${n}@test.local`, passwordHash: hash, ...overrides,
  });
}

export async function agentFor(user) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email: user.email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${res.text}`);
  return agent;
}

export const api = () => request(app);
