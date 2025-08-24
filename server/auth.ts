import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { Request, Response, NextFunction } from 'express';
import { storage } from './storage';
import type { User } from '@shared/schema';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this-in-production';
const JWT_EXPIRES_IN = '24h';

export interface AuthenticatedRequest extends Request {
  user?: User;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateToken(user: User): string {
  return jwt.sign(
    { 
      id: user.id, 
      username: user.username, 
      role: user.role,
      name: user.name,
      email: user.email
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

export function verifyToken(token: string): any {
  return jwt.verify(token, JWT_SECRET);
}

export async function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.sendStatus(401);
  }

  try {
    const decoded = verifyToken(token);
    const user = await storage.getUser(decoded.id);
    
    if (!user || !user.active) {
      return res.sendStatus(401);
    }

    req.user = user;
    next();
  } catch (error) {
    return res.sendStatus(403);
  }
}

export function requireRole(roles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.sendStatus(401);
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    next();
  };
}

// Audit logging middleware
export function auditLog(action: string) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const originalSend = res.send;
    
    res.send = function(body) {
      // Log the action after successful response
      if (res.statusCode >= 200 && res.statusCode < 300) {
        const entity = req.route?.path?.split('/')[2] || 'unknown';
        const entityId = req.params.id || 'new';
        
        storage.createAuditLog({
          user_id: req.user?.id,
          table_name: entity,
          record_id: entityId,
          action,
          ip_address: req.ip,
          user_agent: req.get('user-agent'),
          before_data: req.body?.before || null,
          after_data: req.body || null
        }).catch(console.error);
      }
      
      return originalSend.call(this, body);
    };
    
    next();
  };
}
