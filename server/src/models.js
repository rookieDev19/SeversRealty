import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const ref = name => ({ type: Schema.Types.ObjectId, ref: name });

export const ROLES = ['it_admin', 'admin_manager', 'liaison', 'accounting', 'client'];
export const STAFF = ['it_admin', 'admin_manager', 'liaison', 'accounting'];
export const FREQUENCIES = ['Monthly', 'Quarterly', 'Annually'];
export const UNIT_TYPES = ['Single-Detached', 'Rowhouse', 'Duplex', 'Triplex'];
export const REQUIREMENTS = ['govId', 'birthCert', 'marriageCert', 'certEmployment', 'payslips', 'proofBilling'];
export const REQUEST_TYPES = [
  'Water Supply / Water Leakage', 'Garbage Collection', 'Electricity / Street Lights', 'Roads / Pavement / Potholes',
  'Drainage / Flooding', 'Sewage / Septic System', 'Plumbing Problems', 'Security / Safety', 'Noise / Disturbance',
  'Roof / Ceiling Problems', 'Street Cleanliness', 'For Inspection / Repair',
];

// Personal info shared by users and the application form snapshot.
const person = {
  firstName: { type: String, required: true, trim: true },
  middleName: { type: String, trim: true, default: '' },
  lastName: { type: String, required: true, trim: true },
  sex: { type: String, enum: ['Male', 'Female', ''], default: '' },
  birthdate: Date,
  citizenship: { type: String, default: 'Filipino' },
  maritalStatus: { type: String, enum: ['Single', 'Married', 'Widowed', 'Divorced', 'Separated', ''], default: '' },
  phone1: { type: String, default: '' },
  phone2: { type: String, default: '' },
  currentAddress: { type: String, default: '' },
  permanentAddress: { type: String, default: '' },
  employmentStatus: { type: String, default: '' },
  occupation: { type: String, default: '' },
  employer: { type: String, default: '' },
  monthlyIncome: { type: Number, default: 0 },
};

export const User = model('User', new Schema({
  userId: { type: String, unique: true },
  role: { type: String, enum: ROLES, required: true },
  ...person,
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  photo: String,
  passwordHash: { type: String, required: true },
  mustChangePassword: { type: Boolean, default: false },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  deactivatedAt: Date,
  deactivationReason: String,
}, { timestamps: true, toJSON: { transform: (doc, ret) => { delete ret.passwordHash; return ret; } } }));

export const Phase = model('Phase', new Schema({
  name: { type: String, required: true },
  location: String,
  mapImage: String,
  utilities: { electric: String, water: String, trash: String },
  rules: { pets: String, quietHours: String, amenities: String },
}));

export const UnitModel = model('UnitModel', new Schema({
  homeId: { type: String, unique: true },
  name: { type: String, required: true, trim: true },
  unitType: { type: String, enum: UNIT_TYPES, required: true },
  phase: { ...ref('Phase'), required: true },
  location: String,
  lotArea: Number,
  floorArea: Number,
  bedrooms: Number,
  bathrooms: Number,
  storeys: Number,
  price: { type: Number, required: true, min: 1 },
  reservationFee: { type: Number, required: true, min: 0 },
  paymentFrequency: { type: String, enum: FREQUENCIES, default: 'Monthly' },
  yearsToPay: { type: Number, required: true, min: 1 },
  dateBuilt: Date,
  photos: [String],
  mapImage: String,
}));

export const House = model('House', new Schema({
  code: { type: String, required: true },
  model: { ...ref('UnitModel'), required: true },
  status: { type: String, enum: ['available', 'reserved', 'sold'], default: 'available' },
}).index({ model: 1, code: 1 }, { unique: true }));

export const Application = model('Application', new Schema({
  appId: { type: String, unique: true },
  client: { ...ref('User'), required: true },
  house: { ...ref('House'), required: true },
  form: { ...person, email: String },
  photo: String,
  requirements: [{ type: { type: String, enum: REQUIREMENTS }, file: String }],
  paymentMethod: { type: String, default: 'Cash' },
  status: { type: String, enum: ['Pending', 'For Payment', 'Approved', 'Cancelled'], default: 'Pending' },
  createdBy: ref('User'),
  approvedAt: Date,
  cancelledAt: Date,
  paidAt: Date,
}, { timestamps: true }));

const installment = new Schema({
  no: Number, dueDate: Date, amount: Number,
  status: { type: String, enum: ['due', 'paid'], default: 'due' },
  paidAt: Date, trxId: String,
}, { _id: false });

export const Owner = model('Owner', new Schema({
  ownerId: { type: String, unique: true },
  client: { ...ref('User'), required: true },
  house: { ...ref('House'), required: true },
  application: ref('Application'),
  price: Number,
  reservationFee: Number,
  purchaseDate: Date,
  frequency: { type: String, enum: FREQUENCIES },
  yearsToPay: Number,
  ownershipType: { type: String, enum: ['Original', 'Assumed'], default: 'Original' },
  accountState: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
  schedule: [installment],
  landTitle: {
    requirementsComplete: { type: Boolean, default: false },
    state: { type: String, enum: ['NOT RELEASED', 'RELEASED'], default: 'NOT RELEASED' },
    releasedAt: Date,
  },
  assumedFrom: ref('Owner'),
  transferFee: Number,
  approvedBy: ref('User'), // the liaison who approved an assumption
  photo: String, // assuming buyer's photo; original owners show their application's
  agreement: String, // photo of the signed assumption agreement
  requirements: [{ type: { type: String, enum: REQUIREMENTS }, file: String }], // assuming buyer's, as on the deck
}, { timestamps: true }));

export const Payment = model('Payment', new Schema({
  trxId: { type: String, unique: true },
  receiptNo: { type: String, unique: true },
  type: { type: String, enum: ['Reservation Fee', 'Monthly Amortization', 'Transfer Fee'], required: true },
  client: ref('User'),
  owner: ref('Owner'),
  application: ref('Application'),
  installments: [Number],
  amount: Number,
  penalty: { type: Number, default: 0 },
  received: Number,
  change: Number,
  method: { type: String, default: 'Cash' },
  remarks: String,
  receivedBy: ref('User'),
}, { timestamps: true }));

export const Request = model('Request', new Schema({
  client: { ...ref('User'), required: true },
  name: String,
  email: String,
  type: { type: String, enum: REQUEST_TYPES, required: true },
  details: { type: String, default: '' },
  status: { type: String, enum: ['Under Review', 'In Progress', 'Resolved', 'Cancelled'], default: 'Under Review' },
  receivedAt: Date, resolvedAt: Date, cancelledAt: Date,
  handledBy: ref('User'),
}, { timestamps: true }));

export const News = model('News', new Schema({
  heading: { type: String, required: true },
  tags: { type: String, default: 'News' },
  content: { type: String, required: true },
  image: String,
  author: ref('User'),
}, { timestamps: true }));

export const Settings = model('Settings', new Schema({
  _id: { type: String, default: 'site' },
  globe: String, tnt: String, tm: String, email: String,
  social: [String],
  about: String,
  systemName: String, guide: String, logo: String,
  headerColor: { type: String, match: /^#[0-9a-f]{6}$/i },
}));

export const Otp = model('Otp', new Schema({
  email: { type: String, required: true, lowercase: true },
  codeHash: String,
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, expires: 0 },
}));

const Counter = model('Counter', new Schema({ _id: String, seq: Number }));

export async function nextId(name, prefix, pad) {
  const c = await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { upsert: true, new: true });
  return prefix + String(c.seq).padStart(pad, '0');
}

export const fullName = p => [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ');
