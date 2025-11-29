from flask import request
from flask_restful import Api, Resource, reqparse
from .models import *
from datetime import datetime
from .utils import roles_list
from .cache_init import cache
from .jwt_utils import token_required, roles_required_jwt, roles_accepted_jwt

api = Api()

# Parking Lot parser
parking_lot_parser = reqparse.RequestParser()
parking_lot_parser.add_argument("prime_location_name", type=str)
parking_lot_parser.add_argument("address", type=str)
parking_lot_parser.add_argument("pin_code", type=str)
parking_lot_parser.add_argument("price_per_hour", type=float)
parking_lot_parser.add_argument("number_of_spots", type=int)

# Reservation parser
reservation_parser = reqparse.RequestParser()
reservation_parser.add_argument("parking_lot_id", type=int)
reservation_parser.add_argument("spot_id", type=int)
reservation_parser.add_argument("status", type=str)
reservation_parser.add_argument("remarks", type=str)


class ParkingLotApi(Resource):
    """API for managing parking lots."""

    @token_required
    @roles_accepted_jwt('admin', 'user')
    def get(self):
        """Get all parking lots with caching."""
        # Try to get from cache first
        cached_lots = cache.get('parking_lots_all')
        if cached_lots:
            return cached_lots
        
        parking_lots = ParkingLot.query.all()
        lots_json = []

        for lot in parking_lots:
            available_spots = ParkingSpot.query.filter_by(
                parking_lot_id=lot.id, 
                status='available'
            ).count()
            
            lots_json.append({
                "id": lot.id,
                "prime_location_name": lot.prime_location_name,
                "address": lot.address,
                "pin_code": lot.pin_code,
                "price_per_hour": lot.price_per_hour,
                "number_of_spots": lot.number_of_spots,
                "available_spots": available_spots,
                "created_at": lot.created_at.isoformat()
            })

        if lots_json:
            # Cache for 2 minutes (120 seconds)
            cache.set('parking_lots_all', lots_json, timeout=120)
            return lots_json
        return {"message": "No parking lots found"}, 404

    @token_required
    @roles_required_jwt('admin')
    def post(self):
        """Create a new parking lot with spots."""
        try:
            data = request.get_json()
            
            if not data or not data.get("prime_location_name") or not data.get("number_of_spots"):
                return {"message": "Required fields missing"}, 400

            # Convert to proper types
            number_of_spots = int(data["number_of_spots"])
            price_per_hour = float(data.get("price_per_hour", 0.0))
            
            # Create parking lot
            parking_lot = ParkingLot(
                prime_location_name=data["prime_location_name"],
                address=data.get("address", ""),
                pin_code=data.get("pin_code", ""),
                price_per_hour=price_per_hour,
                number_of_spots=number_of_spots
            )
            db.session.add(parking_lot)
            db.session.flush()  # Get the lot ID

            # Create parking spots for this lot
            for spot_num in range(1, number_of_spots + 1):
                spot = ParkingSpot(
                    spot_number=spot_num,
                    parking_lot_id=parking_lot.id,
                    status='available'
                )
                db.session.add(spot)

            db.session.commit()
            
            # Clear caches
            cache.delete('parking_summary_admin')
            cache.delete('parking_lots_all')
            
            return {"message": "Parking lot created successfully!"}, 201

        except Exception as e:
            db.session.rollback()
            return {"message": "Failed to create parking lot", "error": str(e)}, 400

    @token_required
    @roles_required_jwt('admin')
    def put(self, lot_id):
        """Update parking lot details."""
        args = parking_lot_parser.parse_args()
        lot = ParkingLot.query.get(lot_id)
        
        if not lot:
            return {"message": "Parking lot not found"}, 404

        # Update basic fields
        if args["prime_location_name"]:
            lot.prime_location_name = args["prime_location_name"]
        if args["address"]:
            lot.address = args["address"]
        if args["pin_code"]:
            lot.pin_code = args["pin_code"]
        if args["price_per_hour"] is not None:
            lot.price_per_hour = args["price_per_hour"]

        # Handle spot number changes
        if args["number_of_spots"] is not None:
            new_spot_count = args["number_of_spots"]
            current_spot_count = lot.number_of_spots

            if new_spot_count > current_spot_count:
                # Add new spots
                for spot_num in range(current_spot_count + 1, new_spot_count + 1):
                    spot = ParkingSpot(
                        spot_number=spot_num,
                        parking_lot_id=lot.id,
                        status='available'
                    )
                    db.session.add(spot)
                lot.number_of_spots = new_spot_count

            elif new_spot_count < current_spot_count:
                # Check if spots to be removed are occupied
                spots_to_remove = ParkingSpot.query.filter(
                    ParkingSpot.parking_lot_id == lot.id,
                    ParkingSpot.spot_number > new_spot_count
                ).all()

                for spot in spots_to_remove:
                    if spot.status in ['reserved', 'occupied']:
                        return {"message": f"Cannot reduce spots. Spot {spot.spot_number} is {spot.status}"}, 400

                # Remove spots
                for spot in spots_to_remove:
                    db.session.delete(spot)
                lot.number_of_spots = new_spot_count

        db.session.commit()
        
        # Clear caches
        cache.delete('parking_summary_admin')
        cache.delete('parking_lots_all')
        
        return {"message": "Parking lot updated successfully!"}, 200

    @token_required
    @roles_required_jwt('admin')
    def delete(self, lot_id):
        """Delete a parking lot if all spots are empty."""
        lot = ParkingLot.query.get(lot_id)
        
        if not lot:
            return {"message": "Parking lot not found"}, 404

        # Check if any spots are occupied or reserved
        occupied_spots = ParkingSpot.query.filter(
            ParkingSpot.parking_lot_id == lot.id,
            ParkingSpot.status.in_(['reserved', 'occupied'])
        ).count()

        if occupied_spots > 0:
            return {"message": "Cannot delete parking lot. Some spots are still in use."}, 400

        db.session.delete(lot)
        db.session.commit()
        
        # Clear caches
        cache.delete('parking_summary_admin')
        cache.delete('parking_lots_all')
        
        return {"message": "Parking lot deleted successfully!"}, 200


