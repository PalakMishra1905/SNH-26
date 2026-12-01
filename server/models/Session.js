import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

const connectedDeviceSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true },
    label: { type: String, default: 'Unknown Device' },
    lastSeen: { type: Date, default: Date.now },
  },
  { _id: false }
);

const sessionSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      unique: true,
      index: true,
      default: () => uuidv4(),
    },
    title: {
      type: String,
      default: 'Active Incident Room',
    },
    state: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({
        activeTab: 'incidents',
        scrollY: 0,
        filters: { severity: 'all', status: 'all', search: '' },
        selectedIncidentId: null,
        draftNote: '',
        checklistProgress: {},
        customData: {},
      }),
    },
    version: {
      type: Number,
      default: 1,
    },
    connectedDevices: {
      type: [connectedDeviceSchema],
      default: [],
    },
    lastSyncedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

const Session = mongoose.models.Session || mongoose.model('Session', sessionSchema);
export default Session;
