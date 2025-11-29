from celery import shared_task
import time
import datetime
import csv
from application.models import User, Reservation, ParkingLot, ParkingSpot
from flask import current_app
from .utils import format_report, send_google_chat_message
from .mail import send_email


@shared_task(ignore_results=False, name="download_csv_report")
def csv_report(user_id):
    """
    Generate CSV report of user's parking history.
    Sends notification email when complete.
    """
    user = User.query.get(user_id)
    if not user:
        return f"User with ID {user_id} not found."

    # Generate filename
    timestamp = datetime.datetime.now().strftime('%Y%m%d%H%M%S')
    csv_file_name = f"parking_history_{timestamp}.csv"

    with open(f'static/{csv_file_name}', 'w', newline='') as csvfile:
        writer = csv.writer(csvfile)
        writer.writerow(['Reservation ID', 'Parking Lot', 'Spot Number', 'Address',
                         'Parking Time', 'Leaving Time', 'Duration (hours)', 'Cost', 'Status', 'Remarks'])

        reservation_count = 0
        for reservation in user.reservations:
            spot = ParkingSpot.query.get(reservation.spot_id)
            lot = ParkingLot.query.get(spot.parking_lot_id) if spot else None

            parking_time = reservation.parking_timestamp.strftime('%Y-%m-%d %H:%M:%S') if reservation.parking_timestamp else ''
            leaving_time = reservation.leaving_timestamp.strftime('%Y-%m-%d %H:%M:%S') if reservation.leaving_timestamp else 'N/A'

            duration = ''
            if reservation.leaving_timestamp and reservation.parking_timestamp:
                duration_seconds = (reservation.leaving_timestamp - reservation.parking_timestamp).total_seconds()
                duration = round(duration_seconds / 3600, 2)

            writer.writerow([
                reservation.id,
                lot.prime_location_name if lot else 'N/A',
                spot.spot_number if spot else 'N/A',
                lot.address if lot else 'N/A',
                parking_time,
                leaving_time,
                duration,
                reservation.parking_cost,
                reservation.status,
                reservation.remarks or ''
            ])
            reservation_count += 1

    # Send notification email
    try:
        email_message = f"""Hi {user.username},

Your parking history CSV export is ready!

Total records exported: {reservation_count}
File: {csv_file_name}

You can download it from the dashboard.

Best regards,
ReservePark Team"""

        send_email(
            user.email,
            subject="Your Parking History CSV Export is Ready! 📊",
            message=email_message,
            content="plain"
        )
    except Exception as e:
        print(f"Failed to send CSV notification email to {user.username}: {e}")

    return csv_file_name


