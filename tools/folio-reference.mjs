// MoonBit allocates internal names across each package. New functions
// can therefore change the emitted JavaScript even when never invoked.
// Rebuild the historical matcher from its pinned sources in a temporary
// module. Keep the user's current packages and compiler products intact.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import assert from "node:assert/strict";

const root=fileURLToPath(new URL("../",import.meta.url));
const src=name=>path.join(root,name);
const sha=b=>createHash("sha256").update(b).digest("hex");
const verified=(file,digest)=>{
  const b=fs.readFileSync(src(file));
  assert.equal(sha(b),digest,file);
  return JSON.parse(b);
};
export function reference(){
  const base="tests/benchmark/folio-";
  const slips=verified(base+"slips-lock.json","8e4f5d079a6e839b17b1469860346824544c7c4ec952803d88ba177522a7fddc");
  const column=verified(base+"column-lock.json",slips.parent);
  const qa=src("qa");
  assert(fs.lstatSync(qa).isDirectory()&&fs.lstatSync(src("dist")).isDirectory());
  const space=fs.mkdtempSync(path.join(qa,"reference-"));
  const copy=name=>{
    assert(!path.isAbsolute(name)&&!name.split("/").includes(".."));
    const target=path.join(space,name);
    assert(fs.lstatSync(src(name)).isFile(),name);
    fs.mkdirSync(path.dirname(target),{recursive:true});
    if(!fs.existsSync(target))fs.copyFileSync(src(name),target,fs.constants.COPYFILE_EXCL);
  };
  const run=(command,args)=>{
    const task=spawnSync(command,args,{cwd:space,windowsHide:true,stdio:"inherit"});
    if(task.error)throw task.error;
    assert.equal(task.status,0,args.join(" "));
  };
  try{
    for(const file of ["moon.mod","README.mbt.md","qa/PageFerry-Proof.html","dist/PageFerry-Desk.html",
      base+"column-lock.json",base+"press-lock.json"])copy(file);
    for(const dir of ["","inspection/","bridge/inspection/","bridge/proofread/","proofread/","citation/","bridge/folio/"]){
      copy(dir+"moon.pkg");
      if(["","inspection/","bridge/inspection/"].includes(dir)){
        for(const name of fs.readdirSync(src(dir)))if(/^[\w-]+\.mbt$/.test(name)&&!name.endsWith("test.mbt"))copy(dir+name);
      }
    }
    for(const [name,hash] of Object.entries({...column.sources,...slips.sources})){
      assert.equal(sha(fs.readFileSync(src(name))),hash,name);
      if(name.endsWith(".mbt"))copy(name);
    }
    for(const name of fs.readdirSync(src("web")))if(/^[-\w]+\.(?:js|css|html)$/.test(name))copy("web/"+name);
    for(const name of ["","-paper","-register","-reply","-correspondence","-slips","-field-notes"])copy("tools/folio"+name+".mjs");
    run("moon",["build","--target","js","--release"]);
    for(const [name,args]of [["",[]],["-reply",[]],["-reply",["--check"]],["-slips",[]],["-slips",["--check"]]]){
      run(process.execPath,["tools/folio"+name+".mjs",...args]);
    }
    for(const [dir,digest]of [["qa",column.qa],["dist",slips.dist]]){
      const file=dir+"/PageFerry-Folio.html";
      const buf=fs.readFileSync(path.join(space,file));
      assert.equal(sha(buf),digest);
      if(fs.existsSync(src(file)))assert(fs.lstatSync(src(file)).isFile(),file);
      fs.writeFileSync(src(file),buf);
    }
  }finally{
    assert.equal(path.dirname(space),path.resolve(qa));
    assert.equal(fs.realpathSync(space),space);
    fs.rmSync(space,{recursive:true,maxRetries:3,retryDelay:250});
  }
}
