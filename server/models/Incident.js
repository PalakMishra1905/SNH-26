import mongoose from 'mongoose';

const runbookStepSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const incidentSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      index: true,
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    service: {
      type: String,
      default: 'api-gateway',
    },
    severity: {
      type: String,
      enum: ['healthy', 'warning', 'critical'],
      default: 'warning',
    },
    status: {
      type: String,
      enum: ['open', 'investigating', 'mitigated', 'resolved'],
      default: 'open',
    },
    runbookSteps: {
      type: [runbookStepSchema],
      default: [],
    },
    notes: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

const Incident = mongoose.models.Incident || mongoose.model('Incident', incidentSchema);
export default Incident;
