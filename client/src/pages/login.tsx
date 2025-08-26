import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/hooks/use-auth";
import { Shield } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

export default function Login() {
  const [, setLocation] = useLocation();
  const { login, isLoading } = useAuth();
  const [credentials, setCredentials] = useState({
    email: "",
    password: ""
  });

  // Check if Microsoft auth is available
  const { data: microsoftStatus } = useQuery({
    queryKey: ['/api/auth/microsoft/status'],
    queryFn: async () => {
      try {
        const response = await fetch('/api/auth/microsoft/status');
        if (response.ok) {
          return response.json();
        }
        return { configured: false };
      } catch (error) {
        return { configured: false };
      }
    },
    retry: false
  });

  // Handle OAuth token from URL
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const token = urlParams.get('token');
    const success = urlParams.get('success');
    
    if (token && success === 'microsoft_login') {
      // Store token and redirect to dashboard
      localStorage.setItem('auth_token', token);
      setLocation('/dashboard');
    }
  }, [setLocation]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await login(credentials);
      setLocation("/dashboard");
    } catch (error) {
      // Error handling is done in the useAuth hook
    }
  };

  const handleMicrosoftLogin = () => {
    // Redirect to Microsoft OAuth
    window.location.href = '/api/auth/microsoft';
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center pb-6">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 bg-blue-500 rounded-xl flex items-center justify-center">
              <Shield className="text-white h-8 w-8" />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold">GEPZAFIRO OT</CardTitle>
          <p className="text-sm text-gray-600">
            Advanced Cybersecurity Management Platform
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Microsoft OAuth Login */}
          {microsoftStatus?.configured && (
            <>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={handleMicrosoftLogin}
                disabled={isLoading}
                data-testid="button-microsoft-login"
              >
                <svg className="w-4 h-4 mr-2" viewBox="0 0 23 23">
                  <path fill="#f3f3f3" d="M0 0h23v23H0z"/>
                  <path fill="#f35325" d="M1 1h10v10H1z"/>
                  <path fill="#81bc06" d="M12 1h10v10H12z"/>
                  <path fill="#05a6f0" d="M1 12h10v10H1z"/>
                  <path fill="#ffba08" d="M12 12h10v10H12z"/>
                </svg>
                Continue with Microsoft
              </Button>
              
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <Separator className="w-full" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground">Or continue with email</span>
                </div>
              </div>
            </>
          )}

          {/* Traditional Email/Password Login */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="email">Email or Username</Label>
              <Input
                id="email"
                type="text"
                value={credentials.email}
                onChange={(e) => setCredentials(prev => ({ ...prev, email: e.target.value }))}
                placeholder="Enter your email or username"
                required
                disabled={isLoading}
                data-testid="input-email"
              />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={credentials.password}
                onChange={(e) => setCredentials(prev => ({ ...prev, password: e.target.value }))}
                placeholder="Enter your password"
                required
                disabled={isLoading}
                data-testid="input-password"
              />
            </div>
            <Button 
              type="submit" 
              className="w-full" 
              disabled={isLoading}
              data-testid="button-login"
            >
              {isLoading ? "Signing in..." : "Sign In"}
            </Button>
          </form>
          
          <div className="mt-6 p-4 bg-blue-50 rounded-lg">
            <p className="text-xs text-blue-800 font-medium mb-2">Demo Credentials:</p>
            <div className="text-xs text-blue-700 space-y-1">
              <p>Admin: admin@local / Admin!123</p>
              <p>Engineer: engineer@local / Engineer!123</p>
              <p>Analyst: analyst@local / Analyst!123</p>
              <p>Viewer: viewer@local / Viewer!123</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
