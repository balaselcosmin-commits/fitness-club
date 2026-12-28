// Înlocuitor pentru Stripe în modul demo: „plata” reușește imediat, fără card și fără rețea.
import { randomBytes } from 'node:crypto';

export function createDemoStripe() {
  const sessions = new Map();
  return {
    checkout: {
      sessions: {
        async create({ metadata, line_items: [item], success_url: successUrl }) {
          const id = `cs_demo_${randomBytes(12).toString('hex')}`;
          sessions.set(id, { id, metadata, amount_total: item.price_data.unit_amount, payment_status: 'paid' });
          return { id, url: successUrl.replace('{CHECKOUT_SESSION_ID}', id) };
        },
        async retrieve(id) {
          if (!sessions.has(id)) throw Object.assign(new Error('Sesiune inexistentă'), { code: 'resource_missing' });
          return sessions.get(id);
        },
      },
    },
  };
}
