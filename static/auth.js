/**
 * Authentication utility functions for JWT token management
 */

export const auth = {
  /**
   * Check if user is authenticated
   */
  isAuthenticated() {
    const token = localStorage.getItem('auth_token');
    if (!token) {
      return false;
    }
    
    // Check if token is expired
    return !this.isTokenExpired(token);
  },

  /**
   * Check if token is expired
   */
  isTokenExpired(token) {
    try {
      const payload = this.parseJwt(token);
      if (!payload.exp) {
        return true;
      }
      
      const currentTime = Math.floor(Date.now() / 1000);
      return payload.exp < currentTime;
    } catch (error) {
      console.error('Error parsing token:', error);
      return true;
    }
  },

  /**
   * Parse JWT token to get payload
   */
  parseJwt(token) {
    try {
      const base64Url = token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));
      
      return JSON.parse(jsonPayload);
    } catch (error) {
      console.error('Error parsing JWT:', error);
      return null;
    }
  },

  /**
   * Get token from localStorage
   */
  getToken() {
    return localStorage.getItem('auth_token');
  },

  /**
   * Get user roles from token
   */
  getUserRoles() {
    const token = this.getToken();
    if (!token) {
      return [];
    }
    
    const payload = this.parseJwt(token);
    return payload ? (payload.roles || []) : [];
  },

  /**
   * Check if user has specific role
   */
  hasRole(role) {
    const roles = this.getUserRoles();
    return roles.includes(role);
  },

  /**
   * Clear authentication data and logout
   */
  logout() {
    localStorage.clear();
  },

  /**
   * Verify token with backend
   */
  async verifyToken() {
    const token = this.getToken();
    if (!token) {
      return false;
    }

    try {
      const response = await fetch('/api/verify-token', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'authentication-token': token
        }
      });

      return response.ok;
    } catch (error) {
      console.error('Error verifying token:', error);
      return false;
    }
  }
};
