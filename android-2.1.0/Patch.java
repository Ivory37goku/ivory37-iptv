import java.util.*;
import org.jf.dexlib2.*;
import org.jf.dexlib2.iface.*;
import org.jf.dexlib2.iface.instruction.*;
import org.jf.dexlib2.immutable.*;
import org.jf.dexlib2.immutable.reference.*;
import org.jf.dexlib2.builder.*;
import org.jf.dexlib2.builder.instruction.*;
public class Patch {
 static final String KIT="Lcom/ivory37/tvapp/Studio;",OBJ="Ljava/lang/Object;",ACT="Landroid/app/Activity;",INTENT="Landroid/content/Intent;";
 static BuilderInstruction3rc hook(String name,String arg,int reg){return new BuilderInstruction3rc(Opcode.INVOKE_STATIC_RANGE,reg,1,new ImmutableMethodReference(KIT,name,Arrays.asList(arg),"V"));}
 public static void main(String[] args)throws Exception{
  Opcodes op=Opcodes.forApi(28);
  DexFile dex=DexFileFactory.loadDexFile("classes3.dex",op);
  List<ClassDef> classes=new ArrayList<>();int changes=0;
  for(ClassDef c:dex.getClasses()){
   String t=c.getType();
   if(t.equals("Lcom/elburlon/iptv/BuildConfig;")){
    List<Field> fields=new ArrayList<>();
    for(Field f:c.getFields()){
     org.jf.dexlib2.iface.value.EncodedValue v=f.getInitialValue();
     switch(f.getName()){
     case "VERSION_NAME": v=new org.jf.dexlib2.immutable.value.ImmutableStringEncodedValue("2.1.0");break;
     case "VERSION_CODE": v=new org.jf.dexlib2.immutable.value.ImmutableIntEncodedValue(210);break;
     case "APPLICATION_ID": v=new org.jf.dexlib2.immutable.value.ImmutableStringEncodedValue("com.ivory37.tvapp");break;
     }
     fields.add(new ImmutableField(t,f.getName(),f.getType(),f.getAccessFlags(),v,f.getAnnotations(),f.getHiddenApiRestrictions()));
    }
    classes.add(new ImmutableClassDef(t,c.getAccessFlags(),c.getSuperclass(),c.getInterfaces(),c.getSourceFile(),c.getAnnotations(),fields,c.getMethods()));continue;
   }
   boolean main=t.endsWith("/MainActivity;"), kt=t.endsWith("/MainActivityKt;"), pv=t.endsWith("/MainActivityKt$PlayerDialog$21$3;");
   if(!main&&!kt&&!pv){classes.add(c);continue;}
   List<Method> methods=new ArrayList<>();
   for(Method m:c.getMethods()){
    String n=m.getName();
    if(!(main&&n.equals("onCreate")||kt&&(n.equals("PlayerDialog")||n.equals("GlobalSearchDialog"))||pv&&n.equals("invoke$lambda$55$lambda$2$lambda$1"))){methods.add(m);continue;}
    MutableMethodImplementation b=new MutableMethodImplementation(m.getImplementation());
    int last=b.getInstructions().size()-1;
    if(main){if(last!=25)throw new Error();b.addInstruction(last,hook("home",ACT,5));}
    else if(pv){if(last!=18)throw new Error();b.addInstruction(last,hook("player","Landroid/view/View;",0));}
    else if(n.equals("GlobalSearchDialog")){
     if(!((ReferenceInstruction)b.getInstructions().get(311)).getReference().toString().isEmpty())throw new Error();
     b.replaceInstruction(311,new BuilderInstruction35c(Opcode.INVOKE_STATIC,0,0,0,0,0,0,new ImmutableMethodReference(KIT,"query",Collections.emptyList(),"Ljava/lang/String;")));
     b.addInstruction(312,new BuilderInstruction11x(Opcode.MOVE_RESULT_OBJECT,9));
    }else{
     if(!((ReferenceInstruction)b.getInstructions().get(345)).getReference().toString().contains("->build"))throw new Error();
     b.addInstruction(345,hook("buffer",OBJ,8));
     int r=b.getRegisterCount(); for(CharSequence param:m.getParameterTypes())r-=param.toString().matches("J|D")?2:1;
     if(!m.getParameterTypes().get(0).toString().endsWith("/MediaItem;"))throw new Error();
     b.addInstruction(0,hook("item",OBJ,r));
    }
    changes++;methods.add(new ImmutableMethod(t,n,m.getParameters(),m.getReturnType(),m.getAccessFlags(),m.getAnnotations(),m.getHiddenApiRestrictions(),b));
   }
   if(main){
    MutableMethodImplementation b=new MutableMethodImplementation(4);
    List<String> pars=Arrays.asList("I","I",INTENT);
    b.addInstruction(new BuilderInstruction3rc(Opcode.INVOKE_SUPER_RANGE,0,4,new ImmutableMethodReference(c.getSuperclass(),"onActivityResult",pars,"V")));
    b.addInstruction(new BuilderInstruction3rc(Opcode.INVOKE_STATIC_RANGE,0,4,new ImmutableMethodReference(KIT,"result",Arrays.asList(ACT,"I","I",INTENT),"V")));
    b.addInstruction(new BuilderInstruction10x(Opcode.RETURN_VOID));
    List<ImmutableMethodParameter> p=new ArrayList<>();for(String a:pars)p.add(new ImmutableMethodParameter(a,null,null));
    methods.add(new ImmutableMethod(t,"onActivityResult",p,"V",1,null,null,b));
   }
   classes.add(new ImmutableClassDef(t,c.getAccessFlags(),c.getSuperclass(),c.getInterfaces(),c.getSourceFile(),c.getAnnotations(),c.getFields(),methods));
  }
  if(changes!=4)throw new Error("changes="+changes);
  DexFileFactory.writeDexFile("patched.dex",new ImmutableDexFile(op,classes));
 }
}