class ParkingSpotApi(Resource):
    """API for viewing parking spots."""

    @token_required
    @roles_accepted_jwt('admin', 'user')
    def get(self):
        """Get parking spots, optionally filtered by lot_id with caching."""
        lot_id = request.args.get('lot_id', type=int)
        
        # Create cache key based on lot_id
        cache_key = f'parking_spots_lot_{lot_id}' if lot_id else 'parking_spots_all'
        
        # Try to get from cache
        cached_spots = cache.get(cache_key)
        if cached_spots:
            return cached_spots
        
        if lot_id:
            spots = ParkingSpot.query.filter_by(parking_lot_id=lot_id).all()
        else:
            spots = ParkingSpot.query.all()

        spots_json = []
        for spot in spots:
            lot = ParkingLot.query.get(spot.parking_lot_id)
            spots_json.append({
                "id": spot.id,
                "spot_number": spot.spot_number,
                "parking_lot_id": spot.parking_lot_id,
                "parking_lot_name": lot.prime_location_name if lot else "N/A",
                "status": spot.status
            })

            # If spot is occupied or reserved, fetch active reservation details
            if spot.status in ['occupied', 'reserved']:
                active_reservation = Reservation.query.filter_by(
                    spot_id=spot.id
                ).filter(
                    Reservation.status.in_(['occupied', 'reserved'])
                ).first()

                if active_reservation:
                    user = User.query.get(active_reservation.user_id)
                    spots_json[-1]['active_reservation'] = {
                        "id": active_reservation.id,
                        "user_id": active_reservation.user_id,
                        "username": user.username if user else "Unknown",
                        "parking_timestamp": active_reservation.parking_timestamp.isoformat()
                    }

        # Cache for 1 minute (60 seconds) since spot status changes frequently
        cache.set(cache_key, spots_json, timeout=60)
        
        return spots_json


