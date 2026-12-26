from pathlib import Path
import struct,zipfile
z=zipfile.ZipFile('base.apk')
d=bytearray(z.read('AndroidManifest.xml'))
get=lambda i:struct.unpack_from('<I',d,i)[0]
def put(i,x):struct.pack_into('<I',d,i,x)
def word(i,x):struct.pack_into('<H',d,i,x)
def u(s):return s.encode('utf-16le')
start=8+get(28)
names=[]
for i in range(get(16)):
 p=start+get(36+i*4)
 n=struct.unpack_from('<H',d,p)[0]
 s=d[p+2:p+2+2*n].decode('utf-16le')
 names.append(s)
 if s=='2.0.03':
  word(p,5);d[p+2:p+14]=u('2.1.0')+b'\0\0'
 if s=='compileSdkVersionCodename':
  idx=i
  new='supportsPictureInPicture'
  assert len(new)<=n
  word(p,len(new));d[p+2:p+2+n*2]=u(new).ljust(n*2,b'\0')
p=8+get(12)
assert get(p+8+idx*4)==0x01010573 or get(p+8+idx*4)==0x01010572
put(p+8+idx*4,0x010104f7)
p+=get(p+4)
added=False
while p<len(d):
 typ,h,size=struct.unpack_from('<HHI',d,p)
 if typ==0x102:
  tag=names[get(p+20)]
  offset,step,count=struct.unpack_from('<HHH',d,p+24)
  for j in range(count):
   q=p+16+offset+j*step
   attr=names[get(q+4)]
   if attr=='versionCode':put(q+16,210)
   if attr=='compileSdkVersionCodename':
    ns=get(q);del d[q:q+step];size-=step;put(p+4,size);word(p+28,count-1);break
  if tag=='activity' and not added:
   q=p+16+offset+step*count
   d[q:q]=struct.pack('<IIIHBBI',ns,idx,0xffffffff,8,0,18,0xffffffff)
   size+=20;put(p+4,size);word(p+28,count+1);added=True
 p+=size
assert added and get(4)==len(d)
Path('manifest.bin').write_bytes(d)
replace={'AndroidManifest.xml':d,'classes3.dex':Path('patched.dex').read_bytes()}
with zipfile.ZipFile('unsigned.apk','w') as w:
 for info in z.infolist():
  f=info.filename
  if f in ('META-INF/IVORY.SF','META-INF/IVORY.RSA','META-INF/MANIFEST.MF'):continue
  info.extra=b''
  data=z.read(info)
  w.writestr(info,replace.get(f,data))
 if Path('out/classes.dex').exists():w.write('out/classes.dex','classes6.dex',zipfile.ZIP_DEFLATED)
