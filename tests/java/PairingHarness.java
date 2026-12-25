package com.ivory37.iptv;
import java.io.FileInputStream;
import java.net.InetAddress;
/** Arranca el servidor de emparejamiento fuera de Android y muestra lo que recibe. */
public class PairingHarness {
    public static void main(String[] args) throws Exception {
        java.io.PrintStream out = new java.io.PrintStream(System.out, true, "UTF-8");
        java.util.concurrent.CountDownLatch done = new java.util.concurrent.CountDownLatch(1);
        Pairing pairing = new Pairing(name -> new FileInputStream("android/assets/" + name), json -> { out.println("RECIBIDO " + json); done.countDown(); });
        System.out.println("URL " + pairing.start(InetAddress.getByName("127.0.0.1")));
        done.await(40, java.util.concurrent.TimeUnit.SECONDS);
    }
}
