import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { initDatabase } from './db.js';
import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import testsRoutes from './routes/tests.js';
import writingRoutes from './routes/writing.js';
import speakingRoutes from './routes/speaking.js';
import vocabRoutes from './routes/vocab.js';
import studyPlanRoutes from './routes/studyPlan.js';
import latestRoutes from './routes/latest.js';
import analyticsRoutes from './routes/analytics.js';
import userRoutes from './routes/user.js';
initDatabase();
const app = express();
const PORT = Number(process.env.PORT || 3001);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '5mb' }));
app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'IELTS Mastery Platform', timestamp: new Date().toISOString() });
});
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/tests', testsRoutes);
app.use('/api/writing', writingRoutes);
app.use('/api/speaking', speakingRoutes);
app.use('/api/vocab', vocabRoutes);
app.use('/api/study-plan', studyPlanRoutes);
app.use('/api/latest', latestRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/user', userRoutes);
// Serve production Vite build when dist/ exists
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
        if (req.path.startsWith('/api/')) {
            res.status(404).json({ error: 'API endpoint not found.' });
            return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
    });
}
app.listen(PORT, () => {
    console.log(`IELTS Mastery server running at http://localhost:${PORT}`);
});
