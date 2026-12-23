import urllib.request
import urllib.parse
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler

PORT = 37370

class IPTVProxyHandler(BaseHTTPRequestHandler):
    def do_OPTIONS(self):
        self.send_response(200)
        self._send_cors_headers()
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path != "/proxy":
            self.send_error(404, "Usa /proxy?url=...")
            return

        query = urllib.parse.parse_qs(parsed.query)
        target_url = query.get("url", [None])[0]
        if not target_url:
            self.send_error(400, "Falta el parametro url")
            return

        try:
            req = urllib.request.Request(
                target_url,
                headers={"User-Agent": "IPTVSmartersPlayer", "Accept": "*/*"}
            )
            with urllib.request.urlopen(req, timeout=15) as resp:
                content_type = resp.headers.get("Content-Type", "application/octet-stream")
                status = resp.getcode()
                final_url = resp.geturl()

                if "mpegurl" in content_type.lower() or target_url.split("?")[0].endswith((".m3u", ".m3u8")):
                    raw_text = resp.read().decode("utf-8", errors="replace")
                    rewritten = self._rewrite_m3u(raw_text, final_url)
                    data = rewritten.encode("utf-8")
                    self.send_response(status)
                    self._send_cors_headers()
                    self.send_header("Content-Type", "application/vnd.apple.mpegurl; charset=utf-8")
                    self.send_header("Content-Length", str(len(data)))
                    self.end_headers()
                    self.wfile.write(data)
                else:
                    self.send_response(status)
                    self._send_cors_headers()
                    self.send_header("Content-Type", content_type)
                    self.end_headers()
                    while True:
                        chunk = resp.read(65536)
                        if not chunk:
                            break
                        self.wfile.write(chunk)
        except Exception as e:
            self.send_response(502)
            self._send_cors_headers()
            self.end_headers()
            self.wfile.write(f"Error proxy: {str(e)}".encode("utf-8"))

    def _rewrite_m3u(self, text, base_url):
        lines = text.splitlines()
        out = []
        proxy_prefix = f"http://127.0.0.1:{PORT}/proxy?url="
        for line in lines:
            stripped = line.strip()
            if stripped and not stripped.startswith("#"):
                abs_url = urllib.parse.urljoin(base_url, stripped)
                encoded = urllib.parse.quote(abs_url, safe="")
                out.append(proxy_prefix + encoded)
            else:
                out.append(line)
        return "\n".join(out)

    def _send_cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")

if __name__ == "__main__":
    # CORS abierto para el reproductor local. No exponer este proxy en 0.0.0.0.
    server = ThreadingHTTPServer(("127.0.0.1", PORT), IPTVProxyHandler)
    print(f"Proxy IPTV activo en http://127.0.0.1:{PORT}")
    server.serve_forever()
