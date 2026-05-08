import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { createTask, getTasks, updateTask, deleteTask } from '../controllers/task.controller';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router({ mergeParams: true });

router.use(authenticate);

router.post('/', asyncHandler(createTask));
router.get('/', asyncHandler(getTasks));
router.patch('/:taskId', asyncHandler(updateTask));
router.delete('/:taskId', asyncHandler(deleteTask));

export default router;
