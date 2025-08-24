export const ROLES = {
  ADMIN: 'admin',
  ENGINEER: 'engineer', 
  ANALYST: 'analyst',
  VIEWER: 'viewer'
} as const;

export const SEVERITY_LEVELS = {
  CRITICAL: 'critical',
  HIGH: 'high',
  MEDIUM: 'medium', 
  LOW: 'low'
} as const;

export const INCIDENT_PHASES = {
  DETECT: 'detect',
  TRIAGE: 'triage',
  CONTAIN: 'contain',
  ERADICATE: 'eradicate',
  RECOVER: 'recover',
  LESSONS: 'lessons'
} as const;

export const EVENT_STATUSES = {
  NEW: 'new',
  ACKNOWLEDGED: 'acknowledged',
  INVESTIGATING: 'investigating',
  RESOLVED: 'resolved'
} as const;

export const FRAMEWORKS = {
  IEC62443: 'IEC62443',
  NISTCSF: 'NISTCSF',
  ISO27019: 'ISO27019',
  DESCIR: 'DESCIR'
} as const;

export const SECURITY_LEVELS = {
  'SL-1': 'SL-1',
  'SL-2': 'SL-2', 
  'SL-3': 'SL-3',
  'SL-4': 'SL-4'
} as const;

export const ASSET_CRITICALITY = {
  CRITICAL: 'critical',
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low'
} as const;

export const RISK_TREATMENTS = {
  ACCEPT: 'accept',
  MITIGATE: 'mitigate',
  TRANSFER: 'transfer',
  AVOID: 'avoid'
} as const;

export const CONTROL_STATUSES = {
  NOT_IMPLEMENTED: 'not_implemented',
  PARTIALLY_IMPLEMENTED: 'partially_implemented',
  IMPLEMENTED: 'implemented'
} as const;
