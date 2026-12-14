// Desktop package with an embedded, read-only copy of the app.
package main

import (
	"embed"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"runtime"
	"strings"
	"sync/atomic"
	"time"
)

//go:embed all:ui
var assets embed.FS
var port string

func open(url string) {
	if os.Getenv("IVORY_HEADLESS") == "1" {
		return
	}
	if runtime.GOOS == "windows" {
		exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", url).Start()
	} else {
		exec.Command("xdg-open", url).Start()
	}
}
func main() {
	addr := "127.0.0.1:" + port
	url := "http://" + addr + "/"
	ln, err := net.Listen("tcp", addr)
	if err != nil {
		client := http.Client{Timeout: time.Second}
		if r, e := client.Get(url + "ivory-live"); e == nil && r.Header.Get("Ivory-App") == port {
			open(url)
			return
		}
		fmt.Println("Puerto ocupado", port)
		return
	}
	root, _ := fs.Sub(assets, "ui")
	files := http.FileServer(http.FS(root))
	var last atomic.Int64
	last.Store(time.Now().Unix())
	mux := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != addr || r.Method != "GET" && r.Method != "HEAD" {
			http.Error(w, "Forbidden", 403)
			return
		}
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Cache-Control", "no-cache")
		if r.URL.Path == "/ivory-live" {
			w.Header().Set("Ivory-App", port)
			last.Store(time.Now().Unix())
			w.WriteHeader(204)
			return
		}
		if r.URL.Path == "/" || r.URL.Path == "/index.html" {
			data, _ := assets.ReadFile("ui/index.html")
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			fmt.Fprint(w, strings.Replace(string(data), "</html>", "<script src='/ivory-live.js'></script></html>", 1))
			return
		}
		if r.URL.Path == "/ivory-live.js" {
			w.Header().Set("Content-Type", "application/javascript")
			fmt.Fprint(w, "setInterval(()=>fetch('/ivory-live').catch(()=>{}),30000)")
			return
		}
		files.ServeHTTP(w, r)
	})
	server := http.Server{Handler: mux, ReadHeaderTimeout: 10 * time.Second}
	go func() {
		for range time.Tick(time.Minute) {
			if time.Now().Unix()-last.Load() > 600 {
				server.Close()
				return
			}
		}
	}()
	fmt.Println(url)
	open(url)
	server.Serve(ln)
}
