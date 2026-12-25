package com.ivory37.iptv;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.spec.MGF1ParameterSpec;
import java.util.*;
import javax.crypto.Cipher;
import javax.crypto.spec.*;

/**
 * Formulario local para enviar una lista desde el móvil. Sirve un único enlace secreto durante cinco minutos.
 * El móvil cifra los datos con la clave pública de esta sesión, porque la red local no usa HTTPS.
 */
final class Pairing {
    interface Assets { InputStream open(String name) throws IOException; }
    interface Listener { void received(String json); }
    private static final int LIFETIME = 5 * 60000, MAX_BODY = 32768, MAX_FAILURES = 5;
    private final Assets assets;
    private final Listener listener;
    private final KeyPair keys;
    private final String token;
    private volatile ServerSocket server;

    Pairing(Assets assets, Listener listener) throws GeneralSecurityException {
        this.assets = assets;
        this.listener = listener;
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        keys = generator.generateKeyPair();
        byte[] secret = new byte[16];
        new SecureRandom().nextBytes(secret);
        token = hex(secret);
    }
    String start() throws IOException { return start(localAddress()); }
    String start(InetAddress address) throws IOException {
        ServerSocket socket = server = new ServerSocket(0, 8, address);
        long deadline = System.nanoTime() + LIFETIME * 1000000L;
        Thread worker = new Thread(() -> serve(socket, deadline), "pairing");
        worker.setDaemon(true);
        worker.start();
        return "http://" + address.getHostAddress() + ":" + socket.getLocalPort() + "/" + token;
    }
    void stop() {
        ServerSocket socket = server;
        server = null;
        if (socket != null) try { socket.close(); } catch (IOException ignored) {}
    }

    private void serve(ServerSocket socket, long deadline) {
        int failures = 0;
        while (server == socket && failures < MAX_FAILURES) {
            long left = (deadline - System.nanoTime()) / 1000000L;
            if (left <= 0) break;
            try {
                socket.setSoTimeout((int) left);
                try (Socket client = socket.accept()) {
                    client.setSoTimeout(4000);
                    String json = handle(client);
                    if (json != null) { stop(); listener.received(json); return; }
                }
            } catch (GeneralSecurityException | IllegalArgumentException error) { failures++; }
            catch (IOException ignored) {}
        }
        stop();
    }
    /** Devuelve los datos descifrados, o null si la petición solo pedía la página. */
    private String handle(Socket client) throws IOException, GeneralSecurityException {
        InputStream in = new BufferedInputStream(client.getInputStream());
        OutputStream out = client.getOutputStream();
        String[] request = line(in).split(" ");
        int length = 0;
        for (int i = 0; i < 100; i++) {
            String header = line(in);
            if (header.isEmpty()) break;
            if (header.toLowerCase(Locale.ROOT).startsWith("content-length:"))
                try { length = Integer.parseInt(header.substring(15).trim()); } catch (NumberFormatException error) { length = -1; }
        }
        String path = request.length > 1 ? request[1] : "";
        if (!path.equals("/" + token) && !path.startsWith("/" + token + "/")) { reply(out, 404, "text/plain", new byte[0]); return null; }
        String name = path.substring(token.length() + 1);
        if (request[0].equals("GET")) {
            if (name.isEmpty()) {
                String page = new String(all(assets.open("pair.html")), StandardCharsets.UTF_8)
                    .replace("{{TOKEN}}", token).replace("{{KEY}}", hex(keys.getPublic().getEncoded()));
                reply(out, 200, "text/html; charset=utf-8", page.getBytes(StandardCharsets.UTF_8));
            } else if (name.equals("/pair.js") || name.equals("/forge.min.js")) reply(out, 200, "text/javascript; charset=utf-8", all(assets.open(name.substring(1))));
            else reply(out, 404, "text/plain", new byte[0]);
            return null;
        }
        if (!request[0].equals("POST") || !name.isEmpty() || length <= 0 || length > MAX_BODY) { reply(out, 400, "text/plain", new byte[0]); return null; }
        byte[] body = new byte[length];
        for (int read = 0, n; read < length; read += n) if ((n = in.read(body, read, length - read)) < 0) throw new EOFException();
        try {
            String json = decrypt(new String(body, StandardCharsets.US_ASCII));
            reply(out, 200, "text/plain", new byte[0]);
            return json;
        } catch (GeneralSecurityException | IllegalArgumentException error) { reply(out, 400, "text/plain", new byte[0]); throw error; }
    }
    private String decrypt(String envelope) throws GeneralSecurityException {
        String[] parts = envelope.trim().split("\\.");
        if (parts.length != 3) throw new IllegalArgumentException();
        Cipher rsa = Cipher.getInstance("RSA/ECB/OAEPPadding");
        rsa.init(Cipher.DECRYPT_MODE, keys.getPrivate(), new OAEPParameterSpec("SHA-256", "MGF1", MGF1ParameterSpec.SHA256, PSource.PSpecified.DEFAULT));
        Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
        aes.init(Cipher.DECRYPT_MODE, new SecretKeySpec(rsa.doFinal(bytes(parts[0])), "AES"), new GCMParameterSpec(128, bytes(parts[1])));
        return new String(aes.doFinal(bytes(parts[2])), StandardCharsets.UTF_8);
    }

    private static void reply(OutputStream out, int code, String type, byte[] body) throws IOException {
        out.write(("HTTP/1.1 " + code + " " + (code == 200 ? "OK" : "Error") + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.length
            + "\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'"
            + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        out.write(body);
        out.flush();
    }
    private static String line(InputStream in) throws IOException {
        StringBuilder text = new StringBuilder();
        for (int c; (c = in.read()) != '\n'; ) {
            if (c < 0) throw new EOFException();
            if (c != '\r') text.append((char) c);
            if (text.length() > 4096) throw new IOException("Cabecera demasiado larga");
        }
        return text.toString();
    }
    private static byte[] all(InputStream stream) throws IOException {
        try (InputStream in = stream) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[16384];
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
            return out.toByteArray();
        }
    }
    private static String hex(byte[] data) {
        StringBuilder text = new StringBuilder();
        for (byte b : data) text.append(Character.forDigit(b >> 4 & 15, 16)).append(Character.forDigit(b & 15, 16));
        return text.toString();
    }
    private static byte[] bytes(String text) {
        if (text.length() % 2 != 0 || !text.matches("[0-9a-f]+")) throw new IllegalArgumentException();
        byte[] data = new byte[text.length() / 2];
        for (int i = 0; i < data.length; i++) data[i] = (byte) Integer.parseInt(text.substring(i * 2, i * 2 + 2), 16);
        return data;
    }
    private static InetAddress localAddress() throws IOException {
        InetAddress found = null;
        for (NetworkInterface network : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (!network.isUp() || network.isLoopback()) continue;
            for (InetAddress address : Collections.list(network.getInetAddresses()))
                if (address instanceof Inet4Address && address.isSiteLocalAddress() && (found == null || network.getName().matches("(wlan|eth).*"))) found = address;
        }
        if (found == null) throw new IOException("Sin red local");
        return found;
    }
}
