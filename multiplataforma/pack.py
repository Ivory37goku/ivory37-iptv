"""Build the portable desktop editions from bundled assets."""
import os,sys,subprocess,shutil,tempfile,json
from pathlib import Path
src=Path(__file__).resolve().parent
def run(*a,**kw):subprocess.run(a,check=True,**kw)
slug,title,ver,port,source,icon,target=sys.argv[1:]
dest=Path(target).resolve()
dest.mkdir(parents=True,exist_ok=True)
prefix=dest/(slug+'-'+ver+'-x64')
with tempfile.TemporaryDirectory() as td:
 d=Path(td)
 ui=d/'ui'
 shutil.copytree(source,ui)
 shutil.copy(src/'main.go',d)
 for system,ext in [('linux',''),('windows','.exe')]:
  if slug=='ivory37-python' and ext:continue
  flags='-s -w -X main.port='+port+(' -H windowsgui' if ext else '')
  run('go','build','-trimpath','-ldflags',flags,'-o',str(prefix)+ext if ext else str(d/slug),'main.go',cwd=d,env={**os.environ,'GOOS':system,'GOARCH':'amd64','CGO_ENABLED':'0'})
 app=d/'AppDir'
 app.mkdir()
 shutil.copy(d/slug,app/'AppRun')
 shutil.copy(icon,app/(slug+'.png'))
 (app/'.DirIcon').symlink_to(slug+'.png')
 desktop=app/(slug+'.desktop')
 desktop.write_text(f'[Desktop Entry]\nType=Application\nName={title}\nExec={slug}\nIcon={slug}\nTerminal=false\nCategories=Utility;\n')
 squash=d/'payload'
 run('mksquashfs',app,squash,'-noappend','-all-root','-processors','2','-quiet','-no-progress')
 image=Path(str(prefix)+'.AppImage')
 image.write_bytes(Path(os.environ['APPIMAGE_RUNTIME']).read_bytes()+squash.read_bytes())
 image.chmod(0o755)
 contents=[{'src':str(f),'dst':p} for f,p in [(d/slug,'/usr/bin/'+slug),(app/(slug+'.png'),'/usr/share/pixmaps/'+slug+'.png'),(desktop,'/usr/share/applications/'+desktop.name)]]
 config=dict(name=slug,arch='amd64',platform='linux',version=ver,maintainer='Ivory37 <188517781+Ivory37goku@users.noreply.github.com>',description=title+' · Edición local para navegador moderno',depends=['xdg-utils'],contents=contents)
 (d/'nfpm.yaml').write_text(json.dumps(config))
 for ext in ['deb','rpm']:run('nfpm','pkg','-f',d/'nfpm.yaml','-p',ext,'-t',str(prefix)+'.'+ext)
