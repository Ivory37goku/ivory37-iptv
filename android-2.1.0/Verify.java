import org.jf.dexlib2.*;import org.jf.dexlib2.iface.*;import org.jf.dexlib2.iface.instruction.*;import java.util.*;
public class Verify{
 public static void main(String[] args)throws Exception{
 Set<String> calls=new HashSet<>(),defs=new HashSet<>();
 for(String f:new String[]{"patched.dex","out/classes.dex"}){
 for(ClassDef c:DexFileFactory.loadDexFile(f,Opcodes.forApi(28)).getClasses())for(Method m:c.getMethods()){
 if(c.getType().equals("Lcom/ivory37/tvapp/Studio;"))defs.add(m.toString());
 if(m.getImplementation()==null||!f.equals("patched.dex"))continue;
 for(Instruction i:m.getImplementation().getInstructions())if(i instanceof ReferenceInstruction){
 String r=((ReferenceInstruction)i).getReference().toString();
 if(r.startsWith("Lcom/ivory37/tvapp/Studio;->"))calls.add(r);
 }
 }}
 System.out.println(calls);if(calls.size()!=6||!defs.containsAll(calls))throw new Error();
 }
}
