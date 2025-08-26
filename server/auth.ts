import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { Request, Response, NextFunction } from 'express';
import passport from 'passport';
import { OIDCStrategy } from 'passport-azure-ad';
import { storage } from './storage';
import type { User } from '../shared/schema';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this-in-production';
const JWT_EXPIRES_IN = '24h';

// Microsoft OAuth Configuration
const MICROSOFT_CLIENT_ID = process.env.MICROSOFT_CLIENT_ID || '';
const MICROSOFT_CLIENT_SECRET = process.env.MICROSOFT_CLIENT_SECRET || '';
const MICROSOFT_TENANT_ID = process.env.MICROSOFT_TENANT_ID || 'common';
const BASE_URL = process.env.BASE_URL || 'http://localhost:5000';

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

// Configure Microsoft OAuth Strategy
export function configureMicrosoftAuth() {
  // Only configure if credentials are provided
  if (!MICROSOFT_CLIENT_ID || !MICROSOFT_CLIENT_SECRET) {
    console.log('ℹ️ Microsoft OAuth not configured - missing MICROSOFT_CLIENT_ID or MICROSOFT_CLIENT_SECRET');
    return false;
  }

  console.log('🔧 Configuring Microsoft OAuth with tenant:', MICROSOFT_TENANT_ID);
  
  const strategy = new OIDCStrategy({
    identityMetadata: `https://login.microsoftonline.com/${MICROSOFT_TENANT_ID}/v2.0/.well-known/openid_configuration`,
    clientID: MICROSOFT_CLIENT_ID,
    clientSecret: MICROSOFT_CLIENT_SECRET,
    responseType: 'code',
    responseMode: 'query',
    redirectUrl: `${BASE_URL}/api/auth/microsoft/callback`,
    allowHttpForRedirectUrl: process.env.NODE_ENV === 'development',
    passReqToCallback: true,
    scope: ['profile', 'email', 'openid'],
    loggingLevel: 'error',
    nonceLifetime: undefined,
    nonceMaxAmount: 5,
    useCookieInsteadOfSession: false,
    cookieEncryptionKeys: [
      { 'key': '12345678901234567890123456789012', 'iv': '123456789012' }
    ]
  }, async (req: any, iss: string, sub: string, profile: any, jwtClaims: any, access_token: string, refresh_token: string, params: any, done: any) => {
    try {
      console.log('Microsoft OAuth callback received:', {
        email: profile.upn || profile.email,
        name: profile.displayName,
        sub: sub
      });

      const email = profile.upn || profile.email;
      const displayName = profile.displayName;
      
      if (!email) {
        return done(new Error('No email found in Microsoft profile'), null);
      }

      // Try to find existing user by email
      let user = await storage.getUserByEmail(email.toLowerCase());
      
      if (!user) {
        // Create new user if doesn't exist
        console.log('Creating new user from Microsoft profile:', email);
        user = await storage.createUser({
          username: email.split('@')[0], // Use email prefix as username
          email: email.toLowerCase(),
          name: displayName || email,
          password_hash: '', // No password for OAuth users
          role: 'viewer', // Default role for new OAuth users
          active: true,
          microsoft_id: sub // Store Microsoft ID for future lookups
        });
      } else {
        // Update existing user with Microsoft ID if not already set
        if (!user.microsoft_id) {
          user = await storage.updateUser(user.id, { 
            microsoft_id: sub,
            last_login: new Date()
          });
        }
      }

      return done(null, user);
    } catch (error) {
      console.error('Microsoft OAuth error:', error);
      return done(error, null);
    }
  });

  passport.use('microsoft', strategy);
  
  // Serialize user for session
  passport.serializeUser((user: any, done) => {
    done(null, user.id);
  });

  // Deserialize user from session
  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (error) {
      done(error, null);
    }
  });

  console.log('✅ Microsoft OAuth strategy configured successfully');
  return true;
}

export { passport };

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
