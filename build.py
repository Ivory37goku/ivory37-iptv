import re,base64,pathlib
def read(p):return pathlib.Path(p).read_text()
s=read('index.html')
icons={k:read('node_modules/lucide-static/icons/'+k+'.svg').split('-->')[-1].strip() for k in 'home tv heart film clapperboard settings-2 plus list-video play pause volume-2 volume-x maximize search skip-forward skip-back x trash-2 radio mountain waves orbit sunset moon trees history download key-round eye eye-off log-out'.split()}
scripts=['core.js','extra.js','library.js','guide.js','player.js','tools.js']
import json
s=s.replace('ICONS',json.dumps(icons))
from shutil import copyfile

docs=pathlib.Path('docs')
docs.mkdir(exist_ok=True)
for f in ['logo.png','sky.png','name.otf','manrope.woff2','style.css','features.css',*scripts,'sw.js','manifest.webmanifest','hls.min.js','mpegts.min.js']:
 copyfile(f,docs/f)
(docs/'characters').mkdir(exist_ok=True)
for character in ['goku','vegeta','gohan']:
 copyfile(f'assets/characters/{character}.webp',docs/f'characters/{character}.webp')
for size in [192,512]:
 copyfile(f'branding/{size}.png',docs/f'{size}.png')
(docs/'index.html').write_text(s)
s=s.replace('<link rel="stylesheet" href="style.css">','<style>'+read('style.css')+'</style>').replace('<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="192.png">','')
s=s.replace('<link rel="stylesheet" href="features.css">','<style>'+read('features.css')+'</style>')
for f in scripts:
 s=s.replace(f'<script src="{f}"></script>','<script>'+read(f).replace("if('serviceWorker' in navigator","if(false").replace('</script','<\\/script')+'</script>')
for character in ['goku','vegeta','gohan']:
 s=s.replace(f'characters/{character}.webp','data:image/webp;base64,'+base64.b64encode(pathlib.Path(f'assets/characters/{character}.webp').read_bytes()).decode())
for p,m in [('logo.png','image/png'),('sky.png','image/png'),('name.otf','font/otf'),('manrope.woff2','font/woff2')]:
 s=s.replace(p,'data:'+m+';base64,'+base64.b64encode(pathlib.Path(p).read_bytes()).decode())
s=s.replace('<script src="hls.min.js"></script>','<script>'+read('hls.min.js').replace('</script','<\\/script')+'\n</script>')
s=s.replace('<script src="mpegts.min.js"></script>','<script>'+read('mpegts.min.js').replace('</script','<\\/script')+'\n</script>')
s+='<!--'+('\n'.join(read(p) for p in ['lucide-license.txt','hls-license.txt','manrope-license.txt','noto.txt'])).replace('--','- -')+'-->'
pathlib.Path('Ivory37.html').write_text(s)
