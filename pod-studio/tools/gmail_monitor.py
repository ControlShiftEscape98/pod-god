import os
import base64
import json
from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build
from dotenv import load_dotenv
import warnings
import paths

# Suppress Python 3.9 deprecation warnings from Google SDKs
warnings.filterwarnings("ignore", category=FutureWarning, module="google.api_core")
warnings.filterwarnings("ignore", category=FutureWarning, module="google.auth")

load_dotenv()

# If modifying these SCOPES, delete the file token.json.
SCOPES = ['https://www.googleapis.com/auth/gmail.readonly']

def get_gmail_service():
    creds = None
    config_dir = paths.get_config_dir()
    token_path = config_dir / 'token.json'
    cred_path = config_dir / 'gmail_credentials.json'

    if token_path.exists():
        creds = Credentials.from_authorized_user_file(str(token_path), SCOPES)
    
    # If there are no (valid) credentials available, let the user log in.
    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            if not cred_path.exists():
                # Check root as well for credentials if not found in config_dir
                alt_cred_path = paths.get_project_root() / 'gmail_credentials.json'
                if alt_cred_path.exists():
                    cred_path = alt_cred_path
                else:
                    print(f"Error: {cred_path} not found. Please provide your Google Cloud credentials file.")
                    return None
            
            flow = InstalledAppFlow.from_client_secrets_file(str(cred_path), SCOPES)
            creds = flow.run_local_server(port=0)
        
        # Save the credentials for the next run
        with open(token_path, 'w') as token:
            token.write(creds.to_json())

    return build('gmail', 'v1', credentials=creds)

def monitor_etsy_emails(service):
    if not service:
        return

    print("Checking for new Etsy notifications...")
    # Search for emails from Etsy
    query = "from:etsy.com OR subject:Etsy"
    results = service.users().messages().list(userId='me', q=query, maxResults=5).execute()
    messages = results.get('messages', [])

    if not messages:
        print("No new Etsy notifications found.")
        return

    notifications = []
    for message in messages:
        msg = service.users().messages().get(userId='me', id=message['id']).execute()
        
        # Extract snippet and subject
        snippet = msg.get('snippet', '')
        payload = msg.get('payload', {})
        headers = payload.get('headers', [])
        subject = next((h['value'] for h in headers if h['name'] == 'Subject'), 'No Subject')
        date = next((h['value'] for h in headers if h['name'] == 'Date'), 'Unknown Date')

        notifications.append({
            "id": message['id'],
            "subject": subject,
            "snippet": snippet,
            "date": date
        })
        
    return notifications

if __name__ == "__main__":
    service = get_gmail_service()
    if service:
        notifications = monitor_etsy_emails(service)
        if notifications:
            print(f"Found {len(notifications)} recent Etsy emails:")
            for n in notifications:
                print(f"- [{n['date']}] {n['subject']}")
                print(f"  {n['snippet']}...")
                print("-" * 20)
