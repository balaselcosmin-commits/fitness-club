// Configurează aplicația Express, dar NU o pornește.
// Astfel, testele Supertest o pot importa fără port și fără bază de date.
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { apiLimiter } from './middleware/rateLimit.js';
import apiRoutes from './routes/index.js';

const app = express();

// Pe Render/Railway serverul stă în spatele unui proxy; așa aflăm IP-ul real.
if (env.nodeEnv === 'production') app.set('trust proxy', 1);

// Ordinea contează: securitate -> citirea corpului -> rute -> erori.
app.use(helmet());
app.use(cors({ origin: env.clientUrls }));
if (env.nodeEnv === 'development') app.use(morgan('dev'));
app.use(express.json({ limit: '100kb' }));

app.use('/api', apiLimiter, apiRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
