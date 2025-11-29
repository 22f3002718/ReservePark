import jwt
from datetime import datetime, timedelta, timezone
from functools import wraps
from flask import request, jsonify, current_app
from application.models import User


def generate_token(user):
    """Generate JWT token for a user."""
    payload = {
        'user_id': user.id,
        'email': user.email,
        'username': user.username,
        'roles': [role.name for role in user.roles],
        'exp': datetime.now(timezone.utc) + timedelta(days=7),  # Token expires in 7 days
        'iat': datetime.now(timezone.utc)
    }
    token = jwt.encode(payload, current_app.config['SECRET_KEY'], algorithm='HS256')
    # PyJWT 2.x returns a string directly, but handle both cases
    if isinstance(token, bytes):
        return token.decode('utf-8')
    return token


def verify_token(token):
    """Verify JWT token and return user if valid."""
    try:
        payload = jwt.decode(token, current_app.config['SECRET_KEY'], algorithms=['HS256'])
        user_id = payload.get('user_id')
        user = User.query.get(user_id)
        return user, payload
    except jwt.ExpiredSignatureError:
        return None, None
    except jwt.InvalidTokenError:
        return None, None


def token_required(f):
    """Decorator to require JWT token authentication."""
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        
        # Check for token in header
        if 'authentication-token' in request.headers:
            token = request.headers['authentication-token']
        elif 'Authorization' in request.headers:
            # Also support Bearer token format
            auth_header = request.headers['Authorization']
            try:
                token = auth_header.split(' ')[1]  # Extract token from "Bearer <token>"
            except IndexError:
                pass
        
        if not token:
            return {'message': 'Token is missing!'}, 401

        user, payload = verify_token(token)
        if not user:
            return {'message': 'Token is invalid or expired!'}, 401
        
        # Attach user to request context
        request.current_user = user
        request.user_payload = payload
        
        return f(*args, **kwargs)
    
    return decorated


def roles_required_jwt(*required_roles):
    """Decorator to require specific roles in JWT token."""
    def decorator(f):
        @wraps(f)
        @token_required
        def decorated(*args, **kwargs):
            user_roles = request.user_payload.get('roles', [])
            
            if not any(role in user_roles for role in required_roles):
                return {'message': 'Insufficient permissions!'}, 403
            
            return f(*args, **kwargs)
        
        return decorated
    return decorator


def roles_accepted_jwt(*accepted_roles):
    """Decorator to accept any of the specified roles in JWT token."""
    def decorator(f):
        @wraps(f)
        @token_required
        def decorated(*args, **kwargs):
            user_roles = request.user_payload.get('roles', [])
            
            if not any(role in user_roles for role in accepted_roles):
                return {'message': 'Insufficient permissions!'}, 403
            
            return f(*args, **kwargs)
        
        return decorated
    return decorator
