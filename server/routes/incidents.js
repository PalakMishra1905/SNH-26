import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import Incident from '../models/Incident.js';
import { isDbConnected, memoryStore } from '../lib/fallbackStore.js';

const router = express.Router();

/**
 * GET /api/incidents/:sessionId
 * List all incidents for a given session.
 */
router.get('/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;

    if (isDbConnected()) {
      const incidents = await Incident.find({ sessionId }).sort({ createdAt: 1 }).lean();
      return res.status(200).json({ incidents, storage: 'mongodb' });
    }

    const incidents = Array.from(memoryStore.incidents.values()).filter(
      (item) => item.sessionId === sessionId
    );
    return res.status(200).json({ incidents, storage: 'memory-fallback' });
  } catch (err) {
    console.error('[GET /api/incidents/:sessionId] Error:', err);
    return res.status(500).json({ error: 'Failed to fetch incidents', details: err.message });
  }
});

/**
 * POST /api/incidents
 * Create a new incident tied to a sessionId.
 */
router.post('/', async (req, res) => {
  try {
    const { sessionId, title, service, severity, status, runbookSteps, notes } = req.body || {};
    if (!sessionId || !title) {
      return res.status(400).json({ error: 'sessionId and title are required' });
    }

    const payload = {
      sessionId,
      title,
      service: service || 'api-gateway',
      severity: severity || 'warning',
      status: status || 'open',
      runbookSteps: Array.isArray(runbookSteps) ? runbookSteps : [],
      notes: notes || '',
    };

    if (isDbConnected()) {
      const incident = await Incident.create(payload);
      return res.status(201).json({ incident: incident.toObject(), storage: 'mongodb' });
    }

    const now = new Date().toISOString();
    const incident = {
      _id: uuidv4(),
      ...payload,
      createdAt: now,
      updatedAt: now,
    };
    memoryStore.incidents.set(incident._id, incident);

    return res.status(201).json({ incident, storage: 'memory-fallback' });
  } catch (err) {
    console.error('[POST /api/incidents] Error:', err);
    return res.status(500).json({ error: 'Failed to create incident', details: err.message });
  }
});

/**
 * PATCH /api/incidents/:id
 * Update an incident (status, severity, notes, or toggle runbookSteps).
 */
router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { title, service, severity, status, runbookSteps, notes, toggleStepId } = req.body || {};

    if (isDbConnected()) {
      const incident = await Incident.findById(id);
      if (!incident) {
        return res.status(404).json({ error: 'Incident not found' });
      }

      if (title !== undefined) incident.title = title;
      if (service !== undefined) incident.service = service;
      if (severity !== undefined) incident.severity = severity;
      if (status !== undefined) incident.status = status;
      if (notes !== undefined) incident.notes = notes;
      if (Array.isArray(runbookSteps)) {
        incident.runbookSteps = runbookSteps;
      } else if (toggleStepId) {
        incident.runbookSteps = incident.runbookSteps.map((step) =>
          step.id === toggleStepId ? { ...step.toObject(), completed: !step.completed } : step
        );
      }

      await incident.save();
      return res.status(200).json({ incident: incident.toObject(), storage: 'mongodb' });
    }

    const existing = memoryStore.incidents.get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Incident not found' });
    }

    let nextSteps = existing.runbookSteps;
    if (Array.isArray(runbookSteps)) {
      nextSteps = runbookSteps;
    } else if (toggleStepId) {
      nextSteps = existing.runbookSteps.map((step) =>
        step.id === toggleStepId ? { ...step, completed: !step.completed } : step
      );
    }

    const updated = {
      ...existing,
      ...(title !== undefined && { title }),
      ...(service !== undefined && { service }),
      ...(severity !== undefined && { severity }),
      ...(status !== undefined && { status }),
      ...(notes !== undefined && { notes }),
      runbookSteps: nextSteps,
      updatedAt: new Date().toISOString(),
    };
    memoryStore.incidents.set(id, updated);

    return res.status(200).json({ incident: updated, storage: 'memory-fallback' });
  } catch (err) {
    console.error('[PATCH /api/incidents/:id] Error:', err);
    return res.status(500).json({ error: 'Failed to update incident', details: err.message });
  }
});

export default router;
