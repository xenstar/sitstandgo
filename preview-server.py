"""Tiny static file server for previewing the StandFit UI in a browser.
Listens on port 8765, serves the current directory.
"""
import http.server
import socketserver
import sys
import os

PORT = 8765

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("127.0.0.1", PORT), Handler) as httpd:
        print(f"Serving on http://127.0.0.1:{PORT}", flush=True)
        httpd.serve_forever()