@shared_task(ignore_results=False, name="monthly_report")
def monthly_report():
    """Send monthly parking activity report to all users for the previous month."""
    # Calculate previous month range
    today = datetime.date.today()
    first = today.replace(day=1)
    last_month = first - datetime.timedelta(days=1)
    start_date = last_month.replace(day=1)
    end_date = last_month
    
    month_name = start_date.strftime("%B %Y")
    
    users = User.query.all()

    for user in users:
        # Skip admin users? The original code skipped users[1:] which is fragile.
        # Better to check roles.
        if any(role.name == 'admin' for role in user.roles):
            continue

        user_data = {
            'username': user.username,
            'email': user.email,
            'reservations': [],
            'month': month_name
        }

        total_cost = 0
        total_reservations = 0
        lot_usage = {}

        # Filter reservations for previous month
        # We need to join with ParkingSpot to get lot details, but user.reservations is a relationship
        # We can iterate and filter in python for simplicity, or query.
        
        # Using python iteration as user.reservations is available
        for reservation in user.reservations:
            # Check if reservation falls in previous month
            # Using parking_timestamp
            res_date = reservation.parking_timestamp.date()
            if not (start_date <= res_date <= end_date):
                continue

            spot = ParkingSpot.query.get(reservation.spot_id)
            lot = ParkingLot.query.get(spot.parking_lot_id) if spot else None

            if not lot:
                continue

            lot_name = lot.prime_location_name
            lot_usage[lot_name] = lot_usage.get(lot_name, 0) + 1

            if reservation.status == 'completed':
                total_cost += reservation.parking_cost
            
            # Count all reservations in that month, or just completed? 
            # "parking spots booked per month" implies all bookings.
            total_reservations += 1

            reservation_data = {
                'parking_lot': lot_name,
                'spot_number': spot.spot_number if spot else 'N/A',
                'parking_time': reservation.parking_timestamp.strftime("%Y-%m-%d %H:%M"),
                'leaving_time': reservation.leaving_timestamp.strftime("%Y-%m-%d %H:%M") if reservation.leaving_timestamp else 'N/A',
                'cost': reservation.parking_cost,
                'status': reservation.status
            }

            user_data['reservations'].append(reservation_data)

        # Only send email if there was activity? Or send "no activity" report?
        # Requirement: "The activity report can include..."
        # Usually monthly reports are sent even if empty, or maybe skip.
        # I'll send it regardless to confirm it works.
        
        user_data['total_reservations'] = total_reservations
        user_data['total_cost'] = '{:.2f}'.format(total_cost)
        user_data['most_used_lot'] = max(lot_usage.items(), key=lambda x: x[1])[0] if lot_usage else 'N/A'

        message = format_report('templates/mail_details.html', user_data)

        send_email(
            user.email,
            subject=f"Monthly Parking Activity Report ({month_name}) - ReservePark",
            message=message,
            content="html"
        )

    return f"Monthly reports sent for {month_name}"


@shared_task(ignore_results=False, name="daily_parking_reminder")
def daily_parking_reminder():
    """
    Send daily reminder to users who:
    1. Haven't made any reservations in the last X days (configurable)
    2. Haven't visited/booked parking recently
    
    Remind them to book a parking spot if they need one.
    """
    from flask import current_app
    
    # Get configuration
    inactivity_threshold = current_app.config.get('INACTIVITY_DAYS_THRESHOLD', 2)
    
    # Calculate cutoff date for inactivity
    cutoff_date = datetime.datetime.now() - datetime.timedelta(days=inactivity_threshold)
    
    users = User.query.all()
    reminders_sent = 0
    
    for user in users:
        # Skip admin users
        user_roles = [role.name for role in user.roles]
        if 'admin' in user_roles:
            continue
        
        # Check if user has made any recent reservations
        recent_reservations = Reservation.query.filter(
            Reservation.user_id == user.id,
            Reservation.created_at >= cutoff_date
        ).count()
        
        # If user has recent activity, skip them
        if recent_reservations > 0:
            continue
        
        # Check if there are available parking lots
        available_lots = ParkingLot.query.all()
        if not available_lots:
            continue
        
        # User is inactive - send reminder
        available_lots_list = []
        for lot in available_lots[:5]:  # Show max 5 lots
            available_spots = ParkingSpot.query.filter_by(
                parking_lot_id=lot.id,
                status='available'
            ).count()
            
            if available_spots > 0:
                available_lots_list.append(
                    f"- {lot.prime_location_name}: {available_spots} spots available @ ₹{lot.price_per_hour}/hour"
                )
        
        if not available_lots_list:
            continue
        
        lots_info = "\n".join(available_lots_list)
        
        text = f"""Hi {user.username},

We noticed you haven't booked a parking spot recently. 

Here are some available parking lots for you:

{lots_info}

Book your spot now through ReservePark and secure your parking in advance!

Best regards,
ReservePark Team"""

        # Send via Google Chat webhook (if configured)
        try:
            if send_google_chat_message(text):
                reminders_sent += 1
        except Exception as e:
            print(f"Failed to send Google Chat reminder to {user.username}: {e}")
        
        # Also send email
        try:
            send_email(
                user.email,
                subject="Daily Parking Reminder - Book Your Spot! 🚗",
                message=text,
                content="plain"
            )
            reminders_sent += 1
        except Exception as e:
            print(f"Failed to send email to {user.username}: {e}")
    
    return f"Daily reminders sent to {reminders_sent} inactive users."
