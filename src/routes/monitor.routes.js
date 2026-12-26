const express = require('express');
const { z } = require('zod');
const { requireAuth } = require('../middleware/auth');
const { validateBody, validateParams } = require('../middleware/validate');
const {
  create,
  list,
  summary,
  stats,
  logs,
  getOne,
  update,
  pause,
  resume,
  remove,
} = require('../controllers/monitor.controller');

const ALLOWED_METHODS = ['GET', 'HEAD', 'POST'];

const monitorIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const createMonitorSchema = z.object({
  name: z.string().trim().min(1).max(255),
  url: z.string().trim().url(),
  method: z.enum(ALLOWED_METHODS).default('GET'),
  expected_status: z.number().int().min(100).max(599).default(200),
  interval_seconds: z.number().int().min(30).max(86400).default(300),
});

const updateMonitorSchema = z
  .object({
    name: z.string().trim().min(1).max(255).optional(),
    url: z.string().trim().url().optional(),
    method: z.enum(ALLOWED_METHODS).optional(),
    expected_status: z.number().int().min(100).max(599).optional(),
    interval_seconds: z.number().int().min(30).max(86400).optional(),
    is_paused: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

const router = express.Router();

router.use(requireAuth);

router.post('/', validateBody(createMonitorSchema), create);
router.get('/', list);
// Register /summary before /:id so Express does not parse "summary" as a monitor ID.
router.get('/summary', summary);
router.get('/:id', validateParams(monitorIdParamsSchema), getOne);
router.get('/:id/stats', validateParams(monitorIdParamsSchema), stats);
router.get('/:id/logs', validateParams(monitorIdParamsSchema), logs);
router.patch('/:id', validateParams(monitorIdParamsSchema), validateBody(updateMonitorSchema), update);
router.patch('/:id/pause', validateParams(monitorIdParamsSchema), pause);
router.patch('/:id/resume', validateParams(monitorIdParamsSchema), resume);
router.delete('/:id', validateParams(monitorIdParamsSchema), remove);

module.exports = router;