class ReservationApi(Resource):
    """API for managing parking reservations."""

    @token_required
    @roles_accepted_jwt('admin', 'user')
    def get(self):
        """Get reservations - all for admin, own for users."""
        user_id = request.args.get('user_id', type=int)
        current_user = request.current_user
        user_roles = request.user_payload.get('roles', [])
        
        if "admin" in user_roles:
            if user_id:
                reservations = Reservation.query.filter_by(user_id=user_id).all()
            else:
                reservations = Reservation.query.all()
        else:
            reservations = Reservation.query.filter_by(user_id=current_user.id).all()

        reservations_json = []
        for res in reservations:
            spot = ParkingSpot.query.get(res.spot_id)
            lot = ParkingLot.query.get(spot.parking_lot_id) if spot else None
            user = User.query.get(res.user_id)

            reservations_json.append({
                "id": res.id,
                "user_id": res.user_id,
                "username": user.username if user else "N/A",
                "spot_id": res.spot_id,
                "spot_number": spot.spot_number if spot else "N/A",
                "parking_lot_name": lot.prime_location_name if lot else "N/A",
                "parking_lot_id": lot.id if lot else None,
                "parking_timestamp": res.parking_timestamp.isoformat(),
                "leaving_timestamp": res.leaving_timestamp.isoformat() if res.leaving_timestamp else None,
                "parking_cost": res.parking_cost,
                "status": res.status,
                "remarks": res.remarks
            })

        return reservations_json

    @token_required
    @roles_required_jwt('user')
    def post(self):
        """Create a new reservation (reserve a spot)."""
        try:
            data = request.get_json()
            lot_id = data.get('parking_lot_id')
            current_user = request.current_user

            if not lot_id:
                return {"message": "Parking lot ID is required"}, 400

            # Find first available spot in the lot
            available_spot = ParkingSpot.query.filter_by(
                parking_lot_id=lot_id,
                status='available'
            ).order_by(ParkingSpot.spot_number).first()

            if not available_spot:
                return {"message": "No available spots in this parking lot"}, 400

            # Create reservation
            reservation = Reservation(
                user_id=current_user.id,
                spot_id=available_spot.id,
                parking_timestamp=datetime.utcnow(),
                status='reserved',
                remarks=data.get('remarks', '')
            )
            db.session.add(reservation)

            # Update spot status
            available_spot.status = 'reserved'

            db.session.commit()
            
            # Clear relevant caches
            cache.delete('parking_lots_all')
            cache.delete(f'parking_spots_lot_{lot_id}')
            cache.delete('parking_spots_all')

            return {
                "message": "Parking spot reserved successfully!",
                "reservation_id": reservation.id,
                "spot_number": available_spot.spot_number
            }, 201

        except Exception as e:
            db.session.rollback()
            return {"message": "Failed to reserve spot", "error": str(e)}, 400

    @token_required
    @roles_required_jwt('user')
    def put(self, reservation_id):
        """Update reservation status (mark as occupied or completed)."""
        reservation = Reservation.query.get(reservation_id)
        current_user = request.current_user

        if not reservation:
            return {"message": "Reservation not found"}, 404

        if reservation.user_id != current_user.id:
            return {"message": "Unauthorized"}, 403

        data = request.get_json()
        new_status = data.get('status')

        if new_status == 'occupied':
            # Mark spot as occupied when user parks
            reservation.status = 'occupied'
            spot = ParkingSpot.query.get(reservation.spot_id)
            if spot:
                spot.status = 'occupied'

        elif new_status == 'completed':
            # Mark as completed when user leaves
            reservation.status = 'completed'
            reservation.leaving_timestamp = datetime.utcnow()

            # Calculate parking cost
            if reservation.parking_timestamp:
                duration = (reservation.leaving_timestamp - reservation.parking_timestamp).total_seconds() / 3600
                spot = ParkingSpot.query.get(reservation.spot_id)
                if spot:
                    lot = ParkingLot.query.get(spot.parking_lot_id)
                    if lot:
                        reservation.parking_cost = round(duration * lot.price_per_hour, 2)
                    spot.status = 'available'

        db.session.commit()
        
        # Clear relevant caches
        cache.delete('parking_lots_all')
        cache.delete('parking_spots_all')
        if reservation.spot_id:
            spot = ParkingSpot.query.get(reservation.spot_id)
            if spot:
                cache.delete(f'parking_spots_lot_{spot.parking_lot_id}')
        
        return {
            "message": "Reservation updated successfully!",
            "parking_cost": reservation.parking_cost
        }, 200


# Register API endpoints - Proper RESTful routing
api.add_resource(ParkingLotApi, 
                 '/api/parking_lots',  # GET and POST
                 '/api/parking_lots/<int:lot_id>')  # PUT and DELETE

api.add_resource(ParkingSpotApi, '/api/parking_spots')

api.add_resource(ReservationApi, 
                 '/api/reservations',  # GET and POST
                 '/api/reservations/<int:reservation_id>')  # PUT
