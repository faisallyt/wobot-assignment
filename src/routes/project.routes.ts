import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import {
  createProject,
  getProjects,
  getProject,
  updateProject,
  deleteProject,
  getProjectReport,
} from '../controllers/project.controller';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.use(authenticate);

router.post('/', asyncHandler(createProject));
router.get('/', asyncHandler(getProjects));
router.get('/:id/report', asyncHandler(getProjectReport));
router.get('/:id', asyncHandler(getProject));
router.patch('/:id', asyncHandler(updateProject));
router.delete('/:id', asyncHandler(deleteProject));

export default router;
