#!/bin/bash

# ReservePark Service Management Script
# This script helps you easily manage all ReservePark services

# Set APP_DIR to the directory containing this script so the script works
# whether it's run from the project root or elsewhere.
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REDIS_PID="/tmp/redis.pid"
MAILHOG_PID="/tmp/mailhog.pid"

# Color codes for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

# Function to check if Redis is running
check_redis() {
    redis-cli ping > /dev/null 2>&1
    return $?
}

# Function to start Redis
start_redis() {
    if check_redis; then
        print_warning "Redis is already running"
    else
        print_status "Starting Redis..."
        redis-server --daemonize yes --pidfile $REDIS_PID
        sleep 2
        if check_redis; then
            print_status "Redis started successfully"
        else
            print_error "Failed to start Redis"
            exit 1
        fi
    fi
}

# Function to stop Redis
stop_redis() {
    if check_redis; then
        print_status "Stopping Redis..."
        redis-cli shutdown
        sleep 1
        print_status "Redis stopped"
    else
        print_warning "Redis is not running"
    fi
}

# Function to start Flask app
start_flask() {
    print_status "Starting Flask application..."
    cd $APP_DIR
    nohup bash -c "source venv/bin/activate && python3 app.py" > /tmp/flask.log 2>&1 &
    echo $! > /tmp/flask.pid
    sleep 2
    if pgrep -F /tmp/flask.pid > /dev/null; then
        print_status "Flask application started (PID: $(cat /tmp/flask.pid))"
    else
        print_error "Failed to start Flask application"
    fi
}

# Function to stop Flask app
stop_flask() {
    if [ -f /tmp/flask.pid ]; then
        PID=$(cat /tmp/flask.pid)
        if ps -p $PID > /dev/null; then
            print_status "Stopping Flask application (PID: $PID)..."
            kill $PID
            rm /tmp/flask.pid
            print_status "Flask application stopped"
        else
            print_warning "Flask application is not running"
            rm /tmp/flask.pid
        fi
    else
        print_warning "Flask PID file not found"
    fi
}

# Function to start Celery Worker
start_celery_worker() {
    print_status "Starting Celery Worker..."
    cd $APP_DIR
    nohup bash -c "source venv/bin/activate && celery -A app.celery worker --loglevel=info" > /tmp/celery_worker.log 2>&1 &
    echo $! > /tmp/celery_worker.pid
    sleep 2
    if pgrep -F /tmp/celery_worker.pid > /dev/null; then
        print_status "Celery Worker started (PID: $(cat /tmp/celery_worker.pid))"
    else
        print_error "Failed to start Celery Worker"
    fi
}

# Function to stop Celery Worker
stop_celery_worker() {
    if [ -f /tmp/celery_worker.pid ]; then
        PID=$(cat /tmp/celery_worker.pid)
        if ps -p $PID > /dev/null; then
            print_status "Stopping Celery Worker (PID: $PID)..."
            kill $PID
            rm /tmp/celery_worker.pid
            print_status "Celery Worker stopped"
        else
            print_warning "Celery Worker is not running"
            rm /tmp/celery_worker.pid
        fi
    else
        # Try to kill all celery worker processes
        pkill -f "celery.*worker"
        print_warning "Celery Worker PID file not found, killed by process name"
    fi
}

# Function to start Celery Beat
start_celery_beat() {
    print_status "Starting Celery Beat..."
    cd $APP_DIR
    nohup bash -c "source venv/bin/activate && celery -A app.celery beat --loglevel=info" > /tmp/celery_beat.log 2>&1 &
    echo $! > /tmp/celery_beat.pid
    sleep 2
    if pgrep -F /tmp/celery_beat.pid > /dev/null; then
        print_status "Celery Beat started (PID: $(cat /tmp/celery_beat.pid))"
    else
        print_error "Failed to start Celery Beat"
    fi
}

