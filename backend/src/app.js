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
import { handleWebhook } from './services/payment.service.js';

const app = express();

// Pe Render/Railway serverul stă în spatele unui proxy; așa aflăm IP-ul real.
if (env.nodeEnv === 'production') app.set('trust proxy', env.trustProxy);

// Ordinea contează: securitate -> citirea corpului -> rute -> erori.
app.use(helmet());
app.use(cors({ origin: env.clientUrls }));
if (env.nodeEnv === 'development') app.use(morgan('dev'));
// Notificarea Stripe stă înaintea lui express.json: semnătura se verifică pe corpul original.
app.post('/api/memberships/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  await handleWebhook(req.body, req.get('stripe-signature'));
  res.json({ success: true, data: null });
});

app.use(express.json({ limit: '100kb' }));

app.use('/api', apiLimiter, apiRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
