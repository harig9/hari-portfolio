import { Router } from 'express';
import { getAssetsStatusHandler } from '../controllers/assetsController.js';
import { postContact } from '../controllers/contactController.js';
import { getGitHubProfile } from '../controllers/githubController.js';
import { getHealth } from '../controllers/healthController.js';
import { getProjectSync } from '../controllers/projectSyncController.js';
import { createRateLimiter } from '../middleware/rateLimiter.js';
import { noStoreHeaders } from '../middleware/securityHeaders.js';

const router = Router();

const generalApiLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 120,
  keyPrefix: 'api-general',
});

const contactLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 10,
  keyPrefix: 'api-contact',
});

const syncLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
  keyPrefix: 'api-sync',
});

const githubLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
  keyPrefix: 'api-github',
});

router.use(generalApiLimiter);

router.get('/health', noStoreHeaders, getHealth);
router.get('/assets-status', getAssetsStatusHandler);
router.get('/project-sync', noStoreHeaders, syncLimiter, getProjectSync);
router.get('/github-profile', noStoreHeaders, githubLimiter, getGitHubProfile);
router.post('/contact', noStoreHeaders, contactLimiter, postContact);

export default router;