# Function to stop Celery Beat
stop_celery_beat() {
    if [ -f /tmp/celery_beat.pid ]; then
        PID=$(cat /tmp/celery_beat.pid)
        if ps -p $PID > /dev/null; then
            print_status "Stopping Celery Beat (PID: $PID)..."
            kill $PID
            rm /tmp/celery_beat.pid
            print_status "Celery Beat stopped"
        else
            print_warning "Celery Beat is not running"
            rm /tmp/celery_beat.pid
        fi
    else
        # Try to kill all celery beat processes
        pkill -f "celery.*beat"
        print_warning "Celery Beat PID file not found, killed by process name"
    fi

}

# Function to check if MailHog is running
check_mailhog() {
    if [ -f $MAILHOG_PID ] && pgrep -F $MAILHOG_PID > /dev/null; then
        return 0
    fi
    return 1
}

# Function to start MailHog
start_mailhog() {
    print_status "Starting MailHog..."
    
    MAILHOG_BIN=""
    
    # Check for local binary first
    # Check for local binary first
    if [ -f "$APP_DIR/mailhog" ]; then
        MAILHOG_BIN="$APP_DIR/mailhog"
        chmod +x "$MAILHOG_BIN" # Ensure it's executable
    elif [ -f "$APP_DIR/mailhog.exe" ]; then
        MAILHOG_BIN="$APP_DIR/mailhog.exe"
    # Check global PATH
    elif command -v mailhog.exe &> /dev/null; then
        MAILHOG_BIN="mailhog.exe"
    elif command -v mailhog &> /dev/null; then
        MAILHOG_BIN="mailhog"
    fi

    if [ -z "$MAILHOG_BIN" ]; then
        print_error "MailHog binary not found!"
        print_warning "Please download MailHog and place it in this directory:"
        print_warning "  - Windows: Download 'MailHog_windows_amd64.exe', rename to 'mailhog.exe'"
        print_warning "  - Linux: Download 'MailHog_linux_amd64', rename to 'mailhog'"
        return 1
    fi

    print_status "Found MailHog: $MAILHOG_BIN"
    nohup "$MAILHOG_BIN" > /tmp/mailhog.log 2>&1 &
    echo $! > $MAILHOG_PID
    sleep 2
    if check_mailhog; then
        print_status "MailHog started (PID: $(cat $MAILHOG_PID))"
        print_status "MailHog UI available at: http://localhost:8025"
    else
        print_error "Failed to start MailHog"
        # Show logs if failed
        tail -n 5 /tmp/mailhog.log
    fi
}

# Function to stop MailHog
stop_mailhog() {
    if check_mailhog; then
        PID=$(cat $MAILHOG_PID)
        print_status "Stopping MailHog (PID: $PID)..."
        kill $PID
        rm $MAILHOG_PID
        print_status "MailHog stopped"
    else
        if [ -f $MAILHOG_PID ]; then
            rm $MAILHOG_PID
        fi
        print_warning "MailHog is not running"
    fi
}



# Function to show status of all services
show_status() {
    echo ""
    echo "======================================"
    echo "   ReservePark Services Status"
    echo "======================================"
    echo ""
    
    # Redis status
    if check_redis; then
        echo -e "${GREEN}✓${NC} Redis: Running"
    else
        echo -e "${RED}✗${NC} Redis: Stopped"
    fi
    
    # Flask status
    if [ -f /tmp/flask.pid ] && pgrep -F /tmp/flask.pid > /dev/null; then
        echo -e "${GREEN}✓${NC} Flask: Running (PID: $(cat /tmp/flask.pid))"
    else
        echo -e "${RED}✗${NC} Flask: Stopped"
    fi
    
    # Celery Worker status
    if [ -f /tmp/celery_worker.pid ] && pgrep -F /tmp/celery_worker.pid > /dev/null; then
        echo -e "${GREEN}✓${NC} Celery Worker: Running (PID: $(cat /tmp/celery_worker.pid))"
    else
        echo -e "${RED}✗${NC} Celery Worker: Stopped"
    fi
    
    # Celery Beat status
    if [ -f /tmp/celery_beat.pid ] && pgrep -F /tmp/celery_beat.pid > /dev/null; then
        echo -e "${GREEN}✓${NC} Celery Beat: Running (PID: $(cat /tmp/celery_beat.pid))"
    else
        echo -e "${RED}✗${NC} Celery Beat: Stopped"
    fi

    # MailHog status
    if check_mailhog; then
        echo -e "${GREEN}✓${NC} MailHog: Running (PID: $(cat $MAILHOG_PID))"
    else
        echo -e "${RED}✗${NC} MailHog: Stopped"
    fi
    
    echo ""
    echo "======================================"
    echo ""
}

