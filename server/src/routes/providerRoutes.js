import { Router } from 'express';
import { applyAsProvider, getMyProfile, setAvailability } from '../controllers/providerController.js';
import { protect, authorize } from '../middleware/auth.js';
import { uploadDocuments } from '../middleware/upload.js';
import { ROLES } from '../constants/index.js';

const router = Router();

// Every route here: logged in AND role Provider
router.use(protect, authorize(ROLES.PROVIDER));

router.post('/apply', uploadDocuments, applyAsProvider); // multipart: cnic, certificate
router.get('/me', getMyProfile);
router.patch('/me/availability', setAvailability);

export default router;
