import { Router } from 'express';
import { createTask, getTask, getTasks, cancelTask, getTaskLogs } from '../controllers/task.controller.js';
import { optionalAuthMiddleware, authMiddleware } from '../middleware/auth.middleware.js';

const router = Router();

/**
 * @swagger
 * /api/tasks:
 *   post:
 *     summary: Create a new task
 *     tags: [Tasks]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - input
 *             properties:
 *               input:
 *                 type: string
 *                 description: Natural language task input
 *               context:
 *                 type: string
 *                 description: Additional context for the task
 *     responses:
 *       201:
 *         description: Task created successfully
 */
router.post('/', optionalAuthMiddleware, createTask);

/**
 * @swagger
 * /api/tasks:
 *   get:
 *     summary: Get all tasks for the current user
 *     tags: [Tasks]
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *         description: Filter by status
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *         description: Number of tasks to return
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *         description: Number of tasks to skip
 *     responses:
 *       200:
 *         description: List of tasks
 */
router.get('/', optionalAuthMiddleware, getTasks);

/**
 * @swagger
 * /api/tasks/{id}:
 *   get:
 *     summary: Get a task by ID
 *     tags: [Tasks]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Task details
 *       404:
 *         description: Task not found
 */
router.get('/:id', optionalAuthMiddleware, getTask);

/**
 * @swagger
 * /api/tasks/{id}/cancel:
 *   post:
 *     summary: Cancel a task
 *     tags: [Tasks]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Task cancelled
 */
router.post('/:id/cancel', optionalAuthMiddleware, cancelTask);

/**
 * @swagger
 * /api/tasks/{id}/logs:
 *   get:
 *     summary: Get logs for a task
 *     tags: [Tasks]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Task logs
 */
router.get('/:id/logs', optionalAuthMiddleware, getTaskLogs);

export default router;
