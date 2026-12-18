const fs=require('node:fs');
const path=require('node:path');
const out=path.join(__dirname,'ui');
fs.rmSync(out,{force:true,recursive:true});
fs.cpSync(path.join(__dirname,'..','docs'),out,{recursive:true});
fs.appendFileSync(path.join(out,'style.css'),'\n#install,#catalogInstall{display:none!important}\n');
