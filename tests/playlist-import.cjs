// Run with: node tests/playlist-import.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(process.argv[2]||path.join(__dirname,'../index.html'),'utf8');
for(const [name,copy] of [['build.sh','cp index.html "$stage/assets/index.html"'],['build.ps1','Copy-Item "index.html" "$stage\\assets\\index.html" -Force']]){
 const builder=fs.readFileSync(path.join(__dirname,'../android',name),'utf8');
 assert.ok(builder.includes(copy),name+' must package the tested index.html');
}
const read=(start,end)=>{
 const from=source.indexOf(start),to=source.indexOf(end,from+1);
 assert.ok(from>=0&&to>from);
 return source.slice(from,to);
};
const {fetchPlaylist,parse}=vm.runInNewContext(
 read('function parse(s','async function fetchPlaylist')+
 read('async function fetchPlaylist','id(\'importer\').addEventListener')+
 '\n({fetchPlaylist,parse})',
 {URL,URLSearchParams,AbortController,setTimeout,clearTimeout,Error,TypeError}
);
(async()=>{const url='http://example.test/old/a.m3u',end='https://example.test/new/a.m3u',body='#EXTM3U\n#EXTINF:-1,Demo\nclip.m3u8\n',phone={protocol:'https:',hostname:'appassets.androidplatform.net'};
const browser=async target=>{if(target===url)throw new TypeError('mixed content blocked');assert.equal(target,'/api?'+new URLSearchParams({u:url}));return {ok:true,headers:new Headers({'X-Ivory-Playlist-Url':end}),text:async()=>body};};
await assert.rejects(browser(url),TypeError);const a=await fetchPlaylist(url,browser,phone);assert.equal(parse(a.text,a.url,'Demo')[0].url,'https://example.test/new/clip.m3u8');
for(const platform of [{protocol:'ivory:',hostname:'iptv'},{protocol:'https:',hostname:'example.test'}]){const a=await fetchPlaylist(url,async target=>{assert.equal(target,url);return {ok:true,url:end,text:async()=>body}},platform);assert.equal(a.url,end)}
await assert.rejects(fetchPlaylist(url,async()=>({ok:false,status:404}),phone),/HTTP 404/);console.log('Android virtual-origin import and redirect base, desktop/web direct fetch, HTTP errors: PASS');
})().catch(err=>{console.error(err);process.exit(1)});
