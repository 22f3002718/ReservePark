class Config():
    DEBUG = False   # debug is a variable
    SQLALCHEMY_TRACK_MOADIFICATIONS = True   # variable


class LocalDevelopmentConfig(Config):  # inheriting the config class
    # database configuration
    SQLALCHEMY_DATABASE_URI = "sqlite:///reservepark.sqlite3"
    DEBUG = True   # overriding the variable DEBUG

    # security configurations
    SECRET_KEY="this-is-secretkey"  # hashes user credentials in sessions
    SECURITY_PASSWORD_HASH="bcrypt"  # bcrypt is the mechanism for encrypting or hashing password
    SECURITY_PASSWORD_SALT="this-is-password-salt" # helps in encrypting / hashing the password  || works as a key for hashing password
    WTF_CSRF_ENABLED= False  # related to the forms info that it is coming from the same application form
    SECURITY_TOKEN_AUTHENTICATION_HEADER = "authentication-token"  # it is a key for authentication token in postman
    
    # Google Chat Webhook Configuration
    GOOGLE_CHAT_WEBHOOK_URL = "https://chat.googleapis.com/v1/spaces/AAQA-C5sZ_c/messages?key=AIzaSyDdI0hCZtE6vySjMm-WEfRq3CPzqKqqsHI&token=7OvclJ0BYVAFz47Ts0gwPpi9BWXpUiG92gPEP5BsvDE"
    
    # Daily Reminder Configuration
    DAILY_REMINDER_HOUR = 18  # 6 PM
    DAILY_REMINDER_MINUTE = 0
    
    # Days to check for inactivity (send reminder if user hasn't booked in X days)
    INACTIVITY_DAYS_THRESHOLD = 2