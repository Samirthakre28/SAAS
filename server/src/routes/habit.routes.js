import { Router } from 'express'
import habitController from '../controllers/habit.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

// All habit endpoints require valid authenticated session
router.use(requireAuth)

router.post('/', habitController.createHabit)
router.get('/', habitController.getUserHabits)
router.get('/:habitId', habitController.getHabitById)
router.patch('/:habitId', habitController.updateHabit)
router.post('/:habitId/pause', habitController.pauseHabit)
router.post('/:habitId/resume', habitController.resumeHabit)
router.post('/:habitId/archive', habitController.archiveHabit)

// Check-in, logs, and streak/adherence stats
router.post('/:habitId/checkin', habitController.recordCheckIn)
router.patch('/:habitId/checkin', habitController.updateCheckIn)
router.delete('/:habitId/checkin', habitController.undoCheckIn)
router.get('/:habitId/logs', habitController.getHabitLogs)
router.get('/:habitId/stats', habitController.getHabitStats)

export default router
