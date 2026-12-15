import { Router } from 'express'
import focusController from '../controllers/focus.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const router = Router()

router.use(requireAuth)

router.get('/stats', focusController.getStats)
router.get('/sessions', focusController.getSessions)
router.post('/start', focusController.startSession)
router.post('/:sessionId/pause', focusController.pauseSession)
router.post('/:sessionId/resume', focusController.resumeSession)
router.post('/:sessionId/complete', focusController.completeSession)
router.post('/:sessionId/cancel', focusController.cancelSession)

export default router
