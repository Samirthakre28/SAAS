import { Router } from 'express'
import goalController from '../controllers/goal.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'

const goalRouter = Router()

goalRouter.use(requireAuth)

goalRouter.post('/', goalController.createGoal)
goalRouter.get('/', goalController.listGoals)
goalRouter.get('/:goalId', goalController.getGoal)
goalRouter.patch('/:goalId', goalController.updateGoal)
goalRouter.delete('/:goalId', goalController.deleteGoal)

export default goalRouter
