"""Publish a verified, complete edition from the manifest on main."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from urllib.parse import unquote, urlsplit

def gh(*args):
    return subprocess.check_output(['gh',*args], text=True).strip()

def version(tag):
    if not re.fullmatch(r'v\d+\.\d+(?:\.\d+)?',tag):
        raise ValueError(f'Versión no estable: {tag}')
    parts=list(map(int,tag[1:].split('.')))
    return tuple(parts+[0]*(3-len(parts)))

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def publish(tmp):
    project=os.environ['GITHUB_REPOSITORY']
    manifest=json.loads(Path('descargas/catalogo.json').read_text())
    if manifest['repository']!=project or os.environ['GITHUB_REF']!='refs/heads/main':
        raise ValueError('Revisa el repositorio y la rama')
    record=max(manifest['releases'],key=lambda r:version(r['tag_name']))
    tag=record.get('release_tag',record['tag_name'])
    if version(tag)!=version(record['tag_name']):
        raise ValueError('Las versiones de GitHub y del catálogo no coinciden')
    repo=project.split('/')[1]
    title={'creaciones':'Creaciones Catálogo','PY':'Python Ivory37','ivory37-iptv':'Ivory37 IPTV','ivory37-terminal':'Termux Ivory37'}[repo]
    releases=json.loads(gh('api',f'repos/{project}/releases?per_page=100'))
    for release in releases:
        if release['draft'] or release['prerelease']:continue
        if version(release['tag_name'])>version(tag):
            raise ValueError('Ya existe una publicación posterior')
    current=next((x for x in releases if x['tag_name']==tag),None)
    existing={a['name']:a for a in current['assets']} if current else {}
    files={}
    hashes={}
    formats=set()
    for asset in record['assets']:
        path=unquote(urlsplit(asset['browser_download_url']).path)
        name=Path(path).name
        ext=Path(name).suffix.lower()
        if ext not in ('.apk','.exe','.deb','.rpm','.appimage'):continue
        formats.add(ext)
        prefix='/'+project+'/raw/refs/heads/main/'
        source=Path(path[len(prefix):]) if path.startswith(prefix) else Path('descargas')/name
        if source.is_file() and source.resolve().is_relative_to(Path.cwd()):
            if repo=='PY' and ext=='.exe':
                name=f'ivory37-python-{tag[1:]}-x64.exe'
            dest=tmp/name
            shutil.copyfile(source,dest)
            hashes[name]=digest(dest)
            files[name]=dest
        elif name in existing and existing[name].get('digest','').startswith('sha256:'):
            hashes[name]=existing[name]['digest'][7:]
        else:
            raise ValueError('Falta el paquete '+name)
    if len(formats)!=5:raise ValueError('Faltan plataformas')
    sums=tmp/'SHA256SUMS'
    sums.write_text(''.join(f'{v}  {k}\n' for k,v in sorted(hashes.items())))
    files[sums.name]=sums
    hashes[sums.name]=digest(sums)
    if not current:
        gh('release','create',tag,'--draft','--target',os.environ['GITHUB_SHA'],'--title',title+' '+tag,'--notes',record['body'])
    for name,file in files.items():
        if name in existing:
            if existing[name].get('digest')!='sha256:'+hashes[name]:
                raise ValueError('El paquete publicado es diferente. Incrementa la versión.')
        else:
            gh('release','upload',tag,str(file))
    data=json.loads(gh('release','view',tag,'--json','assets,body'))
    uploaded={a['name']:a for a in data['assets']}
    for name,checksum in hashes.items():
        if uploaded[name].get('digest')!='sha256:'+checksum:raise ValueError('SHA-256 inesperado para '+name)
    labels={'.exe':'Windows EXE','.apk':'Android APK','.deb':'Linux DEB','.rpm':'Linux RPM','.appimage':'Linux AppImage','':'SHA-256'}
    links=' · '.join('['+labels[Path(name).suffix.lower()]+'](https://github.com/'+project+'/releases/download/'+tag+'/'+name+')' for name in hashes)
    notes=tmp/'notes.md'
    body=record['body']
    if repo=='ivory37-terminal' and current and not current['draft']:
        body+='\n\n'+data['body'].split('<!-- original -->')[-1].strip().removeprefix(body).strip()
    notes.write_text(links+'\n\n[Ver todas las plataformas](https://creaciones.widelemon6.chatgpt.site/?app='+repo+')\n\n<!-- original -->\n'+body)
    head=gh('api',f'repos/{project}/commits/main','--jq','.sha')
    if head!=os.environ['GITHUB_SHA']:raise ValueError('main ha cambiado. Repite con su versión actual.')
    gh('release','edit',tag,'--draft=false','--latest','--notes-file',str(notes))
    print(title,tag,'publicada con verificación SHA-256')

with tempfile.TemporaryDirectory() as folder:
    publish(Path(folder))
