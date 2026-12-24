import type { ApprovedGitHubUsername, ApprovedProjectId } from '../types/api.js';

export interface ApprovedProjectTarget {
  id: ApprovedProjectId;
  host: string;
  origin: string;
  deploymentUrl: string;
  metadataPaths: readonly string[];
}

export const APPROVED_PROJECT_TARGETS: Record<ApprovedProjectId, ApprovedProjectTarget> = {
  'jobhub-pro': {
    id: 'jobhub-pro',
    host: 'jobhub-pro.ai.studio',
    origin: 'https://jobhub-pro.ai.studio',
    deploymentUrl: 'https://jobhub-pro.ai.studio/',
    metadataPaths: ['/api/project-info', '/project-info.json'],
  },
  'healthlead-ai': {
    id: 'healthlead-ai',
    host: 'healthlead-ai.ai.studio',
    origin: 'https://healthlead-ai.ai.studio',
    deploymentUrl: 'https://healthlead-ai.ai.studio/',
    metadataPaths: ['/api/project-info', '/project-info.json'],
  },
};

export const APPROVED_PROJECT_IDS: readonly ApprovedProjectId[] = ['jobhub-pro', 'healthlead-ai'];

export const APPROVED_GITHUB_USERNAMES: readonly ApprovedGitHubUsername[] = [
  'harig9',
  'guruvugallahari9',
];

export const CERTIFICATE_ASSET_MAP = {
  files: {
    'edu-tantr-fswd': 'certificates/full-stack-certificate.pdf',
    'simplilearn-java-oops': 'certificates/java-certificate.pdf',
    'reliance-python-programming': 'certificates/python-programming-reliance-foundation.pdf',
    'outskill-ai-orchestrator': 'certificates/ai-orchestrator-workshop-outskill.pdf',
    'lfv-application-screening': 'certificates/application-screening-light-for-volunteer.webp',
    'iitg-product-matters-6': 'certificates/product-matters-6-ecell-iit-guwahati.pdf',
    'brainic-career-guidance': 'certificates/career-guidance-webinar-brainic-academy.pdf',
  },
  images: {
    'simplilearn-java-oops': 'certificates/java-certificate.png',
    'lfv-application-screening': 'certificates/application-screening-light-for-volunteer.webp',
  },
  thumbnails: {
    'edu-tantr-fswd': 'certificates/thumbnails/full-stack-certificate.webp',
    'simplilearn-java-oops': 'certificates/java-certificate.png',
    'reliance-python-programming': 'certificates/thumbnails/python-programming-reliance-foundation.webp',
    'outskill-ai-orchestrator': 'certificates/thumbnails/ai-orchestrator-workshop-outskill.webp',
    'lfv-application-screening': 'certificates/application-screening-light-for-volunteer.webp',
    'iitg-product-matters-6': 'certificates/thumbnails/product-matters-6-ecell-iit-guwahati.webp',
    'brainic-career-guidance': 'certificates/thumbnails/career-guidance-webinar-brainic-academy.webp',
  },
} as const;
