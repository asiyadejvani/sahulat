import { Router } from 'express';
import { listServices, listProvidersForService } from '../controllers/serviceController.js';

const router = Router();

// Public: anyone can browse the catalogue before logging in
router.get('/', listServices);
router.get('/:id/providers', listProvidersForService);

export default router;
