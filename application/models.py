from .database import db
from flask_security import UserMixin, RoleMixin
from datetime import datetime


class User(db.Model, UserMixin):
    """User model for authentication and parking management."""
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(100), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)
    username = db.Column(db.String(100), unique=True, nullable=False)
    dob = db.Column(db.Date)
    fs_uniquifier = db.Column(db.String, unique=True, nullable=True)
    active = db.Column(db.Boolean, nullable=False)
    roles = db.relationship('Role', backref='bearer', secondary='user_roles')
    reservations = db.relationship('Reservation', backref='user', lazy="dynamic", cascade="all, delete-orphan")


class Role(db.Model, RoleMixin):
    """Role model for RBAC (admin/user)."""
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), unique=True, nullable=False)
    description = db.Column(db.String(255))


class UserRoles(db.Model):
    """Many-to-many relationship between Users and Roles."""
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'))
    role_id = db.Column(db.Integer, db.ForeignKey('role.id'))


class ParkingLot(db.Model):
    """Parking lot model - managed by admin."""
    id = db.Column(db.Integer, primary_key=True)
    prime_location_name = db.Column(db.String(200), nullable=False)
    address = db.Column(db.Text, nullable=False)
    pin_code = db.Column(db.String(10), nullable=False)
    price_per_hour = db.Column(db.Float, nullable=False)  # Price per hour for parking
    number_of_spots = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    spots = db.relationship('ParkingSpot', backref='parking_lot', lazy="dynamic", cascade="all, delete-orphan")


class ParkingSpot(db.Model):
    """Individual parking spot within a parking lot."""
    id = db.Column(db.Integer, primary_key=True)
    spot_number = db.Column(db.Integer, nullable=False)
    parking_lot_id = db.Column(db.Integer, db.ForeignKey('parking_lot.id'), nullable=False)
    status = db.Column(db.String(20), default='available')  # available, reserved, occupied
    reservations = db.relationship('Reservation', backref='spot', lazy="dynamic", cascade="all, delete-orphan")


class Reservation(db.Model):
    """Reservation/booking model for users parking their vehicles."""
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    spot_id = db.Column(db.Integer, db.ForeignKey('parking_spot.id'), nullable=False)
    parking_timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    leaving_timestamp = db.Column(db.DateTime, nullable=True)
    parking_cost = db.Column(db.Float, default=0.0)
    status = db.Column(db.String(20), default='reserved')  # reserved, occupied, completed
    remarks = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
