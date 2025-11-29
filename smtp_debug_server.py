#!/usr/bin/env python
# Simple SMTP Debug Server for testing
import smtpd
import asyncore

class DebuggingSMTPServer(smtpd.SMTPServer):
    def process_message(self, peer, mailfrom, rcpttos, data, **kwargs):
        print(f'\n=== New Email ===')
        print(f'From: {mailfrom}')
        print(f'To: {rcpttos}')
        print(f'Data:\n{data.decode()}')
        print(f'=== End Email ===\n')
        return

if __name__ == '__main__':
    print('Starting SMTP Debug Server on localhost:1025...')
    server = DebuggingSMTPServer(('localhost', 1025), None)
    asyncore.loop()
