import { Router } from 'express'
import taskController from '../controllers/task.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

// All task endpoints require valid authenticated session
router.use(requireAuth)

// Static routes must precede parameterized /:taskId routes
router.get('/stats', taskController.getTaskStats)

router.post('/', taskController.createTask)
router.get('/', taskController.getUserTasks)
router.get('/:taskId', taskController.getTaskById)
router.patch('/:taskId', taskController.updateTask)
router.delete('/:taskId', taskController.deleteTask)
router.post('/:taskId/complete', taskController.completeTask)
router.post('/:taskId/reopen', taskController.reopenTask)

export default router
