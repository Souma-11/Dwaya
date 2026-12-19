import type { ErrorRequestHandler } from 'express';

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    (error as { type?: string }).type === 'entity.parse.failed'
  ) {
    res.status(400).json({ error: 'Corps JSON invalide.' });
    return;
  }

  console.error('Unhandled request error:', error);
  res.status(500).json({ error: 'Internal server error' });
};