# Main script logic
case "$1" in
    start)
        echo ""
        print_status "Starting all ReservePark services..."
        echo ""
        start_redis
        start_mailhog
        sleep 2
        start_flask
        start_celery_worker
        start_celery_beat
        echo ""
        print_status "All services started!"
        show_status
        print_status "Access the application at: http://localhost:5000"
        echo ""
        ;;
    
    stop)
        echo ""
        print_status "Stopping all ReservePark services..."
        echo ""
        stop_celery_beat
        stop_celery_worker
        stop_flask
        stop_redis
        stop_mailhog
        echo ""
        print_status "All services stopped!"
        echo ""
        ;;
    
    restart)
        echo ""
        print_status "Restarting all ReservePark services..."
        $0 stop
        sleep 2
        $0 start
        ;;
    
    status)
        show_status
        ;;
    
    start-redis)
        start_redis
        ;;
    
    stop-redis)
        stop_redis
        ;;
    
    start-flask)
        start_flask
        ;;
    
    stop-flask)
        stop_flask
        ;;
    
    start-celery)
        start_celery_worker
        start_celery_beat
        ;;
    
    stop-celery)
        stop_celery_beat
        stop_celery_worker
        ;;

    start-mailhog)
        start_mailhog
        ;;

    stop-mailhog)
        stop_mailhog
        ;;
    
    logs)
        echo ""
        echo "======================================"
        echo "   Recent Logs"
        echo "======================================"
        echo ""
        echo "--- Flask Logs ---"
        tail -n 20 /tmp/flask.log 2>/dev/null || echo "No Flask logs found"
        echo ""
        echo "--- Celery Worker Logs ---"
        tail -n 20 /tmp/celery_worker.log 2>/dev/null || echo "No Celery Worker logs found"
        echo ""
        echo "--- Celery Beat Logs ---"
        tail -n 20 /tmp/celery_beat.log 2>/dev/null || echo "No Celery Beat logs found"
        echo ""
        echo "--- MailHog Logs ---"
        tail -n 20 /tmp/mailhog.log 2>/dev/null || echo "No MailHog logs found"
        echo ""
        ;;
    
    *)
        echo ""
        echo "ReservePark Service Management Script"
        echo ""
        echo "Usage: $0 {start|stop|restart|status|logs}"
        echo ""
        echo "Commands:"
        echo "  start          - Start all services"
        echo "  stop           - Stop all services"
        echo "  restart        - Restart all services"
        echo "  status         - Show status of all services"
        echo "  logs           - Show recent logs"
        echo ""
        echo "Individual service commands:"
        echo "  start-redis    - Start Redis only"
        echo "  stop-redis     - Stop Redis only"
        echo "  start-flask    - Start Flask only"
        echo "  stop-flask     - Stop Flask only"
        echo "  start-celery   - Start Celery Worker and Beat"
        echo "  stop-celery    - Stop Celery Worker and Beat"
        echo "  start-mailhog  - Start MailHog only"
        echo "  stop-mailhog   - Stop MailHog only"
        echo ""
        exit 1
        ;;
esac

exit 0
