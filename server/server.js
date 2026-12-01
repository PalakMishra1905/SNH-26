import http from 'http';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Server } from 'socket.io';
import mongoose from 'mongoose';
import sessionsRouter from './routes/sessions.js';
import incidentsRouter from './routes/incidents.js';

dotenv.config();

const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/opsresume';

const app = express();
const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: CLIENT_URL,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true,
  },
});

app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
  })
);
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'opsresume-server',
    mongoState: mongoose.connection.readyState,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/sessions', sessionsRouter);
app.use('/api/incidents', incidentsRouter);

io.on('connection', (socket) => {
  console.log(`[Socket.io] Client connected: ${socket.id}`);

  socket.on('disconnect', (reason) => {
    console.log(`[Socket.io] Client disconnected: ${socket.id} (${reason})`);
  });
});

async function startServer() {
  try {
    if (process.env.MONGO_URI) {
      await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 2500 });
      console.log('[MongoDB] Connected');
    } else {
      console.log('[MongoDB] MONGO_URI not set, using in-memory fallback store');
    }
  } catch (err) {
    console.warn(`[MongoDB] Unavailable (${err.message}); using in-memory fallback store`);
  }

  httpServer.listen(PORT, () => {
    console.log(`[OpsResume Server] Listening on http://localhost:${PORT}`);
  });
}

startServer();
