// Run the original CommonJS fixtures in an isolated package scope. No repo changes.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{execFileSync}=require('node:child_process')
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pelab-v5-'))
const run=(f,cwd)=>{console.log(f);execFileSync(process.execPath,['qa/'+f],{stdio:'inherit',cwd})}
try{
 for(const dir of ['public','src','qa','examples'])fs.cpSync(dir,path.join(tmp,dir),{recursive:true})
 fs.writeFileSync(path.join(tmp,'package.json'),'{"type":"commonjs"}')
 const tests=fs.readdirSync('qa').filter(f=>f.endsWith('.test.cjs'))
 for(const f of tests)run(f,tmp)
 for(const f of ['v5-flow-model.cjs','v5-loss-ui.cjs'])run(f,process.cwd())
 console.log('PASS',tests.length+2,'independent Node suites')
}finally{fs.rmSync(tmp,{force:true,recursive:true})}
