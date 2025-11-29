python3 -m venv venv
source venv/bin/activate

pip install -r requirements.txt

chmod +x manage_services.sh
./manage_services.sh start
./manage_services.sh status
./manage_services.sh logs
./manage_services.sh stop

Manual Start:
Terminal 1 Redis:
redis-server
# or
redis-server --daemonize yes

Terminal 2 Flask App:
python3 app.py

Terminal 3 Celery Worker:
celery -A app.celery worker --loglevel=info

Terminal 4 Celery beat:
celery -A app.celery beat --loglevel=info

