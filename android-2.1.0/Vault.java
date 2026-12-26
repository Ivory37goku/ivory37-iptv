package com.ivory37.tvapp;
import java.security.*;
import javax.crypto.*;
import javax.crypto.spec.*;
import java.util.Arrays;
import java.nio.charset.StandardCharsets;
final class Vault {
 static byte[] process(boolean writing,byte[] data,char[] password)throws Exception{
  if(!writing&&(data.length<48||data[0]!='I'||data[1]!='V'||data[2]!='3'||data[3]!='7'))throw new IllegalArgumentException();
  byte[] head=new byte[32];
  if(writing){new SecureRandom().nextBytes(head);System.arraycopy("IV37".getBytes(StandardCharsets.US_ASCII),0,head,0,4);}
  else System.arraycopy(data,0,head,0,32);
  PBEKeySpec spec=new PBEKeySpec(password,Arrays.copyOfRange(head,4,20),310000,256);
  try{
   byte[] key=SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
   Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
   c.init(writing?Cipher.ENCRYPT_MODE:Cipher.DECRYPT_MODE,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,head,20,12));
   Arrays.fill(key,(byte)0);c.updateAAD(head);
   if(!writing)return c.doFinal(data,32,data.length-32);
   byte[] enc=c.doFinal(data),out=Arrays.copyOf(head,32+enc.length);
   System.arraycopy(enc,0,out,32,enc.length);return out;
  }finally{spec.clearPassword();}
 }
}
