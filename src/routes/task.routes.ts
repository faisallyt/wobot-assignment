import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { createTask, getTasks, updateTask, deleteTask } from '../controllers/task.controller';



// mergeParams allows access to :projectId from the parent route
const router = Router({ mergeParams: true });


router.use(authenticate);

router.post('/', createTask);
router.get('/', getTasks);
router.patch('/:taskId', updateTask);
router.delete('/:taskId', deleteTask);

export default router;