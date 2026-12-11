// Netlify Function: atiende todas las rutas /api/*
// La lógica vive en public/js/core.js (la misma que usa el modo demo).
import { getStore } from '@netlify/blobs';
import { createHandler } from '../../public/js/core.js';

export default async (req) => {
  const store = getStore({ name: 'antartida', consistency: 'strong' });
  const handle = createHandler({ store, env: (k) => Netlify.env.get(k) });
  return handle(req);
};

export const config = {
  path: '/api/*',
};
