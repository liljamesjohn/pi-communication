import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import test from "node:test";

test("Pi installs, replaces, rolls back and removes isolated package sources", t => {
  const cwd = mkdtempSync(join(tmpdir(),"pi lifecycle "));
  t.after(() => rmSync(cwd,{recursive:true,force:true}));
  const repo = join(cwd,"test checkout");
  const agent = join(cwd,"agent");
  const env = {...process.env, PI_CODING_AGENT_DIR:agent, PI_OFFLINE:"1",
    GIT_CONFIG_GLOBAL:join(cwd,"gitconfig"), GIT_TERMINAL_PROMPT:"0"};
  const run = (cmd,args,dir=cwd) => execFileSync(cmd,args,{
    cwd:dir, env, encoding:"utf8", timeout:60000, stdio:"pipe"
  });
  const pi = (...args) => run("pi",args);
  const git = (...args) => run("git",args,repo);
  cpSync(new URL("../../src",import.meta.url),join(repo,"src"),{recursive:true});
  const manifest = JSON.parse(readFileSync(new URL("../../package.json",import.meta.url)));
  assert.ok(manifest.files.includes("src"));
  delete manifest.devDependencies;
  const config = join(agent,"settings.json");
  const packages = () => existsSync(config) ? JSON.parse(readFileSync(config)).packages ?? [] : [];
  git("init","-b","main");
  git("config","user.name","Fixture");
  git("config","user.email","fixture@example.invalid");
  const remote = "https://example.invalid/fixtures/package";
  git("config","--global","url."+pathToFileURL(repo).href+".insteadOf",remote);
  for (const version of ["0.0.1","0.0.2"]) {
    manifest.version = version;
    writeFileSync(join(repo,"package.json"),JSON.stringify(manifest));
    git("add","src","package.json");
    git("commit","-m","test: prepare fixture "+version);
    git("tag","v"+version);
  }
  // Probe actual command discovery without making an inference request.
  const probe = join(cwd,"probe.ts");
  const result = join(cwd,"loaded");
  writeFileSync(probe,`import {writeFileSync} from 'node:fs';
    export default function(pi) {
      pi.registerCommand('probe', {async handler() {
        writeFileSync('loaded', String(pi.getCommands().some(c => c.name === 'communication')));
      }});
    }`);
  function loaded(expected, ...args) {
    rmSync(result,{force:true});
    pi("-e",probe,...args,"--no-session","-p","/probe");
    assert.equal(readFileSync(result,"utf8"),String(expected));
  }
  loaded(true,"-e",repo);
  pi("install",repo);
  loaded(true);
  assert.match(pi("list"),/test checkout/);
  pi("remove",repo);
  assert.deepEqual(packages(),[]);
  for (const v of ["0.0.1","0.0.2","0.0.1"]) {
    const source = "git:example.invalid/fixtures/package@v"+v;
    pi("install",source);
    assert.deepEqual(packages(),[source]);
    assert.ok(pi("list").includes(source));
    loaded(true);
    pi("remove",source);
    assert.deepEqual(packages(),[]);
  }
  loaded(false);
});
