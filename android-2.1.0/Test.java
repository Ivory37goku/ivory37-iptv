package com.ivory37.tvapp;
import java.util.Arrays;
import java.security.GeneralSecurityException;
public class Test {
 public static void main(String[] args)throws Exception{
 byte[] d="Música • 工V龱尺ㄚ㇌7".getBytes("UTF-8");
 char[] pw="test only 123456".toCharArray();
 byte[] a=Vault.process(true,d,pw);
 if(!Arrays.equals(d,Vault.process(false,a,pw)))throw new Error();
 try{Vault.process(false,a,"wrong".toCharArray());throw new Error();}catch(GeneralSecurityException good){}
 a[45]^=1;try{Vault.process(false,a,pw);throw new Error();}catch(GeneralSecurityException good){}
 System.out.println("Transferencia: OK");
 if(Studio.parse("01:02:03")!=3723000L||Studio.parse("43:55")!=2635000L||Studio.version("v2.0.3")>=Studio.version("2.1.0")||Studio.version("2.1.1")<=Studio.version("2.1.0"))throw new Error();
 System.out.println("Tiempo y versiones: OK");
 }}
