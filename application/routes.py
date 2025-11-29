from flask import current_app as app, jsonify, request, render_template, send_from_directory
from werkzeug.security import check_password_hash, generate_password_hash
from datetime import datetime
from .utils import roles_list
from celery.result import AsyncResult
from .tasks import csv_report
import os
from application.cache_init import cache
from application.database import db
from application.models import User, ParkingLot, ParkingSpot, Reservation
from application.jwt_utils import token_required, roles_required_jwt, roles_accepted_jwt, generate_token


# Entry point for Vue CDN
@app.route('/', methods=['GET'])
def home():
    return render_template('index.html')


@app.route('/api/admin')
@token_required
@roles_required_jwt('admin')
def admin_home():
    return jsonify({
        "message": "admin logged in successfully"
    })


@app.route('/api/home')
@token_required
@roles_accepted_jwt('user', 'admin')
def user_home():
    user = request.current_user
    return jsonify({
        "username": user.username,
        "email": user.email,
        "dob": str(user.dob),
        "roles": request.user_payload.get('roles', [])
    })



@app.route('/api/verify-token', methods=['GET'])
@token_required
def verify_token():
    """Verify if the provided token is valid."""
    user = request.current_user
    return jsonify({
        "valid": True,
        "user_id": user.id,
        "username": user.username,
        "roles": request.user_payload.get('roles', [])
    }), 200


@app.route('/api/login', methods=['POST'])
def user_login():
    body = request.get_json()
    email = body.get("email")
    password = body.get("password")

    if not email:
        return jsonify({
            "message": "Email is required!"
        }), 400

    if not password:
        return jsonify({
            "message": "Password is required!"
        }), 400

    user = app.security.datastore.find_user(email=email)

    if user:
        if check_password_hash(user.password, password):
            # Generate JWT token
            token = generate_token(user)
            user_roles = [role.name for role in user.roles]

            return jsonify({
                "id": user.id,
                "username": user.username,
                "auth-token": token,
                "roles": user_roles
            })
        else:
            return jsonify({
                "message": "Incorrect Password"
            }), 400
    else:
        return jsonify({
            "message": "User Not Found!"
        }), 404


@app.route('/api/register', methods=['POST'])
def create_user():
    credentials = request.get_json()

    dob_string = credentials.get("dob")
    dob = None
    if dob_string:
        dob = datetime.strptime(dob_string, "%Y-%m-%d").date()

    if not app.security.datastore.find_user(email=credentials["email"]):
        app.security.datastore.create_user(
            email=credentials["email"],
            username=credentials["username"],
            password=generate_password_hash(credentials["password"]),
            dob=dob,
            roles=['user']
        )
        db.session.commit()
        return jsonify({
            "message": "User created successfully"
        }), 201

    return jsonify({
        "message": "User already exists"
    }), 400


# User Management by Admin
@cache.cached(timeout=300, key_prefix='all_users')
@app.route('/api/users/get', methods=['GET'])
@token_required
@roles_required_jwt('admin')
def get_users():
    users = User.query.all()
    user_list = []
    for user in users:
        user_list.append({
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "dob": str(user.dob),
            "roles": [role.name for role in user.roles]
        })
    return jsonify(user_list)


@app.route('/api/users/delete/<int:user_id>', methods=['DELETE'])
@token_required
@roles_required_jwt('admin')
def delete_user(user_id):
    user = User.query.get(user_id)
    if not user:
        return jsonify({"message": "User not found"}), 404

    db.session.delete(user)
    db.session.commit()
    
    # Clear cache
    cache.delete('all_users')
    
    return jsonify({"message": "User deleted successfully"}), 200


# Search functionality
@app.route('/api/search')
@token_required
def search():
    query = request.args.get('query', '').strip()
    if not query:
        return jsonify([])

    users = User.query.filter(User.username.ilike(f'%{query}%')).all()
    parking_lots = ParkingLot.query.filter(ParkingLot.prime_location_name.ilike(f'%{query}%')).all()

    user_results = []
    for u in users:
        user_results.append({
            "id": u.id,
            "username": u.username,
            "email": u.email,
            "dob": str(u.dob),
            "roles": [r.name for r in u.roles]
        })

    parking_lot_results = []
    for lot in parking_lots:
        parking_lot_results.append({
            "id": lot.id,
            "prime_location_name": lot.prime_location_name,
            "address": lot.address,
            "pin_code": lot.pin_code,
            "price_per_hour": lot.price_per_hour,
            "number_of_spots": lot.number_of_spots
        })

    results = {
        "users": user_results,
        "parking_lots": parking_lot_results
    }

    return jsonify(results)


# Dashboard Statistics for Admin
@cache.cached(timeout=300, key_prefix='parking_summary_admin')
@app.route('/api/parking/summary')
@token_required
@roles_required_jwt('admin')
def parking_summary():
    lots = ParkingLot.query.all()
    summary = []

    for lot in lots:
        total_spots = lot.number_of_spots
        available = ParkingSpot.query.filter_by(parking_lot_id=lot.id, status='available').count()
        occupied = ParkingSpot.query.filter_by(parking_lot_id=lot.id, status='occupied').count()
        reserved = ParkingSpot.query.filter_by(parking_lot_id=lot.id, status='reserved').count()

        summary.append({
            "lot_name": lot.prime_location_name,
            "total_spots": total_spots,
            "available": available,
            "occupied": occupied,
            "reserved": reserved
        })

    return jsonify(summary)


# User Parking Summary
@app.route('/api/user/parking_summary', methods=['GET'])
@token_required
@roles_required_jwt('user')
def user_parking_summary():
    user = request.current_user
    reservations = Reservation.query.filter_by(user_id=user.id).all()

    summary = []
    total_spent = 0
    lot_usage = {}

    for res in reservations:
        spot = ParkingSpot.query.get(res.spot_id)
        lot = ParkingLot.query.get(spot.parking_lot_id) if spot else None

        if lot:
            lot_name = lot.prime_location_name
            lot_usage[lot_name] = lot_usage.get(lot_name, 0) + 1

        if res.status == 'completed':
            total_spent += res.parking_cost

        summary.append({
            "reservation_id": res.id,
            "parking_lot": lot.prime_location_name if lot else "N/A",
            "spot_number": spot.spot_number if spot else "N/A",
            "parking_time": res.parking_timestamp.isoformat(),
            "leaving_time": res.leaving_timestamp.isoformat() if res.leaving_timestamp else None,
            "cost": res.parking_cost,
            "status": res.status
        })

    most_used_lot = max(lot_usage.items(), key=lambda x: x[1])[0] if lot_usage else "N/A"

    return jsonify({
        "summary": summary,
        "total_spent": round(total_spent, 2),
        "total_reservations": len(reservations),
        "most_used_lot": most_used_lot
    })


# Backend Jobs - CSV Export
@token_required
@app.route('/api/export')
def export_csv():
    user_id = request.args.get("user_id", type=int)

    if not user_id:
        return jsonify({"error": "Missing user_id in request"}), 400

    result = csv_report.delay(user_id)
    return jsonify({
        "id": result.id,
        "result": result.result
    })


@token_required
@app.route('/api/csv_result/<id>')
def csv_result(id):
    res = AsyncResult(id)
    if res.successful():
        filename = res.result
        file_path = os.path.join('static', filename)
        if os.path.exists(file_path):
            return send_from_directory('static', filename, as_attachment=True)
        else:
            return jsonify({"error": "CSV file not found."}), 404
    else:
        return jsonify({"error": "CSV generation failed or is still in progress."}), 400
