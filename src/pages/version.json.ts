import type { APIRoute } from 'astro';
import { getVersionPayload } from '../lib/build-info';

export const prerender = true;

export const GET: APIRoute = () => {
  const payload = getVersionPayload();
  return new Response(JSON.stringify(payload, null, 2) + '\n', {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
};
