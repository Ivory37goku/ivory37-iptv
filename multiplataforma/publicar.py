import os,hashlib,subprocess,json,shutil
from pathlib import Path
def gh(*args):
    return subprocess.check_output(['gh',*args],text=True).strip()
def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()
repo=os.environ['GITHUB_REPOSITORY']
app=json.loads(Path('app/package.json').read_text())
tag='v'+app['version']
out=Path('entrega')
android=json.loads(Path('app/android.json').read_text())
if android.get('release'):
    gh('release','download',android['release'],'-p',android['file'],'-D',str(out))
else:
    shutil.copyfile(Path('descargas')/android['file'],out/android['file'])
if sha(out/android['file'])!=android['sha256']:raise ValueError('Firma de archivo APK inesperada')
if repo.endswith('/PY'):
    shutil.copyfile(next(Path('python-ivory37/Windows').glob('*.exe')),out/'ivory37-python-2.0.0-x64.exe')
files=sorted(out.iterdir())
if sorted(p.suffix.lower() for p in files)!=['.apk','.appimage','.deb','.exe','.rpm']:raise ValueError(files)
if any(p.stat().st_size<30000000 for p in files if p.suffix.lower() in ['.rpm','.deb','.appimage'] or (p.suffix=='.exe' and not repo.endswith('/PY'))):raise ValueError('Paquete de escritorio incompleto')
sums=out/'SHA256SUMS'
sums.write_text(''.join(f'{sha(f)}  {f.name}\n' for f in files))
files.append(sums)
releases=json.loads(gh('api',f'repos/{repo}/releases?per_page=100'))
prev=next((x for x in releases if x['tag_name']==tag),None)
if prev and not prev['draft']:raise ValueError('Incrementa la versión publicada')
if not prev:
    gh('release','create',tag,'--target',os.environ['GITHUB_SHA'],'--draft','--title',app['build']['productName']+' '+tag,'--notes','Preparando instaladores')
gh('release','upload',tag,'--clobber',*map(str,files))
release=next(x for x in json.loads(gh('api',f'repos/{repo}/releases?per_page=100')) if x['tag_name']==tag)
assets={a['name']:a for a in release['assets']}
for f in files:
    if assets[f.name]['digest']!='sha256:'+sha(f):raise ValueError(f.name)
if gh('api',f'repos/{repo}/commits/main','--jq','.sha')!=os.environ['GITHUB_SHA']:raise ValueError('Cambió main')
# GitHub asigna a los borradores una ruta temporal untagged- que deja de existir.
from urllib.parse import quote
def download_link(file):
    return f'https://github.com/{repo}/releases/download/{quote(tag,safe="")}/{quote(file.name,safe="")}'
notes=Path('notes.md')
notes.write_text('Aplicaciones de escritorio con ventana propia, icono y recursos incluidos. No requieren abrir el navegador ni iniciar un servidor local.\n\n'+android['notes']+'\n\n'+'\n'.join('- ['+f.name+']('+download_link(f)+')' for f in files))
gh('release','edit',tag,'--draft=false','--latest','--notes-file',str(notes))
