import { useState, useEffect } from 'react';
import { authService, type AuthUser, type LoginCredentials } from '@/lib/auth';
import { useToast } from '@/hooks/use-toast';

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(authService.getUser());
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const login = async (credentials: LoginCredentials) => {
    setIsLoading(true);
    try {
      const user = await authService.login(credentials);
      setUser(user);
      toast({
        title: "Login successful",
        description: `Welcome back, ${user.name}!`,
      });
      return user;
    } catch (error) {
      toast({
        title: "Login failed",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    authService.logout();
    setUser(null);
    toast({
      title: "Logged out",
      description: "You have been successfully logged out.",
    });
  };

  const isAuthenticated = authService.isAuthenticated();
  const hasRole = (roles: string[]) => authService.hasRole(roles);
  const canWrite = () => authService.canWrite();
  const canAdmin = () => authService.canAdmin();
  const canEngineer = () => authService.canEngineer();

  return {
    user,
    login,
    logout,
    isLoading,
    isAuthenticated,
    hasRole,
    canWrite,
    canAdmin,
    canEngineer,
  };
}
