# this file is used to store all auxilliary functions that does not havce any connetion to backend, Vue
from jinja2 import Template
from flask import current_app
import requests

def roles_list(roles):   # if we write ' "admin" in current_user.roles', it would return objects and we need string to compare 
    role_list= []
    for role in roles:
        role_list.append(role.name)
    return role_list 

def format_report(html_template, data): # takes a template file and data to fill in the template || data is in the form of dictionary
    with open(html_template) as file:
        template = Template(file.read())
    return template.render(data=data) # template filled with data


def send_google_chat_message(text):
    """Send a plain-text message to the configured Google Chat webhook."""
    if not text:
        return False
    
    webhook_url = current_app.config.get('GOOGLE_CHAT_WEBHOOK_URL', '')
    placeholder_tokens = ("YOUR_SPACE", "YOUR_KEY", "YOUR_TOKEN")
    if not webhook_url or any(token in webhook_url for token in placeholder_tokens):
        current_app.logger.debug("Google Chat webhook URL missing or still a placeholder; skipping message.")
        return False
    
    try:
        response = requests.post(
            webhook_url,
            headers={"Content-Type": "application/json"},
            json={"text": text}
        )
        response.raise_for_status()
        return True
    except requests.RequestException as exc:
        current_app.logger.warning(f"Failed to send Google Chat message: {exc}")
        return False
